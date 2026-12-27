import { iqrBounds, median, percentile, round } from './stats.mjs';
import { normalizeName } from './names.mjs';

// Publish community pay only when there are at least this many distinct, valid records.
export const MIN_SAMPLE = 5;

/**
 * Builds the alias lookup from company-aliases.json and checks every id against the real company list.
 * A typo in an id fails the build instead of silently dropping data.
 */
export function buildAliasIndex(aliasConfig, companyIds) {
    const known = new Set(companyIds);
    const index = new Map();
    for (const [name, ids] of Object.entries(aliasConfig.aliases)) {
        const key = normalizeName(name);
        for (const id of ids) {
            if (!known.has(id)) throw new Error(`company-aliases.json: "${name}" points to unknown company id "${id}"`);
        }
        index.set(key, ids);
    }
    return index;
}

/** Groups records by our company id using exact normalized-name matches. */
export function groupByCompany(records, aliasIndex) {
    const groups = new Map();
    for (const record of records) {
        const ids = aliasIndex.get(record.companyKey);
        if (!ids) continue;
        for (const id of ids) {
            if (!groups.has(id)) groups.set(id, []);
            groups.get(id).push(record);
        }
    }
    return groups;
}

/** Community pay summary for one company. Returns null when the sample is too small. */
export function summarizeCompany(records, { minSample = MIN_SAMPLE, sourceMeta }) {
    // Drop outliers by record (IQR fence on total compensation), so duplicates of a value are handled correctly.
    const bounds = iqrBounds(records.map((r) => r.totalLpa));
    const inliers = bounds
        ? records.filter((r) => r.totalLpa >= bounds.low && r.totalLpa <= bounds.high)
        : records;
    const removed = records.length - inliers.length;
    const totals = inliers.map((r) => r.totalLpa);
    if (inliers.length < minSample) return null;

    const sortedTotals = totals.slice().sort((a, b) => a - b);
    const bases = inliers.map((r) => r.baseLpa).filter((v) => typeof v === 'number');
    const yoes = inliers.map((r) => r.yoe).filter((v) => typeof v === 'number');
    const dates = inliers.map((r) => r.date).sort();

    const byRole = new Map();
    for (const r of inliers) {
        if (!r.role) continue;
        if (!byRole.has(r.role)) byRole.set(r.role, []);
        byRole.get(r.role).push(r.totalLpa);
    }
    const roles = [...byRole.entries()]
        .filter(([, values]) => values.length >= minSample)
        .map(([role, values]) => ({ role, sampleSize: values.length, medianTotalLpa: round(median(values)) }))
        .sort((a, b) => b.sampleSize - a.sampleSize)
        .slice(0, 3);

    return {
        source: sourceMeta.id,
        sourceName: sourceMeta.name,
        sourceUrl: sourceMeta.homepage,
        license: sourceMeta.license,
        copyright: sourceMeta.copyright,
        currency: 'INR',
        unit: 'LPA',
        sampleSize: inliers.length,
        outliersRemoved: removed,
        latestDate: dates[dates.length - 1],
        totalLpa: {
            p25: round(percentile(sortedTotals, 0.25)),
            median: round(percentile(sortedTotals, 0.5)),
            p75: round(percentile(sortedTotals, 0.75)),
        },
        baseLpa: { median: bases.length >= minSample ? round(median(bases)) : null },
        medianYoe: yoes.length >= minSample ? round(median(yoes)) : null,
        roles,
    };
}

/**
 * Compares community medians with our hand-written salary ranges. The output is a report, not a change to the data.
 * Flags medians outside [0.5x min, 1.5x max] of our range.
 */
export function salaryDrift(companyId, ours, communityPay) {
    if (!communityPay || !ours) return null;
    const median = communityPay.totalLpa.median;
    const low = ours.minLPA * 0.5;
    const high = ours.maxLPA * 1.5;
    const flagged = median < low || median > high;
    return {
        companyId,
        ourRangeLpa: [ours.minLPA, ours.maxLPA],
        communityMedianLpa: median,
        sampleSize: communityPay.sampleSize,
        flagged,
    };
}
