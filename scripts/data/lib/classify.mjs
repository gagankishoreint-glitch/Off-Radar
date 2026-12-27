// Turns an HTTP outcome into a finding the team can act on. Pure function, so it is easy to test.
// 403 and 429 usually mean bot protection, not a dead link, so they get their own category.
export function classifyOutcome({ status, finalUrl, requestedUrl, error }) {
    if (error) return { category: 'unreachable', detail: error };
    if (status === undefined) return { category: 'unreachable', detail: 'no response' };
    if (status >= 200 && status < 300) {
        const moved = finalUrl && normalizeForCompare(finalUrl) !== normalizeForCompare(requestedUrl);
        return moved ? { category: 'redirected', detail: `now ${finalUrl}` } : { category: 'ok', detail: String(status) };
    }
    if (status === 403 || status === 429) return { category: 'blocked', detail: `${status} (bot protection or rate limit likely)` };
    if (status >= 400 && status < 500) return { category: 'broken', detail: String(status) };
    if (status >= 500) return { category: 'server-error', detail: String(status) };
    return { category: 'unexpected', detail: String(status) };
}

function normalizeForCompare(u) {
    try {
        const parsed = new URL(u);
        parsed.hash = '';
        return parsed.toString().replace(/\/$/, '');
    } catch {
        return u;
    }
}
