import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Source } from "@prisma/client";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { getScopeVersion } from "@/lib/cache-invalidation";
import { createLogger } from "@/lib/logger";
import { getCachedValue } from "@/lib/server-cache";
import { prisma } from "@/lib/prisma";
import { formatDate, formatDiscipline, formatOrganizationType, formatPersonType, formatRaceMark, formatRaceResultNotes, formatRankWithNotes } from "@/lib/format";
import { getDictionary, interpolate, isLocale } from "@/lib/i18n";
import {
  formatMembershipPeriod,
  getCurrentMembership,
  getHighSchoolMembership,
  getUniversityMembership,
  inferCurrentUniversityGrade,
  sortMembershipsByStartDate,
} from "@/lib/membership";
import { getPlayerRelations } from "@/lib/player-relations/get-player-relations";
import { isPublicCompetitionType } from "@/lib/public-competitions";
import { getPlayerSeoTier, shouldIndexPlayerPage } from "@/lib/seo";
import { buildLocalizedUrl, buildPageMetadata } from "@/lib/site";
import type { PlayerRelationEntry, RelationStageKey } from "@/lib/player-relations/types";

type PlayerDetailPageProps = {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
};

export const revalidate = 1800;

export function generateStaticParams() {
  return [];
}

const raceResultsPageSize = 30;
const PLAYER_METADATA_CACHE_TTL_MS = 1000 * 60 * 15;
const PLAYER_DETAIL_CACHE_TTL_MS = 1000 * 60 * 10;
const pageLogger = createLogger("player-detail-page");

const relationPreviewCopy = {
  ja: { shared: "共通の所属先", rivals: "レースで競った選手", sharedHint: "同じ組織に所属した選手", rivalHint: "対戦回数が多い選手", all: "関係を詳しく見る" },
  zh: { shared: "共同经历", rivals: "赛场交锋", sharedHint: "曾属于同一组织", rivalHint: "多次出现在同一赛场", all: "探索全部关系" },
  "zh-Hant": { shared: "共同經歷", rivals: "賽場交鋒", sharedHint: "曾屬於同一組織", rivalHint: "多次出現在同一賽場", all: "探索全部關係" },
  en: { shared: "Shared teams", rivals: "Race rivals", sharedHint: "Athletes with a shared organization", rivalHint: "Frequent head-to-head meetings", all: "Explore all connections" },
  ko: { shared: "공통 소속", rivals: "경기 상대", sharedHint: "같은 조직에 소속된 선수", rivalHint: "여러 번 같은 경기에서 만난 선수", all: "모든 관계 보기" },
} as const;

function compactJaName(value: string) {
  const normalized = value.replace(/　/g, " ").replace(/\s+/g, " ").trim();

  return /[\p{Script=Han}々]/u.test(normalized) ? normalized.replace(/ /g, "") : normalized;
}

function buildOrganizationNameVariants(organization: { nameJa: string; shortName?: string | null } | null | undefined) {
  if (!organization) {
    return [];
  }

  return [organization.nameJa, organization.shortName ?? ""].filter(Boolean);
}

function formatOrganizationLabel(organization: { nameJa: string; shortName?: string | null } | null | undefined) {
  if (!organization) {
    return "";
  }

  return organization.shortName ? `${organization.nameJa}（${organization.shortName}）` : organization.nameJa;
}

function renderCompetitionEditionName({
  locale,
  edition,
  analyticsEvent,
  analyticsLinkType,
}: {
  locale: string;
  edition: {
    slug: string;
    shortName: string | null;
    officialName: string;
    competition: {
      type: import("@prisma/client").CompetitionType | null;
    };
  };
  analyticsEvent: string;
  analyticsLinkType: string;
}) {
  const label = edition.shortName ?? edition.officialName;

  if (!isPublicCompetitionType(edition.competition.type)) {
    return <span className="font-medium text-[#1f2421]">{label}</span>;
  }

  return (
    <Link
      className="font-medium text-[#8a1f2d] underline-offset-4 hover:underline"
      data-analytics-event={analyticsEvent}
      data-analytics-link-type={analyticsLinkType}
      href={`/${locale}/competitions/${edition.slug}`}
    >
      {label}
    </Link>
  );
}

