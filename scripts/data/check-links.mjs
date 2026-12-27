#!/usr/bin/env node
// Live check of careers links. Needs internet access, so it does not run in offline CI.
//   node scripts/data/check-links.mjs            report only (exit 0)
//   node scripts/data/check-links.mjs --strict   exit 1 when any link is broken or unreachable
// Writes scripts/data/out/link-check.json. build.mjs picks that file up for docs/DATA_REPORT.md.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib/load-ts.mjs';
import { classifyOutcome } from './lib/classify.mjs';

const CONCURRENCY = 6;
const TIMEOUT_MS = 15_000;
const USER_AGENT = 'Off-Radar-link-check/1.0 (+https://github.com/gagankishoreint-glitch/Off-Radar)';
const strict = process.argv.includes('--strict');

async function probe(url, method) {
    const response = await fetch(url, {
        method,
        redirect: 'follow',
        headers: { 'user-agent': USER_AGENT, accept: 'text/html,*/*;q=0.8' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // Drain the body so the connection is released.
    if (method === 'GET') await response.body?.cancel();
    return { status: response.status, finalUrl: response.url };
}

export async function checkUrl(url) {
    let outcome;
    try {
        outcome = await probe(url, 'HEAD');
        // Many servers reject HEAD. Retry with GET before judging the link.
        if ([403, 405, 501].includes(outcome.status) || outcome.status >= 500) {
            outcome = await probe(url, 'GET');
        }
    } catch {
        try {
            outcome = await probe(url, 'GET');
        } catch (second) {
            return { url, ...classifyOutcome({ error: String(second.cause?.code || second.message), requestedUrl: url }) };
        }
    }
    return { url, status: outcome.status, finalUrl: outcome.finalUrl, ...classifyOutcome({ ...outcome, requestedUrl: url }) };
}

async function mapLimit(items, limit, fn) {
    const results = new Array(items.length);
    let next = 0;
    const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
        while (next < items.length) {
            const index = next++;
            results[index] = await fn(items[index]);
        }
    });
    await Promise.all(workers);
    return results;
}

async function main() {
    const enrichment = JSON.parse(readFileSync(path.join(ROOT, 'src/data/generated/company-enrichment.json'), 'utf8'));
    const byUrl = new Map();
    for (const [id, entry] of Object.entries(enrichment.companies)) {
        if (!entry.careersUrl) continue;
        if (!byUrl.has(entry.careersUrl)) byUrl.set(entry.careersUrl, []);
        byUrl.get(entry.careersUrl).push(id);
    }
    const urls = [...byUrl.keys()];
    console.log(`[links] checking ${urls.length} unique URLs for ${[...byUrl.values()].flat().length} companies`);

    const results = await mapLimit(urls, CONCURRENCY, async (url) => {
        const result = await checkUrl(url);
        console.log(`[links] ${result.category.padEnd(12)} ${url}`);
        return { ...result, companyIds: byUrl.get(url) };
    });

    const counts = {};
    for (const r of results) counts[r.category] = (counts[r.category] ?? 0) + 1;

    const outDir = path.join(ROOT, 'scripts/data/out');
    mkdirSync(outDir, { recursive: true });
    const report = { checkedAt: new Date().toISOString(), counts, results };
    writeFileSync(path.join(outDir, 'link-check.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(`[links] summary: ${JSON.stringify(counts)}`);
    console.log('[links] wrote scripts/data/out/link-check.json');

    const bad = (counts.broken ?? 0) + (counts.unreachable ?? 0) + (counts['server-error'] ?? 0);
    if (strict && bad > 0) process.exit(1);
}

// Run only when executed directly, so tests can import checkUrl.
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('check-links.mjs')) {
    main().catch((error) => {
        console.error(`[links] failed: ${error.message}`);
        process.exit(1);
    });
}
