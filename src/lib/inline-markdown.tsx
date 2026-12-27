import { createElement, Fragment, type ReactNode } from 'react';

// Renders **bold** and __italic__ as React elements.
// Text is never parsed as HTML, so stored content such as "<img onerror=...>" is shown literally.

const TOKEN = /(\*\*[^*]+\*\*|__[^_]+__)/g;

export function renderInlineMarkdown(text: string, strongClassName?: string): ReactNode[] {
    return text.split(TOKEN).filter(Boolean).map((part, index) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return createElement('strong', { key: index, className: strongClassName }, part.slice(2, -2));
        }
        if (part.startsWith('__') && part.endsWith('__') && part.length > 4) {
            return createElement('em', { key: index }, part.slice(2, -2));
        }
        return createElement(Fragment, { key: index }, part);
    });
}
