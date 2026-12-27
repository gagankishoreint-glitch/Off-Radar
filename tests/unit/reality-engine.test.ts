import { describe, it, expect } from 'vitest';
import { generateRealityPage } from '@/lib/reality-engine';
import type { Offer, OfferPriorities } from '@/types/off-radar';

const priorities: OfferPriorities = { money: 50, learning: 50, wlb: 50, brand: 50, stability: 50 };

const offer = (id: string, company: string, ctc: number): Offer => ({
    id,
    company,
    role: 'Software Engineer',
    ctc,
    location: 'Hyderabad',
    type: 'Full-time',
    workMode: 'Hybrid',
    experienceLevel: '0-2',
    hasBonus: false,
} as unknown as Offer);

const allText = (blocks: { content: string }[]) => blocks.map(b => b.content).join('\n');

describe('generateRealityPage', () => {
    it('builds a page for two offers with the company names in the heading', () => {
        const blocks = generateRealityPage(offer('a', 'Acme', 20), offer('b', 'Beta', 18), priorities);
        expect(blocks.length).toBeGreaterThan(5);
        expect(blocks[0].content).toContain('Acme');
        expect(blocks[0].content).toContain('Beta');
    });

    it('states the tax assumptions it is based on', () => {
        const blocks = generateRealityPage(offer('a', 'Acme', 20), offer('b', 'Beta', 18), priorities);
        expect(allText(blocks)).toContain('new tax regime (FY 2026-27)');
    });

    it('does not claim a 25% tax rate for a 20 LPA offer', () => {
        // Regression: LPA treated as rupees pushed every offer into the top slab.
        const blocks = generateRealityPage(offer('a', 'Acme', 20), offer('b', 'Beta', 18), priorities);
        expect(allText(blocks)).not.toMatch(/25(\.0)?%\s*tax/i);
    });

    it('uses the selected currency in the financial figures', () => {
        const inr = generateRealityPage(offer('a', 'Acme', 20), offer('b', 'Beta', 18), priorities, 'INR');
        const usd = generateRealityPage(offer('a', 'Acme', 20), offer('b', 'Beta', 18), priorities, 'USD');
        expect(allText(inr)).toContain('₹');
        expect(allText(usd)).toContain('$');
        expect(allText(usd)).not.toEqual(allText(inr));
    });
});
