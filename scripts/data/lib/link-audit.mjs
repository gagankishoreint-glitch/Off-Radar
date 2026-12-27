// Static audit of company careers links: validity, normalization, shared hosts and duplicates.
// Live reachability needs network access and is handled by scripts/data/check-links.mjs.

/**
 * @param companies  Company[] from src/lib/company-data.ts
 * @param url        helper module from src/lib/url.ts
 */
export function auditLinks(companies, url) {
    const findings = [];
    const byNormalized = new Map();

    for (const company of companies) {
        const original = company.careersUrl;
        if (!original) {
            findings.push({ id: company.id, status: 'missing', original: null, normalized: null, changes: [] });
            continue;
        }
        const normalized = url.normalizeHttpUrl(original);
        if (!normalized) {
            findings.push({ id: company.id, status: 'invalid', original, normalized: null, changes: [] });
            continue;
        }
        const host = new URL(normalized.url).hostname;
        const status = normalized.changes.length ? 'fixed' : 'ok';
        const finding = {
            id: company.id,
            status,
            original,
            normalized: normalized.url,
            changes: normalized.changes,
            sharedHost: url.isSharedHost(host),
        };
        findings.push(finding);
        if (!byNormalized.has(normalized.url)) byNormalized.set(normalized.url, []);
        byNormalized.get(normalized.url).push(company.id);
    }

    const duplicates = [...byNormalized.entries()]
        .filter(([, ids]) => ids.length > 1)
        .map(([href, ids]) => ({ url: href, ids }));

    const summary = {
        total: companies.length,
        ok: findings.filter((f) => f.status === 'ok').length,
        fixed: findings.filter((f) => f.status === 'fixed').length,
        invalid: findings.filter((f) => f.status === 'invalid').length,
        missing: findings.filter((f) => f.status === 'missing').length,
        sharedHost: findings.filter((f) => f.sharedHost).length,
        duplicateUrls: duplicates.length,
    };

    return { findings, duplicates, summary };
}
