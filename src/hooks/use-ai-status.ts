'use client';

import { useEffect, useState } from 'react';

/** Reads server-side AI configuration from /api/ai/status (no model call). */
export function useAIStatus() {
    const [configured, setConfigured] = useState<boolean | null>(null);

    useEffect(() => {
        let active = true;
        fetch('/api/ai/status')
            .then((response) => (response.ok ? response.json() : { configured: false }))
            .then((data: { configured?: boolean }) => {
                if (active) setConfigured(data.configured === true);
            })
            .catch(() => {
                if (active) setConfigured(false);
            });
        return () => {
            active = false;
        };
    }, []);

    return { configured, checking: configured === null };
}
