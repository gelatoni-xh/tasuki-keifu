import { localizeJapanPrefecture } from "@/lib/japan-prefectures";
import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound, permanentRedirect } from "next/navigation";
import type { Source } from "@prisma/client";
import { ArrowLeft, ArrowRight, ExternalLink, Flag, Medal, Network, Timer, UserRound } from "lucide-react";
import { CareerLineageBar } from "@/components/career-lineage-bar";
import { PlayerRaceResultsExpander } from "@/components/player-race-results-expander";
import { RankBadge } from "@/components/rank-badge";
import { SiteHeader } from "@/components/site-header";
import { ShareBar } from "@/components/share-bar";
import { getScopeVersion } from "@/lib/cache-invalidation";
import { getPlayerEkiden2027Badges, type PlayerEkiden2027EntryBadge } from "@/lib/ekiden-2027-spotlight";
import { NON_ENTRY_RACE_WHERE } from "@/lib/entry-races";
import { getTasukiTheme } from "@/lib/tasuki-colors";
import { createLogger } from "@/lib/logger";
import { getCachedValue } from "@/lib/server-cache";
import { prisma } from "@/lib/prisma";
import { formatDate, formatDiscipline, formatPersonType, formatRaceMark, formatRaceResultNotes, formatRankWithNotes } from "@/lib/format";
import { getDictionary, interpolate, isLocale, type Locale } from "@/lib/i18n";
import {
  formatMembershipPeriod,
  getCurrentMembership,
  getHighSchoolMembership,
  getJuniorHighSchoolMembership,
  getUniversityMembership,
  inferCurrentUniversityGrade,
  sortMembershipsByStartDate,
} from "@/lib/membership";
import { resolveFormerPersonSlug } from "@/lib/person-slug";
import { getPlayerRelations } from "@/lib/player-relations/get-player-relations";
import { isPublicCompetitionType } from "@/lib/public-competitions";
import { getPlayerSeoTier, shouldIndexPlayerPage } from "@/lib/seo";
import { localizeCompetitionEditionName, localizeOrganizationName, localizePersonName, localizeRaceName } from "@/lib/entity-localization";
import { buildLocalizedPlayerSeo } from "@/lib/seo-copy";
import { buildLocalizedUrl, buildPageMetadata, getSiteEntityIds, htmlLangMap } from "@/lib/site";
import type { PlayerRelationEntry } from "@/lib/player-relations/types";

type PlayerDetailPageProps = {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
};

export const revalidate = 1800;

const raceResultsPageSize = 30;
const PLAYER_METADATA_CACHE_TTL_MS = 1000 * 60 * 15;
const PLAYER_DETAIL_CACHE_TTL_MS = 1000 * 60 * 10;
const pageLogger = createLogger("player-detail-page");

const relationPreviewCopy = {
  ja: { shared: "共通の所属先", rivals: "レースで競った選手", sharedHint: "同じ組織に所属した選手", rivalHint: "対戦回数が多い選手", all: "関係を詳しく見る", allWithCount: "全{count}人を見る" },
  zh: { shared: "共同经历", rivals: "赛场交锋", sharedHint: "曾属于同一组织", rivalHint: "多次出现在同一赛场", all: "探索全部关系", allWithCount: "查看全部 {count} 人" },
  "zh-Hant": { shared: "共同經歷", rivals: "賽場交鋒", sharedHint: "曾屬於同一組織", rivalHint: "多次出現在同一賽場", all: "探索全部關係", allWithCount: "查看全部 {count} 人" },
  en: { shared: "Shared teams", rivals: "Race rivals", sharedHint: "Athletes with a shared organization", rivalHint: "Frequent head-to-head meetings", all: "Explore all connections", allWithCount: "View all {count}" },
  ko: { shared: "공통 소속", rivals: "경기 상대", sharedHint: "같은 조직에 소속된 선수", rivalHint: "여러 번 같은 경기에서 만난 선수", all: "모든 관계 보기", allWithCount: "전체 {count}명 보기" },
} as const;

