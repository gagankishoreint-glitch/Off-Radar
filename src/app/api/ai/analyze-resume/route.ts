import { NextRequest, NextResponse } from 'next/server';
import { geminiClient } from '@/lib/ai/gemini-client';
import { guardAIRequest } from '@/lib/server/ai-guard';
import { jsonError, readJsonBody, serverError } from '@/lib/server/http';
import { parseAnalyzeRequest } from '@/lib/ai/validation';

export async function POST(request: NextRequest) {
    const guard = await guardAIRequest(request);
    if (!guard.ok) return guard.response;

    const body = await readJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = parseAnalyzeRequest(body.body);
    if (!parsed.ok) return jsonError(400, parsed.error);
    const { resumeText, targetRole, targetCompany } = parsed.value;

    try {
        const analysis = await geminiClient.analyzeResume(resumeText);

        let recommendations: string | null = null;
        if (targetRole || targetCompany) {
            const prompt = `Given this resume analysis and a target of ${targetRole ?? 'a software role'} at ${targetCompany ?? 'a top tech company'}, give 3 specific, actionable improvements. Respond with concrete changes, not generic advice.

<analysis>
${JSON.stringify(analysis, null, 2)}
</analysis>`;
            recommendations = (await geminiClient.generateText(prompt, { temperature: 0.5 })) || null;
        }

        return NextResponse.json({
            success: true,
            analysis,
            recommendations,
            timestamp: new Date().toISOString(),
        });
    } catch (error) {
        return serverError('AI Resume Analysis', error);
    }
}
