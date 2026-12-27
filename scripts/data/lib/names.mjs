// Name normalization used for matching company names across sources. Matching is exact on the
// normalized form. Fuzzy matching is not used, because it wrongly maps "Google Operations Center" to Google.
export function normalizeName(value) {
    return String(value ?? '')
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}
