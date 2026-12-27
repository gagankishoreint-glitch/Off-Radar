import { ExternalLink, Users } from 'lucide-react';
import type { CommunityPay } from '@/lib/company-enrichment';
import { convertSalary } from '@/lib/currency';
import type { CurrencyCode } from '@/lib/currency';

interface CommunityPayCardProps {
    pay: CommunityPay;
    currency: CurrencyCode;
}

// Source values are in LPA. INR shows LPA; other currencies use the existing converter.
const fmt = (lpa: number, currency: CurrencyCode) =>
    currency === 'INR' ? `${lpa.toFixed(1)} LPA` : convertSalary(lpa, currency);

/** Self-reported pay from a licensed dataset, shown with its sample size, date and limits. */
export function CommunityPayCard({ pay, currency }: CommunityPayCardProps) {
    return (
        <section aria-labelledby="community-pay-heading" className="bg-card border border-border rounded-xl p-6 mb-8">
            <div className="flex items-center gap-2 mb-4">
                <Users className="w-5 h-5 text-muted-foreground" />
                <h2 id="community-pay-heading" className="text-lg font-semibold text-foreground">Community-reported pay</h2>
            </div>

            <div className="grid grid-cols-3 gap-4 mb-4 text-center">
                <div>
                    <div className="text-xs text-muted-foreground mb-1">25th percentile</div>
                    <div className="font-semibold text-foreground">{fmt(pay.totalLpa.p25, currency)}</div>
                </div>
                <div>
                    <div className="text-xs text-muted-foreground mb-1">Median total</div>
                    <div className="text-xl font-bold text-foreground">{fmt(pay.totalLpa.median, currency)}</div>
                </div>
                <div>
                    <div className="text-xs text-muted-foreground mb-1">75th percentile</div>
                    <div className="font-semibold text-foreground">{fmt(pay.totalLpa.p75, currency)}</div>
                </div>
            </div>

            {pay.roles.length > 0 && (
                <ul className="text-sm space-y-1 mb-4">
                    {pay.roles.map((r) => (
                        <li key={r.role} className="flex justify-between text-muted-foreground">
                            <span>{r.role} <span className="text-xs">({r.sampleSize} reports)</span></span>
                            <span className="text-foreground">{fmt(r.medianTotalLpa, currency)}</span>
                        </li>
                    ))}
                </ul>
            )}

            <p className="text-xs text-muted-foreground">
                Based on {pay.sampleSize} self-reported offers, latest {pay.latestDate}. Unverified, and not an official figure.
                Compiled from{' '}
                <a href={pay.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline inline-flex items-center gap-1">
                    {pay.sourceName} <ExternalLink className="w-3 h-3" />
                </a>{' '}
                ({pay.license} license; {pay.copyright}).
            </p>
        </section>
    );
}
