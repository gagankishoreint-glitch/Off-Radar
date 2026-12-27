import { describe, it, expect } from 'vitest';
import { convertSalary, getConvertedValue, formatValue, CURRENCIES } from '@/lib/currency';

describe('currency helpers', () => {
    it('keeps the LPA format for INR', () => {
        expect(convertSalary(20, 'INR')).toBe('20 LPA');
        expect(getConvertedValue(20, 'INR')).toBe(2_000_000);
    });

    it('converts LPA to the target currency per year', () => {
        const usd = getConvertedValue(10, 'USD');
        expect(usd).toBeCloseTo(1_000_000 * CURRENCIES.USD.rate, 6);
        expect(convertSalary(10, 'USD')).toBe('$11.7k/yr');
    });

    it('formats small values without the k suffix', () => {
        expect(convertSalary(0.05, 'USD')).toMatch(/^\$\d+\/yr$/);
    });

    it('formats raw values with the currency symbol', () => {
        expect(formatValue(166_667, 'INR')).toBe('₹166,667');
        expect(formatValue(1_000, 'GBP')).toBe('£1,000');
    });
});
