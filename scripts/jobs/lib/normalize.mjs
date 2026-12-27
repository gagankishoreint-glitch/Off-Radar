// Turns each job-board API's response into one shape. Pure functions, so they are easy to test.
// Only postings that pass the internship and India filters leave this module.

const INDIA_PATTERN = /\b(india|bengaluru|bangalore|hyderabad|pune|gurugram|gurgaon|noida|chennai|mumbai|navi mumbai|delhi|new delhi|kolkata)\b/i;
const INTERN_PATTERN = /\bintern(ship)?\b/i;

export function isInternship(title) {
    return typeof title === 'string' && INTERN_PATTERN.test(title);
}

export function isIndia(location) {
    return typeof location === 'string' && INDIA_PATTERN.test(location);
}

// Only https links on the job board's own host are accepted as apply links.
const ALLOWED_APPLY_HOSTS = new Set([
    'boards.greenhouse.io',
    'job-boards.greenhouse.io',
    'jobs.lever.co',
    'jobs.ashbyhq.com',
]);

export function isAllowedApplyUrl(raw) {
    try {
        const u = new URL(raw);
        return u.protocol === 'https:' && ALLOWED_APPLY_HOSTS.has(u.hostname);
    } catch {
        return false;
    }
}

function clean(value, max) {
    return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

// Greenhouse: GET https://boards-api.greenhouse.io/v1/boards/{token}/jobs
export function normalizeGreenhouse(job) {
    return {
        externalId: String(job.id),
        title: clean(job.title, 200),
        location: clean(job.location?.name, 200),
        applyUrl: clean(job.absolute_url, 500),
        postedAt: clean(job.first_published || job.updated_at, 40) || null,
    };
}

// Lever: GET https://api.lever.co/v0/postings/{slug}?mode=json
export function normalizeLever(job) {
    return {
        externalId: String(job.id),
        title: clean(job.text, 200),
        location: clean(job.categories?.location, 200),
        applyUrl: clean(job.hostedUrl, 500),
        postedAt: job.createdAt ? new Date(job.createdAt).toISOString() : null,
    };
}

// Ashby: GET https://api.ashbyhq.com/posting-api/job-board/{name}
export function normalizeAshby(job) {
    if (job.isListed === false) return null;
    return {
        externalId: String(job.id),
        title: clean(job.title, 200),
        location: clean(job.location, 200),
        applyUrl: clean(job.jobUrl, 500),
        postedAt: clean(job.publishedAt, 40) || null,
    };
}

export const NORMALIZERS = {
    greenhouse: (body) => (body.jobs ?? []).map(normalizeGreenhouse),
    lever: (body) => (Array.isArray(body) ? body : []).map(normalizeLever),
    ashby: (body) => (body.jobs ?? []).map(normalizeAshby).filter(Boolean),
};

/** Keeps internships in India that have a valid apply link. */
export function filterPostings(postings) {
    return postings.filter((p) => isInternship(p.title) && isIndia(p.location) && isAllowedApplyUrl(p.applyUrl));
}
