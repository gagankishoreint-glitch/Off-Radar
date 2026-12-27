import { NextRequest, NextResponse } from 'next/server';
import { geminiClient } from '@/lib/ai/gemini-client';
import { guardAIRequest } from '@/lib/server/ai-guard';
import { jsonError, readJsonBody, serverError } from '@/lib/server/http';
import { parseCompareRequest } from '@/lib/ai/validation';

export async function POST(request: NextRequest) {
    const guard = await guardAIRequest(request);
    if (!guard.ok) return guard.response;

    const body = await readJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = parseCompareRequest(body.body);
    if (!parsed.ok) return jsonError(400, parsed.error);
    const { offer1, offer2, preferences } = parsed.value;

    try {
        const comparison = await geminiClient.compareOffers(offer1, offer2, preferences);
        return NextResponse.json({ success: true, comparison, timestamp: new Date().toISOString() });
    } catch (error) {
        return serverError('AI Offer Comparison', error);
    }
}
