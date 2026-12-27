// Whole-term matching for keyword analysis.
// Plain `includes()` matched "git" inside "digital" and `new RegExp(term)` threw on
// terms such as "C++" or "Node.js". Escaping the term and requiring non-alphanumeric
// boundaries on both sides fixes both problems.

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const termPattern = (term: string): RegExp =>
    new RegExp(`(?<![a-z0-9])${escapeRegExp(term.toLowerCase())}(?![a-z0-9])`, 'g');

/** Counts whole-term occurrences of `term` in `text` (case-insensitive). */
export function countTerm(text: string, term: string): number {
    const trimmed = term.trim();
    if (!trimmed) return 0;
    return (text.toLowerCase().match(termPattern(trimmed)) ?? []).length;
}

/** True when `term` appears in `text` as a whole term (case-insensitive). */
export function containsTerm(text: string, term: string): boolean {
    return countTerm(text, term) > 0;
}
