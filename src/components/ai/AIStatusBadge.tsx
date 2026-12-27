// AI status badge. Reads configuration from /api/ai/status, which never calls the model.

'use client';

import { Sparkles, AlertCircle } from 'lucide-react';
import { useAIStatus } from '@/hooks/use-ai-status';

const SETUP_GUIDE_URL = 'https://github.com/gagankishoreint-glitch/Off-Radar/blob/main/docs/FIREBASE_SETUP.md';

interface AIStatusBadgeProps {
    className?: string;
    showDetails?: boolean;
}

export default function AIStatusBadge({ className = '', showDetails = false }: AIStatusBadgeProps) {
    const { configured, checking } = useAIStatus();

    if (checking) {
        return (
            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 ${className}`}>
                <div className="w-2 h-2 rounded-full bg-white/40 animate-pulse" />
                <span className="text-xs text-white/60">Checking AI...</span>
            </div>
        );
    }

    if (configured) {
        return (
            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-500/30 ${className}`}>
                <Sparkles className="w-3 h-3 text-blue-400" />
                <span className="text-xs font-medium text-blue-300">AI Powered</span>
                {showDetails && <span className="text-xs text-blue-400/60 ml-1">by Gemini</span>}
            </div>
        );
    }

    return (
        <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/20 border border-orange-500/30 ${className}`}>
            <AlertCircle className="w-3 h-3 text-orange-400" />
            <span className="text-xs font-medium text-orange-300">AI Not Configured</span>
            {showDetails && (
                <a
                    href={SETUP_GUIDE_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-orange-400/80 underline ml-1 hover:text-orange-300"
                >
                    Setup Guide
                </a>
            )}
        </div>
    );
}
