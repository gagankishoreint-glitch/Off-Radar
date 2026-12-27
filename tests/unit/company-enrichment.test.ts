import { describe, it, expect } from 'vitest';
import { COMPANIES } from '@/lib/company-data';
import enrichmentJson from '@/data/generated/company-enrichment.json';
import {
    ENRICHMENT_SOURCES,
    getApplyUrl,
    getCommunityPay,
    getCompanyEnrichment,
} from '@/lib/company-enrichment';

// These tests guard the generated file. If the pipeline output goes stale or wrong, they fail.
const ids = new Set(COMPANIES.map((c) => c.id));

describe('generated company enrichment', () => {
    it('only refers to companies that exist', () => {
        // Read the raw file so that stale or renamed ids are caught, not just the ones we look up.
        const generatedIds = Object.keys(enrichmentJson.companies);
        expect(generatedIds.length).toBeGreaterThan(0);
        for (const id of generatedIds) {
            expect(ids.has(id), `unknown company id in generated data: ${id}`).toBe(true);
        }
    });

    it('ships a source attribution for every dataset in use', () => {
        expect(ENRICHMENT_SOURCES.length).toBeGreaterThan(0);
        for (const source of ENRICHMENT_SOURCES) {
            expect(source.license).toBeTruthy();
            expect(source.copyright).toBeTruthy();
            expect(source.commit).toMatch(/^[0-9a-f]{40}$/);
            expect(source.blobSha).toMatch(/^[0-9a-f]{40}$/);
        }
    });

    it('publishes community pay only from samples of at least five records', () => {
        for (const company of COMPANIES) {
            const pay = getCommunityPay(company.id);
            if (!pay) continue;
            expect(pay.sampleSize).toBeGreaterThanOrEqual(5);
            expect(pay.totalLpa.p25).toBeLessThanOrEqual(pay.totalLpa.median);
            expect(pay.totalLpa.median).toBeLessThanOrEqual(pay.totalLpa.p75);
            expect(pay.license).toBe('MIT');
        }
    });

    it('stores only https careers links', () => {
        for (const company of COMPANIES) {
            const entry = getCompanyEnrichment(company.id);
            if (entry?.careersUrl) expect(entry.careersUrl.startsWith('https://')).toBe(true);
        }
    });
});

describe('getApplyUrl', () => {
    it('returns a safe http(s) link for every company', () => {
        for (const company of COMPANIES) {
            expect(getApplyUrl(company)).toMatch(/^https:\/\//);
        }
    });

    it('falls back to a search when a company has no careers link', () => {
        const url = getApplyUrl({ id: 'no-such-company', name: 'Acme & Co', careersUrl: undefined });
        expect(url).toBe('https://www.google.com/search?q=Acme%20%26%20Co%20careers%20india');
    });

    it('does not pass a javascript: link through to the page', () => {
        const url = getApplyUrl({ id: 'no-such-company', name: 'Evil', careersUrl: 'javascript:alert(1)' });
        expect(url.startsWith('https://www.google.com/search')).toBe(true);
    });
});
