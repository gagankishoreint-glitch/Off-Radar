#!/usr/bin/env node
// Data pipeline entry point.
//   node scripts/data/build.mjs            fetch pinned sources from GitHub, verify, and rebuild outputs
//   node scripts/data/build.mjs --offline  rebuild from the local cache only (no network)
//
// Outputs (committed):
//   src/data/generated/company-enrichment.json  read by the app
//   docs/DATA_REPORT.md                         matching, link audit and drift report
// Git-ignored working files live in scripts/data/.cache and scripts/data/out.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { ROOT, importTs } from './lib/load-ts.mjs';
import { assertAllowedLicense } from './lib/license.mjs';
import { fetchPinnedBlob, gitBlobSha, sha256 } from './lib/github.mjs';
import { buildAliasIndex, groupByCompany, salaryDrift, summarizeCompany } from './lib/aggregate.mjs';
import { deriveBrand } from './lib/brand.mjs';
import { auditLinks } from './lib/link-audit.mjs';
import { parsers } from './parsers/index.mjs';

const args = new Set(process.argv.slice(2));
const offline = args.has('--offline');
const cacheRaw = path.join(ROOT, 'scripts/data/.cache/raw');
const outJson = path.join(ROOT, 'src/data/generated/company-enrichment.json');
const outReport = path.join(ROOT, 'docs/DATA_REPORT.md');

const readJson = (rel) => JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));

async function loadSourceBytes(source) {
    mkdirSync(cacheRaw, { recursive: true });
    const cached = path.join(cacheRaw, `${source.blobSha}.bin`);
    if (existsSync(cached)) {
        const buffer = readFileSync(cached);
        if (buffer.length === source.size && gitBlobSha(buffer) === source.blobSha) return { buffer, from: 'cache' };
        // A corrupt cache entry is ignored and re-fetched.
    }
    if (offline) throw new Error(`[${source.id}] no valid cache entry and --offline was set`);
    const buffer = await fetchPinnedBlob(source, process.env.GITHUB_TOKEN);
    writeFileSync(cached, buffer);
    return { buffer, from: 'github' };
}

async function main() {
    const registry = readJson('scripts/data/sources.json');
    const aliasConfig = readJson('scripts/data/company-aliases.json');
    const { COMPANIES } = await importTs('src/lib/company-data.ts');
    const url = await importTs('src/lib/url.ts');

    const aliasIndex = buildAliasIndex(aliasConfig, COMPANIES.map((c) => c.id));

    const sourceManifest = [];
    const allRecords = [];
    const parseReports = [];

    for (const source of registry.sources.filter((s) => s.enabled)) {
        assertAllowedLicense(source);
        const parser = parsers[source.parser];
        if (!parser) throw new Error(`[${source.id}] no parser registered for "${source.parser}"`);

        const { buffer, from } = await loadSourceBytes(source);
        const { records, report } = parser.parse(buffer, source);
        allRecords.push(...records);
        parseReports.push({ id: source.id, from, ...report });
        sourceManifest.push({
            id: source.id,
            name: source.name,
            homepage: source.homepage,
            license: source.license,
            copyright: source.copyright,
            repo: source.repo,
            commit: source.commit,
            commitDate: source.commitDate,
            blobSha: source.blobSha,
            sha256: sha256(buffer),
        });
    }

    // Matching and community pay
    const groups = groupByCompany(allRecords, aliasIndex);
    const sourceMeta = registry.sources.find((s) => s.enabled);
    const communityById = new Map();
    for (const [id, records] of groups) {
        const summary = summarizeCompany(records, { sourceMeta });
        if (summary) communityById.set(id, summary);
    }
    const matchedRecordKeys = new Set(allRecords.filter((r) => aliasIndex.has(r.companyKey)).map((r) => r.companyKey));
    const unmatched = new Map();
    for (const r of allRecords) {
        if (aliasIndex.has(r.companyKey)) continue;
        unmatched.set(r.companyKey, (unmatched.get(r.companyKey) ?? 0) + 1);
    }
    const unmatchedTop = [...unmatched.entries()]
        .filter(([, n]) => n >= 10)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 20)
        .map(([name, count]) => ({ name, count }));

    // Links and brand
    const audit = auditLinks(COMPANIES, url);
    const normalizedById = new Map(audit.findings.map((f) => [f.id, f.normalized]));
    const overrides = aliasConfig.brandDomainOverrides;

    const companies = {};
    const brandGaps = [];
    const drift = [];
    for (const company of COMPANIES) {
        const entry = {};
        const careersUrl = normalizedById.get(company.id);
        if (careersUrl) entry.careersUrl = careersUrl;

        const brand = deriveBrand(company.id, company.careersUrl, overrides, url);
        if (brand) entry.brand = brand;
        else brandGaps.push(company.id);

        const pay = communityById.get(company.id);
        if (pay) {
            entry.communityPay = pay;
            const d = salaryDrift(company.id, company.salary, pay);
            if (d) drift.push(d);
        }
        if (Object.keys(entry).length) companies[company.id] = entry;
    }

    const generatedAt = new Date().toISOString();
    const enrichment = {
        schemaVersion: 1,
        generatedAt,
        sources: sourceManifest,
        companies,
    };

    const liveCheckPath = path.join(ROOT, 'scripts/data/out/link-check.json');
    const liveCheck = existsSync(liveCheckPath) ? JSON.parse(readFileSync(liveCheckPath, 'utf8')) : null;

    const report = renderReport({
        liveCheck,
        generatedAt,
        registry,
        parseReports,
        matched: { companies: communityById.size, records: allRecords.filter((r) => aliasIndex.has(r.companyKey)).length, totalRecords: allRecords.length, matchedNames: matchedRecordKeys.size },
        unmatchedTop,
        audit,
        brandGaps,
        drift,
        COMPANIES,
    });

    mkdirSync(path.dirname(outJson), { recursive: true });
    writeFileSync(outJson, JSON.stringify(enrichment, null, 2) + '\n');
    writeFileSync(outReport, report);

    console.log(`[data] wrote ${path.relative(ROOT, outJson)} (${Object.keys(companies).length} companies)`);
    console.log(`[data] wrote ${path.relative(ROOT, outReport)}`);
    console.log(`[data] community pay published for ${communityById.size} companies; link audit: ${JSON.stringify(audit.summary)}`);
}

