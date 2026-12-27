// Logo provider. The app shows the initials avatar when the image fails to load. Note that
// this service returns a generic globe for unknown domains, which is not an error, so the
// avatar does not appear for those. The domain is the only thing sent to the provider.
export const LOGO_TEMPLATE = 'https://www.google.com/s2/favicons?domain={domain}&sz=128';

/**
 * Brand info for a company. The domain comes from the careers URL unless an override is
 * configured (ATS-hosted careers pages such as myworkdayjobs.com do not reveal the company's domain).
 * `url` is the helper module from src/lib/url.ts, passed in so this file has no .ts imports.
 */
export function deriveBrand(companyId, careersUrl, overrides, url) {
    if (overrides[companyId]) {
        const domain = overrides[companyId];
        return { domain, logoUrl: LOGO_TEMPLATE.replace('{domain}', domain), source: 'override' };
    }
    const normalized = url.normalizeHttpUrl(careersUrl);
    if (!normalized) return null;
    const host = new URL(normalized.url).hostname;
    if (url.isSharedHost(host)) return null; // needs an override
    const domain = url.registrableDomain(host);
    return { domain, logoUrl: LOGO_TEMPLATE.replace('{domain}', domain), source: 'careers-url' };
}
