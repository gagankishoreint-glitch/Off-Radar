// Parser for 0xku/leetcode-compensation (MIT) data/final_data.json.
// Records come from LLM-parsed forum posts, so every field is validated and implausible values are dropped.
// Salary fields are in lakhs per annum (LPA); the dashboard and the sample median (~41 LPA) agree with that.
import { normalizeName } from '../lib/names.mjs';

const GENERIC_COMPANIES = new Set(['startup', 'startups', 'mnc', 'n a', 'na', 'unknown', 'other', 'others', 'company']);
const MIN_LPA = 0.5;
const MAX_LPA = 500;

// The dataset has no currency field. Records are INR only when the location is an Indian city or country.
// Remote, Onsite, and Bangkok records have no reliable currency, so they are dropped.
// Matching is on the normalized (trimmed, lower-case) location string.
const INDIA_LOCATIONS = new Set([
    'bengaluru', 'bangalore', 'hyderabad', 'gurugram', 'gurgoan', 'pune', 'noida', 'chennai',
    'mumbai', 'navi mumbai', 'kolkata', 'delhi', 'new delhi', 'lucknow', 'raipur', 'india',
    'pan india', 'chennai, india', 'hyderabad (open to bangalore)', 'bangalore (5 days wfo)',
]);

export const parser = {
    id: 'leetcode-compensation',

    parse(buffer, source) {
        let raw;
        try {
            raw = JSON.parse(buffer.toString('utf8'));
        } catch (error) {
            throw new Error(`[${source.id}] invalid JSON: ${error.message}`);
        }
        if (!Array.isArray(raw)) throw new Error(`[${source.id}] expected a JSON array of records`);

        const dropped = {};
        const drop = (reason) => {
            dropped[reason] = (dropped[reason] ?? 0) + 1;
        };
        const seen = new Set();
        const records = [];

        for (const row of raw) {
            if (!row || typeof row !== 'object') { drop('not an object'); continue; }
            if (row.id === undefined || row.id === null) { drop('missing id'); continue; }
            if (seen.has(row.id)) { drop('duplicate id'); continue; }
            seen.add(row.id);

            const company = typeof row.company === 'string' ? row.company.trim() : '';
            const key = normalizeName(company);
            if (!company) { drop('missing company'); continue; }
            if (GENERIC_COMPANIES.has(key)) { drop('generic company name'); continue; }

            const location = typeof row.location === 'string' ? row.location.trim() : '';
            if (!location) { drop('blank location'); continue; }
            if (!INDIA_LOCATIONS.has(location.toLowerCase())) { drop('non-India location'); continue; }

            const date = new Date(row.date);
            if (Number.isNaN(date.getTime())) { drop('invalid date'); continue; }

            const total = row.total;
            const base = row.base;
            if (typeof total !== 'number' || !Number.isFinite(total)) { drop('missing total'); continue; }
            if (total < MIN_LPA || total > MAX_LPA) { drop('total out of range'); continue; }
            if (base !== null && base !== undefined && (typeof base !== 'number' || base < MIN_LPA || base > MAX_LPA)) {
                drop('base out of range');
                continue;
            }
            // Total compensation should not be clearly below base salary. Such rows are usually parse errors.
            if (typeof base === 'number' && total < base * 0.9) { drop('total below base'); continue; }

            const yoe = typeof row.yoe === 'number' && row.yoe >= 0 && row.yoe <= 40 ? row.yoe : null;
            // "N/A" is the upstream placeholder for an unknown role. Without a role the row cannot be compared, so drop it.
            const role = typeof row.role === 'string' ? row.role.trim() : '';
            if (!role || role === 'N/A') { drop('missing role'); continue; }

            records.push({
                sourceId: source.id,
                date: date.toISOString().slice(0, 10),
                company,
                companyKey: key,
                role,
                yoe,
                baseLpa: typeof base === 'number' ? base : null,
                totalLpa: total,
            });
        }

        const droppedTotal = Object.values(dropped).reduce((a, b) => a + b, 0);
        return {
            records,
            report: { input: raw.length, kept: records.length, dropped: droppedTotal, droppedByReason: dropped },
        };
    },
};