function renderReport({ liveCheck, generatedAt, registry, parseReports, matched, unmatchedTop, audit, brandGaps, drift, COMPANIES }) {
    const lines = [];
    const push = (...xs) => lines.push(...xs);
    push('# Data sources and pipeline report', '', `_Generated by \`scripts/data/build.mjs\` on ${generatedAt.slice(0, 10)}. Do not edit by hand._`, '');

    push('## Sources', '', '| Source | Repository | License | Commit | Records kept |', '| --- | --- | --- | --- | --- |');
    for (const s of registry.sources) {
        const pr = parseReports.find((p) => p.id === s.id);
        push(`| ${s.name} | [${s.repo}](${s.homepage}) | ${s.license} | \`${s.commit.slice(0, 7)}\` (${s.commitDate}) | ${pr ? `${pr.kept} of ${pr.input}` : '-'} |`);
    }
    push('');

    push('## Parsing', '');
    for (const p of parseReports) {
        push(`- **${p.id}** (cache: ${p.from}): ${p.input} input rows, ${p.kept} kept, ${p.dropped} dropped.`);
        for (const [reason, count] of Object.entries(p.droppedByReason)) push(`  - ${reason}: ${count}`);
    }
    push('');

    push('## Matching to our companies', '');
    push(`- Records matched to our companies: ${matched.records} of ${matched.totalRecords}`);
    push(`- Companies with published community pay (sample of at least 5): ${matched.companies} of ${COMPANIES.length}`);
    push('');
    push('### Frequent unmatched source names (candidates for company-aliases.json)', '');
    if (unmatchedTop.length === 0) push('None above the threshold of 10 records.');
    else {
        push('| Source name | Records |', '| --- | --- |');
        for (const u of unmatchedTop) push(`| ${u.name} | ${u.count} |`);
    }
    push('');

    push('## Careers link audit', '');
    push(`Total ${audit.summary.total}: ${audit.summary.ok} ok, ${audit.summary.fixed} fixed by normalization, ${audit.summary.invalid} invalid, ${audit.summary.missing} missing. ${audit.summary.sharedHost} use a shared ATS host. ${audit.summary.duplicateUrls} URLs are shared by more than one company entry.`);
    push('');
    const fixed = audit.findings.filter((f) => f.status === 'fixed');
    if (fixed.length) {
        push('| Company id | Original | Normalized | Changes |', '| --- | --- | --- | --- |');
        for (const f of fixed) push(`| ${f.id} | ${f.original} | ${f.normalized} | ${f.changes.join('; ')} |`);
        push('');
    }
    if (audit.duplicates.length) {
        push('Shared URLs (intentional where one employer runs several entries, such as Bosch or L&T by major):', '');
        for (const d of audit.duplicates) push(`- ${d.url}: ${d.ids.join(', ')}`);
        push('');
    }
    if (liveCheck) {
        push(`### Live check (${liveCheck.checkedAt.slice(0, 10)})`, '');
        push(`Counts: ${Object.entries(liveCheck.counts).map(([k, v]) => `${k} ${v}`).join(', ')}.`, '');
        const issues = liveCheck.results.filter((r) => r.category !== 'ok');
        if (issues.length) {
            push('| Category | URL | Companies | Detail |', '| --- | --- | --- | --- |');
            for (const r of issues) push(`| ${r.category} | ${r.url} | ${r.companyIds.join(', ')} | ${r.detail} |`);
            push('');
        }
    } else {
        push('Live reachability has not been checked. Run `npm run data:check-links` on a machine with internet access, then rebuild.', '');
    }

    push('## Brand domains', '');
    push(`Companies without a derivable brand domain (need an entry in brandDomainOverrides): ${brandGaps.length ? brandGaps.join(', ') : 'none'}`);
    push('');

    push('## Salary drift (report only, not applied)', '');
    push('Community median compared with our hand-written range. Flagged when the median is below 0.5x our minimum or above 1.5x our maximum.', '');
    if (drift.length === 0) push('No companies with published community pay.');
    else {
        push('| Company | Our range (LPA) | Community median (LPA) | Sample | Flag |', '| --- | --- | --- | --- | --- |');
        for (const d of drift) push(`| ${d.companyId} | ${d.ourRangeLpa[0]}-${d.ourRangeLpa[1]} | ${d.communityMedianLpa} | ${d.sampleSize} | ${d.flagged ? 'review' : 'ok'} |`);
    }
    push('');

    push('## Considered and rejected', '');
    for (const r of registry.consideredAndRejected ?? []) push(`- **${r.repo}**: ${r.reason}`);
    push('');
    return lines.join('\n');
}

main().catch((error) => {
    console.error(`[data] failed: ${error.message}`);
    process.exit(1);
});
