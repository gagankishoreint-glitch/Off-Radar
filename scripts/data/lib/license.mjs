// Licenses we accept for ingesting third-party data. Anything else is rejected, so the
// pipeline never copies content whose reuse terms are unclear (no license = all rights reserved).
export const ALLOWED_LICENSES = new Set([
    'MIT',
    'Apache-2.0',
    'BSD-2-Clause',
    'BSD-3-Clause',
    'ISC',
    'CC0-1.0',
    'CC-BY-4.0',
]);

/** Throws when the source license is missing or not on the allowlist. */
export function assertAllowedLicense(source) {
    if (!source.license) {
        throw new Error(`[${source.id}] has no license. Unlicensed data cannot be ingested.`);
    }
    if (!ALLOWED_LICENSES.has(source.license)) {
        throw new Error(`[${source.id}] license ${source.license} is not on the allowlist (${[...ALLOWED_LICENSES].join(', ')}).`);
    }
    if (!source.copyright) {
        throw new Error(`[${source.id}] must record a copyright line for attribution.`);
    }
    return true;
}