function formatPlayerEkiden2027BadgeLabel(badge: PlayerEkiden2027EntryBadge, locale: Locale): string {
  const isHakone = badge.edition === "hakone-2027";
  const eventName =
    locale === "zh"
      ? isHakone
        ? "第103届箱根驿传"
        : "第71届新年驿传"
      : locale === "zh-Hant"
        ? isHakone
          ? "第103屆箱根驛傳"
          : "第71屆新年驛傳"
        : locale === "ko"
          ? isHakone
            ? "제103회 하코네 역전"
            : "제71회 뉴이어 역전"
          : locale === "en"
            ? isHakone
              ? "103rd Hakone"
              : "71st New Year Ekiden"
            : isHakone
              ? "第103回箱根駅伝"
              : "第71回ニューイヤー駅伝";

  if (badge.role === "starter" && badge.leg !== null) {
    const legLabel =
      locale === "en"
        ? `Leg ${badge.leg}`
        : locale === "ko"
          ? `${badge.leg}구 등록`
          : locale === "zh"
            ? `${badge.leg}区正选`
            : locale === "zh-Hant"
              ? `${badge.leg}區正選`
              : `${badge.leg}区登録`;
    return badge.liveMark ? `${eventName} ${legLabel} (${badge.liveMark})` : `${eventName} ${legLabel}`;
  }
  if (badge.role === "reserve") {
    const resLabel =
      locale === "en"
        ? "Reserve"
        : locale === "ko"
          ? "후보 등록"
          : locale === "zh"
            ? "替补名单"
            : locale === "zh-Hant"
              ? "候補名單"
              : "補欠登録";
    return `${eventName} ${resLabel}`;
  }
  const entryLabel =
    locale === "en"
      ? "Entered"
      : locale === "ko"
        ? "엔트리"
        : locale === "zh"
          ? "已报名"
          : locale === "zh-Hant"
            ? "已登錄"
            : "エントリー";
  return `${eventName} ${entryLabel}`;
}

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
  locale: Locale;
  edition: Parameters<typeof localizeCompetitionEditionName>[0] & {
    slug: string;
    isListed: boolean;
    competition: { type: import("@prisma/client").CompetitionType | null };
  };
  analyticsEvent: string;
  analyticsLinkType: string;
}) {
  const label = localizeCompetitionEditionName(edition, locale);

  if (!edition.isListed || !isPublicCompetitionType(edition.competition.type)) {
    return <span className="font-medium text-[#0c1117]">{label}</span>;
  }

  return (
    <Link
      className="font-medium text-[#0c1117] underline-offset-4 hover:underline"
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
            raceResults: {
              where: {
                race: NON_ENTRY_RACE_WHERE,
              },
            },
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
  const juniorHighSchool = getJuniorHighSchoolMembership(player.memberships);
  const originSchoolsLabel = [highSchool?.organization, juniorHighSchool?.organization]
    .filter((organization): organization is NonNullable<typeof organization> => Boolean(organization))
    .map((organization) => formatOrganizationLabel(organization))
    .join(" / ");
  const organizationVariants = Array.from(
    new Set(
      player.memberships.flatMap((membership) => buildOrganizationNameVariants(membership.organization)),
    ),
  );
  let title: string;
  let description: string;
  let keywords: string[];

  if (locale === "ja") {
    const titleFacts = [
      currentMembership?.organization ? `現在 ${formatOrganizationLabel(currentMembership.organization)}` : null,
      university?.organization ? `大学 ${formatOrganizationLabel(university.organization)}` : null,
      highSchool?.organization ? `高校 ${formatOrganizationLabel(highSchool.organization)}` : null,
    ].filter(Boolean);
    title =
      titleFacts.length > 0
        ? `${player.displayNameJa} | ${titleFacts.join(" | ")} | 記録・大会成績`
        : `${player.displayNameJa} | 所属・記録・大会成績`;
    description = [
      `${player.displayNameJa}の現在の所属・進路・出身高校・大学・PB・大会成績を確認できる人物資料ページです。`,
      currentMembership?.organization ? `現在の所属は${formatOrganizationLabel(currentMembership.organization)}です。` : null,
      university?.organization ? `大学は${formatOrganizationLabel(university.organization)}です。` : null,
      originSchoolsLabel ? `出身校は${originSchoolsLabel}です。` : null,
      player.personalBests.length > 0 ? `主要PBを${player.personalBests.length}件収録。` : null,
      player._count.raceResults > 0 ? `大会成績を${player._count.raceResults}件収録。` : null,
      "高校・大学・実業団の進路と所属変遷、関連大会、データ出典もあわせて確認できます。",
    ]
      .filter(Boolean)
      .join(" ");
    keywords = [
      player.displayNameJa,
      ...(compactJaName(player.displayNameJa) !== player.displayNameJa ? [compactJaName(player.displayNameJa)] : []),
      player.displayNameKana ?? "",
      ...organizationVariants,
      ...organizationVariants.map((name) => `${player.displayNameJa} ${name}`),
      `${player.displayNameJa} 現在`,
      `${player.displayNameJa} 進路`,
      `${player.displayNameJa} 大学`,
      `${player.displayNameJa} 高校`,
      `${player.displayNameJa} 出身`,
      "駅伝選手",
      "長距離",
      "大会成績",
      "PB",
    ].filter(Boolean);
  } else {
    const localizedSeo = buildLocalizedPlayerSeo({
      player,
      locale,
      currentOrg: currentMembership?.organization,
      universityOrg: university?.organization,
      highSchoolOrg: highSchool?.organization,
      pbCount: player.personalBests.length,
      resultCount: player._count.raceResults,
    });
    title = localizedSeo.title;
    description = localizedSeo.description;
    keywords = localizedSeo.keywords;
  }

  const metadata = buildPageMetadata({
    title,
    description,
    path: `/players/${slug}`,
    locale,
    keywords,
    useDynamicOgImage: true,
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
      className="inline-flex items-center gap-1 text-[#0c1117] underline-offset-4 hover:underline"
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
  locale: Locale;
  organization: Parameters<typeof localizeOrganizationName>[0] & { slug: string };
  muted?: boolean;
}) {
  return (
    <Link
      className={
        muted
          ? "text-slate-600 underline-offset-4 hover:text-[#0c1117] hover:underline"
          : "text-[#0c1117] underline-offset-4 hover:underline"
      }
      href={`/${locale}/organizations/${organization.slug}`}
    >
      {localizeOrganizationName(organization, locale)}
    </Link>
  );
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
    const redirectSlug = await resolveFormerPersonSlug(slug);
    if (redirectSlug && redirectSlug !== slug) {
      permanentRedirect(`/${locale}/players/${redirectSlug}`);
    }
    pageLogger.info("page_not_found", {
      path: `/${locale}/players/${slug}`,
      locale,
      slug,
      reason: "player_missing",
    });
    notFound();
  }

  const raceResults = await getCachedValue(`player:detail:${player.id}:race-results:all:${playerScopeVersion}`, PLAYER_DETAIL_CACHE_TTL_MS, async () =>
    prisma.raceResult.findMany({
      where: {
        personId: player.id,
        race: NON_ENTRY_RACE_WHERE,
        OR: [
          { race: { competitionEdition: { isListed: true } } },
          { mark: { not: null } },
        ],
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
    }),
  );
  const totalRaceResults = await getCachedValue(`player:detail:${player.id}:race-results-count:${playerScopeVersion}`, PLAYER_DETAIL_CACHE_TTL_MS, async () =>
    prisma.raceResult.count({
      where: {
        personId: player.id,
        race: NON_ENTRY_RACE_WHERE,
        OR: [
          { race: { competitionEdition: { isListed: true } } },
          { mark: { not: null } },
        ],
      },
    }),
  );

  const sortedMemberships = sortMembershipsByStartDate(player.memberships);
  const currentMembership = getCurrentMembership(player.memberships);
  const university = getUniversityMembership(player.memberships);
  const highSchool = getHighSchoolMembership(player.memberships);
  const juniorHighSchool = getJuniorHighSchoolMembership(player.memberships);
  const originSchools = [highSchool?.organization, juniorHighSchool?.organization].filter(
    (organization): organization is NonNullable<typeof organization> => Boolean(organization),
  );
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
        latestCompetitionName: entry.latestCompetitionName,
    }];
  });
  const totalRelationCount = relationPayload.topRelations.length;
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
    .map((result) => localizeCompetitionEditionName(result.race.competitionEdition, locale))
    .filter((name, index, list) => list.indexOf(name) === index);
  const highlightedCompetitionEditions = Array.from(
    new Map(
      sortedRaceResults
        .filter((result) => result.race.competitionEdition.isListed)
        .slice(0, 12)
        .map((result) => [
          result.race.competitionEdition.slug,
          {
            slug: result.race.competitionEdition.slug,
            label: localizeCompetitionEditionName(result.race.competitionEdition, locale),
          },
        ]),
    ).values(),
  ).slice(0, 4);
  const localizedPlayerName = localizePersonName(player, locale);
  const playerCopy = dictionary.players;
  const pbHighlightOrder = ["m5000", "m10000", "half_marathon", "marathon", "m3000sc", "m1500"];
  const highlightedPBs = [...player.personalBests]
    .sort((a, b) => {
      const ai = pbHighlightOrder.indexOf(a.discipline);
      const bi = pbHighlightOrder.indexOf(b.discipline);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    })
    .slice(0, 3)
    .map((pb) => `${formatDiscipline(pb.discipline, locale)} ${pb.mark}`);
  const highlightedPBsSentence =
    highlightedPBs.length > 0
      ? locale === "ja"
        ? `主な自己ベストは${highlightedPBs.join("・")}。`
        : locale === "zh"
          ? `主要个人最好成绩（PB）为 ${highlightedPBs.join("、")}。`
          : locale === "zh-Hant"
            ? `主要個人最佳成績（PB）為 ${highlightedPBs.join("、")}。`
            : locale === "ko"
              ? `주요 개인 최고 기록(PB)은 ${highlightedPBs.join(", ")}입니다.`
              : `Personal bests include ${highlightedPBs.join(", ")}.`
      : null;
  const playerSummary = [
    interpolate(playerCopy.profileIntro, { name: localizedPlayerName }),
    currentMembership && interpolate(playerCopy.profileAffiliation, { organization: localizeOrganizationName(currentMembership.organization, locale) }),
    university && interpolate(playerCopy.profileUniversity, { organization: localizeOrganizationName(university.organization, locale) }),
    highSchool && interpolate(playerCopy.profileHighSchool, { organization: localizeOrganizationName(highSchool.organization, locale) }),
    highlightedPBsSentence ?? (player.personalBests.length > 0 && interpolate(playerCopy.profilePBs, { count: player.personalBests.length })),
    totalRaceResults > 0 && interpolate(playerCopy.profileResults, { count: totalRaceResults }),
    keyCompetitionNames.length > 0 && interpolate(playerCopy.profileCompetitions, { competitions: new Intl.ListFormat(locale).format(keyCompetitionNames) }),
  ].filter(Boolean).join(" ");
  const latestModifiedMs = Math.max(
    player.updatedAt.getTime(),
    ...player.personalBests.map((pb) => pb.updatedAt.getTime()),
    ...sortedRaceResults.slice(0, 10).map((result) => result.updatedAt.getTime()),
  );
  const playerDateModified = new Date(latestModifiedMs).toISOString();
  const playerStatItems: Array<{ label: string; value: number; href?: string }> = [
    { label: playerCopy.careerTimeline, value: sortedMemberships.length },
    { label: playerCopy.personalBest, value: player.personalBests.length },
    { label: playerCopy.raceRecord, value: totalRaceResults },
    {
      label: playerCopy.relatedCountLabel,
      value: totalRelationCount,
      href: totalRelationCount > 0 ? `/${locale}/players/${player.slug}/relations` : undefined,
    },
  ];
  const siteEntityIds = getSiteEntityIds();
  const playerCanonicalUrl = buildLocalizedUrl(locale, `/players/${player.slug}`);
  const playerAlternateNames = Array.from(
    new Set(
      [
        player.displayNameJa,
        compactJaName(player.displayNameJa),
        player.displayNameKana,
        player.displayNameRoman,
        player.displayNameZh,
        player.displayNameEn,
      ].filter((value): value is string => Boolean(value) && value !== localizedPlayerName),
    ),
  );
  const playerJsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${playerCanonicalUrl}#person`,
    name: localizedPlayerName,
    alternateName: playerAlternateNames.length > 0 ? playerAlternateNames : undefined,
    description: playerSummary,
    inLanguage: htmlLangMap[locale],
    birthDate: player.birthDate?.toISOString(),
    homeLocation: player.hometown
      ? {
          "@type": "Place",
          name: localizeJapanPrefecture(player.hometown, locale),
        }
      : undefined,
    alumniOf: [juniorHighSchool?.organization, highSchool?.organization, university?.organization]
      .filter((organization): organization is NonNullable<typeof organization> => Boolean(organization))
      .map((organization) => {
        const orgUrl = buildLocalizedUrl(locale, `/organizations/${organization.slug}`);
        return {
          "@type": "SportsOrganization",
          "@id": `${orgUrl}#organization`,
          name: localizeOrganizationName(organization, locale),
          url: orgUrl,
        };
      }),
    memberOf: [...new Map(player.memberships.map((membership) => [membership.organization.id, membership.organization])).values()]
      .slice(0, 6)
      .map((organization) => {
        const orgUrl = buildLocalizedUrl(locale, `/organizations/${organization.slug}`);
        return {
          "@type": "SportsOrganization",
          "@id": `${orgUrl}#organization`,
          name: localizeOrganizationName(organization, locale),
          url: orgUrl,
        };
      }),
    knowsAbout: ["駅伝", "陸上長距離", ...keyCompetitionNames].slice(0, 8),
    url: playerCanonicalUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": playerCanonicalUrl,
      dateModified: playerDateModified,
      isPartOf: { "@id": siteEntityIds.dataset },
    },
  };
  const relatedPlayersJsonLd = relatedPlayersWithTags.length > 0
    ? {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: dictionary.players.relatedCountLabel,
        itemListElement: relatedPlayersWithTags.map((related, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: buildLocalizedUrl(locale, `/players/${related.slug}`),
          name: localizePersonName(related, locale),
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
        name: dictionary.common.home,
        item: buildLocalizedUrl(locale),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: dictionary.players.listTitle,
        item: buildLocalizedUrl(locale, "/players"),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: localizedPlayerName,
        item: buildLocalizedUrl(locale, `/players/${player.slug}`),
      },
    ],
  };

  const primaryOrgForTheme =
    currentMembership?.organization ??
    university?.organization ??
    highSchool?.organization ??
    juniorHighSchool?.organization;
  const tasukiTheme = getTasukiTheme(primaryOrgForTheme?.nameJa, primaryOrgForTheme?.type);
  const stageOrder: Record<string, number> = {
    junior_high_school: 1,
    high_school: 2,
    university: 3,
    corporate_team: 4,
    club: 5,
  };
  const filteredLineageMemberships = sortedMemberships.filter((membership) =>
    membership.organization.type in stageOrder,
  );
  const lineageSource = filteredLineageMemberships.length > 0 ? filteredLineageMemberships : sortedMemberships;
  const lineageSteps = [...lineageSource]
    .sort((a, b) => {
      const aYear = a.startDate?.getFullYear() ?? a.startYear ?? null;
      const bYear = b.startDate?.getFullYear() ?? b.startYear ?? null;
      if (aYear !== null && bYear !== null && aYear !== bYear) {
        return aYear - bYear;
      }
      const aStage = stageOrder[a.organization.type] ?? 99;
      const bStage = stageOrder[b.organization.type] ?? 99;
      if (aStage !== bStage) {
        return aStage - bStage;
      }
      if (aYear !== null && bYear === null) return -1;
      if (aYear === null && bYear !== null) return 1;
      return 0;
    })
    .map((membership) => ({
      id: membership.id,
      organization: membership.organization,
      periodLabel: formatMembershipPeriod(membership, locale) || dictionary.common.emptyDash,
      isCurrent: currentMembership?.id === membership.id,
      startDate: membership.startDate,
      endDate: membership.endDate,
      startYear: membership.startYear,
      endYear: membership.endYear,
      endState: membership.endState,
      role: membership.role,
    }));

  const ekiden2027Badges = await getPlayerEkiden2027Badges(player.id);

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-[#0c1117]">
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
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-3.5 py-1.5 text-xs font-bold text-[#0c1117] shadow-xs transition hover:border-[#0c1117] hover:text-[#0c1117]"
              href={`/${locale}/players`}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {dictionary.players.backToList}
            </Link>
            <ShareBar
              locale={locale}
              url={buildLocalizedUrl(locale, `/players/${player.slug}`)}
              title={`${localizedPlayerName} | ${dictionary.site.name}`}
            />
          </div>

          {/* Athlete Tasuki Light Editorial Hero */}
          <header
            className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-[#0c1117] shadow-xs"
            style={
              {
                "--tasuki-primary": tasukiTheme.primary,
                "--tasuki-secondary": tasukiTheme.secondary,
              } as React.CSSProperties
            }
          >
            <div className="tasuki-ribbon h-2.5 w-full" />
            <div
              className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full opacity-14 blur-3xl"
              style={{ backgroundColor: tasukiTheme.primary }}
              aria-hidden="true"
            />
            <div className="relative p-6 sm:p-8">
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-flex items-center rounded-full px-3 py-1 text-[0.68rem] font-bold uppercase tracking-[0.14em]"
                      style={{ backgroundColor: tasukiTheme.primary, color: tasukiTheme.onPrimary }}
                    >
                      {dictionary.players.profile}
                    </span>
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
                      {dictionary.players.personType}: {formatPersonType(player.type, locale)}
                    </span>
                    {currentUniversityGrade ? (
                      <span className="rounded-full bg-[#0c1117] px-3 py-1 text-xs font-bold text-white">
                        {interpolate(dictionary.players.gradeValue, { grade: currentUniversityGrade })}
                      </span>
                    ) : null}
                    {ekiden2027Badges.map((badge) => (
                      <Link
                        key={`${badge.edition}-${badge.team.slug}`}
                        href={`/${locale}/hubs/${badge.edition}?${badge.hubDeepLinkQuery}`}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
                          badge.role === "starter"
                            ? "bg-sky-600 text-white hover:bg-sky-700"
                            : "border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                        }`}
                      >
                        <Flag className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{formatPlayerEkiden2027BadgeLabel(badge, locale)}</span>
                      </Link>
                    ))}
                  </div>

                  <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0c1117] sm:text-5xl">
                    {localizedPlayerName}
                  </h1>
                  <p className="mt-2 text-xs tracking-wide text-slate-400 sm:text-sm">
                    {[player.displayNameKana, player.displayNameRoman].filter(Boolean).join(" / ") || dictionary.common.emptyDash}
                  </p>
                  <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-600">{playerSummary}</p>

                  <div className="mt-5 flex flex-wrap gap-2 text-xs">
                    {currentMembership?.organization ? (
                      <Link
                        href={`/${locale}/organizations/${currentMembership.organization.slug}`}
                        className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 font-bold text-[#0c1117] transition hover:border-[#0c1117] hover:bg-[#0c1117] hover:text-white"
                      >
                        <span
                          className="inline-block h-2 w-2 -skew-x-12 rounded-[1px]"
                          style={{ backgroundColor: getTasukiTheme(currentMembership.organization.nameJa, currentMembership.organization.type).primary }}
                          aria-hidden="true"
                        />
                        {localizeOrganizationName(currentMembership.organization, locale)}
                      </Link>
                    ) : null}
                    {university?.organization && university.organization.id !== currentMembership?.organization?.id ? (
                      <Link
                        href={`/${locale}/organizations/${university.organization.slug}`}
                        className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 font-semibold text-slate-700 transition hover:border-slate-400 hover:text-[#0c1117]"
                      >
                        <span
                          className="inline-block h-2 w-2 -skew-x-12 rounded-[1px]"
                          style={{ backgroundColor: getTasukiTheme(university.organization.nameJa, university.organization.type).primary }}
                          aria-hidden="true"
                        />
                        {localizeOrganizationName(university.organization, locale)}
                      </Link>
                    ) : null}
                    {highSchool?.organization &&
                    highSchool.organization.id !== currentMembership?.organization?.id &&
                    highSchool.organization.id !== university?.organization?.id ? (
                      <Link
                        href={`/${locale}/organizations/${highSchool.organization.slug}`}
                        className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 font-semibold text-slate-700 transition hover:border-slate-400 hover:text-[#0c1117]"
                      >
                        <span
                          className="inline-block h-2 w-2 -skew-x-12 rounded-[1px]"
                          style={{ backgroundColor: getTasukiTheme(highSchool.organization.nameJa, highSchool.organization.type).primary }}
                          aria-hidden="true"
                        />
                        {localizeOrganizationName(highSchool.organization, locale)}
                      </Link>
                    ) : null}
                    {juniorHighSchool?.organization &&
                    juniorHighSchool.organization.id !== currentMembership?.organization?.id &&
                    juniorHighSchool.organization.id !== university?.organization?.id &&
                    juniorHighSchool.organization.id !== highSchool?.organization?.id ? (
                      <Link
                        href={`/${locale}/organizations/${juniorHighSchool.organization.slug}`}
                        className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 font-semibold text-slate-700 transition hover:border-slate-400 hover:text-[#0c1117]"
                      >
                        <span
                          className="inline-block h-2 w-2 -skew-x-12 rounded-[1px]"
                          style={{ backgroundColor: getTasukiTheme(juniorHighSchool.organization.nameJa, juniorHighSchool.organization.type).primary }}
                          aria-hidden="true"
                        />
                        {localizeOrganizationName(juniorHighSchool.organization, locale)}
                      </Link>
                    ) : null}
                    {highlightedCompetitionEditions.map((edition) => (
                      <Link
                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-700 transition hover:border-[#0c1117] hover:text-[#0c1117]"
                        data-analytics-event="player_to_competition_click"
                        data-analytics-link-type="player_header_highlight"
                        href={`/${locale}/competitions/${edition.slug}`}
                        key={edition.slug}
                      >
                        {edition.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>

              <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-6 sm:grid-cols-4">
                {playerStatItems.map((item) =>
                  item.href ? (
                    <Link
                      key={item.label}
                      href={item.href}
                      className="group rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 transition hover:border-[#0c1117] hover:bg-white"
                    >
                      <dt className="flex items-center justify-between gap-1 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-slate-500">
                        <span>{item.label}</span>
                        <ArrowRight className="h-3 w-3 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#0c1117]" aria-hidden="true" />
                      </dt>
                      <dd className="stat-num mt-1 text-2xl font-extrabold text-[#0c1117]">{item.value}</dd>
                    </Link>
                  ) : (
                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3" key={item.label}>
                      <dt className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-slate-500">
                        {item.label}
                      </dt>
                      <dd className="stat-num mt-1 text-2xl font-extrabold text-[#0c1117]">{item.value}</dd>
                    </div>
                  ),
                )}
              </dl>
            </div>
          </header>

          {/* Visual Career Lineage (High School -> University -> Corporate) */}
          <CareerLineageBar
            locale={locale}
            title={dictionary.players.careerTimeline}
            steps={lineageSteps}
          />

          <section className="grid gap-6 md:grid-cols-2">
            <div className="panel">
              <div className="flex items-center gap-2 border-b border-black/8 pb-3">
                <UserRound className="h-4 w-4 text-[#0c1117]" aria-hidden="true" />
                <h2 className="text-lg font-bold text-[#0c1117]">{dictionary.players.affiliation}</h2>
              </div>
              <dl className="mt-4 divide-y divide-black/6 text-sm">
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="shrink-0 whitespace-nowrap text-slate-500">{dictionary.players.currentAffiliation}</dt>
                  <dd className="min-w-0 text-right font-semibold text-[#0c1117]">
                    {currentMembership?.organization ? (
                      <OrganizationInlineLink locale={locale} organization={currentMembership.organization} />
                    ) : (
                      dictionary.common.emptyDash
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="shrink-0 whitespace-nowrap text-slate-500">{dictionary.players.university}</dt>
                  <dd className="min-w-0 text-right font-semibold text-[#0c1117]">
                    {university?.organization ? (
                      <OrganizationInlineLink locale={locale} organization={university.organization} />
                    ) : (
                      dictionary.common.emptyDash
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="shrink-0 whitespace-nowrap text-slate-500">{dictionary.players.grade}</dt>
                  <dd className="min-w-0 text-right font-semibold text-[#0c1117]">
                    {currentUniversityGrade
                      ? interpolate(dictionary.players.gradeValue, { grade: currentUniversityGrade })
                      : dictionary.common.emptyDash}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="shrink-0 whitespace-nowrap text-slate-500">{dictionary.players.highSchool}</dt>
                  <dd className="flex min-w-0 flex-wrap items-center justify-end gap-x-1.5 gap-y-1 text-right font-semibold text-[#0c1117]">
                    {originSchools.length > 0 ? (
                      originSchools.map((organization, index) => (
                        <span className="inline-flex items-center gap-1.5" key={organization.id}>
                          {index > 0 ? <span className="text-slate-300">/</span> : null}
                          <OrganizationInlineLink locale={locale} organization={organization} />
                        </span>
                      ))
                    ) : (
                      dictionary.common.emptyDash
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="shrink-0 whitespace-nowrap text-slate-500">{dictionary.players.hometown}</dt>
                  <dd className="min-w-0 text-right font-semibold text-[#0c1117]">{localizeJapanPrefecture(player.hometown, locale) || dictionary.common.emptyDash}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="shrink-0 whitespace-nowrap text-slate-500">{dictionary.players.registeredPrefecture}</dt>
                  <dd className="min-w-0 text-right font-semibold text-[#0c1117]">{localizeJapanPrefecture(player.registeredPrefecture, locale) || dictionary.common.emptyDash}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="shrink-0 whitespace-nowrap text-slate-500">{dictionary.players.birthDate}</dt>
                  <dd className="stat-num min-w-0 text-right font-mono font-semibold text-[#0c1117]">
                    {formatDate(player.birthDate) || dictionary.common.emptyDash}
                  </dd>
                </div>
              </dl>
            </div>

            {shouldShowPerformanceSections ? (
              <div className="panel">
                <div className="flex items-center gap-2 border-b border-black/8 pb-3">
                  <Timer className="h-4 w-4 text-[#0c1117]" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-[#0c1117]">{dictionary.players.personalBest}</h2>
                </div>
                {hasPersonalBests ? (
                  <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3">
                    {player.personalBests.map((pb) => {
                      const pbMetaLine = [formatDate(pb.achievedOn), pb.competitionName, pb.venue]
                        .filter(Boolean)
                        .join(" / ");
                      const publicSource = isPublicSource(pb.source) ? pb.source : null;
                      return (
                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 sm:p-3.5" key={pb.id}>
                          <p className="text-[0.7rem] font-bold tracking-[0.06em] text-slate-500">
                            {formatDiscipline(pb.discipline, locale)}
                          </p>
                          <p className="stat-num mt-1.5 font-mono text-xl font-extrabold text-[#0c1117] sm:text-2xl">{pb.mark}</p>
                          <div className="mt-2 space-y-1 text-xs leading-5 text-slate-600">
                            {pbMetaLine || !publicSource ? (
                              <p>{pbMetaLine || dictionary.common.emptyDash}</p>
                            ) : null}
                            {publicSource ? (
                              <p className="line-clamp-2 break-words">
                                <span className="mr-1.5 text-slate-400">{dictionary.players.source}</span>
                                <SourceLink source={publicSource} />
                              </p>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-slate-600">{dictionary.common.emptyDash}</p>
                )}
              </div>
            ) : null}
          </section>

          {shouldShowPerformanceSections ? (
            <section className="panel">
              <div className="flex items-center gap-2 border-b border-black/8 pb-3">
                <Medal className="h-4 w-4 text-[#0c1117]" aria-hidden="true" />
                <h2 className="text-lg font-bold text-[#0c1117]">{dictionary.players.raceRecord}</h2>
              </div>
              {hasRaceResults ? (
                <PlayerRaceResultsExpander
                  total={totalRaceResults}
                  initialCount={raceResultsPageSize}
                  summaryText={interpolate(dictionary.players.recentResultsCount, {
                    total: totalRaceResults,
                    count: Math.min(raceResultsPageSize, sortedRaceResults.length),
                  })}
                  showAllLabel={
                    locale === "en"
                      ? `Show all (${totalRaceResults})`
                      : locale === "zh"
                        ? `展开全部 (${totalRaceResults} 条)`
                        : locale === "zh-Hant"
                          ? `展開全部 (${totalRaceResults} 筆)`
                          : locale === "ko"
                            ? `전체 보기 (${totalRaceResults}건)`
                            : `すべて表示（全${totalRaceResults}件）`
                  }
                  showLessLabel={
                    locale === "en"
                      ? `Show latest ${raceResultsPageSize}`
                      : locale === "zh"
                        ? `收起至最新 ${raceResultsPageSize} 条`
                        : locale === "zh-Hant"
                          ? `收合至最新 ${raceResultsPageSize} 筆`
                          : locale === "ko"
                            ? `최신 ${raceResultsPageSize}건만 보기`
                            : `最新${raceResultsPageSize}件のみ表示`
                  }
                >
                  <div className="mt-4 hidden md:block">
                    <div>
                      <div className="grid grid-cols-[0.8fr_1.45fr_1.1fr_0.8fr_0.6fr_1.3fr_1.1fr_1.2fr] rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs font-bold uppercase tracking-[0.05em] text-slate-500">
                        <span>{dictionary.players.raceDate}</span>
                        <span>{dictionary.players.raceName}</span>
                        <span>{dictionary.players.raceEvent}</span>
                        <span>{dictionary.players.raceMark}</span>
                        <span>{dictionary.players.raceRank}</span>
                        <span>{dictionary.players.raceNotes}</span>
                        <span>{dictionary.players.currentAffiliation}</span>
                        <span>{dictionary.players.source}</span>
                      </div>
                      <div className="divide-y divide-black/6">
                        {sortedRaceResults.map((result, index) => {
                          const edition = result.race.competitionEdition;
                          const raceDate = formatDate(result.race.startsAt ?? edition.startsOn);

                          return (
                            <div
                              data-extra-result={index >= raceResultsPageSize ? "true" : undefined}
                              className="grid grid-cols-[0.8fr_1.45fr_1.1fr_0.8fr_0.6fr_1.3fr_1.1fr_1.2fr] items-center px-3.5 py-3 text-sm transition hover:bg-slate-50/70"
                              key={result.id}
                            >
                              <span className="stat-num font-mono text-xs text-slate-500">{raceDate || dictionary.common.emptyDash}</span>
                              {renderCompetitionEditionName({
                                locale,
                                edition,
                                analyticsEvent: "player_to_competition_click",
                                analyticsLinkType: "player_race_record",
                              })}
                              <span className="text-[#0c1117]">{localizeRaceName(result.race.name, locale)}</span>
                              <span className="stat-num font-mono text-xs font-bold text-[#0c1117]">
                                {result.mark ? formatRaceMark(result.mark, locale) : dictionary.common.notEntered}
                              </span>
                              <span>
                                <RankBadge
                                  rank={result.rank}
                                  label={formatRankWithNotes(result.rank, result.notes, locale) || dictionary.common.emptyDash}
                                />
                              </span>
                              <span className="text-xs text-slate-500">
                                {formatRaceResultNotes(result.notes, locale) || dictionary.common.emptyDash}
                              </span>
                              <span className="text-xs text-slate-500">
                                {result.organization ? (
                                  <OrganizationInlineLink locale={locale} muted organization={result.organization} />
                                ) : (
                                  result.organizationNameSnapshot ?? dictionary.common.emptyDash
                                )}
                              </span>
                              <span className="text-xs text-slate-500">
                                {isPublicSource(result.source) ? <SourceLink source={result.source} /> : dictionary.common.emptyDash}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 space-y-3 md:hidden">
                    {sortedRaceResults.map((result, index) => {
                      const edition = result.race.competitionEdition;
                      const raceDate = formatDate(result.race.startsAt ?? edition.startsOn);

                      return (
                        <article
                          data-extra-result={index >= raceResultsPageSize ? "true" : undefined}
                          className="rounded-xl border border-black/8 bg-slate-50 p-4"
                          key={result.id}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="stat-num font-mono text-xs font-medium text-slate-400">{raceDate || dictionary.common.emptyDash}</p>
                              <h3 className="mt-1 font-bold leading-snug">
                                {renderCompetitionEditionName({
                                  locale,
                                  edition,
                                  analyticsEvent: "player_to_competition_click",
                                  analyticsLinkType: "player_race_record_mobile",
                                })}
                              </h3>
                            </div>
                            <div className="shrink-0 whitespace-nowrap text-right">
                              <p className="text-[0.68rem] font-semibold uppercase text-slate-400">{dictionary.players.raceRank}</p>
                              <p className="stat-num font-bold">{formatRankWithNotes(result.rank, result.notes, locale) || dictionary.common.emptyDash}</p>
                            </div>
                          </div>
                          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
                            <div>
                              <dt className="text-xs text-slate-400">{dictionary.players.raceEvent}</dt>
                              <dd className="mt-0.5 font-medium">{localizeRaceName(result.race.name, locale)}</dd>
                            </div>
                            <div>
                              <dt className="text-xs text-slate-400">{dictionary.players.raceMark}</dt>
                              <dd className="stat-num mt-0.5 font-mono font-bold">
                                {result.mark ? formatRaceMark(result.mark, locale) : dictionary.common.notEntered}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-xs text-slate-400">{dictionary.players.currentAffiliation}</dt>
                              <dd className="mt-0.5">
                                {result.organization ? (
                                  <OrganizationInlineLink locale={locale} muted organization={result.organization} />
                                ) : (
                                  result.organizationNameSnapshot ?? dictionary.common.emptyDash
                                )}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-xs text-slate-400">{dictionary.players.raceNotes}</dt>
                              <dd className="mt-0.5">{formatRaceResultNotes(result.notes, locale) || dictionary.common.emptyDash}</dd>
                            </div>
                            <div className="col-span-2">
                              <dt className="text-xs text-slate-400">{dictionary.players.source}</dt>
                              <dd className="mt-0.5 text-slate-500">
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
                </PlayerRaceResultsExpander>
              ) : (
                <p className="mt-4 text-sm text-slate-600">{dictionary.common.emptyDash}</p>
              )}
            </section>
          ) : null}

          {relatedPlayersWithTags.length > 0 ? (
            <section className="panel">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/8 pb-3">
                <div className="flex items-center gap-2">
                  <Network className="h-4 w-4 text-[#0c1117]" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-[#0c1117]">{dictionary.players.relationNetwork}</h2>
                </div>
                <Link
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-[#0c1117] transition hover:border-[#0c1117] hover:bg-[#0c1117] hover:text-white"
                  href={`/${locale}/players/${player.slug}/relations`}
                >
                  {totalRelationCount > 0
                    ? interpolate(previewCopy.allWithCount, { count: totalRelationCount })
                    : previewCopy.all}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="mt-5 grid gap-8 lg:grid-cols-2">
                {([
                  { key: "shared", title: previewCopy.shared, hint: previewCopy.sharedHint, players: sharedPlayers },
                  { key: "rivals", title: previewCopy.rivals, hint: previewCopy.rivalHint, players: rivalPlayers },
                ] as const).filter((group) => group.players.length > 0).map((group) => (
                  <div key={group.key}>
                    <div className="border-b border-black/8 pb-2">
                      <h3 className="text-sm font-bold text-[#0c1117]">{group.title}</h3>
                      <p className="mt-1 text-xs text-slate-500">{group.hint}</p>
                    </div>
                    <div className="divide-y divide-black/6">
                      {group.players.map((related) => {
                        const subtitle =
                          group.key === "shared" && related.sharedTeamStage
                            ? dictionary.players.sharedTeamStages[related.sharedTeamStage]
                            : related.latestCompetitionName;

                        return (
                          <div className="flex min-h-14 items-center justify-between gap-3 py-3" key={related.id}>
                            <div className="min-w-0">
                              <Link
                                className="font-bold text-[#0c1117] transition hover:underline"
                                data-analytics-event="player_to_related_player_click"
                                data-analytics-link-type="related_player"
                                href={`/${locale}/players/${related.slug}`}
                              >
                                {localizePersonName(related, locale)}
                              </Link>
                              {subtitle ? (
                                <p className="mt-0.5 truncate text-xs text-slate-500">{subtitle}</p>
                              ) : null}
                            </div>
                            {related.canViewHeadToHead ? (
                              <Link
                                className="stat-num inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 font-mono text-xs font-bold text-[#0c1117] transition hover:border-[#0c1117] hover:bg-[#0c1117] hover:text-white"
                                data-analytics-event="player_to_head_to_head_click"
                                data-analytics-link-type={
                                  group.key === "shared" ? "head_to_head_shared_team" : "head_to_head"
                                }
                                href={`/${locale}/players/${player.slug}/head-to-head/${related.slug}`}
                                title={dictionary.players.viewHeadToHead}
                              >
                                <span>{related.matchupCountLabel}</span>
                                <ArrowRight className="h-3 w-3" aria-hidden="true" />
                              </Link>
                            ) : (
                              <span className="stat-num shrink-0 rounded-full bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-500">
                                {related.matchupCountLabel}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className="panel">
            <h2 className="border-b border-black/8 pb-3 text-lg font-bold text-[#0c1117]">{dictionary.players.dataSource}</h2>
            <div className="mt-4 space-y-2 text-sm text-slate-500">
              {uniqueSources.map((source) =>
                source.url ? (
                  <a
                    className="flex items-center gap-2 underline-offset-4 hover:text-[#0c1117] hover:underline"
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
