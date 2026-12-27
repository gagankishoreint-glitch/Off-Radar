import { NextResponse } from 'next/server';
import { geminiClient } from '@/lib/ai/gemini-client';

// Cheap status check: reads configuration only and never calls the model.
export function GET() {
    return NextResponse.json({ configured: geminiClient.configured });
}
