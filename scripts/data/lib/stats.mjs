// Small, dependency-free statistics helpers for salary samples.

/** Linear-interpolated percentile (p in 0..1) of an already sorted numeric array. */
export function percentile(sorted, p) {
    if (sorted.length === 0) return null;
    if (sorted.length === 1) return sorted[0];
    const rank = (sorted.length - 1) * p;
    const lo = Math.floor(rank);
    const hi = Math.ceil(rank);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (rank - lo);
}

export function median(values) {
    return percentile([...values].sort((a, b) => a - b), 0.5);
}

/** Interquartile-range fence [low, high]. Returns null for samples smaller than 4. */
export function iqrBounds(values, k = 3) {
    if (values.length < 4) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const q1 = percentile(sorted, 0.25);
    const q3 = percentile(sorted, 0.75);
    const iqr = q3 - q1;
    return { low: q1 - k * iqr, high: q3 + k * iqr };
}

export function round(value, digits = 1) {
    if (value === null || value === undefined || Number.isNaN(value)) return null;
    const factor = 10 ** digits;
    return Math.round(value * factor) / factor;
}
