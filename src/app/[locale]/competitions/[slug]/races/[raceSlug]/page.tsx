import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { RaceResultsTable } from "@/components/race-results-table";
import { buildCompetitionRacePath, getCompetitionRace } from "@/lib/competition-races";
import { formatCompetitionDate } from "@/lib/competition-display";
import { formatDiscipline } from "@/lib/format";
import { getDictionary, isLocale } from "@/lib/i18n";
import { buildLocalizedUrl, buildPageMetadata } from "@/lib/site";
import { shouldIndexCompetitionRacePage } from "@/lib/seo";
import { buildLocalizedRaceSeo } from "@/lib/seo-copy";

export const revalidate = 1800;

type Props = { params: Promise<{ locale: string; slug: string; raceSlug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug, raceSlug } = await params;
  if (!isLocale(locale)) return {};
  const race = await getCompetitionRace(slug, raceSlug);
  if (!race || !race.competitionEdition.isListed) return {};
  const edition = race.competitionEdition;
  const localizedRaceSeo =
    locale === "ja"
      ? {
          title: `${edition.shortName ?? edition.officialName} ${race.name} | 結果・順位・記録`,
          description: `${edition.officialName}の${race.name}の結果。${race.raceResults.length}件の出場選手・順位・記録と所属を掲載し、各選手の大会成績・PB・所属履歴を確認できます。`,
          keywords: [],
        }
      : buildLocalizedRaceSeo({
          edition,
          raceName: race.name,
          locale,
          resultCount: race.raceResults.length,
        });
  const metadata = buildPageMetadata({
    locale,
    path: buildCompetitionRacePath(slug, raceSlug),
    title: localizedRaceSeo.title,
    description: localizedRaceSeo.description,
    keywords: localizedRaceSeo.keywords,
  });
  const finisherCount = race.raceResults.filter((result) => result.mark !== null && ((result.markMillis ?? 0) > 0 || (result.rank ?? 0) > 0)).length;
  if (!shouldIndexCompetitionRacePage({ competitionType: edition.competition.type, finisherCount })) {
    metadata.robots = { index: false, follow: true, googleBot: { index: false, follow: true } };
  }
  return metadata;
}

export default async function CompetitionRacePage({ params }: Props) {
  const { locale, slug, raceSlug } = await params;
  if (!isLocale(locale)) notFound();
  const race = await getCompetitionRace(slug, raceSlug);
  if (!race || !race.competitionEdition.isListed) notFound();
  const edition = race.competitionEdition;
  const dictionary = getDictionary(locale);
  const path = buildCompetitionRacePath(slug, raceSlug);
  const source = race.source ?? edition.source;
  const breadcrumbs = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: dictionary.competitions.listTitle, item: buildLocalizedUrl(locale, "/competitions") },
      { "@type": "ListItem", position: 2, name: edition.officialName, item: buildLocalizedUrl(locale, `/competitions/${slug}`) },
      { "@type": "ListItem", position: 3, name: race.name, item: buildLocalizedUrl(locale, path) },
    ],
  };
  return (
    <div className="min-h-screen bg-[#f7f8fa] text-[#0c1117]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs).replace(/</g, "\\u003c") }} />
      <SiteHeader locale={locale} path={path} />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:py-10">
        <Link className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-[#0c1117] shadow-2xs transition hover:border-[#0c1117]" href={`/${locale}/competitions/${slug}`}>
          ← {edition.officialName}
        </Link>
        <article className="panel">
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0c1117] sm:text-3xl">
            {edition.shortName ?? edition.officialName} {race.name}
          </h1>
          <p className="stat-num mt-2 text-sm text-slate-500">
            {formatDiscipline(race.discipline, locale)} / {formatCompetitionDate(race.startsAt ?? edition.startsOn)} / {dictionary.competitions.resultCountLabel}: {race.raceResults.length}
          </p>
          {source?.url ? (
            <a className="mt-3 inline-block text-xs font-semibold text-slate-600 underline-offset-4 hover:text-[#0c1117] hover:underline" href={source.url} target="_blank" rel="noreferrer">
              {dictionary.competitions.source}: {source.name}
            </a>
          ) : null}
          {race.raceResults.length ? <RaceResultsTable locale={locale} results={race.raceResults} /> : <p className="mt-4 text-sm text-slate-500">{dictionary.competitions.emptyResults}</p>}
        </article>
      </main>
    </div>
  );
}
