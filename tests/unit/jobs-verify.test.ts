import { describe, it, expect } from 'vitest';
import { isInternship, isIndia, isAllowedApplyUrl, normalizeGreenhouse, normalizeLever, normalizeAshby, filterPostings } from '../../scripts/jobs/lib/normalize.mjs';
import { namesMatch, buildSnapshot } from '../../scripts/jobs/lib/verify-core.mjs';

const NOW = new Date('2026-12-27T03:00:00Z');

interface Snap {
    companies: Record<string, Array<{ externalId: string; title: string; ats: string; verifiedAt: string }>>;
    boards: Array<{ status: string; fetched: number; verified: number; error?: string }>;
}
const asSnap = (value: unknown) => value as Snap;
const companies = [
    { id: 'stripe', name: 'Stripe' },
    { id: 'netflix', name: 'Netflix' },
];

function fakeFetch(routes: Record<string, { status?: number; body?: unknown } | 'throw'>) {
    return async (url: string) => {
        const route = routes[url];
        if (route === 'throw' || route === undefined) throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNRESET' } });
        const status = route.status ?? 200;
        return {
            status,
            ok: status >= 200 && status < 300,
            body: { cancel: async () => {} },
            json: async () => route.body,
        };
    };
}

const greenhouseJobs = {
    jobs: [
        { id: 1, title: 'Software Engineering Intern', location: { name: 'Bengaluru, India' }, absolute_url: 'https://job-boards.greenhouse.io/stripe/jobs/1', first_published: '2026-12-01T00:00:00Z' },
        { id: 2, title: 'Senior Engineer', location: { name: 'Bengaluru, India' }, absolute_url: 'https://job-boards.greenhouse.io/stripe/jobs/2' },
        { id: 3, title: 'Intern, Data', location: { name: 'San Francisco, CA' }, absolute_url: 'https://job-boards.greenhouse.io/stripe/jobs/3' },
        { id: 4, title: 'Backend Intern', location: { name: 'Hyderabad' }, absolute_url: 'https://evil.example.com/jobs/4' },
        { id: 5, title: 'Platform Intern', location: { name: 'Remote - India' }, absolute_url: 'https://job-boards.greenhouse.io/stripe/jobs/5' },
        { id: 6, title: 'Payments Intern', location: { name: 'Pune' }, absolute_url: 'https://job-boards.greenhouse.io/stripe/jobs/6' },
    ],
};
const GH = 'https://boards-api.greenhouse.io/v1/boards/stripe/jobs?content=false';
const GH_BOARD = 'https://boards-api.greenhouse.io/v1/boards/stripe';

describe('filters', () => {
    it('detects internships by whole word', () => {
        expect(isInternship('Software Engineering Intern')).toBe(true);
        expect(isInternship('Internship Coordinator')).toBe(true);
        expect(isInternship('International Sales Lead')).toBe(false);
    });

    it('detects India locations', () => {
        expect(isIndia('Bengaluru, India')).toBe(true);
        expect(isIndia('Remote - India')).toBe(true);
        expect(isIndia('San Francisco, CA')).toBe(false);
        expect(isIndia('')).toBe(false);
    });

    it('only accepts https links on job-board hosts', () => {
        expect(isAllowedApplyUrl('https://jobs.lever.co/netflix/abc')).toBe(true);
        expect(isAllowedApplyUrl('http://jobs.lever.co/netflix/abc')).toBe(false);
        expect(isAllowedApplyUrl('https://jobs.lever.co.evil.example/x')).toBe(false);
        expect(isAllowedApplyUrl('javascript:alert(1)')).toBe(false);
    });
});

describe('normalizers', () => {
    it('maps each ATS shape to one posting shape', () => {
        expect(normalizeGreenhouse(greenhouseJobs.jobs[0])).toMatchObject({ externalId: '1', location: 'Bengaluru, India', postedAt: '2026-12-01T00:00:00Z' });
        expect(normalizeLever({ id: 'abc', text: 'Intern', categories: { location: 'Pune' }, hostedUrl: 'https://jobs.lever.co/x/abc', createdAt: 0 })).toMatchObject({ externalId: 'abc', location: 'Pune' });
        expect(normalizeAshby({ id: 'z', title: 'Intern', location: 'Bengaluru', jobUrl: 'https://jobs.ashbyhq.com/x/z', isListed: false })).toBeNull();
    });

    it('keeps only internships in India with a valid link', () => {
        const kept = filterPostings(greenhouseJobs.jobs.map(normalizeGreenhouse));
        expect(kept.map((p: { externalId: string }) => p.externalId)).toEqual(['1', '5', '6']);
    });
});

