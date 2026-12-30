import { localizeOrganizationName, localizePersonName } from "@/lib/entity-localization";
import Link from "@/components/app-link";
import { HorizontalScrollRegion } from "@/components/horizontal-scroll-region";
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
    <HorizontalScrollRegion locale={locale} className="mt-4">
      <table className="w-full min-w-[620px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-[0.05em] text-slate-500">
          <tr>
            <th className="whitespace-nowrap px-2.5 py-2.5 font-bold sm:px-3.5" scope="col">
              {dictionary.competitions.rank}
            </th>
            <th className="sticky-table-col whitespace-nowrap bg-slate-50 px-2.5 py-2.5 font-bold sm:px-3.5" scope="col">
              {dictionary.competitions.athlete}
            </th>
            <th className="whitespace-nowrap px-2.5 py-2.5 font-bold sm:px-3.5" scope="col">
              {dictionary.competitions.organization}
            </th>
            <th className="whitespace-nowrap px-2.5 py-2.5 font-bold sm:px-3.5" scope="col">
              {dictionary.competitions.mark}
            </th>
            <th className="whitespace-nowrap px-2.5 py-2.5 font-bold sm:px-3.5" scope="col">
              {dictionary.competitions.notes}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {results.map((result) => (
            <tr key={result.id} className="group transition hover:bg-slate-50/70">
              <td className="whitespace-nowrap px-2.5 py-3 sm:px-3.5">
                <RankBadge
                  rank={result.rank}
                  label={formatRankWithNotes(result.rank, result.notes, locale) || dictionary.common.emptyDash}
                />
              </td>
              <td className="sticky-table-col whitespace-nowrap bg-white px-2.5 py-3 transition group-hover:bg-slate-50 sm:px-3.5">
                <Link className="font-bold text-[#0c1117] underline-offset-4 hover:underline" data-analytics-event="player_profile_view" data-analytics-link-type="competition_result_player" href={`/${locale}/players/${result.person.slug}`}>
                  {localizePersonName(result.person, locale)}
                </Link>
              </td>
              <td className="px-2.5 py-3 text-slate-600 sm:px-3.5">
                {result.organization ? <Link className="hover:text-[#0c1117] hover:underline" data-analytics-event="player_to_organization_click" data-analytics-link-type="competition_result_organization" href={`/${locale}/organizations/${result.organization.slug}`}>{localizeOrganizationName(result.organization, locale)}</Link> : result.organizationNameSnapshot ? localizeOrganizationName({ nameJa: result.organizationNameSnapshot }, locale) : dictionary.common.emptyDash}
              </td>
              <td className="stat-num whitespace-nowrap px-2.5 py-3 font-mono text-xs font-bold text-[#0c1117] sm:px-3.5">
                {result.mark ? formatRaceMark(result.mark, locale) : dictionary.common.notEntered}
              </td>
              <td className="px-2.5 py-3 text-xs text-slate-500 sm:px-3.5">
                {formatRaceResultNotes(result.notes, locale, { suppressRepresentativeNotes: true }) || dictionary.common.emptyDash}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </HorizontalScrollRegion>
  );
}
