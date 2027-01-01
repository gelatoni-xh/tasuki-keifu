import { localizeCompetitionEditionName, localizeCompetitionName, localizeOrganizationName, localizeRaceName } from "@/lib/entity-localization";
import { localizeJapanPrefecture } from "@/lib/japan-prefectures";
import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ExternalLink, Info } from "lucide-react";
import { CompetitionEditionSwitcher } from "@/components/competition-edition-switcher";
import { EkidenRankProgressionChart } from "@/components/ekiden-rank-progression-chart";
import { HorizontalScrollRegion } from "@/components/horizontal-scroll-region";
import { getTasukiTheme } from "@/lib/tasuki-colors";
import { SiteHeader } from "@/components/site-header";
import { ShareBar } from "@/components/share-bar";
import { RaceResultsTable } from "@/components/race-results-table";
import { buildCompetitionSeoTitle } from "@/lib/competition-seo";
import { buildCompetitionRacePath } from "@/lib/competition-races";
import { resolveLocalizedInclusionNote } from "@/lib/competition-inclusion";
import { compareRaceUnits, formatCompetitionDate } from "@/lib/competition-display";
import {
  formatInterimStandingsBadge,
  resolveCompetitionTeamStandings,
} from "@/lib/competition-team-results";
import { getScopeVersion } from "@/lib/cache-invalidation";
import { NON_ENTRY_RACE_WHERE } from "@/lib/entry-races";
import { createLogger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { getCachedValue } from "@/lib/server-cache";
import { formatCompetitionType, formatDiscipline, formatRaceMark, formatRankWithNotes, formatRaceResultNotes } from "@/lib/format";
import { getDictionary, interpolate, isLocale } from "@/lib/i18n";
import { isPublicCompetitionType } from "@/lib/public-competitions";
import { getCompetitionSeoTier, shouldIndexCompetitionPage } from "@/lib/seo";
import { buildLocalizedCompetitionSeo } from "@/lib/seo-copy";
import { buildLocalizedUrl, buildPageMetadata } from "@/lib/site";

type CompetitionEditionPageProps = {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
  searchParams?: Promise<{
    tab?: string;
    raceUnit?: string;
  }>;
};

const COMPETITION_METADATA_CACHE_TTL_MS = 1000 * 60 * 15;
const COMPETITION_DETAIL_CACHE_TTL_MS = 1000 * 60 * 10;
const pageLogger = createLogger("competition-detail-page");

function buildCompetitionKeywordVariants(edition: {
  competition: { nameJa: string };
  officialName: string;
  shortName: string | null;
  year: number;
  editionNumber: number | null;
}) {
  const baseName = edition.competition.nameJa;
  const variants = [baseName, edition.shortName ?? "", edition.officialName, `${baseName} ${edition.year}`, `${baseName}${edition.year}`];

  if (edition.editionNumber !== null) {
    variants.push(`${baseName} ${edition.editionNumber}回`, `${baseName}${edition.editionNumber}回`);
  }

  if (baseName.includes("高校駅伝")) {
    variants.push(`高校駅伝${edition.year}`, `高校駅伝 ${edition.year}`, "都大路", `都大路 ${edition.year}`, "都大路 高校駅伝");
  } else if (baseName.includes("ニューイヤー駅伝") || baseName.includes("実業団対抗駅伝")) {
    variants.push(`ニューイヤー駅伝${edition.year}`, "実業団駅伝");
  }

  return Array.from(new Set(variants.filter(Boolean)));
}

export async function generateMetadata({ params, searchParams }: CompetitionEditionPageProps): Promise<Metadata> {
  const { locale: localeParam, slug } = await params;

  if (!isLocale(localeParam)) {
    return {};
  }

  const locale = localeParam;
  const competitionScopeVersion = await getScopeVersion("competition-detail");
  const edition = await getCachedValue(`competition:metadata:${slug}:${competitionScopeVersion}`, COMPETITION_METADATA_CACHE_TTL_MS, async () =>
    prisma.competitionEdition.findUnique({
      where: { slug },
      include: {
        competition: true,
        teamCompetitionResults: {
          select: { id: true },
        },
        races: {
          where: NON_ENTRY_RACE_WHERE,
          include: {
            _count: {
              select: { raceResults: true },
            },
          },
        },
      },
    }),
  );

  if (!edition || !edition.isListed) {
    return {};
  }

  if (!isPublicCompetitionType(edition.competition.type)) {
    return {};
  }

  const raceCount = edition.races.length;
  const resultCount = edition.races.reduce((sum, race) => sum + race._count.raceResults, 0);
  const teamResultCount = edition.teamCompetitionResults?.length ?? 0;
  const keywordVariants = buildCompetitionKeywordVariants(edition);
  const displayName = localizeCompetitionEditionName(edition, locale);

  let title: string;
  let description: string;
  let keywords: string[];

  if (locale === "ja") {
    const jaTitle = buildCompetitionSeoTitle(displayName, edition.year, "ja");
    if (jaTitle.conflictingYears.length > 0) {
      pageLogger.warn("competition_title_year_mismatch", {
        slug,
        year: edition.year,
        displayName,
        conflictingYears: jaTitle.conflictingYears,
      });
    }
    title = jaTitle.title;
    const isHighSchoolEkiden = edition.competition.nameJa.includes("高校駅伝");
    description = [
      `${edition.year}年開催の${displayName}${isHighSchoolEkiden ? `（高校駅伝${edition.year}・都大路）` : ""}の結果ページです。`,
      `${localizeCompetitionName(edition.competition, locale)}の出場選手、順位、記録をまとめて確認できます。`,
      `開催日は${formatCompetitionDate(edition.startsOn) || "未確認"}。`,
      `${raceCount}件の競技単位、${resultCount}件の個人成績、${teamResultCount}件のチーム成績を収録しています。`,
    ].join(" ");
    keywords = [
      ...keywordVariants,
      ...keywordVariants.map((name) => `${name} 結果`),
      ...keywordVariants.map((name) => `${name} 出場選手`),
      ...keywordVariants.map((name) => `${name} 記録`),
      "駅伝結果",
      "出場選手",
    ];
  } else {
    const localizedSeo = buildLocalizedCompetitionSeo({
      edition,
      locale,
      dateLabel: formatCompetitionDate(edition.startsOn) || "",
      raceCount,
      resultCount,
      teamResultCount,
    });
    title = localizedSeo.title;
    description = localizedSeo.description;
    keywords = localizedSeo.keywords;
  }

  const metadata = buildPageMetadata({
    title,
    description,
    path: `/competitions/${slug}`,
    locale,
    keywords,
    useDynamicOgImage: true,
  });

  const queryParams = searchParams ? await searchParams : {};
  if (queryParams.tab || queryParams.raceUnit) {
    metadata.robots = {
      index: false,
      follow: true,
      googleBot: {
        index: false,
        follow: true,
      },
    };
  }

  if (!shouldIndexCompetitionPage({
    raceCount,
    resultCount,
    teamResultCount,
  })) {
    metadata.robots = {
      index: false,
      follow: true,
      googleBot: {
        index: false,
        follow: true,
      },
    };
  }

  return metadata;
}

export default async function CompetitionEditionPage({ params, searchParams }: CompetitionEditionPageProps) {
  const { locale: localeParam, slug } = await params;
  const queryParams = searchParams ? await searchParams : {};

  if (!isLocale(localeParam)) {
    pageLogger.warn("page_not_found", {
      path: "/[locale]/competitions/[slug]",
      locale: localeParam,
      slug,
      reason: "invalid_locale",
    });
    notFound();
  }

  const locale = localeParam;
  const dictionary = getDictionary(locale);
  const competitionScopeVersion = await getScopeVersion("competition-detail");
  const edition = await getCachedValue(`competition:detail:${slug}:base:${competitionScopeVersion}`, COMPETITION_DETAIL_CACHE_TTL_MS, async () =>
    prisma.competitionEdition.findUnique({
      where: { slug },
      include: {
        competition: true,
        source: true,
        races: {
          where: NON_ENTRY_RACE_WHERE,
          select: {
            id: true,
            slug: true,
            name: true,
            discipline: true,
            round: true,
            heat: true,
            leg: true,
            distanceMeters: true,
            startsAt: true,
            source: true,
            _count: {
              select: {
                raceResults: true,
              },
            },
          },
          orderBy: [{ leg: "asc" }, { startsAt: "asc" }, { name: "asc" }],
        },
      },
    }),
  );

  if (!edition) {
    const series = await prisma.competition.findUnique({
      where: { slug },
      select: {
        type: true,
        editions: {
          where: { isListed: true },
          select: { slug: true },
          orderBy: [{ year: "desc" }, { startsOn: "desc" }, { editionNumber: "desc" }],
          take: 1,
        },
      },
    });
    const latestEdition = series && isPublicCompetitionType(series.type) ? series.editions[0] : null;
    if (latestEdition) {
      redirect(`/${locale}/competitions/${latestEdition.slug}`);
    }

    pageLogger.info("page_not_found", {
      path: `/${locale}/competitions/${slug}`,
      locale,
      slug,
      reason: "competition_missing",
    });
    notFound();
  }

  if (!isPublicCompetitionType(edition.competition.type) || !edition.isListed) {
    pageLogger.info("page_not_found", {
      path: `/${locale}/competitions/${slug}`,
      locale,
      slug,
      reason: edition.isListed ? "competition_not_public" : "competition_unlisted",
      competition_type: edition.competition.type,
    });
    notFound();
  }

  const editionSlug = edition.slug;
  const siblingEditions = await getCachedValue(
    `competition:detail:${edition.competitionId}:siblings:${competitionScopeVersion}`,
    COMPETITION_DETAIL_CACHE_TTL_MS,
    async () =>
      prisma.competitionEdition.findMany({
        where: { competitionId: edition.competitionId, isListed: true },
        select: {
          slug: true,
          officialName: true,
          shortName: true,
          year: true,
          editionNumber: true,
          startsOn: true,
        },
        orderBy: [{ year: "desc" }, { startsOn: "desc" }, { editionNumber: "desc" }, { officialName: "asc" }],
      }),
  );
  const siblingEditionOptions = siblingEditions.map((item) => ({
    slug: item.slug,
    label:
      item.editionNumber !== null
        ? locale === "en"
          ? `#${item.editionNumber} (${item.year})`
          : `第${item.editionNumber}回 (${item.year})`
        : item.shortName ?? `${item.officialName} (${item.year})`,
  }));
  const sortedRaces = [...edition.races].sort(compareRaceUnits);
  const displayName = localizeCompetitionEditionName(edition, locale);

  const resultCount = sortedRaces.reduce((sum, race) => sum + race._count.raceResults, 0);
  const teamResultCount = await getCachedValue(`competition:detail:${edition.id}:team-result-count:${competitionScopeVersion}`, COMPETITION_DETAIL_CACHE_TTL_MS, async () =>
    prisma.teamCompetitionResult.count({
      where: {
        competitionEditionId: edition.id,
      },
    }),
  );
  const latestSnapshot = await getCachedValue(`competition:detail:${edition.id}:latest-snapshot:${competitionScopeVersion}`, COMPETITION_DETAIL_CACHE_TTL_MS, async () =>
    prisma.teamCompetitionLegSnapshot.findFirst({
      where: {
        teamCompetitionResult: {
          competitionEditionId: edition.id,
        },
      },
      orderBy: {
        leg: "desc",
      },
      select: {
        leg: true,
      },
    }),
  );
  const seoTier = getCompetitionSeoTier({
    raceCount: edition.races.length,
    resultCount,
    teamResultCount,
  });
  const isEkidenCompetition = edition.competition.type?.includes("ekiden") ?? false;
  const hasEkidenTeamResults = teamResultCount > 0;
  const maxSnapshotLeg = latestSnapshot?.leg ?? 0;
  const hasRaceUnits = sortedRaces.length > 0;
  const raceUnitsTabLabel = isEkidenCompetition
    ? dictionary.competitions.tabRaceUnits
    : {
        ja: "種目別結果",
        en: "Event results",
        zh: "项目成绩",
        "zh-Hant": "項目成績",
        ko: "종목별 결과",
      }[locale];
  const overviewTabLabel = hasEkidenTeamResults
    ? {
        ja: `${dictionary.competitions.tabOverview}・${dictionary.competitions.tabTeamResults}`,
        en: `${dictionary.competitions.tabOverview} & ${dictionary.competitions.tabTeamResults}`,
        zh: `${dictionary.competitions.tabOverview}与${dictionary.competitions.tabTeamResults}`,
        "zh-Hant": `${dictionary.competitions.tabOverview}與${dictionary.competitions.tabTeamResults}`,
        ko: `${dictionary.competitions.tabOverview}·${dictionary.competitions.tabTeamResults}`,
      }[locale]
    : dictionary.competitions.tabOverview;
  const availableTabs = [
    { key: "overview", label: overviewTabLabel, enabled: isEkidenCompetition || hasEkidenTeamResults },
    { key: "snapshots", label: dictionary.competitions.tabSnapshots, enabled: maxSnapshotLeg > 0 },
    { key: "race-units", label: raceUnitsTabLabel, enabled: hasRaceUnits },
  ].filter((tab) => tab.enabled);
  const requestedTab = queryParams.tab === "team-results" ? "overview" : queryParams.tab;
  const activeTab = availableTabs.some((tab) => tab.key === requestedTab)
    ? requestedTab!
    : availableTabs[0]?.key ?? "overview";
  const selectedRaceUnit =
    activeTab === "race-units"
      ? sortedRaces.find((race) => race.slug === queryParams.raceUnit) ?? sortedRaces[0] ?? null
      : null;
  const needsTeamResults = ((isEkidenCompetition || hasEkidenTeamResults) && activeTab === "overview") || activeTab === "snapshots";
  const teamResults = needsTeamResults
    ? await getCachedValue(`competition:detail:${edition.id}:team-results:with-snapshots:${competitionScopeVersion}`, COMPETITION_DETAIL_CACHE_TTL_MS, async () =>
        prisma.teamCompetitionResult.findMany({
          where: {
            competitionEditionId: edition.id,
          },
          include: {
            organization: true,
            legSnapshots: {
              orderBy: {
                leg: "asc",
              },
            },
          },
          orderBy: [{ finalRank: "asc" }, { organization: { nameJa: "asc" } }],
        }),
      )
    : [];
  const resolvedTeamStandings = resolveCompetitionTeamStandings(teamResults);
  const orderedTeamResults = resolvedTeamStandings.rows.map((row) => row.result);
  const totalTeamSnapshotCount = teamResults.reduce((sum, result) => sum + result.legSnapshots.length, 0);
  const leadingOrganizations = orderedTeamResults
    .slice(0, 5)
    .map((result) => (result.organization ? localizeOrganizationName(result.organization, locale) : (result.teamNameSnapshot ?? "")))
    .filter(Boolean);
  const selectedRaceUnitDetails =
    activeTab === "race-units" && selectedRaceUnit
      ? await getCachedValue(`competition:detail:${edition.id}:race-unit:${selectedRaceUnit.id}:${competitionScopeVersion}`, COMPETITION_DETAIL_CACHE_TTL_MS, async () =>
          prisma.race.findUnique({
            where: {
              id: selectedRaceUnit.id,
            },
            include: {
              source: true,
              raceResults: {
                include: {
                  person: true,
                  organization: true,
                  source: true,
                },
                orderBy: [{ rank: "asc" }, { markMillis: "asc" }],
              },
            },
          }),
        )
      : null;

  pageLogger.info("page_rendered", {
    path: `/${locale}/competitions/${slug}`,
    locale,
    slug,
    tab: activeTab,
    race_count: sortedRaces.length,
    result_count: resultCount,
    team_result_count: teamResultCount,
    snapshot_count: totalTeamSnapshotCount,
    seo_tier: seoTier,
  });

  function formatRepresentativeLabel(notes: string | null | undefined, prefecture: string | null | undefined) {
    if (notes?.startsWith("地区代表:")) {
      return localizeJapanPrefecture(notes.slice("地区代表:".length), locale);
    }

    return localizeJapanPrefecture(prefecture, locale) || dictionary.common.emptyDash;
  }

  function buildCompetitionEditionHref(tab: string, raceUnit?: string) {
    const params = new URLSearchParams({ tab });

    if (tab === "race-units" && raceUnit) {
      params.set("raceUnit", raceUnit);
    }

    return `/${locale}/competitions/${editionSlug}?${params.toString()}`;
  }

  const competitionCopy = dictionary.competitions;
  const competitionSummary = [
    interpolate(competitionCopy.editionIntro, { edition: displayName }),
    interpolate(competitionCopy.editionCoverage, { races: sortedRaces.length, results: resultCount }),
    hasEkidenTeamResults && interpolate(competitionCopy.editionTeamResults, { count: teamResultCount }),
    leadingOrganizations.length > 0 && interpolate(competitionCopy.editionTopTeams, { teams: new Intl.ListFormat(locale).format(leadingOrganizations) }),
  ].filter(Boolean).join(" ");
  const competitionJsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: edition.officialName,
    alternateName: edition.shortName ?? undefined,
    description: competitionSummary,
    url: `https://tasukikeifu.com/${locale}/competitions/${edition.slug}`,
    inLanguage: locale,
    dateModified: edition.updatedAt.toISOString(),
    temporalCoverage: edition.startsOn
      ? edition.endsOn
        ? `${edition.startsOn.toISOString()}/${edition.endsOn.toISOString()}`
        : edition.startsOn.toISOString()
      : edition.year.toString(),
    spatialCoverage: edition.competition.region
      ? {
          "@type": "Place",
          name: localizeJapanPrefecture(edition.competition.region, locale),
          address: {
            "@type": "PostalAddress",
            addressCountry: "JP",
            ...(edition.competition.region !== "国際" ? { addressRegion: localizeJapanPrefecture(edition.competition.region, locale) } : {}),
          },
        }
      : undefined,
    keywords: [
      edition.competition.nameJa,
      edition.shortName ?? edition.officialName,
      "駅伝",
      "大会結果",
      "区間記録",
    ],
    publisher: {
      "@type": "Organization",
      name: dictionary.common.home,
      url: "https://tasukikeifu.com",
    },
    creator: edition.competition.organizer
      ? {
          "@type": "Organization",
          name: edition.competition.organizer,
        }
      : undefined,
  };
  const competitionEventJsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: displayName,
    alternateName: edition.shortName ?? undefined,
    description: competitionSummary,
    startDate: edition.startsOn?.toISOString(),
    endDate: edition.endsOn?.toISOString() ?? edition.startsOn?.toISOString(),
    eventStatus:
      edition.endsOn && edition.endsOn < new Date()
        ? "https://schema.org/EventCompleted"
        : edition.startsOn && edition.startsOn < new Date()
          ? "https://schema.org/EventCompleted"
          : "https://schema.org/EventScheduled",
    organizer: {
      "@type": "Organization",
      name: edition.competition.organizer ?? "襷の系譜",
      url: "https://tasukikeifu.com",
    },
    location: {
      "@type": "Place",
      name: localizeJapanPrefecture(edition.competition.region, locale) || displayName,
      address: {
        "@type": "PostalAddress",
        addressCountry: "JP",
        ...(edition.competition.region && edition.competition.region !== "国際"
          ? { addressRegion: localizeJapanPrefecture(edition.competition.region, locale) }
          : {}),
      },
    },
    performer: orderedTeamResults.slice(0, 10).map((result) => ({
      "@type": "SportsOrganization",
      name: result.organization
        ? `${localizeOrganizationName(result.organization, locale)}${result.squadLabel ? ` ${result.squadLabel}` : ""}`
        : (result.teamNameSnapshot ?? ""),
      ...(result.organization ? { url: buildLocalizedUrl(locale, `/organizations/${result.organization.slug}`) } : {}),
    })),
    url: `https://tasukikeifu.com/${locale}/competitions/${edition.slug}`,
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: dictionary.common.home,
        item: `https://tasukikeifu.com/${locale}`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: dictionary.competitions.listTitle,
        item: `https://tasukikeifu.com/${locale}/competitions`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: displayName,
        item: `https://tasukikeifu.com/${locale}/competitions/${edition.slug}`,
      },
    ],
  };
  const isNationalPrefecturalEkiden = edition.competition.slug.startsWith("national-prefectural-ekiden-");
  const inclusionNote = resolveLocalizedInclusionNote(edition.inclusionNote, edition.competition.inclusionNote, locale);
  const hidesRepresentativeArea = hasEkidenTeamResults && teamResults.every((result) => result.notes?.startsWith("都道府県代表"));
  const hidesGapFromLeader = isNationalPrefecturalEkiden;
  const showInterimGapColumn =
    resolvedTeamStandings.isInterim &&
    !hidesGapFromLeader &&
    resolvedTeamStandings.rows.some((row) => Boolean(row.displayGap));

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-[#0c1117]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(competitionJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(competitionEventJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <SiteHeader locale={locale} path={`/competitions/${edition.slug}`} />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
        <div className="space-y-8">
          <Link
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-[#0c1117] shadow-2xs transition hover:border-[#0c1117]"
            href={`/${locale}/competitions`}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {dictionary.competitions.backToList}
          </Link>

          <header className="panel">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full bg-[#0c1117] px-3 py-1 text-[0.7rem] font-bold text-white">
                {localizeCompetitionName(edition.competition, locale)}
              </span>
              {edition.competition.type ? (
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[0.7rem] font-semibold text-slate-600">
                  {formatCompetitionType(edition.competition.type, locale)}
                </span>
              ) : null}
            </div>
            <div className="mt-4 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-[#0c1117] sm:text-5xl">{displayName}</h1>
                <p className="stat-num mt-2.5 font-mono text-sm text-slate-500">
                  {formatCompetitionDate(edition.startsOn) || dictionary.common.emptyDash}
                  {edition.endsOn ? ` - ${formatCompetitionDate(edition.endsOn)}` : ""}
                </p>
                <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600">
                  {competitionSummary}
                </p>
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                    {orderedTeamResults.slice(0, 5).map((result) =>
                      result.organization ? (
                        <Link
                          className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-[#0c1117] transition hover:border-[#0c1117] hover:bg-[#0c1117] hover:text-white"
                          data-analytics-event="competition_to_organization_click"
                          data-analytics-link-type="competition_header_team"
                          href={`/${locale}/organizations/${result.organization.slug}`}
                          key={result.id}
                        >
                          {localizeOrganizationName(result.organization, locale)}
                          {result.squadLabel ? ` ${result.squadLabel}` : ""}
                        </Link>
                      ) : (
                        <span
                          className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-[#0c1117]"
                          key={result.id}
                        >
                          {result.teamNameSnapshot ?? dictionary.common.emptyDash}
                        </span>
                      ),
                    )}
                </div>
                <div className="mt-4">
                  <ShareBar
                    locale={locale}
                    url={buildLocalizedUrl(locale, `/competitions/${edition.slug}`)}
                    title={displayName}
                  />
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2 text-xs font-semibold text-slate-600">
                <span className="stat-num whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5">
                  {interpolate(dictionary.competitions.raceCount, { count: sortedRaces.length })}
                </span>
                <span className="stat-num whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5">
                  {dictionary.competitions.resultCountLabel}: {resultCount}
                </span>
              </div>
            </div>
            <CompetitionEditionSwitcher
              locale={locale}
              currentSlug={edition.slug}
              editions={siblingEditionOptions}
              selectAriaLabel={dictionary.competitions.edition}
              prevLabel={dictionary.competitions.previousPage}
              nextLabel={dictionary.competitions.nextPage}
            />
          </header>

          {inclusionNote ? (
            <aside
              role="note"
              className="flex items-start gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-3.5 text-sm leading-6 text-amber-950 shadow-2xs"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <div className="min-w-0">
                <span className="mr-2 inline-flex items-center rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                  {dictionary.competitions.inclusionScopeLabel}
                </span>
                <span className="text-amber-950/90">{inclusionNote}</span>
              </div>
            </aside>
          ) : null}

          <section className="space-y-5">
            <nav className="rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-2xs" aria-label={dictionary.competitions.tabNav}>
              <div className="flex flex-wrap gap-1.5">
                {availableTabs.map((tab) => (
                  <Link
                    key={tab.key}
                    className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                      activeTab === tab.key
                        ? "bg-[#0c1117] text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100 hover:text-[#0c1117]"
                    }`}
                    href={buildCompetitionEditionHref(tab.key, tab.key === "race-units" ? selectedRaceUnit?.slug : undefined)}
                  >
                    {tab.label}
                  </Link>
                ))}
              </div>
            </nav>

            {activeTab === "overview" ? (
              <article className="panel">
                <h2 className="text-xl font-extrabold text-[#0c1117]">{dictionary.competitions.tabOverview}</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4">
                    <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-slate-500">
                      {dictionary.competitions.teamResults}
                    </p>
                    <p className="stat-num mt-2 font-mono text-3xl font-extrabold text-[#0c1117]">{teamResults.length}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4">
                    <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-slate-500">
                      {dictionary.competitions.teamSnapshots}
                    </p>
                    <p className="stat-num mt-2 font-mono text-3xl font-extrabold text-[#0c1117]">{totalTeamSnapshotCount}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4">
                    <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-slate-500">
                      {dictionary.competitions.raceUnits}
                    </p>
                    <p className="stat-num mt-2 font-mono text-3xl font-extrabold text-[#0c1117]">{sortedRaces.length}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4">
                    <p className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-slate-500">
                      {dictionary.competitions.resultCountLabel}
                    </p>
                    <p className="stat-num mt-2 font-mono text-3xl font-extrabold text-[#0c1117]">{resultCount}</p>
                  </div>
                </div>

                {hasEkidenTeamResults ? (
                  <div className="mt-6">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-base font-extrabold text-[#0c1117]">{dictionary.competitions.teamResults}</h3>
                      {resolvedTeamStandings.isInterim && resolvedTeamStandings.interimLeg ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                          {formatInterimStandingsBadge(resolvedTeamStandings.interimLeg, locale)}
                        </span>
                      ) : null}
                    </div>
                    <HorizontalScrollRegion locale={locale} className="mt-3">
                      <table className="w-full min-w-[460px] text-left text-sm">
                        <thead className="bg-slate-50 text-xs uppercase tracking-[0.05em] text-slate-500">
                          <tr>
                            <th className="sticky-table-col whitespace-nowrap bg-slate-50 px-3 py-2.5 font-bold" scope="col">
                              {dictionary.competitions.team}
                            </th>
                            <th className="whitespace-nowrap px-3 py-2.5 font-bold" scope="col">
                              {resolvedTeamStandings.isInterim
                                ? dictionary.competitions.cumulativeRank
                                : dictionary.competitions.rank}
                            </th>
                            <th className="whitespace-nowrap px-3 py-2.5 font-bold" scope="col">
                              {resolvedTeamStandings.isInterim
                                ? dictionary.competitions.cumulativeMark
                                : dictionary.competitions.mark}
                            </th>
                            {showInterimGapColumn ? (
                              <th className="whitespace-nowrap px-3 py-2.5 font-bold" scope="col">
                                {dictionary.competitions.gapFromLeader}
                              </th>
                            ) : null}
                            {!hidesRepresentativeArea ? (
                              <th className="whitespace-nowrap px-3 py-2.5 font-bold" scope="col">
                                {dictionary.competitions.area}
                              </th>
                            ) : null}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {resolvedTeamStandings.rows.map((standingRow) => {
                            const { result } = standingRow;
                            const notes = formatRaceResultNotes(standingRow.displayNotes, locale, {
                              suppressRepresentativeNotes: true,
                            });
                            return (
                              <tr className="group transition hover:bg-slate-50/70" key={result.id}>
                                <td className="sticky-table-col whitespace-nowrap bg-white px-3 py-3 transition group-hover:bg-slate-50">
                                  {result.organization ? (
                                    <Link
                                      className="font-bold text-[#0c1117] underline-offset-4 hover:underline"
                                      href={`/${locale}/organizations/${result.organization.slug}`}
                                    >
                                      {localizeOrganizationName(result.organization, locale)}
                                      {result.squadLabel ? (
                                        <span className="ml-1.5 inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.7rem] font-bold text-slate-600">
                                          {result.squadLabel}
                                        </span>
                                      ) : null}
                                    </Link>
                                  ) : (
                                    <span className="font-bold text-[#0c1117]">
                                      {result.teamNameSnapshot ?? dictionary.common.emptyDash}
                                    </span>
                                  )}
                                  {notes && <p className="mt-1 whitespace-normal text-xs text-slate-500">{notes}</p>}
                                </td>
                                <td className="stat-num whitespace-nowrap px-3 py-3 font-mono font-bold text-[#0c1117]">
                                  {formatRankWithNotes(standingRow.displayRank, standingRow.displayNotes, locale) ||
                                    dictionary.common.emptyDash}
                                </td>
                                <td className="stat-num whitespace-nowrap px-3 py-3 font-mono text-xs font-semibold text-slate-700">
                                  {standingRow.displayMark
                                    ? formatRaceMark(standingRow.displayMark, locale)
                                    : dictionary.common.emptyDash}
                                </td>
                                {showInterimGapColumn ? (
                                  <td className="stat-num whitespace-nowrap px-3 py-3 font-mono text-xs text-slate-500">
                                    {standingRow.displayGap
                                      ? formatRaceMark(standingRow.displayGap, locale)
                                      : dictionary.common.emptyDash}
                                  </td>
                                ) : null}
                                {!hidesRepresentativeArea ? (
                                  <td className="whitespace-nowrap px-3 py-3 text-slate-500">
                                    {formatRepresentativeLabel(result.notes, result.organization?.prefecture ?? null)}
                                  </td>
                                ) : null}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </HorizontalScrollRegion>
                  </div>
                ) : null}
              </article>
            ) : null}

            {activeTab === "snapshots" && maxSnapshotLeg > 0 ? (
              <article className="panel">
                <h2 className="text-xl font-extrabold text-[#0c1117]">{dictionary.competitions.teamSnapshots}</h2>
                <div className="mt-4">
                  <EkidenRankProgressionChart
                    locale={locale}
                    maxLeg={maxSnapshotLeg}
                    teams={orderedTeamResults.map((result) => ({
                      id: result.id,
                      name: result.organization
                        ? `${localizeOrganizationName(result.organization, locale)}${result.squadLabel ? ` ${result.squadLabel}` : ""}`
                        : (result.teamNameSnapshot ?? dictionary.common.emptyDash),
                      squadLabel: result.squadLabel || undefined,
                      color: result.organization ? getTasukiTheme(result.organization.nameJa, result.organization.type).primary : "#334155",
                      finalRank: result.finalRank,
                      snapshots: result.legSnapshots.map((s) => ({
                        leg: s.leg,
                        rank: s.cumulativeRank,
                        mark: s.cumulativeMark ? formatRaceMark(s.cumulativeMark, locale) : null,
                      })),
                    }))}
                  />
                </div>
                <HorizontalScrollRegion locale={locale} className="mt-4">
                  <table className="w-full min-w-[660px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-[0.05em] text-slate-500">
                      <tr>
                        <th className="sticky-table-col whitespace-nowrap bg-slate-50 px-3 py-2.5 font-bold" scope="col">
                          {dictionary.competitions.team}
                        </th>
                        <th className="whitespace-nowrap px-3 py-2.5 font-bold" scope="col">
                          {dictionary.competitions.leg}
                        </th>
                        <th className="whitespace-nowrap px-3 py-2.5 font-bold" scope="col">
                          {dictionary.competitions.cumulativeRank}
                        </th>
                        <th className="whitespace-nowrap px-3 py-2.5 font-bold" scope="col">
                          {dictionary.competitions.cumulativeMark}
                        </th>
                        {!hidesGapFromLeader ? (
                          <th className="whitespace-nowrap px-3 py-2.5 font-bold" scope="col">
                            {dictionary.competitions.gapFromLeader}
                          </th>
                        ) : null}
                        {!hidesRepresentativeArea ? (
                          <th className="whitespace-nowrap px-3 py-2.5 font-bold" scope="col">
                            {dictionary.competitions.area}
                          </th>
                        ) : null}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {orderedTeamResults.map((result) =>
                        [...result.legSnapshots]
                          .sort((left, right) => left.leg - right.leg)
                          .map((snapshot, index) => (
                            <tr
                              className={`group transition hover:bg-slate-50/70 ${
                                index === 0 ? "border-t border-slate-200" : ""
                              }`}
                              key={snapshot.id}
                            >
                              <td className="sticky-table-col whitespace-nowrap bg-white px-3 py-3 transition group-hover:bg-slate-50">
                                {index === 0 ? (
                                  result.organization ? (
                                    <Link
                                      className="font-bold text-[#0c1117] underline-offset-4 hover:underline"
                                      href={`/${locale}/organizations/${result.organization.slug}`}
                                    >
                                      {localizeOrganizationName(result.organization, locale)}
                                      {result.squadLabel ? (
                                        <span className="ml-1.5 inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.7rem] font-bold text-slate-600">
                                          {result.squadLabel}
                                        </span>
                                      ) : null}
                                    </Link>
                                  ) : (
                                    <span className="font-bold text-[#0c1117]">
                                      {result.teamNameSnapshot ?? dictionary.common.emptyDash}
                                    </span>
                                  )
                                ) : (
                                  <span className="text-slate-300">{dictionary.common.emptyDash}</span>
                                )}
                              </td>
                              <td className="stat-num whitespace-nowrap px-3 py-3 font-mono">{snapshot.leg}</td>
                              <td className="stat-num whitespace-nowrap px-3 py-3 font-mono text-slate-600">
                                {formatRankWithNotes(snapshot.cumulativeRank, snapshot.notes, locale) || dictionary.common.emptyDash}
                              </td>
                              <td className="stat-num whitespace-nowrap px-3 py-3 font-mono text-xs">
                                {snapshot.cumulativeMark ? formatRaceMark(snapshot.cumulativeMark, locale) : dictionary.common.emptyDash}
                              </td>
                              {!hidesGapFromLeader ? (
                                <td className="stat-num whitespace-nowrap px-3 py-3 font-mono text-xs text-slate-500">
                                  {snapshot.gapFromLeader ? formatRaceMark(snapshot.gapFromLeader, locale) : dictionary.common.emptyDash}
                                </td>
                              ) : null}
                              {!hidesRepresentativeArea ? (
                                <td className={`whitespace-nowrap px-3 py-3 ${index === 0 ? "text-slate-500" : "text-slate-300"}`}>
                                  {index === 0
                                    ? formatRepresentativeLabel(result.notes, result.organization?.prefecture ?? null)
                                    : dictionary.common.emptyDash}
                                </td>
                              ) : null}
                            </tr>
                          )),
                      )}
                    </tbody>
                  </table>
                </HorizontalScrollRegion>
              </article>
            ) : null}

            {activeTab === "race-units" ? (
              <section className="space-y-5">
                <h2 className="text-xl font-extrabold text-[#0c1117]">{dictionary.competitions.raceUnits}</h2>
                {sortedRaces.length > 0 ? (
                  <>
                    <nav className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-2xs" aria-label={dictionary.competitions.raceUnits}>
                      {!isEkidenCompetition && sortedRaces.length > 10 && new Set(sortedRaces.map((r) => r.discipline)).size > 1 ? (
                        <div className="space-y-3">
                          {Array.from(
                            sortedRaces.reduce((groups, race) => {
                              const list = groups.get(race.discipline) ?? [];
                              list.push(race);
                              groups.set(race.discipline, list);
                              return groups;
                            }, new Map<typeof sortedRaces[number]["discipline"], typeof sortedRaces>()),
                          ).map(([discipline, races]) => (
                            <div key={discipline} className="space-y-1.5">
                              <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                {formatDiscipline(discipline, locale)}
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {races.map((race) => {
                                  const isActiveRace = selectedRaceUnit?.id === race.id;
                                  return (
                                    <Link
                                      key={race.id}
                                      className={`rounded-xl border px-3.5 py-1.5 text-sm font-bold transition ${
                                        isActiveRace
                                          ? "border-[#0c1117] bg-[#0c1117] text-white shadow-xs"
                                          : "border-slate-200 bg-slate-50/80 text-slate-700 hover:border-slate-400 hover:bg-white hover:text-[#0c1117]"
                                      }`}
                                      href={buildCompetitionEditionHref("race-units", race.slug)}
                                    >
                                      {localizeRaceName(race.name, locale)}
                                    </Link>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {sortedRaces.map((race) => {
                            const isActiveRace = selectedRaceUnit?.id === race.id;

                            return (
                              <Link
                                key={race.id}
                                className={`rounded-xl border px-3.5 py-1.5 text-sm font-bold transition ${
                                  isActiveRace
                                    ? "border-[#0c1117] bg-[#0c1117] text-white shadow-xs"
                                    : "border-slate-200 bg-slate-50/80 text-slate-700 hover:border-slate-400 hover:bg-white hover:text-[#0c1117]"
                                }`}
                                href={buildCompetitionEditionHref("race-units", race.slug)}
                              >
                                {localizeRaceName(race.name, locale)}
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </nav>

                    {selectedRaceUnit ? (
                      <article className="panel">
                        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start">
                          <div>
                            <h3 className="text-lg font-extrabold text-[#0c1117]">{localizeRaceName(selectedRaceUnit.name, locale)}</h3>
                            <Link className="mt-1.5 inline-block text-xs font-bold text-slate-600 hover:text-[#0c1117] hover:underline" href={`/${locale}${buildCompetitionRacePath(slug, selectedRaceUnit.slug)}`}>
                              {dictionary.competitions.resultCountLabel}: {selectedRaceUnit._count.raceResults} →
                            </Link>
                            <p className="mt-1 text-xs text-slate-500">
                              {formatDiscipline(selectedRaceUnit.discipline, locale)}
                              {selectedRaceUnit.startsAt ? ` / ${formatCompetitionDate(selectedRaceUnit.startsAt)}` : ""}
                            </p>
                          </div>
                          {selectedRaceUnitDetails?.source?.url ? (
                            <a
                              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#0c1117] hover:text-[#0c1117]"
                              data-analytics-event="source_outbound_click"
                              data-analytics-link-type="competition_source"
                              href={selectedRaceUnitDetails.source.url}
                              rel="noreferrer"
                              target="_blank"
                            >
                              {dictionary.competitions.source}
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          ) : null}
                        </div>

                        {selectedRaceUnitDetails && selectedRaceUnitDetails.raceResults.length > 0 ? (
                          <RaceResultsTable locale={locale} results={selectedRaceUnitDetails.raceResults} />
                        ) : (
                          <p className="mt-4 text-sm text-slate-500">{dictionary.competitions.emptyResults}</p>
                        )}
                      </article>
                    ) : null}
                  </>
                ) : null}
              </section>
            ) : null}
          </section>
        </div>
      </main>
    </div>
  );
}
