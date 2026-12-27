import { describe, it, expect, vi, afterEach } from 'vitest';
import { percentile, median, iqrBounds, round } from '../../scripts/data/lib/stats.mjs';
import { normalizeName } from '../../scripts/data/lib/names.mjs';
import { gitBlobSha, sha256 } from '../../scripts/data/lib/github.mjs';
import { assertAllowedLicense, ALLOWED_LICENSES } from '../../scripts/data/lib/license.mjs';
import { parser } from '../../scripts/data/parsers/leetcode-compensation.mjs';
import { buildAliasIndex, groupByCompany, summarizeCompany, salaryDrift, MIN_SAMPLE } from '../../scripts/data/lib/aggregate.mjs';
import { deriveBrand, LOGO_TEMPLATE } from '../../scripts/data/lib/brand.mjs';
import { auditLinks } from '../../scripts/data/lib/link-audit.mjs';
import { classifyOutcome } from '../../scripts/data/lib/classify.mjs';
import { checkUrl } from '../../scripts/data/check-links.mjs';
import * as url from '@/lib/url';

const source = {
    id: 'leetcode-compensation',
    name: 'Test source',
    homepage: 'https://github.com/example/source',
    license: 'MIT',
    copyright: 'Copyright (c) 2026 Example',
    repo: 'example/source',
    commit: 'abc',
    blobSha: 'x',
    size: 1,
};

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('statistics', () => {
    it('computes percentiles with linear interpolation', () => {
        expect(percentile([10, 20, 30, 40], 0.5)).toBe(25);
        expect(percentile([10], 0.9)).toBe(10);
        expect(percentile([], 0.5)).toBeNull();
    });

    it('computes the median', () => {
        expect(median([3, 1, 2])).toBe(2);
        expect(median([4, 1, 2, 3])).toBe(2.5);
    });

    it('builds an IQR fence and skips very small samples', () => {
        expect(iqrBounds([1, 2, 3])).toBeNull();
        const bounds = iqrBounds([10, 11, 12, 13, 14, 15, 200]);
        expect(bounds!.high).toBeLessThan(200);
        expect(bounds!.low).toBeLessThan(10);
    });

    it('rounds to one decimal and passes null through', () => {
        expect(round(41.26)).toBe(41.3);
        expect(round(null)).toBeNull();
    });
});

describe('name matching', () => {
    it('normalizes case, accents, ampersands and punctuation', () => {
        expect(normalizeName('Goldman  Sachs')).toBe('goldman sachs');
        expect(normalizeName('Procter & Gamble')).toBe('procter and gamble');
        expect(normalizeName('Café Labs!')).toBe('cafe labs');
    });

    it('matches exact names only, so sub-brands are not merged into the parent', () => {
        const index = buildAliasIndex({ aliases: { google: ['google-india'] } }, ['google-india']);
        const records = [
            { companyKey: 'google' },
            { companyKey: 'google operations center' },
        ];
        const groups = groupByCompany(records, index);
        expect(groups.get('google-india')).toHaveLength(1);
    });

    it('rejects alias entries that point to unknown company ids', () => {
        expect(() => buildAliasIndex({ aliases: { acme: ['acme-typo'] } }, ['acme'])).toThrow(/unknown company id/);
    });
});

describe('license policy', () => {
    it('accepts allowlisted licenses with a copyright line', () => {
        expect(assertAllowedLicense(source)).toBe(true);
        expect(ALLOWED_LICENSES.has('MIT')).toBe(true);
    });

    it('rejects missing licenses, copyleft and unknown licenses', () => {
        expect(() => assertAllowedLicense({ ...source, license: null })).toThrow(/no license/);
        expect(() => assertAllowedLicense({ ...source, license: 'GPL-3.0' })).toThrow(/not on the allowlist/);
        expect(() => assertAllowedLicense({ ...source, copyright: '' })).toThrow(/copyright/);
    });
});

