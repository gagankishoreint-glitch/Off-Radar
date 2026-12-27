import { describe, it, expect } from 'vitest';
import { estimateNewRegimeTax, slabTax, surchargeRate } from '@/lib/tax';

const LPA = 100_000;

describe('slabTax (FY 2026-27 new regime)', () => {
    it('is zero up to 4 lakh', () => {
        expect(slabTax(400_000)).toBe(0);
    });

    it('applies 5% and 10% slabs', () => {
        // 4L-8L at 5% = 20,000; 8L-12L at 10% = 40,000
        expect(slabTax(1_200_000)).toBe(60_000);
    });

    it('is progressive across the top slabs', () => {
        // 20,000 + 40,000 + 60,000 (12L-16L at 15%) + 40,000 (16L-20L at 20%)... up to 20L
        expect(slabTax(2_000_000)).toBe(20_000 + 40_000 + 60_000 + 80_000);
    });
});

describe('estimateNewRegimeTax', () => {
    it('charges no tax when taxable income is within the 12 lakh rebate', () => {
        // 12.75L gross - 75k standard deduction = 12L taxable
        const result = estimateNewRegimeTax(1_275_000);
        expect(result.taxableInr).toBe(1_200_000);
        expect(result.totalTaxInr).toBe(0);
        expect(result.takeHomeInr).toBe(1_275_000);
    });

    it('applies marginal relief just above the rebate threshold', () => {
        // 13L gross -> 12.25L taxable. Slab tax 63,750 but relief caps tax at the 25,000 excess.
        const result = estimateNewRegimeTax(1_300_000);
        expect(result.slabTaxInr).toBe(63_750);
        expect(result.totalTaxInr).toBe(26_000); // 25,000 + 4% cess
    });

    it('does not treat LPA as rupees: a 20 LPA salary pays a modest effective rate', () => {
        const result = estimateNewRegimeTax(20 * LPA);
        // Regression: the old code applied the 30% slab to 20 LPA and reported ~25% effective tax.
        expect(result.effectiveRate).toBeGreaterThan(0.05);
        expect(result.effectiveRate).toBeLessThan(0.12);
    });

    it('keeps gross, tax and take-home consistent', () => {
        const gross = 35 * LPA;
        const result = estimateNewRegimeTax(gross);
        expect(result.takeHomeInr).toBe(gross - result.totalTaxInr);
        expect(result.takeHomeMonthlyInr).toBeCloseTo(result.takeHomeInr / 12, 6);
    });

    it('never drops take-home pay by more than the cess on the extra income', () => {
        // Inside the rebate and surcharge relief zones, tax and surcharge rise 1:1 with income and the 4% cess
        // applies on top, so take-home can fall by at most 4% of any increase in gross (about Rs 4,000 per lakh).
        // Checked on a fine grid (Rs 500 steps, Rs 0 to Rs 3 crore) so no threshold can hide a larger drop.
        const step = 500;
        let previous = estimateNewRegimeTax(0).takeHomeInr;
        for (let gross = step; gross <= 30_000_000; gross += step) {
            const takeHome = estimateNewRegimeTax(gross).takeHomeInr;
            expect(takeHome).toBeGreaterThanOrEqual(previous - 0.04 * step - 1);
            previous = takeHome;
        }
    });

    it('limits the surcharge cliff at 50 lakh with marginal relief', () => {
        // Regression: 51 LPA took home less than 50.5 LPA because the 10% surcharge applied in full.
        const at505 = estimateNewRegimeTax(50.5 * LPA).takeHomeInr;
        const at51 = estimateNewRegimeTax(51 * LPA).takeHomeInr;
        expect(at51).toBeGreaterThan(at505);
    });

    it('treats zero, negative and non-finite income as zero', () => {
        expect(estimateNewRegimeTax(0).takeHomeInr).toBe(0);
        expect(estimateNewRegimeTax(-5_000).takeHomeInr).toBe(0);
        expect(estimateNewRegimeTax(Number.NaN).takeHomeInr).toBe(0);
        expect(estimateNewRegimeTax(0).effectiveRate).toBe(0);
    });
});

describe('surchargeRate', () => {
    it('steps up at 50 lakh, 1 crore and 2 crore, capped at 25%', () => {
        expect(surchargeRate(4_000_000)).toBe(0);
        expect(surchargeRate(6_000_000)).toBe(0.1);
        expect(surchargeRate(12_000_000)).toBe(0.15);
        expect(surchargeRate(25_000_000)).toBe(0.25);
    });
});