describe('board name check', () => {
    it('matches the same company with or without a suffix', () => {
        expect(namesMatch('Stripe', 'Stripe')).toBe(true);
        expect(namesMatch('Stripe, Inc.', 'Stripe')).toBe(true);
        expect(namesMatch('Stripe Labs', 'Stripe')).toBe(false);
        expect(namesMatch('Striped Pvt', 'Stripe')).toBe(false);
        expect(namesMatch('', 'Stripe')).toBe(false);
    });
});

describe('buildSnapshot', () => {
    it('publishes only postings whose apply links return 200', async () => {
        const fetchImpl = fakeFetch({
            [GH_BOARD]: { body: { name: 'Stripe' } },
            [GH]: { body: greenhouseJobs },
            'https://job-boards.greenhouse.io/stripe/jobs/1': { status: 200 },
            'https://job-boards.greenhouse.io/stripe/jobs/5': { status: 404 },
            'https://job-boards.greenhouse.io/stripe/jobs/6': 'throw',
        });
        const snap = await buildSnapshot({
            boards: [{ companyId: 'stripe', ats: 'greenhouse', token: 'stripe', confirmed: false }],
            companies, fetchImpl, now: NOW,
        });
        expect(asSnap(snap).companies.stripe.map((p) => p.externalId)).toEqual(['1']);
        expect(asSnap(snap).companies.stripe[0].verifiedAt).toBe(NOW.toISOString());
        expect(asSnap(snap).boards[0]).toMatchObject({ status: 'published', fetched: 6, verified: 1 });
    });

    it('publishes nothing when the Greenhouse board belongs to another company', async () => {
        const fetchImpl = fakeFetch({ [GH_BOARD]: { body: { name: 'Stripe Hardware Supply Co' } }, [GH]: { body: greenhouseJobs } });
        const snap = await buildSnapshot({ boards: [{ companyId: 'stripe', ats: 'greenhouse', token: 'stripe' }], companies, fetchImpl, now: NOW });
        expect(snap.companies).toEqual({});
        expect(snap.boards[0].status).toBe('name-mismatch');
    });

    it('never fetches or publishes an unconfirmed Lever or Ashby board', async () => {
        const calls: string[] = [];
        const fetchImpl = async (url: string) => {
            calls.push(url);
            return { status: 200, ok: true, body: { cancel: async () => {} }, json: async () => [] };
        };
        const snap = await buildSnapshot({ boards: [{ companyId: 'netflix', ats: 'lever', token: 'netflix', confirmed: false }], companies, fetchImpl, now: NOW });
        expect(calls).toEqual([]);
        expect(snap.companies).toEqual({});
        expect(snap.boards[0].status).toBe('unconfirmed');
    });

    it('publishes a confirmed Lever board when its links resolve', async () => {
        const lever = [{ id: 'q1', text: 'Data Intern', categories: { location: 'Hyderabad, India' }, hostedUrl: 'https://jobs.lever.co/netflix/q1', createdAt: 1 }];
        const fetchImpl = fakeFetch({
            'https://api.lever.co/v0/postings/netflix?mode=json': { body: lever },
            'https://jobs.lever.co/netflix/q1': { status: 200 },
        });
        const snap = await buildSnapshot({ boards: [{ companyId: 'netflix', ats: 'lever', token: 'netflix', confirmed: true }], companies, fetchImpl, now: NOW });
        expect(asSnap(snap).companies.netflix).toHaveLength(1);
        expect(asSnap(snap).companies.netflix[0]).toMatchObject({ title: 'Data Intern', ats: 'lever' });
    });

    it('reports an unreachable board and publishes nothing for it', async () => {
        const snap = await buildSnapshot({ boards: [{ companyId: 'stripe', ats: 'greenhouse', token: 'stripe' }], companies, fetchImpl: fakeFetch({}), now: NOW });
        expect(snap.companies).toEqual({});
        expect(asSnap(snap).boards[0]).toMatchObject({ status: 'unreachable', error: 'ECONNRESET' });
    });
});
