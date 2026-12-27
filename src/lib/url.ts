// Pure URL helpers shared by the app and the data pipeline (scripts/data).
// Keep this file free of imports so the build can load it with the TypeScript compiler.

export interface NormalizedUrl {
    url: string;
    changes: string[]; // human-readable list of what was fixed
}

// Tracking parameters that add nothing to a careers link.
const TRACKING_PARAM = /^(utm_[a-z0-9_]+|ref|ref_src|gh_src|trk|trackingid|src)$/i;

// Known copy-paste artifacts at the end of a URL, for example "/careers:CAREERS".
const STRAY_UPPERCASE_SUFFIX = /:[A-Z]{3,}$/;

/**
 * Normalizes a careers or website link for display and storage.
 * - adds https:// when the scheme is missing and upgrades http:// to https://
 * - removes stray copy-paste suffixes such as ":CAREERS"
 * - strips tracking parameters (utm_*, ref, ...)
 * - lowercases the host and drops default ports and empty fragments
 * Returns null for anything that is not an http(s) URL (for example javascript: links).
 */
export function normalizeHttpUrl(input: string | null | undefined): NormalizedUrl | null {
    if (typeof input !== 'string') return null;
    const changes: string[] = [];
    let raw = input.trim();
    if (!raw) return null;

    if (/^https?:\/\//i.test(raw) && STRAY_UPPERCASE_SUFFIX.test(raw)) {
        raw = raw.replace(STRAY_UPPERCASE_SUFFIX, '');
        changes.push('removed stray suffix');
    }

    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
        // No "//" after a scheme-like prefix: that is a URL such as "javascript:..." or "mailto:...".
        // The only allowed exception is "host:port", where the prefix is followed by digits.
        const schemeLike = /^([a-z][a-z0-9+.-]*):(.*)$/i.exec(raw);
        if (schemeLike && !/^\d+(\/|$)/.test(schemeLike[2])) return null;
        raw = `https://${raw}`;
        changes.push('added https://');
    }

    let parsed: URL;
    try {
        parsed = new URL(raw);
    } catch {
        return null;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname.includes('.')) return null;

    if (parsed.protocol === 'http:') {
        parsed.protocol = 'https:';
        changes.push('upgraded http to https');
    }

    const hostLower = parsed.hostname.toLowerCase();
    if (hostLower !== parsed.hostname) {
        parsed.hostname = hostLower;
        changes.push('lowercased host');
    }

    const removed: string[] = [];
    for (const key of [...parsed.searchParams.keys()]) {
        if (TRACKING_PARAM.test(key)) {
            removed.push(key);
            parsed.searchParams.delete(key);
        }
    }
    if (removed.length) changes.push(`removed tracking parameters (${removed.join(', ')})`);

    if (parsed.hash === '#') {
        parsed.hash = '';
        changes.push('removed empty fragment');
    }

    // URL serialization already drops default ports; keep the normalized string.
    return { url: parsed.toString(), changes };
}

/** Returns a safe http(s) URL string for use in an href, or undefined. */
export function safeHttpUrl(input: string | null | undefined): string | undefined {
    return normalizeHttpUrl(input)?.url;
}

// Public suffixes with two labels that are common for Indian and other companies.
const MULTI_LABEL_SUFFIXES = new Set([
    'co.in', 'net.in', 'org.in', 'gov.in', 'ac.in', 'res.in', 'firm.in',
    'co.uk', 'com.au', 'co.jp', 'com.sg', 'co.nz', 'com.br', 'co.za',
]);

// Hosting platforms (ATS / job boards). A host under these says nothing about the company's own domain.
export const SHARED_HOST_SUFFIXES = [
    'myworkdayjobs.com', 'lever.co', 'greenhouse.io', 'ashbyhq.com', 'workable.com', 'smartrecruiters.com',
];

/** Registrable domain for a host: "careers.microsoft.com" -> "microsoft.com", "bel-india.in" -> "bel-india.in". */
export function registrableDomain(host: string): string {
    const labels = host.toLowerCase().replace(/\.$/, '').split('.').filter(Boolean);
    if (labels.length <= 2) return labels.join('.');
    const lastTwo = labels.slice(-2).join('.');
    if (MULTI_LABEL_SUFFIXES.has(lastTwo) && labels.length >= 3) {
        return labels.slice(-3).join('.');
    }
    return lastTwo;
}

/** True when the host belongs to a shared ATS / job board, so its registrable domain is not the company's own. */
export function isSharedHost(host: string): boolean {
    const h = host.toLowerCase();
    return SHARED_HOST_SUFFIXES.some((suffix) => h === suffix || h.endsWith(`.${suffix}`));
}
