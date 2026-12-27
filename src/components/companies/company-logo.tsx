'use client';

import { useState } from 'react';

interface CompanyLogoProps {
    name: string;
    logoUrl?: string;
    size?: number;
    className?: string;
}

// Deterministic hue from the name, so each company keeps the same colour between visits.
function hueFor(name: string): number {
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
    return hash % 360;
}

function initialsFor(name: string): string {
    const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
    if (words.length === 0) return '?';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
}

/**
 * Company logo with an initials avatar as the fallback. The avatar is also shown when the image fails to load.
 */
export function CompanyLogo({ name, logoUrl, size = 40, className }: CompanyLogoProps) {
    const [failed, setFailed] = useState(false);
    const box = { width: size, height: size };

    if (!logoUrl || failed) {
        return (
            <div
                aria-hidden="true"
                className={`flex items-center justify-center rounded-lg font-semibold text-white shrink-0 ${className ?? ''}`}
                style={{ ...box, backgroundColor: `hsl(${hueFor(name)} 55% 42%)`, fontSize: Math.round(size * 0.38) }}
            >
                {initialsFor(name)}
            </div>
        );
    }

    // Remote logo from the configured provider. next/image is not used because that host is not
    // allowlisted, and the provider already serves a sized image.
    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={logoUrl}
            alt=""
            width={size}
            height={size}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className={`rounded-lg bg-white object-contain shrink-0 ${className ?? ''}`}
            style={box}
        />
    );
}
