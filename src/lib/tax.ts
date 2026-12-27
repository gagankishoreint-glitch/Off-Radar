// Estimated Indian income tax for a salaried employee under the NEW regime.
//
// Figures are for FY 2026-27 (tax year 2026-27 under the Income-tax Act, 2025;
// sections 202 / 156 / 19 correspond to the older 115BAC / 87A / 16(ia)).
// Update the constants below when the slabs change.
//
// Simplifications (documented in the UI and README):
//  - Surcharge marginal relief follows the rule of thumb (tax + surcharge may not rise faster than
//    income above each threshold). Edge cases in the official computation are not modelled.
//  - Employee PF, professional tax and ESOP/RSU tax timing are not modelled.

export const NEW_REGIME_TAX = {
    taxYear: 'FY 2026-27',
    standardDeduction: 75_000,
    rebateThreshold: 1_200_000, // taxable income up to which the 87A-style rebate applies
    rebateMax: 60_000,
    cessRate: 0.04,
    slabs: [
        { upTo: 400_000, rate: 0 },
        { upTo: 800_000, rate: 0.05 },
        { upTo: 1_200_000, rate: 0.1 },
        { upTo: 1_600_000, rate: 0.15 },
        { upTo: 2_000_000, rate: 0.2 },
        { upTo: 2_400_000, rate: 0.25 },
        { upTo: Number.POSITIVE_INFINITY, rate: 0.3 },
    ],
} as const;

export interface TaxBreakdown {
    grossInr: number;
    standardDeductionInr: number;
    taxableInr: number;
    slabTaxInr: number;
    rebateInr: number;
    surchargeInr: number;
    cessInr: number;
    totalTaxInr: number;
    takeHomeInr: number;
    takeHomeMonthlyInr: number;
    effectiveRate: number; // total tax / gross, 0-1
}

/** Tax on taxable income using the progressive slabs (before rebate and cess). */
export function slabTax(taxableInr: number): number {
    let tax = 0;
    let lower = 0;
    for (const slab of NEW_REGIME_TAX.slabs) {
        if (taxableInr <= lower) break;
        const portion = Math.min(taxableInr, slab.upTo) - lower;
        tax += portion * slab.rate;
        lower = slab.upTo;
    }
    return Math.round(tax);
}

/** Surcharge rate on income above Rs 50 lakh (new regime is capped at 25%). */
export function surchargeRate(taxableInr: number): number {
    if (taxableInr > 20_000_000) return 0.25;
    if (taxableInr > 10_000_000) return 0.15;
    if (taxableInr > 5_000_000) return 0.1;
    return 0;
}

// Income thresholds where the surcharge rate steps up.
const SURCHARGE_THRESHOLDS = [5_000_000, 10_000_000, 20_000_000];

/**
 * Surcharge after marginal relief. Crossing a threshold must not cost more than the extra
 * income above it, so the full surcharge is capped at (tax at the threshold + excess income).
 */
export function surchargeWithRelief(taxInr: number, taxableInr: number): number {
    const fullSurcharge = taxInr * surchargeRate(taxableInr);
    const threshold = [...SURCHARGE_THRESHOLDS].reverse().find((t) => taxableInr > t);
    if (threshold === undefined) return fullSurcharge;

    // Tax at the threshold already includes the surcharge that applied up to that point.
    const taxAtThreshold = slabTax(threshold) * (1 + surchargeRate(threshold));
    const cappedTotal = taxAtThreshold + (taxableInr - threshold);
    const reliefSurcharge = Math.max(0, cappedTotal - taxInr);
    return Math.round(Math.min(fullSurcharge, reliefSurcharge));
}

/**
 * Estimates annual take-home pay for a salary paid in India under the new regime.
 * @param grossAnnualInr annual cash salary in rupees (base + bonus)
 */
export function estimateNewRegimeTax(grossAnnualInr: number): TaxBreakdown {
    const gross = Math.max(0, Number.isFinite(grossAnnualInr) ? grossAnnualInr : 0);
    const standardDeduction = Math.min(NEW_REGIME_TAX.standardDeduction, gross);
    const taxable = gross - standardDeduction;

    const slab = slabTax(taxable);

    // Rebate: tax is nil up to the threshold; just above it, marginal relief caps tax
    // at the amount by which income exceeds the threshold.
    const threshold = NEW_REGIME_TAX.rebateThreshold;
    let taxAfterRebate: number;
    let rebate: number;
    if (taxable <= threshold) {
        taxAfterRebate = 0;
        rebate = Math.min(slab, NEW_REGIME_TAX.rebateMax);
    } else {
        taxAfterRebate = Math.min(slab, taxable - threshold);
        rebate = slab - taxAfterRebate;
    }

    const surcharge = surchargeWithRelief(taxAfterRebate, taxable);
    // Cess applies to tax plus surcharge, so it can make take-home dip slightly where a rebate or relief applies.
    const cess = Math.round((taxAfterRebate + surcharge) * NEW_REGIME_TAX.cessRate);
    const totalTax = taxAfterRebate + surcharge + cess;
    const takeHome = gross - totalTax;

    return {
        grossInr: gross,
        standardDeductionInr: standardDeduction,
        taxableInr: taxable,
        slabTaxInr: slab,
        rebateInr: rebate,
        surchargeInr: surcharge,
        cessInr: cess,
        totalTaxInr: totalTax,
        takeHomeInr: takeHome,
        takeHomeMonthlyInr: takeHome / 12,
        effectiveRate: gross > 0 ? totalTax / gross : 0,
    };
}
