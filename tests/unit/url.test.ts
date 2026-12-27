import { describe, it, expect } from 'vitest';
import { normalizeHttpUrl, safeHttpUrl, registrableDomain, isSharedHost } from '@/lib/url';

describe('normalizeHttpUrl', () => {
    it('adds https when the scheme is missing', () => {
        const result = normalizeHttpUrl('careers.bel-india.in/careers');
        expect(result?.url).toBe('https://careers.bel-india.in/careers');
        expect(result?.changes).toContain('added https://');
    });

    it('upgrades http to https', () => {
        expect(normalizeHttpUrl('http://example.com/jobs')?.url).toBe('https://example.com/jobs');
    });

    it('removes the stray ":CAREERS" suffix from copy-paste errors', () => {
        // Regression: NXP's careers link had this suffix.
        const result = normalizeHttpUrl('https://www.nxp.com/company/about-nxp/careers:CAREERS');
        expect(result?.url).toBe('https://www.nxp.com/company/about-nxp/careers');
        expect(result?.changes).toContain('removed stray suffix');
    });

    it('strips tracking parameters but keeps functional ones', () => {
        const result = normalizeHttpUrl('https://jobs.example.com/search?utm_source=x&ref=y&location=India');
        expect(result?.url).toBe('https://jobs.example.com/search?location=India');
        expect(result?.changes.join(' ')).toContain('tracking');
    });

    it('lowercases the host and keeps the path case', () => {
        expect(normalizeHttpUrl('https://WWW.Example.COM/Careers/India')?.url).toBe('https://www.example.com/Careers/India');
    });

    it('keeps a valid URL unchanged with no changes recorded', () => {
        const result = normalizeHttpUrl('https://www.apple.com/careers/in/');
        expect(result).toEqual({ url: 'https://www.apple.com/careers/in/', changes: [] });
    });

    it('accepts host:port without treating the host as a scheme', () => {
        expect(normalizeHttpUrl('careers.example.com:443/jobs')?.url).toBe('https://careers.example.com/jobs');
    });

    it('rejects script and non-web schemes', () => {
        expect(normalizeHttpUrl('javascript:alert(1)')).toBeNull();
        expect(normalizeHttpUrl('mailto:hr@example.com')).toBeNull();
        expect(normalizeHttpUrl('data:text/html,hi')).toBeNull();
        expect(normalizeHttpUrl('https://localhost')).toBeNull();
    });

    it('returns null for empty or non-string input', () => {
        expect(normalizeHttpUrl('   ')).toBeNull();
        expect(normalizeHttpUrl(undefined)).toBeNull();
        expect(normalizeHttpUrl(42 as unknown as string)).toBeNull();
    });
});

describe('safeHttpUrl', () => {
    it('returns a string for web links and undefined otherwise', () => {
        expect(safeHttpUrl('https://stripe.com/jobs')).toBe('https://stripe.com/jobs');
        expect(safeHttpUrl('javascript:alert(1)')).toBeUndefined();
        expect(safeHttpUrl(null)).toBeUndefined();
    });
});

describe('registrableDomain', () => {
    it('drops subdomains', () => {
        expect(registrableDomain('careers.microsoft.com')).toBe('microsoft.com');
        expect(registrableDomain('www.intel.com')).toBe('intel.com');
    });

    it('keeps two-label suffixes such as co.in and gov.in', () => {
        expect(registrableDomain('careers.ntpc.co.in')).toBe('ntpc.co.in');
        expect(registrableDomain('www.isro.gov.in')).toBe('isro.gov.in');
    });

    it('handles bare two-label domains', () => {
        expect(registrableDomain('bel-india.in')).toBe('bel-india.in');
    });
});

describe('isSharedHost', () => {
    it('flags ATS and job-board hosts', () => {
        expect(isSharedHost('qualcomm.wd1.myworkdayjobs.com')).toBe(true);
        expect(isSharedHost('jobs.lever.co')).toBe(true);
        expect(isSharedHost('careers.google.com')).toBe(false);
    });
});
