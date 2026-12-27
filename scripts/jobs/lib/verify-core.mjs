// Publishing rules for verified postings. Network access is passed in, so the rules can be tested offline.
import { NORMALIZERS, filterPostings, isAllowedApplyUrl, isInternship } from './normalize.mjs';
import { normalizeName } from '../../data/lib/names.mjs';

export const BOARD_URLS = {
    greenhouse: (token) => `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs?content=false`,
    greenhouseBoard: (token) => `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}`,
    lever: (token) => `https://api.lever.co/v0/postings/${encodeURIComponent(token)}?mode=json`,
    ashby: (token) => `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(token)}?includeCompensation=false`,
};

// Legal and regional suffixes that do not change which company a name refers to.
const LEGAL_SUFFIXES = new Set(['inc', 'incorporated', 'ltd', 'limited', 'llc', 'pvt', 'private', 'corp', 'corporation', 'co', 'company', 'india', 'plc']);

/**
 * True only when the board name and our company name refer to the same company.
 * Exact match after removing legal suffixes. A longer name ("Stripe Labs") is a different company.
 */
export function namesMatch(boardName, companyName) {
    const core = (value) => normalizeName(value ?? '').split(' ').filter((w) => w && !LEGAL_SUFFIXES.has(w)).join(' ');
    const a = core(boardName);
    const b = core(companyName);
    return a !== '' && a === b;
}

/** Checks that an apply link is https on an allowed job-board host and returns 200. */
export async function confirmApplyLink(url, fetchImpl) {
    if (!isAllowedApplyUrl(url)) return { ok: false, reason: 'host not allowed' };
    try {
        const res = await fetchImpl(url, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(15_000) });
        await res.body?.cancel();
        return res.status === 200 ? { ok: true } : { ok: false, reason: `HTTP ${res.status}` };
    } catch (error) {
        return { ok: false, reason: error?.cause?.code || error?.message || 'request failed' };
    }
}

async function getJson(fetchImpl, url) {
    const res = await fetchImpl(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
}

/**
 * Verifies every configured board and returns the snapshot to publish.
 * Only postings that pass every check are included; a failed board publishes nothing.
 */
export async function buildSnapshot({ boards, companies, fetchImpl, now = new Date(), maxLinkChecks = 60 }) {
    const checkedAt = now.toISOString();
    const nameById = new Map(companies.map((c) => [c.id, c.name]));
    const reports = [];
    const published = {};

    for (const board of boards) {
        const report = { companyId: board.companyId, ats: board.ats, token: board.token, status: '', fetched: 0, internships: 0, verified: 0, checkedAt };
        reports.push(report);
        const companyName = nameById.get(board.companyId);
        if (!companyName) {
            report.status = 'unknown-company';
            continue;
        }
        try {
            if (board.ats === 'greenhouse') {
                const info = await getJson(fetchImpl, BOARD_URLS.greenhouseBoard(board.token));
                report.boardName = info.name ?? null;
                if (!namesMatch(info.name, companyName)) {
                    report.status = 'name-mismatch';
                    continue;
                }
            } else if (!board.confirmed) {
                // Lever and Ashby do not return a company name, so a human must confirm the board.
                report.status = 'unconfirmed';
                continue;
            }

            const body = await getJson(fetchImpl, BOARD_URLS[board.ats](board.token));
            const all = NORMALIZERS[board.ats](body);
            report.fetched = all.length;
            const candidates = filterPostings(all);
            report.internships = all.filter((p) => isInternship(p.title)).length;
            // Apply links must still resolve today. Keep the check count bounded.
            const verified = [];
            const seen = new Set();
            for (const posting of candidates.slice(0, maxLinkChecks)) {
                if (seen.has(posting.applyUrl)) continue;
                seen.add(posting.applyUrl);
                const link = await confirmApplyLink(posting.applyUrl, fetchImpl);
                if (link.ok) verified.push({ ...posting, ats: board.ats, verifiedAt: checkedAt });
            }
            report.verified = verified.length;
            report.status = verified.length ? 'published' : 'no-openings';
            if (verified.length) published[board.companyId] = verified;
        } catch (error) {
            report.status = 'unreachable';
            report.error = error?.cause?.code || error?.message || 'request failed';
        }
    }

    return { generatedAt: checkedAt, companies: published, boards: reports };
}
