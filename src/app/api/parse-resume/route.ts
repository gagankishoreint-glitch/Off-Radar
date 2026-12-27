import { NextRequest, NextResponse } from 'next/server';
import { geminiClient } from '@/lib/ai/gemini-client';
import { analyzeResume } from '@/lib/resume-parser';
import { authenticate } from '@/lib/server/auth';
import { clientAddress, rateLimit } from '@/lib/server/rate-limit';
import { jsonError, serverError, tooManyRequests } from '@/lib/server/http';

// Free text extraction (DOCX) stays open to guests. The optional AI enhancement costs
// money, so it requires sign-in.

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_EXTRACTED_CHARS = 50_000;
const MAX_KEYWORDS = 50;
const MAX_KEYWORD_LENGTH = 60;
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

interface MammothModule {
    extractRawText(input: { buffer: Buffer }): Promise<{ value: string }>;
}

export async function POST(request: NextRequest) {
    const limit = rateLimit(`parse:${clientAddress(request)}`, 30, 60_000);
    if (!limit.allowed) return tooManyRequests(limit.retryAfterSeconds);

    let formData: FormData;
    try {
        formData = await request.formData();
    } catch {
        return jsonError(400, 'Upload a file as multipart form data.');
    }

    const file = formData.get('file');
    if (!(file instanceof File)) return jsonError(400, 'No file uploaded.');
    if (file.size > MAX_UPLOAD_BYTES) return jsonError(413, 'File is larger than 5 MB.');
    if (file.type !== DOCX_MIME && !file.name.toLowerCase().endsWith('.docx')) {
        return jsonError(400, 'Unsupported file format. PDFs are parsed in the browser.');
    }

    const useAI = formData.get('useAI') === 'true';
    if (useAI) {
        const auth = await authenticate(request);
        if (!auth.ok) return jsonError(auth.status, auth.error);
    }

    const rawKeywords = formData.get('requiredKeywords');
    const keywords = typeof rawKeywords === 'string'
        ? rawKeywords.split(',').map((k) => k.trim()).filter(Boolean).slice(0, MAX_KEYWORDS)
            .filter((k) => k.length <= MAX_KEYWORD_LENGTH)
        : [];
    const rawCompany = formData.get('targetCompany');
    const targetCompany = typeof rawCompany === 'string' ? rawCompany.slice(0, 100) : '';

    try {
        const mammoth = (await import('mammoth')) as unknown as MammothModule;
        const buffer = Buffer.from(await file.arrayBuffer());
        const extracted = await mammoth.extractRawText({ buffer });
        const text = extracted.value.replace(/\s+/g, ' ').trim().slice(0, MAX_EXTRACTED_CHARS);

        const basicAnalysis = analyzeResume(text, targetCompany, keywords);

        let aiAnalysis: unknown = null;
        if (useAI && geminiClient.configured) {
            try {
                aiAnalysis = await geminiClient.analyzeResume(text);
            } catch (error) {
                // AI is optional: log it and return the basic analysis.
                console.error('[Parse Resume] AI enhancement failed:', error);
            }
        }

        return NextResponse.json({
            text,
            analysis: basicAnalysis,
            aiAnalysis,
            aiAvailable: geminiClient.configured,
        });
    } catch (error) {
        return serverError('Parse Resume', error);
    }
}

