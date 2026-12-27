import { describe, it, expect } from 'vitest';
import { parseCompareRequest, parseChatRequest, parseAnalyzeRequest, LIMITS } from '@/lib/ai/validation';

const offer = (overrides: Record<string, unknown> = {}) => ({
    company: 'Acme',
    role: 'SDE I',
    ctc: 20,
    ...overrides,
});

describe('parseCompareRequest', () => {
    it('accepts two valid offers and fills default preferences', () => {
        const result = parseCompareRequest({ offer1: offer(), offer2: offer({ company: 'Beta', ctc: 18 }) });
        expect(result.ok).toBe(true);
        if (result.ok) expect(result.value.preferences.salaryWeight).toBeCloseTo(0.3);
    });

    it('rejects a missing CTC with an error instead of throwing', () => {
        // Regression: a missing ctc used to reach toLocaleString and return a 500.
        const result = parseCompareRequest({ offer1: offer({ ctc: undefined }), offer2: offer() });
        expect(result.ok).toBe(false);
    });

    it('rejects CTC outside 0-500 LPA', () => {
        expect(parseCompareRequest({ offer1: offer({ ctc: -1 }), offer2: offer() }).ok).toBe(false);
        expect(parseCompareRequest({ offer1: offer({ ctc: 501 }), offer2: offer() }).ok).toBe(false);
        expect(parseCompareRequest({ offer1: offer({ ctc: 'twenty' }), offer2: offer() }).ok).toBe(false);
    });

    it('rejects preference weights outside 0-1', () => {
        const result = parseCompareRequest({
            offer1: offer(), offer2: offer(), userPreferences: { salaryWeight: 5 },
        });
        expect(result.ok).toBe(false);
    });

    it('rejects a non-object body', () => {
        expect(parseCompareRequest(null).ok).toBe(false);
        expect(parseCompareRequest('offers').ok).toBe(false);
    });
});

describe('parseChatRequest', () => {
    it('requires a message', () => {
        expect(parseChatRequest({}).ok).toBe(false);
        expect(parseChatRequest({ message: '   ' }).ok).toBe(false);
    });

    it('rejects a message over the length limit', () => {
        const result = parseChatRequest({ message: 'x'.repeat(LIMITS.message + 1) });
        expect(result.ok).toBe(false);
    });

    it('caps conversation history length', () => {
        const history = Array.from({ length: LIMITS.historyItems + 1 }, () => ({ role: 'user', content: 'hi' }));
        expect(parseChatRequest({ message: 'hello', conversationHistory: history }).ok).toBe(false);
    });

    it('rejects history entries with an unknown role', () => {
        const result = parseChatRequest({ message: 'hello', conversationHistory: [{ role: 'system', content: 'x' }] });
        expect(result.ok).toBe(false);
    });

    it('accepts a well-formed request', () => {
        const result = parseChatRequest({
            message: 'Should I take this offer?',
            conversationHistory: [{ role: 'user', content: 'Hi' }, { role: 'assistant', content: 'Hello' }],
            context: { offers: [offer()] },
        });
        expect(result.ok).toBe(true);
    });
});

describe('parseAnalyzeRequest', () => {
    it('requires resume text and caps its length', () => {
        expect(parseAnalyzeRequest({}).ok).toBe(false);
        expect(parseAnalyzeRequest({ resumeText: 'x'.repeat(LIMITS.resumeText + 1) }).ok).toBe(false);
        expect(parseAnalyzeRequest({ resumeText: 'Experience: 2 years' }).ok).toBe(true);
    });
});
