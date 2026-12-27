import { describe, it, expect } from 'vitest';
import { calculateCareerFit, compareOffers } from '@/lib/career-scorer';
import type { Offer } from '@/types/off-radar';

const prefs = { salaryWeight: 0.3, learningWeight: 0.35, wlbWeight: 0.2, brandWeight: 0.15, riskTolerance: 0.5 };

const offer = (ctc: number, company = 'Acme Corp'): Offer => ({
    id: 'x',
    company,
    role: 'Software Engineer',
    ctc,
    location: 'Hyderabad',
    type: 'Full-time',
    workMode: 'Hybrid',
    experienceLevel: '0-2',
    hasBonus: false,
} as unknown as Offer);

describe('calculateCareerFit', () => {
    it('scores salary against a 50 LPA cap, so 20 LPA is 40 points', () => {
        expect(calculateCareerFit(offer(20), prefs).breakdown.salary).toBe(40);
    });

    it('caps salary at 100 for offers at or above 50 LPA', () => {
        expect(calculateCareerFit(offer(50), prefs).breakdown.salary).toBe(100);
        expect(calculateCareerFit(offer(120), prefs).breakdown.salary).toBe(100);
    });

    it('does not reward a zero CTC', () => {
        expect(calculateCareerFit(offer(0), prefs).breakdown.salary).toBe(0);
    });

    it('returns a finite score when every weight is zero', () => {
        const score = calculateCareerFit(offer(20), {
            salaryWeight: 0, learningWeight: 0, wlbWeight: 0, brandWeight: 0, riskTolerance: 0.5,
        });
        expect(Number.isFinite(score.total)).toBe(true);
        expect(score.total).toBeGreaterThanOrEqual(0);
        expect(score.total).toBeLessThanOrEqual(100);
    });

    it('keeps the total within 0-100', () => {
        for (const ctc of [0, 5, 20, 49, 50, 200]) {
            const { total } = calculateCareerFit(offer(ctc, 'Google'), prefs);
            expect(total).toBeGreaterThanOrEqual(0);
            expect(total).toBeLessThanOrEqual(100);
        }
    });
});

describe('compareOffers', () => {
    it('picks the higher-scoring offer as winner', () => {
        const result = compareOffers(offer(12, 'Startup Labs'), offer(45, 'Google'));
        expect(result.winner.company).toBe('Google');
        expect(result.scoreA.total).toBeLessThan(result.scoreB.total);
    });
});
