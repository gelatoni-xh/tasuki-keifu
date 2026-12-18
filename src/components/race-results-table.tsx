import { localizeOrganizationName, localizePersonName } from "@/lib/entity-localization";
import Link from "@/components/app-link";
import { RankBadge } from "@/components/rank-badge";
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
          {results.map((result) => (
            <tr key={result.id} className="transition hover:bg-slate-50/70">
              <td className="px-3.5 py-3">
                <RankBadge
                  rank={result.rank}
                  label={formatRankWithNotes(result.rank, result.notes, locale) || dictionary.common.emptyDash}
                />
              </td>
              <td className="px-3.5 py-3">
                <Link className="font-bold text-[#0c1117] underline-offset-4 hover:underline" data-analytics-event="player_profile_view" data-analytics-link-type="competition_result_player" href={`/${locale}/players/${result.person.slug}`}>
                  {localizePersonName(result.person, locale)}
                </Link>
              </td>
              <td className="px-3.5 py-3 text-slate-600">
                {result.organization ? <Link className="hover:text-[#0c1117] hover:underline" data-analytics-event="player_to_organization_click" data-analytics-link-type="competition_result_organization" href={`/${locale}/organizations/${result.organization.slug}`}>{localizeOrganizationName(result.organization, locale)}</Link> : result.organizationNameSnapshot ? localizeOrganizationName({ nameJa: result.organizationNameSnapshot }, locale) : dictionary.common.emptyDash}
              </td>
              <td className="stat-num whitespace-nowrap px-3.5 py-3 font-mono text-xs font-bold text-[#0c1117]">
                {result.mark ? formatRaceMark(result.mark, locale) : dictionary.common.notEntered}
              </td>
              <td className="px-3.5 py-3 text-xs text-slate-500">
                {formatRaceResultNotes(result.notes, locale, { suppressRepresentativeNotes: true }) || dictionary.common.emptyDash}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
