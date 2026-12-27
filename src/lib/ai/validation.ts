// Request validation for the AI routes. Anything not matched here is rejected or dropped,
// so prompts only ever contain bounded, typed values.

export const LIMITS = {
    message: 2_000,
    historyItems: 12,
    historyContent: 4_000,
    resumeText: 20_000,
    promptResume: 4_000,
    offers: 5,
    text: 100,
} as const;

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export interface SafeOffer {
    company: string;
    role: string;
    ctc: number; // annual CTC in lakhs per annum (LPA)
    location: string;
    type: string;
    hasBonus: boolean;
}

export interface ChatTurn {
    role: 'user' | 'assistant';
    content: string;
}

export interface ChatRequest {
    message: string;
    history: ChatTurn[];
    resumeText?: string;
    offers: SafeOffer[];
}

export interface CompareRequest {
    offer1: SafeOffer;
    offer2: SafeOffer;
    preferences: { salaryWeight: number; learningWeight: number; wlbWeight: number; brandWeight: number };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

function boundedString(value: unknown, max: number, field: string, { required = false } = {}): Result<string> {
    const blank = value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
    if (blank) {
        return required ? { ok: false, error: `${field} is required.` } : { ok: true, value: '' };
    }
    if (typeof value !== 'string') return { ok: false, error: `${field} must be text.` };
    if (value.length > max) return { ok: false, error: `${field} must be ${max} characters or fewer.` };
    return { ok: true, value };
}

export function parseOffer(input: unknown, field: string): Result<SafeOffer> {
    if (!isRecord(input)) return { ok: false, error: `${field} must be an object.` };

    const company = boundedString(input.company, LIMITS.text, `${field}.company`, { required: true });
    if (!company.ok) return company;
    const role = boundedString(input.role, LIMITS.text, `${field}.role`);
    if (!role.ok) return role;
    const location = boundedString(input.location, LIMITS.text, `${field}.location`);
    if (!location.ok) return location;
    const type = boundedString(input.type, LIMITS.text, `${field}.type`);
    if (!type.ok) return type;

    const ctc = input.ctc;
    if (typeof ctc !== 'number' || !Number.isFinite(ctc) || ctc < 0 || ctc > 500) {
        return { ok: false, error: `${field}.ctc must be a number of lakhs per annum between 0 and 500.` };
    }

    return {
        ok: true,
        value: {
            company: company.value,
            role: role.value,
            ctc,
            location: location.value,
            type: type.value,
            hasBonus: input.hasBonus === true,
        },
    };
}

export function parseChatRequest(body: unknown): Result<ChatRequest> {
    if (!isRecord(body)) return { ok: false, error: 'Request body must be an object.' };

    const message = boundedString(body.message, LIMITS.message, 'message', { required: true });
    if (!message.ok) return message;

    const history: ChatTurn[] = [];
    if (body.conversationHistory !== undefined) {
        if (!Array.isArray(body.conversationHistory)) return { ok: false, error: 'conversationHistory must be a list.' };
        if (body.conversationHistory.length > LIMITS.historyItems) {
            return { ok: false, error: `conversationHistory can hold at most ${LIMITS.historyItems} messages.` };
        }
        for (const item of body.conversationHistory) {
            if (!isRecord(item) || (item.role !== 'user' && item.role !== 'assistant')) {
                return { ok: false, error: 'Each history item needs a role of "user" or "assistant".' };
            }
            const content = boundedString(item.content, LIMITS.historyContent, 'history content', { required: true });
            if (!content.ok) return content;
            history.push({ role: item.role, content: content.value });
        }
    }

    let resumeText: string | undefined;
    const offers: SafeOffer[] = [];
    if (body.context !== undefined) {
        if (!isRecord(body.context)) return { ok: false, error: 'context must be an object.' };
        const resume = boundedString(body.context.resumeText, LIMITS.resumeText, 'resumeText');
        if (!resume.ok) return resume;
        resumeText = resume.value || undefined;

        if (body.context.offers !== undefined) {
            if (!Array.isArray(body.context.offers)) return { ok: false, error: 'offers must be a list.' };
            if (body.context.offers.length > LIMITS.offers) {
                return { ok: false, error: `At most ${LIMITS.offers} offers can be included.` };
            }
            for (const [index, item] of body.context.offers.entries()) {
                const offer = parseOffer(item, `offers[${index}]`);
                if (!offer.ok) return offer;
                offers.push(offer.value);
            }
        }
    }

    return { ok: true, value: { message: message.value, history, resumeText, offers } };
}

const DEFAULT_PREFERENCES = { salaryWeight: 0.3, learningWeight: 0.35, wlbWeight: 0.2, brandWeight: 0.15 };

export function parseCompareRequest(body: unknown): Result<CompareRequest> {
    if (!isRecord(body)) return { ok: false, error: 'Request body must be an object.' };

    const offer1 = parseOffer(body.offer1, 'offer1');
    if (!offer1.ok) return offer1;
    const offer2 = parseOffer(body.offer2, 'offer2');
    if (!offer2.ok) return offer2;

    const preferences = { ...DEFAULT_PREFERENCES };
    if (body.userPreferences !== undefined) {
        if (!isRecord(body.userPreferences)) return { ok: false, error: 'userPreferences must be an object.' };
        const keys = Object.keys(DEFAULT_PREFERENCES) as (keyof typeof DEFAULT_PREFERENCES)[];
        for (const key of keys) {
            const weight = body.userPreferences[key];
            if (weight === undefined) continue;
            if (typeof weight !== 'number' || !Number.isFinite(weight) || weight < 0 || weight > 1) {
                return { ok: false, error: `userPreferences.${key} must be a number between 0 and 1.` };
            }
            preferences[key] = weight;
        }
    }

    return { ok: true, value: { offer1: offer1.value, offer2: offer2.value, preferences } };
}

export function parseAnalyzeRequest(body: unknown): Result<{ resumeText: string; targetRole?: string; targetCompany?: string }> {
    if (!isRecord(body)) return { ok: false, error: 'Request body must be an object.' };

    const resumeText = boundedString(body.resumeText, LIMITS.resumeText, 'resumeText', { required: true });
    if (!resumeText.ok) return resumeText;
    const targetRole = boundedString(body.targetRole, LIMITS.text, 'targetRole');
    if (!targetRole.ok) return targetRole;
    const targetCompany = boundedString(body.targetCompany, LIMITS.text, 'targetCompany');
    if (!targetCompany.ok) return targetCompany;

    return {
        ok: true,
        value: {
            resumeText: resumeText.value,
            targetRole: targetRole.value || undefined,
            targetCompany: targetCompany.value || undefined,
        },
    };
}

/** Formats an LPA figure for prompts, e.g. 18.5 -> "18.5 LPA". */
export function formatLpa(value: number): string {
    return `${Number.isInteger(value) ? value : value.toFixed(2)} LPA`;
}