export async function generateMetadata({ params }: PlayerDetailPageProps): Promise<Metadata> {
  const { locale: localeParam, slug } = await params;

  if (!isLocale(localeParam)) {
    return {};
  }

  const locale = localeParam;
  const playerScopeVersion = await getScopeVersion("player-detail");
  const player = await getCachedValue(`player:metadata:${slug}:${playerScopeVersion}`, PLAYER_METADATA_CACHE_TTL_MS, async () =>
    prisma.person.findUnique({
      where: { slug },
      include: {
        memberships: {
          include: {
            organization: true,
          },
        },
        personalBests: {
          select: { id: true },
        },
        _count: {
          select: {
            raceResults: true,
          },
        },
      },
    }),
  );

  if (!player) {
    return {};
  }

  const currentMembership = getCurrentMembership(player.memberships);
  const university = getUniversityMembership(player.memberships);
  const highSchool = getHighSchoolMembership(player.memberships);
  const organizationVariants = Array.from(
    new Set(
      player.memberships.flatMap((membership) => buildOrganizationNameVariants(membership.organization)),
    ),
  );
  const titleFacts = [
    currentMembership?.organization ? `現在 ${formatOrganizationLabel(currentMembership.organization)}` : null,
    university?.organization ? `大学 ${formatOrganizationLabel(university.organization)}` : null,
    highSchool?.organization ? `高校 ${formatOrganizationLabel(highSchool.organization)}` : null,
  ].filter(Boolean);
  const title =
    titleFacts.length > 0
      ? `${player.displayNameJa} | ${titleFacts.join(" | ")} | 記録・大会成績`
      : `${player.displayNameJa} | 所属・記録・大会成績`;
  const descriptionParts = [
    `${player.displayNameJa}の現在の所属、大学、高校、記録、大会成績を確認できる人物資料ページです。`,
    currentMembership?.organization ? `現在の所属は${formatOrganizationLabel(currentMembership.organization)}です。` : null,
    university?.organization ? `大学は${formatOrganizationLabel(university.organization)}です。` : null,
    highSchool?.organization ? `出身校は${formatOrganizationLabel(highSchool.organization)}です。` : null,
    player.personalBests.length > 0 ? `主要PBを${player.personalBests.length}件収録。` : null,
    player._count.raceResults > 0 ? `大会成績を${player._count.raceResults}件収録。` : null,
    "所属変遷、関連大会、データ出典もあわせて確認できます。",
  ].filter(Boolean);

  const metadata = buildPageMetadata({
    title,
    description: descriptionParts.join(" "),
    path: `/players/${slug}`,
    locale,
    keywords: [
      player.displayNameJa,
      ...(compactJaName(player.displayNameJa) !== player.displayNameJa ? [compactJaName(player.displayNameJa)] : []),
      player.displayNameKana ?? "",
      ...organizationVariants,
      ...organizationVariants.map((name) => `${player.displayNameJa} ${name}`),
      `${player.displayNameJa} 現在`,
      `${player.displayNameJa} 大学`,
      `${player.displayNameJa} 高校`,
      `${player.displayNameJa} 出身`,
      "駅伝選手",
      "長距離",
      "大会成績",
      "PB",
    ].filter(Boolean),
  });

  if (!shouldIndexPlayerPage({
    slug,
    memberships: player.memberships.length,
    personalBests: player.personalBests.length,
    results: player._count.raceResults,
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

function isPublicSource<T extends Pick<Source, "id">>(source: T | null): source is T {
  return source !== null && source.id !== "seed-source";
}

function SourceLink({ source }: { source: Pick<Source, "name" | "url"> }) {
  if (!source.url) {
    return <span>{source.name}</span>;
  }

  return (
    <a
      className="inline-flex items-center gap-1 text-[#8a1f2d] underline-offset-4 hover:underline"
      data-analytics-event="source_outbound_click"
      data-analytics-link-type="source_reference"
      href={source.url}
      rel="noreferrer"
      target="_blank"
    >
      <span>{source.name}</span>
      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
    </a>
  );
}

function OrganizationInlineLink({
  locale,
  organization,
  muted = false,
}: {
  locale: string;
  organization: { slug: string; nameJa: string };
  muted?: boolean;
}) {
  return (
    <Link
      className={
        muted
          ? "text-[#59615c] underline-offset-4 hover:text-[#8a1f2d] hover:underline"
          : "text-[#8a1f2d] underline-offset-4 hover:underline"
      }
      href={`/${locale}/organizations/${organization.slug}`}
    >
      {organization.nameJa}
    </Link>
  );
}

function getRelationStageLabel(dictionary: ReturnType<typeof getDictionary>, stage: RelationStageKey) {
  return dictionary.players.headToHeadStageLabels[stage];
}

export default async function PlayerDetailPage({ params }: PlayerDetailPageProps) {
  const { locale: localeParam, slug } = await params;

  if (!isLocale(localeParam)) {
    pageLogger.warn("page_not_found", {
      path: "/[locale]/players/[slug]",
      locale: localeParam,
      slug,
      reason: "invalid_locale",
    });
    notFound();
  }

  const locale = localeParam;
  const dictionary = getDictionary(locale);
  const playerScopeVersion = await getScopeVersion("player-detail");
  const player = await getCachedValue(`player:detail:${slug}:profile:${playerScopeVersion}`, PLAYER_DETAIL_CACHE_TTL_MS, async () =>
    prisma.person.findUnique({
      where: { slug },
      include: {
        memberships: {
          include: {
            organization: true,
            source: true,
          },
        },
        personalBests: {
          include: { source: true },
          orderBy: { discipline: "asc" },
        },
      },
    }),
  );

  if (!player) {
    pageLogger.info("page_not_found", {
      path: `/${locale}/players/${slug}`,
      locale,
      slug,
      reason: "player_missing",
    });
    notFound();
  }

  const raceResults = await getCachedValue(`player:detail:${player.id}:race-results:${raceResultsPageSize}:${playerScopeVersion}`, PLAYER_DETAIL_CACHE_TTL_MS, async () =>
    prisma.raceResult.findMany({
      where: {
        personId: player.id,
      },
      include: {
        race: {
          include: {
            competitionEdition: {
              include: {
                competition: true,
              },
            },
          },
        },
        organization: true,
        source: true,
      },
      orderBy: [{ race: { startsAt: "desc" } }, { race: { competitionEdition: { startsOn: "desc" } } }, { race: { leg: "asc" } }],
      take: raceResultsPageSize,
    }),
  );
  const totalRaceResults = await getCachedValue(`player:detail:${player.id}:race-results-count:${playerScopeVersion}`, PLAYER_DETAIL_CACHE_TTL_MS, async () =>
    prisma.raceResult.count({
      where: {
        personId: player.id,
      },
    }),
  );

  const sortedMemberships = sortMembershipsByStartDate(player.memberships);
  const currentMembership = getCurrentMembership(player.memberships);
  const university = getUniversityMembership(player.memberships);
  const highSchool = getHighSchoolMembership(player.memberships);
  const currentUniversityGrade = inferCurrentUniversityGrade(university);
  const sortedRaceResults = [...raceResults].sort((a, b) => {
    const dateA = a.race.startsAt ?? a.race.competitionEdition.startsOn;
    const dateB = b.race.startsAt ?? b.race.competitionEdition.startsOn;
    const timestampA = dateA?.getTime() ?? 0;
    const timestampB = dateB?.getTime() ?? 0;

    if (timestampA !== timestampB) {
      return timestampB - timestampA;
    }

    return (a.race.leg ?? 999) - (b.race.leg ?? 999);
  });
  const relationPayload = await getPlayerRelations(player.id);
  const uniqueSources = Array.from(
    new Map(
      [...player.memberships, ...player.personalBests, ...raceResults]
        .map((item) => item.source)
        .filter(isPublicSource)
        .map((source) => [source.id, source]),
    ).values(),
  );

  const sharedRelationEntries = relationPayload.topRelations
    .filter((entry) => entry.context.sharedTeamStages.length > 0)
    .slice(0, 3);
  const sharedRelationIds = new Set(sharedRelationEntries.map((entry) => entry.relatedPersonId));
  const rivalRelationEntries = relationPayload.topRelations
    .filter((entry) => !sharedRelationIds.has(entry.relatedPersonId))
    .sort((left, right) => {
      const leftSharedTeam = left.context.sharedTeamStages.length > 0 ? 1 : 0;
      const rightSharedTeam = right.context.sharedTeamStages.length > 0 ? 1 : 0;
      return leftSharedTeam - rightSharedTeam || right.matchupCount - left.matchupCount;
    })
    .slice(0, 3);
  const relationPreviewEntries = [...sharedRelationEntries, ...rivalRelationEntries];
  const relatedPlayerIds = relationPreviewEntries.map((entry: PlayerRelationEntry) => entry.relatedPersonId);
  const relatedPlayers = relatedPlayerIds.length > 0
    ? await getCachedValue(`player:detail:${playerScopeVersion}:${player.id}:related:${relatedPlayerIds.join(",")}`, PLAYER_DETAIL_CACHE_TTL_MS, async () =>
        prisma.person.findMany({
          where: {
            id: { in: relatedPlayerIds },
          },
          include: {
            memberships: {
              include: { organization: true },
            },
          },
        }),
      )
    : [];
  const relatedPlayersById = new Map(relatedPlayers.map((related) => [related.id, related]));
  const relatedPlayersWithTags = relationPreviewEntries.flatMap((entry: PlayerRelationEntry) => {
    const related = relatedPlayersById.get(entry.relatedPersonId);

    if (!related) {
      return [];
    }

    return [{
        ...related,
        matchupCountLabel: interpolate(dictionary.players.matchupCount, { count: entry.matchupCount }),
        sharedTeamStage: entry.context.sharedTeamStages[0] ?? null,
        canViewHeadToHead: entry.hasHeadToHeadDetail,
    }];
  });
  const sharedPlayers = relatedPlayersWithTags.filter((related) => sharedRelationIds.has(related.id));
  const rivalPlayers = relatedPlayersWithTags.filter((related) => !sharedRelationIds.has(related.id));
  const previewCopy = relationPreviewCopy[locale];
  const hasPersonalBests = player.personalBests.length > 0;
  const hasRaceResults = sortedRaceResults.length > 0;
  const shouldShowPerformanceSections = player.type === "athlete" || hasPersonalBests || hasRaceResults;
  const seoTier = getPlayerSeoTier({
    memberships: player.memberships.length,
    personalBests: player.personalBests.length,
    results: totalRaceResults,
  });

  pageLogger.info("page_rendered", {
    path: `/${locale}/players/${slug}`,
    locale,
    slug,
    relation_count: relationPayload.topRelations.length,
    source_count: uniqueSources.length,
    total_race_results: totalRaceResults,
    seo_tier: seoTier,
  });
  const keyCompetitionNames = sortedRaceResults
    .slice(0, 5)
    .map((result) => result.race.competitionEdition.shortName ?? result.race.competitionEdition.officialName)
    .filter((name, index, list) => list.indexOf(name) === index);
  const highlightedCompetitionEditions = Array.from(
    new Map(
      sortedRaceResults.slice(0, 12).map((result) => [
        result.race.competitionEdition.slug,
        {
          slug: result.race.competitionEdition.slug,
          label: result.race.competitionEdition.shortName ?? result.race.competitionEdition.officialName,
        },
      ]),
    ).values(),
  ).slice(0, 4);
  const playerSummary = [
    `${player.displayNameJa}の人物データページです。`,
    currentMembership?.organization.nameJa ? `現在の所属は${currentMembership.organization.nameJa}です。` : null,
    university?.organization.nameJa ? `大学は${university.organization.nameJa}。` : null,
    highSchool?.organization.nameJa ? `高校は${highSchool.organization.nameJa}。` : null,
    player.personalBests.length > 0 ? `主要PBを${player.personalBests.length}件掲載しています。` : null,
    totalRaceResults > 0 ? `大会成績を${totalRaceResults}件掲載しています。` : null,
    keyCompetitionNames.length > 0 ? `主な大会として${keyCompetitionNames.join("、")}などを確認できます。` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const playerStatItems = [
    { label: "所属履歴", value: sortedMemberships.length },
    { label: "PB", value: player.personalBests.length },
    { label: "大会成績", value: totalRaceResults },
    { label: "関連選手", value: relatedPlayersWithTags.length },
  ];
  const playerJsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: player.displayNameJa,
    alternateName: [
      ...(compactJaName(player.displayNameJa) !== player.displayNameJa ? [compactJaName(player.displayNameJa)] : []),
      player.displayNameKana,
      player.displayNameRoman,
      player.displayNameZh,
      player.displayNameEn,
    ].filter(Boolean),
    description: playerSummary,
    birthDate: player.birthDate?.toISOString(),
    homeLocation: player.hometown
      ? {
          "@type": "Place",
          name: player.hometown,
        }
      : undefined,
    alumniOf: [highSchool?.organization, university?.organization]
      .filter((organization): organization is NonNullable<typeof organization> => Boolean(organization))
      .map((organization) => ({
        "@type": "SportsOrganization",
        name: organization.nameJa,
        url: buildLocalizedUrl(locale, `/organizations/${organization.slug}`),
      })),
    memberOf: [...new Map(player.memberships.map((membership) => [membership.organization.id, membership.organization])).values()]
      .slice(0, 6)
      .map((organization) => ({
        "@type": "SportsOrganization",
        name: organization.nameJa,
        url: buildLocalizedUrl(locale, `/organizations/${organization.slug}`),
      })),
    knowsAbout: ["駅伝", "陸上長距離", ...keyCompetitionNames].slice(0, 8),
    url: buildLocalizedUrl(locale, `/players/${player.slug}`),
  };
  const relatedPlayersJsonLd = relatedPlayersWithTags.length > 0
    ? {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: `${player.displayNameJa}の関連選手`,
        itemListElement: relatedPlayersWithTags.map((related, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: buildLocalizedUrl(locale, `/players/${related.slug}`),
          name: related.displayNameJa,
        })),
      }
    : null;
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "襷の系譜",
        item: buildLocalizedUrl(locale),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "人物一覧",
        item: buildLocalizedUrl(locale, "/players"),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: player.displayNameJa,
        item: buildLocalizedUrl(locale, `/players/${player.slug}`),
      },
    ],
  };

  return (
    <div className="min-h-screen bg-[#fbfaf7] text-[#1f2421]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(playerJsonLd) }}
      />
      {relatedPlayersJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(relatedPlayersJsonLd) }}
        />
      ) : null}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <SiteHeader locale={locale} path={`/players/${player.slug}`} />
      <main className="px-5 py-10">
        <div className="mx-auto max-w-6xl space-y-8">
          <Link className="inline-flex items-center gap-2 text-sm font-medium text-[#8a1f2d]" href={`/${locale}/players`}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {dictionary.players.backToList}
          </Link>

          <header className="border border-[#ded8cc] bg-white p-6">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#8a1f2d]">
                  {dictionary.players.profile}
                </p>
                <h1 className="mt-3 text-4xl font-semibold">{player.displayNameJa}</h1>
                <p className="mt-2 text-[#59615c]">
                  {[player.displayNameKana, player.displayNameRoman].filter(Boolean).join(" / ") || dictionary.common.emptyDash}
                </p>
                <p className="mt-4 max-w-3xl text-sm leading-7 text-[#59615c]">
                  {playerSummary}
                </p>
                <div className="mt-4 flex flex-wrap gap-2 text-sm">
                  {currentMembership?.organization ? (
                    <OrganizationInlineLink locale={locale} organization={currentMembership.organization} />
                  ) : null}
                  {university?.organization && university.organization.id !== currentMembership?.organization?.id ? (
                    <OrganizationInlineLink locale={locale} organization={university.organization} />
                  ) : null}
                  {highSchool?.organization &&
                  highSchool.organization.id !== currentMembership?.organization?.id &&
                  highSchool.organization.id !== university?.organization?.id ? (
                    <OrganizationInlineLink locale={locale} organization={highSchool.organization} />
                  ) : null}
                  {highlightedCompetitionEditions.map((edition) => (
                    <Link
                      className="border border-[#ded8cc] px-3 py-1 text-[#8a1f2d] underline-offset-4 hover:underline"
                      data-analytics-event="player_to_competition_click"
                      data-analytics-link-type="player_header_highlight"
                      href={`/${locale}/competitions/${edition.slug}`}
                      key={edition.slug}
                    >
                      {edition.label}
                    </Link>
                  ))}
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  {playerStatItems.map((item) => (
                    <div className="border border-[#e7e1d8] bg-[#fcfaf5] px-3 py-2" key={item.label}>
                      <dt className="text-xs uppercase tracking-[0.12em] text-[#8b938e]">{item.label}</dt>
                      <dd className="mt-1 text-lg font-semibold text-[#1f2421]">{item.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="border border-[#ded8cc] px-3 py-1 text-sm text-[#59615c]">
                  {dictionary.players.personType}: {formatPersonType(player.type, locale)}
                </span>
              </div>
            </div>
          </header>

          <section className="grid gap-5 md:grid-cols-2">
            <div className="border border-[#ded8cc] bg-white p-5">
              <h2 className="text-lg font-semibold">{dictionary.players.affiliation}</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#59615c]">{dictionary.players.currentAffiliation}</dt>
                  <dd className="font-medium">
                    {currentMembership?.organization ? (
                      <OrganizationInlineLink locale={locale} organization={currentMembership.organization} />
                    ) : (
                      dictionary.common.emptyDash
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#59615c]">{dictionary.players.university}</dt>
                  <dd className="font-medium">
                    {university?.organization ? (
                      <OrganizationInlineLink locale={locale} organization={university.organization} />
                    ) : (
                      dictionary.common.emptyDash
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#59615c]">{dictionary.players.grade}</dt>
                  <dd className="font-medium">
                    {currentUniversityGrade
                      ? interpolate(dictionary.players.gradeValue, { grade: currentUniversityGrade })
                      : dictionary.common.emptyDash}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#59615c]">{dictionary.players.highSchool}</dt>
                  <dd className="font-medium">
                    {highSchool?.organization ? (
                      <OrganizationInlineLink locale={locale} organization={highSchool.organization} />
                    ) : (
                      dictionary.common.emptyDash
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#59615c]">{dictionary.players.hometown}</dt>
                  <dd className="font-medium">{player.hometown ?? dictionary.common.emptyDash}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#59615c]">{dictionary.players.registeredPrefecture}</dt>
                  <dd className="font-medium">{player.registeredPrefecture ?? dictionary.common.emptyDash}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#59615c]">{dictionary.players.birthDate}</dt>
                  <dd className="font-medium">{formatDate(player.birthDate) || dictionary.common.emptyDash}</dd>
                </div>
              </dl>
            </div>

            {shouldShowPerformanceSections ? (
              <div className="border border-[#ded8cc] bg-white p-5">
                <h2 className="text-lg font-semibold">{dictionary.players.personalBest}</h2>
                {hasPersonalBests ? (
                  <div className="mt-4 divide-y divide-[#e7e1d8]">
                    {player.personalBests.map((pb) => (
                      <div className="py-4 text-sm" key={pb.id}>
                        <div className="flex items-baseline justify-between gap-4">
                          <p className="text-[#59615c]">{formatDiscipline(pb.discipline, locale)}</p>
                          <p className="text-xl font-semibold text-[#1f2421]">{pb.mark}</p>
                        </div>
                        <div className="mt-2 space-y-1 text-xs leading-5 text-[#59615c]">
                          <p>
                            {[formatDate(pb.achievedOn), pb.competitionName, pb.venue].filter(Boolean).join(" / ") ||
                              dictionary.common.emptyDash}
                          </p>
                          {isPublicSource(pb.source) ? (
                            <p>
                              <span className="mr-2 text-[#8b938e]">{dictionary.players.source}</span>
                              <SourceLink source={pb.source} />
                            </p>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-[#59615c]">{dictionary.common.emptyDash}</p>
                )}
              </div>
            ) : null}
          </section>

          <section className="border border-[#ded8cc] bg-white p-5">
            <h2 className="text-lg font-semibold">{dictionary.players.careerTimeline}</h2>
            <div className="mt-4 divide-y divide-[#e7e1d8]">
              {sortedMemberships.map((membership) => (
                <div className="grid gap-2 py-3 text-sm sm:grid-cols-[1fr_1fr_1fr]" key={membership.id}>
                  <span className="font-medium">
                    <OrganizationInlineLink locale={locale} organization={membership.organization} />
                  </span>
                  <span className="text-[#59615c]">{formatOrganizationType(membership.organization.type, locale)}</span>
                  <span className="text-[#59615c]">
                    {formatMembershipPeriod(membership, locale) || dictionary.common.emptyDash}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {shouldShowPerformanceSections ? (
            <section className="border border-[#ded8cc] bg-white p-5">
              <h2 className="text-lg font-semibold">{dictionary.players.raceRecord}</h2>
              {hasRaceResults ? (
                <>
            {totalRaceResults > sortedRaceResults.length ? (
              <p className="mt-4 text-sm text-[#59615c]">
                {interpolate(dictionary.players.resultCount, { count: totalRaceResults })}。{sortedRaceResults.length}
                件を新しい順で表示しています。
              </p>
            ) : null}
            <div className="mt-4 hidden md:block">
              <div>
                <div className="grid grid-cols-[0.8fr_1.45fr_1.1fr_0.8fr_0.55fr_1.35fr_1.1fr_1.25fr] border-b border-[#ded8cc] bg-[#f2eee7] px-3 py-2 text-xs font-semibold text-[#59615c]">
                  <span>{dictionary.players.raceDate}</span>
                  <span>{dictionary.players.raceName}</span>
                  <span>{dictionary.players.raceEvent}</span>
                  <span>{dictionary.players.raceMark}</span>
                  <span>{dictionary.players.raceRank}</span>
                  <span>{dictionary.players.raceNotes}</span>
                  <span>{dictionary.players.currentAffiliation}</span>
                  <span>{dictionary.players.source}</span>
                </div>
                <div className="divide-y divide-[#e7e1d8]">
                  {sortedRaceResults.map((result) => {
                    const edition = result.race.competitionEdition;
                    const raceDate = formatDate(result.race.startsAt ?? edition.startsOn);

                    return (
                      <div
                        className="grid grid-cols-[0.8fr_1.45fr_1.1fr_0.8fr_0.55fr_1.35fr_1.1fr_1.25fr] px-3 py-3 text-sm"
                        key={result.id}
                      >
                        <span className="text-[#59615c]">{raceDate || dictionary.common.emptyDash}</span>
                        {renderCompetitionEditionName({
                          locale,
                          edition,
                          analyticsEvent: "player_to_competition_click",
                          analyticsLinkType: "player_race_record",
                        })}
                        <span>{result.race.name}</span>
                        <span>{result.mark ? formatRaceMark(result.mark, locale) : dictionary.common.notEntered}</span>
                        <span>{formatRankWithNotes(result.rank, result.notes, locale) || dictionary.common.emptyDash}</span>
                        <span className="text-[#59615c]">
                          {formatRaceResultNotes(result.notes, locale) || dictionary.common.emptyDash}
                        </span>
                        <span className="text-[#59615c]">
                          {result.organization ? (
                            <OrganizationInlineLink locale={locale} muted organization={result.organization} />
                          ) : (
                            result.organizationNameSnapshot ?? dictionary.common.emptyDash
                          )}
                        </span>
                        <span className="text-[#59615c]">
                          {isPublicSource(result.source) ? <SourceLink source={result.source} /> : dictionary.common.emptyDash}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-3 md:hidden">
              {sortedRaceResults.map((result) => {
                const edition = result.race.competitionEdition;
                const raceDate = formatDate(result.race.startsAt ?? edition.startsOn);

                return (
                  <article className="border border-[#e7e1d8] p-4" key={result.id}>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium text-[#8b938e]">{raceDate || dictionary.common.emptyDash}</p>
                        <h3 className="mt-1 font-semibold">
                          {renderCompetitionEditionName({
                            locale,
                            edition,
                            analyticsEvent: "player_to_competition_click",
                            analyticsLinkType: "player_race_record_mobile",
                          })}
                        </h3>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-medium text-[#8b938e]">{dictionary.players.raceRank}</p>
                        <p className="font-semibold">{formatRankWithNotes(result.rank, result.notes, locale) || dictionary.common.emptyDash}</p>
                      </div>
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                      <div>
                        <dt className="text-xs font-medium text-[#8b938e]">{dictionary.players.raceEvent}</dt>
                        <dd className="mt-1">{result.race.name}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-[#8b938e]">{dictionary.players.raceMark}</dt>
                        <dd className="mt-1 font-semibold">{result.mark ? formatRaceMark(result.mark, locale) : dictionary.common.notEntered}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-[#8b938e]">{dictionary.players.currentAffiliation}</dt>
                        <dd className="mt-1">
                          {result.organization ? (
                            <OrganizationInlineLink locale={locale} muted organization={result.organization} />
                          ) : (
                            result.organizationNameSnapshot ?? dictionary.common.emptyDash
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-[#8b938e]">{dictionary.players.raceNotes}</dt>
                        <dd className="mt-1">{formatRaceResultNotes(result.notes, locale) || dictionary.common.emptyDash}</dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-xs font-medium text-[#8b938e]">{dictionary.players.source}</dt>
                        <dd className="mt-1 text-[#59615c]">
                          {isPublicSource(result.source) ? (
                            <SourceLink source={result.source} />
                          ) : (
                            dictionary.common.emptyDash
                          )}
                        </dd>
                      </div>
                    </dl>
                  </article>
                );
              })}
            </div>
                </>
              ) : (
                <p className="mt-4 text-sm text-[#59615c]">{dictionary.common.emptyDash}</p>
              )}
            </section>
          ) : null}

          {relatedPlayersWithTags.length > 0 ? (
            <section className="border border-[#ded8cc] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{dictionary.players.relationNetwork}</h2>
                </div>
                <Link
                  className="inline-flex items-center gap-1 text-sm font-medium text-[#8a1f2d] hover:underline"
                  href={`/${locale}/players/${player.slug}/relations`}
                >
                  {previewCopy.all}<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="mt-5 grid gap-8 lg:grid-cols-2">
                {([
                  { key: "shared", title: previewCopy.shared, hint: previewCopy.sharedHint, players: sharedPlayers },
                  { key: "rivals", title: previewCopy.rivals, hint: previewCopy.rivalHint, players: rivalPlayers },
                ] as const).filter((group) => group.players.length > 0).map((group) => (
                  <div key={group.key}>
                    <div className="border-b border-[#ded8cc] pb-2">
                      <h3 className="text-sm font-semibold text-[#8a1f2d]">{group.title}</h3>
                      <p className="mt-1 text-xs text-[#59615c]">{group.hint}</p>
                    </div>
                    <div className="divide-y divide-[#ece7de]">
                      {group.players.map((related) => (
                        <div className="flex min-h-16 items-center justify-between gap-3 py-3" key={related.id}>
                          <div className="min-w-0">
                            <Link
                              className="font-semibold text-[#1f2421] hover:text-[#8a1f2d]"
                              data-analytics-event="player_to_related_player_click"
                              data-analytics-link-type="related_player"
                              href={`/${locale}/players/${related.slug}`}
                            >
                              {related.displayNameJa}
                            </Link>
                            <p className="mt-1 text-xs text-[#59615c]">
                              {group.key === "shared" && related.sharedTeamStage
                                ? dictionary.players.sharedTeamStages[related.sharedTeamStage]
                                : related.matchupCountLabel}
                            </p>
                          </div>
                          {group.key === "shared" ? (
                            <span className="shrink-0 text-xs tabular-nums text-[#59615c]">{related.matchupCountLabel}</span>
                          ) : related.canViewHeadToHead ? (
                            <Link
                              className="shrink-0 text-xs font-medium text-[#8a1f2d] hover:underline"
                              data-analytics-event="player_to_head_to_head_click"
                              data-analytics-link-type="head_to_head"
                              href={`/${locale}/players/${player.slug}/head-to-head/${related.slug}`}
                            >
                              {dictionary.players.viewHeadToHead}
                            </Link>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className="border border-[#ded8cc] bg-white p-5">
            <h2 className="text-lg font-semibold">{dictionary.players.dataSource}</h2>
            <div className="mt-4 space-y-2 text-sm text-[#59615c]">
              {uniqueSources.map((source) =>
                source.url ? (
                  <a
                    className="flex items-center gap-2 underline-offset-4 hover:text-[#8a1f2d] hover:underline"
                    data-analytics-event="source_outbound_click"
                    data-analytics-link-type="source_directory"
                    href={source.url}
                    key={source.id}
                    rel="noreferrer"
                    target="_blank"
                  >
                    <span>{source.name}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                ) : (
                  <p className="flex items-center gap-2" key={source.id}>
                    <span>{source.name}</span>
                  </p>
                ),
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