describe('integrity', () => {
    it('computes git blob ids matching git hash-object', () => {
        expect(gitBlobSha(Buffer.from(''))).toBe('e69de29bb2d1d6434b8b29ae775ad8c2e48c5391');
        expect(gitBlobSha(Buffer.from('hello\n'))).toBe('ce013625030ba8dba906f756967f9e9ca394464a');
    });

    it('computes sha256 digests', () => {
        expect(sha256(Buffer.from('abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    });
});

describe('leetcode-compensation parser', () => {
    const row = (overrides: Record<string, unknown> = {}) => ({
        id: Math.random(),
        date: '2026-01-10T00:00:00Z',
        company: 'Amazon',
        role: 'SDE 2',
        yoe: 4,
        base: 40,
        total: 60,
        location: 'Bengaluru',
        ...overrides,
    });

    it('keeps valid rows and normalizes the date and fields', () => {
        const buffer = Buffer.from(JSON.stringify([row({ id: 1 })]));
        const { records, report } = parser.parse(buffer, source);
        expect(report.kept).toBe(1);
        expect(records[0]).toMatchObject({ date: '2026-01-10', company: 'Amazon', role: 'SDE 2', yoe: 4, baseLpa: 40, totalLpa: 60 });
    });

    it('drops and counts each kind of bad row', () => {
        const rows = [
            row({ id: 1 }),
            row({ id: 1 }), // duplicate id
            row({ id: 2, company: 'Startup' }), // generic placeholder
            row({ id: 3, company: '' }),
            row({ id: 4, date: 'not a date' }),
            row({ id: 5, total: null }), // missing total
            row({ id: 6, total: 900 }), // out of range
            row({ id: 7, base: 50, total: 20 }), // total far below base
            row({ id: 10, location: '' }), // blank location
            row({ id: 11, location: 'Remote' }), // no reliable currency
            row({ id: 12, location: 'Bangkok' }), // not India
            row({ id: 13, role: 'N/A' }), // placeholder role
            null,
        ];
        const { records, report } = parser.parse(Buffer.from(JSON.stringify(rows)), source);
        expect(records).toHaveLength(1);
        expect(report.droppedByReason).toMatchObject({
            'duplicate id': 1,
            'generic company name': 1,
            'missing company': 1,
            'invalid date': 1,
            'missing total': 1,
            'total out of range': 1,
            'total below base': 1,
            'not an object': 1,
            'blank location': 1,
            'non-India location': 2,
            'missing role': 1,
        });
    });

    it('accepts India city and country names regardless of case', () => {
        const rows = [row({ id: 1, location: 'BENGALURU' }), row({ id: 2, location: ' Pan India ' })];
        const { records } = parser.parse(Buffer.from(JSON.stringify(rows)), source);
        expect(records).toHaveLength(2);
    });

    it('nulls implausible years of experience instead of dropping the row', () => {
        const { records } = parser.parse(Buffer.from(JSON.stringify([row({ id: 9, yoe: 99 })])), source);
        expect(records[0].yoe).toBeNull();
    });

    it('rejects input that is not a JSON array', () => {
        expect(() => parser.parse(Buffer.from('{"a":1}'), source)).toThrow(/array/);
        expect(() => parser.parse(Buffer.from('nope'), source)).toThrow(/invalid JSON/);
    });
});

describe('summarizeCompany', () => {
    const make = (total: number, role = 'SDE 2', base: number | null = 30, yoe = 3, date = '2026-02-01') => ({
        companyKey: 'x', role, yoe, baseLpa: base, totalLpa: total, date, sourceId: 'leetcode-compensation',
    });

    it('returns null below the minimum sample size', () => {
        const records = Array.from({ length: MIN_SAMPLE - 1 }, (_, i) => make(40 + i));
        expect(summarizeCompany(records, { sourceMeta: source })).toBeNull();
    });

    it('computes percentiles, medians, role breakdown and latest date', () => {
        const records = [
            make(40, 'SDE 2', 30, 3, '2026-01-01'),
            make(50, 'SDE 2', 35, 4, '2026-03-01'),
            make(60, 'SDE 2', 40, 5, '2026-02-01'),
            make(70, 'SDE 1', 45, 2, '2026-02-15'),
            make(80, 'SDE 1', 50, 3, '2026-02-20'),
        ];
        const summary = summarizeCompany(records, { sourceMeta: source })!;
        expect(summary.sampleSize).toBe(5);
        expect(summary.totalLpa.median).toBe(60);
        expect(summary.latestDate).toBe('2026-03-01');
        expect(summary.currency).toBe('INR');
        expect(summary.unit).toBe('LPA');
        // A role appears only with at least MIN_SAMPLE reports, so no role is listed here.
        expect(summary.roles).toEqual([]);
        expect(summary.license).toBe('MIT');
    });

    it('removes an extreme outlier by record', () => {
        const values = [40, 42, 44, 46, 48, 50, 52, 54, 300];
        const records = values.map((v, i) => make(v, 'SDE 2', 30, 3, `2026-01-${String(i + 1).padStart(2, '0')}`));
        const summary = summarizeCompany(records, { sourceMeta: source })!;
        expect(summary.outliersRemoved).toBe(1);
        expect(summary.sampleSize).toBe(8);
        expect(summary.totalLpa.p75).toBeLessThan(60);
    });
});

describe('salaryDrift', () => {
    it('flags medians far outside our hand-written range and not others', () => {
        const pay = { totalLpa: { median: 90 }, sampleSize: 20 };
        expect(salaryDrift('x', { minLPA: 20, maxLPA: 40 }, pay)?.flagged).toBe(true);
        expect(salaryDrift('x', { minLPA: 20, maxLPA: 60 }, { totalLpa: { median: 50 }, sampleSize: 20 })?.flagged).toBe(false);
        expect(salaryDrift('x', { minLPA: 20, maxLPA: 60 }, null)).toBeNull();
    });
});

describe('brand derivation', () => {
    it('takes the registrable domain from the careers URL', () => {
        const brand = deriveBrand('lnt', 'https://www.larsentoubro.com/corporate/careers/', {}, url)!;
        expect(brand).toMatchObject({ domain: 'larsentoubro.com', source: 'careers-url' });
        expect(brand.logoUrl).toBe(LOGO_TEMPLATE.replace('{domain}', 'larsentoubro.com'));
    });

    it('uses an override for ATS-hosted careers pages', () => {
        const hosted = 'https://qualcomm.wd1.myworkdayjobs.com/External';
        expect(deriveBrand('qualcomm', hosted, { qualcomm: 'qualcomm.com' }, url)).toMatchObject({ domain: 'qualcomm.com', source: 'override' });
        expect(deriveBrand('qualcomm', hosted, {}, url)).toBeNull();
    });
});

describe('link audit', () => {
    it('reports fixed, invalid, missing and duplicate links', () => {
        const companies = [
            { id: 'a', careersUrl: 'https://www.nxp.com/careers:CAREERS' },
            { id: 'b', careersUrl: 'javascript:alert(1)' },
            { id: 'c' },
            { id: 'd', careersUrl: 'https://same.example.com/jobs' },
            { id: 'e', careersUrl: 'https://same.example.com/jobs' },
        ];
        const { findings, duplicates, summary } = auditLinks(companies, url);
        expect(findings.find((f: { id: string }) => f.id === 'a')?.status).toBe('fixed');
        expect(findings.find((f: { id: string }) => f.id === 'b')?.status).toBe('invalid');
        expect(findings.find((f: { id: string }) => f.id === 'c')?.status).toBe('missing');
        expect(duplicates).toEqual([{ url: 'https://same.example.com/jobs', ids: ['d', 'e'] }]);
        expect(summary).toMatchObject({ total: 5, fixed: 1, invalid: 1, missing: 1, duplicateUrls: 1 });
    });
});

describe('live link check classification', () => {
    // The helper is plain JS, so widen its parameter type for these calls.
    const classify = classifyOutcome as unknown as (o: Record<string, unknown>) => { category: string; detail: string };
    it('maps outcomes to actionable categories', () => {
        expect(classify({ status: 200, finalUrl: 'https://a.com/x', requestedUrl: 'https://a.com/x' }).category).toBe('ok');
        expect(classify({ status: 200, finalUrl: 'https://a.com/y', requestedUrl: 'https://a.com/x' }).category).toBe('redirected');
        expect(classify({ status: 403, requestedUrl: 'x' }).category).toBe('blocked');
        expect(classify({ status: 404, requestedUrl: 'x' }).category).toBe('broken');
        expect(classify({ status: 503, requestedUrl: 'x' }).category).toBe('server-error');
        expect(classify({ error: 'ETIMEDOUT', requestedUrl: 'x' }).category).toBe('unreachable');
    });

    it('retries with GET when a server rejects HEAD', async () => {
        const calls: string[] = [];
        vi.stubGlobal('fetch', async (_url: string, init: { method: string }) => {
            calls.push(init.method);
            const status = init.method === 'HEAD' ? 405 : 200;
            return { status, url: 'https://ok.example.com/', body: null };
        });
        const result = await checkUrl('https://ok.example.com/');
        expect(calls).toEqual(['HEAD', 'GET']);
        expect(result.category).toBe('ok');
    });

    it('reports unreachable hosts instead of throwing', async () => {
        vi.stubGlobal('fetch', async () => {
            throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } });
        });
        const result = await checkUrl('https://gone.example.com/');
        expect(result.category).toBe('unreachable');
        expect(result.detail).toBe('ENOTFOUND');
    });
});
