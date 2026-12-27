import { ExternalLink, ShieldCheck } from 'lucide-react';
import { getBoardReport, getVerifiedPostings, getVerifiedSnapshotDate } from '@/lib/verified-postings';
import { safeHttpUrl } from '@/lib/url';

function formatDate(iso: string | null | undefined): string {
    if (!iso) return 'unknown date';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? 'unknown date' : d.toISOString().slice(0, 10);
}

/** Internship openings that were checked against the company's job board on the last verification run. */
export function VerifiedPostings({ companyId, companyName }: { companyId: string; companyName: string }) {
    const postings = getVerifiedPostings(companyId);
    const board = getBoardReport(companyId);
    const checked = formatDate(getVerifiedSnapshotDate());

    return (
        <section className="bg-card border border-green-200 dark:border-green-900 rounded-xl p-6 mb-8" aria-labelledby="verified-postings-heading">
            <h3 id="verified-postings-heading" className="text-lg font-semibold text-foreground mb-1 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-green-600" />
                Verified internship openings
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
                Checked against {companyName}&apos;s job board on {checked}. Each link was confirmed to open on that day.
            </p>

            {postings.length > 0 ? (
                <ul className="divide-y divide-border">
                    {postings.map((p) => {
                        const href = safeHttpUrl(p.applyUrl);
                        return (
                            <li key={p.externalId} className="py-3 flex flex-col md:flex-row md:items-center justify-between gap-2">
                                <div>
                                    <p className="font-medium text-foreground">{p.title}</p>
                                    <p className="text-sm text-muted-foreground">
                                        {p.location} · posted {formatDate(p.postedAt)} · verified {formatDate(p.verifiedAt)}
                                    </p>
                                </div>
                                {href && (
                                    <a
                                        href={href}
                                        target="_blank"
                                        rel="noopener noreferrer nofollow"
                                        className="inline-flex items-center gap-1 text-sm font-semibold text-green-700 dark:text-green-400 hover:underline"
                                    >
                                        Apply on {companyName} <ExternalLink className="w-4 h-4" />
                                    </a>
                                )}
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <p className="text-sm text-muted-foreground">
                    {board?.status === 'name-mismatch' || board?.status === 'unconfirmed' || !board
                        ? 'We have not verified an official job board for this company yet, so no openings are listed here.'
                        : board.status === 'unreachable'
                            ? 'The job board could not be checked on the last run. Openings are hidden until it can be verified.'
                            : 'No verified internship openings in India on the last check.'}
                </p>
            )}
        </section>
    );
}
