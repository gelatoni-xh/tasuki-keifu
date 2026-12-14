import Link from "@/components/app-link";
import { formatRaceMark, formatRaceResultNotes, formatRankWithNotes } from "@/lib/format";
import { getDictionary, type Locale } from "@/lib/i18n";

export type RaceResultRow = {
  id: string;
  rank: number | null;
  notes: string | null;
  organizationNameSnapshot: string | null;
  mark: string | null;
  person: { slug: string; displayNameJa: string };
  organization: { slug: string; nameJa: string } | null;
};

export function RaceResultsTable({ results, locale }: { results: RaceResultRow[]; locale: Locale }) {
  const dictionary = getDictionary(locale);
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[700px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-[0.05em] text-slate-500">
          <tr>
            {[dictionary.competitions.rank, dictionary.competitions.athlete, dictionary.competitions.organization, dictionary.competitions.mark, dictionary.competitions.notes].map((label) => (
              <th className="px-3.5 py-2.5 font-bold" scope="col" key={label}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {results.map((result) => {
            const rankBadge =
              result.rank === 1
                ? "bg-amber-400/20 text-amber-900 ring-1 ring-amber-500/40"
                : result.rank === 2
                  ? "bg-slate-200 text-slate-800 ring-1 ring-slate-400/40"
                  : result.rank === 3
                    ? "bg-orange-200/70 text-orange-900 ring-1 ring-orange-400/40"
                    : "bg-slate-100 text-slate-700";

            return (
              <tr key={result.id} className="transition hover:bg-slate-50/70">
                <td className="px-3.5 py-3">
                  <span className={`stat-num inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${rankBadge}`}>
                    {formatRankWithNotes(result.rank, result.notes, locale) || dictionary.common.emptyDash}
                  </span>
                </td>
                <td className="px-3.5 py-3">
                  <Link className="font-bold text-[#0c1117] underline-offset-4 hover:underline" data-analytics-event="player_profile_view" data-analytics-link-type="competition_result_player" href={`/${locale}/players/${result.person.slug}`}>
                    {result.person.displayNameJa}
                  </Link>
                </td>
                <td className="px-3.5 py-3 text-slate-600">
                  {result.organization ? <Link className="hover:text-[#0c1117] hover:underline" data-analytics-event="player_to_organization_click" data-analytics-link-type="competition_result_organization" href={`/${locale}/organizations/${result.organization.slug}`}>{result.organization.nameJa}</Link> : result.organizationNameSnapshot ?? dictionary.common.emptyDash}
                </td>
                <td className="stat-num whitespace-nowrap px-3.5 py-3 font-mono text-xs font-bold text-[#0c1117]">
                  {result.mark ? formatRaceMark(result.mark, locale) : dictionary.common.notEntered}
                </td>
                <td className="px-3.5 py-3 text-xs text-slate-500">
                  {formatRaceResultNotes(result.notes, locale, { suppressRepresentativeNotes: true }) || dictionary.common.emptyDash}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
