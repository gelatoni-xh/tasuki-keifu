import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound } from "next/navigation";
import type { EventDiscipline } from "@prisma/client";
import { ArrowRight, BarChart3, MapPin, Timer, Users } from "lucide-react";
import { HeadToHeadHistoryPanel, type HeadToHeadHistoryItemView } from "@/components/head-to-head-history-panel";
import { HeadToHeadSwitcher, type HeadToHeadOpponentOption } from "@/components/head-to-head-switcher";
import { PageShell } from "@/components/page-shell";
import { ShareBar } from "@/components/share-bar";
import {
  localizeCompetitionEditionName,
  localizeOrganizationName,
  localizePersonName,
  localizeRaceName,
} from "@/lib/entity-localization";
import {
  formatDate,
  formatDiscipline,
  formatOrganizationType,
  formatRaceMark,
  formatRaceResultNotes,
  formatRankWithNotes,
} from "@/lib/format";
import { getDictionary, interpolate, isLocale, type Locale } from "@/lib/i18n";
import { localizeJapanPrefecture } from "@/lib/japan-prefectures";
import {
  getCurrentMembership,
  getHighSchoolMembership,
  getJuniorHighSchoolMembership,
  getUniversityMembership,
  inferCurrentUniversityGrade,
} from "@/lib/membership";
import { getPlayerHeadToHead } from "@/lib/player-relations/get-player-head-to-head";
import { getPlayerRelations } from "@/lib/player-relations/get-player-relations";
import { headToHeadCopy, type HeadToHeadCopy } from "@/lib/player-relations/head-to-head-copy";
import {
  buildPersonalBestComparisons,
  formatHeadToHeadMarkDiff,
} from "@/lib/player-relations/head-to-head-helpers";
import type {
  HeadToHeadBreakdownRow,
  HeadToHeadCategory,
  HeadToHeadMatch,
  RelationStageKey,
} from "@/lib/player-relations/types";
import { prisma } from "@/lib/prisma";
import { isPublicCompetitionType } from "@/lib/public-competitions";
import { buildLocalizedUrl, buildPageMetadata } from "@/lib/site";
import { getTasukiTheme, type TasukiTheme } from "@/lib/tasuki-colors";

type HeadToHeadPageProps = {
  params: Promise<{
    locale: string;
    slug: string;
    rightSlug: string;
  }>;
};

const CONTRAST_FALLBACK_THEME: TasukiTheme = {
  primary: "#1e293b",
  secondary: "#475569",
  onPrimary: "#ffffff",
  tint: "#f1f5f9",
};

function resolveDistinctThemes({
  leftPrimaryOrg,
  rightPrimaryOrg,
  rightFallbackOrg,
}: {
  leftPrimaryOrg: { nameJa: string; type: import("@prisma/client").OrganizationType } | null | undefined;
  rightPrimaryOrg: { nameJa: string; type: import("@prisma/client").OrganizationType } | null | undefined;
  rightFallbackOrg: { nameJa: string; type: import("@prisma/client").OrganizationType } | null | undefined;
}): { leftTheme: TasukiTheme; rightTheme: TasukiTheme } {
  const leftTheme = getTasukiTheme(leftPrimaryOrg?.nameJa, leftPrimaryOrg?.type);
  const rightRawTheme = getTasukiTheme(rightPrimaryOrg?.nameJa, rightPrimaryOrg?.type);

  if (rightRawTheme.primary.toLowerCase() !== leftTheme.primary.toLowerCase()) {
    return { leftTheme, rightTheme: rightRawTheme };
  }

  if (rightFallbackOrg) {
    const fallbackTheme = getTasukiTheme(rightFallbackOrg.nameJa, rightFallbackOrg.type);
    if (fallbackTheme.primary.toLowerCase() !== leftTheme.primary.toLowerCase()) {
      return { leftTheme, rightTheme: fallbackTheme };
    }
  }

  return {
    leftTheme,
    rightTheme:
      leftTheme.primary.toLowerCase() === CONTRAST_FALLBACK_THEME.primary
        ? { primary: "#0f766e", secondary: "#14b8a6", onPrimary: "#ffffff", tint: "#f0fdfa" }
        : CONTRAST_FALLBACK_THEME,
  };
}

function formatYearSpan(firstIso: string | null, latestIso: string | null): string | null {
  const firstYear = firstIso?.slice(0, 4);
  const latestYear = latestIso?.slice(0, 4);
  if (!firstYear || !latestYear) {
    return null;
  }
  return firstYear === latestYear ? firstYear : `${firstYear}–${latestYear}`;
}

function formatMatchOutcomeLabel({
  t,
  match,
  leftName,
  rightName,
}: {
  t: HeadToHeadCopy;
  match: HeadToHeadMatch;
  leftName: string;
  rightName: string;
}): string {
  if (match.hasDns) {
    return t.dnsMatchLabel;
  }

  const rankDiff = match.comparison.rankDiff === null ? null : Math.abs(match.comparison.rankDiff);
  const markDiff = formatHeadToHeadMarkDiff(match.comparison.markDiffMillis);

  if (match.comparison.status === "left_ahead" || match.comparison.status === "right_ahead") {
    const winnerName = match.comparison.status === "left_ahead" ? leftName : rightName;
    if (rankDiff !== null && rankDiff > 0 && markDiff) {
      return t.aheadRankAndMark(winnerName, rankDiff, markDiff);
    }
    if (rankDiff !== null && rankDiff > 0) {
      return t.aheadRankOnly(winnerName, rankDiff);
    }
    if (markDiff) {
      return t.aheadMarkOnly(winnerName, markDiff);
    }
    return winnerName;
  }

  if (match.comparison.status === "tie") {
    return t.tieLabel;
  }

  return t.dnfOrUncomparableLabel;
}

function BreakdownGroup({
  title,
  rows,
  formatLabel,
  leftColor,
  rightColor,
  comparableNote,
}: {
  title: string;
  rows: HeadToHeadBreakdownRow[];
  formatLabel: (key: string) => string;
  leftColor: string;
  rightColor: string;
  comparableNote: (comparable: number, total: number) => string;
}) {
  if (rows.length === 0) {
    return null;
  }

  return (
    <div>
      <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">{title}</h3>
      <div className="mt-2.5 space-y-2.5">
        {rows.map((row) => {
          const decided = row.leftAhead + row.rightAhead + row.tie;
          const leftPct = decided > 0 ? (row.leftAhead / decided) * 100 : 50;
          const tiePct = decided > 0 ? (row.tie / decided) * 100 : 0;
          const rightPct = decided > 0 ? (row.rightAhead / decided) * 100 : 50;

          return (
            <div key={row.key} className="rounded-xl border border-slate-200/70 bg-slate-50/50 px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#0c1117]">{formatLabel(row.key)}</span>
                <div className="flex items-center gap-2">
                  {row.comparable < row.total ? (
                    <span className="text-[0.68rem] text-slate-400">
                      {comparableNote(row.comparable, row.total)}
                    </span>
                  ) : null}
                  <span className="stat-num font-mono font-extrabold text-[#0c1117]">
                    {row.leftAhead} – {row.rightAhead}
                    {row.tie > 0 ? <span className="ml-1 font-normal text-slate-400">({row.tie})</span> : null}
                  </span>
                </div>
              </div>
              <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                {decided > 0 ? (
                  <>
                    <div style={{ width: `${leftPct}%`, backgroundColor: leftColor }} />
                    {tiePct > 0 ? <div style={{ width: `${tiePct}%`, backgroundColor: "#cbd5e1" }} /> : null}
                    <div style={{ width: `${rightPct}%`, backgroundColor: rightColor }} />
                  </>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export async function generateMetadata({ params }: HeadToHeadPageProps): Promise<Metadata> {
  const { locale: localeParam, slug, rightSlug } = await params;

  if (!isLocale(localeParam)) {
    return {};
  }

  const people = await prisma.person.findMany({
    where: {
      slug: { in: [slug, rightSlug] },
    },
    select: {
      slug: true,
      displayNameJa: true,
      displayNameKana: true,
      displayNameRoman: true,
      displayNameZh: true,
      displayNameEn: true,
    },
  });

  if (people.length !== 2) {
    return {};
  }

  const left = people.find((person) => person.slug === slug);
  const right = people.find((person) => person.slug === rightSlug);

  if (!left || !right) {
    return {};
  }

  const copy = getDictionary(localeParam).players;
  const names = { left: localizePersonName(left, localeParam), right: localizePersonName(right, localeParam) };
  const metadata = buildPageMetadata({
    title: interpolate(copy.headToHeadTitle, names),
    description: interpolate(copy.headToHeadDescription, names),
    path: `/players/${slug}/head-to-head/${rightSlug}`,
    locale: localeParam,
    useDynamicOgImage: true,
  });

  metadata.robots = {
    index: false,
    follow: true,
    googleBot: {
      index: false,
      follow: true,
    },
  };

  return metadata;
}

export default async function HeadToHeadPage({ params }: HeadToHeadPageProps) {
  const { locale: localeParam, slug, rightSlug } = await params;

  if (!isLocale(localeParam) || slug === rightSlug) {
    notFound();
  }

  const locale: Locale = localeParam;
  const dictionary = getDictionary(locale);
  const t = headToHeadCopy[locale];

  const people = await prisma.person.findMany({
    where: {
      slug: { in: [slug, rightSlug] },
    },
    select: {
      id: true,
      slug: true,
      displayNameJa: true,
      displayNameKana: true,
      displayNameRoman: true,
      displayNameZh: true,
      displayNameEn: true,
      birthDate: true,
      hometown: true,
      memberships: {
        include: {
          organization: true,
        },
      },
      personalBests: {
        select: {
          discipline: true,
          mark: true,
          markMillis: true,
          achievedOn: true,
        },
      },
    },
  });

  if (people.length !== 2) {
    notFound();
  }

  const leftPlayer = people.find((person) => person.slug === slug);
  const rightPlayer = people.find((person) => person.slug === rightSlug);

  if (!leftPlayer || !rightPlayer) {
    notFound();
  }

  const [payload, leftRelations] = await Promise.all([
    getPlayerHeadToHead(leftPlayer.id, rightPlayer.id),
    getPlayerRelations(leftPlayer.id),
  ]);

  if (payload.summary.matchupCount < 5) {
    notFound();
  }

  // Opponent switcher options from leftPlayer's other >=5 matchup relations
  const h2hRelations = leftRelations.topRelations
    .filter((entry) => entry.hasHeadToHeadDetail)
    .sort((a, b) => b.matchupCount - a.matchupCount)
    .slice(0, 25);
  const opponentIds = h2hRelations.map((entry) => entry.relatedPersonId);
  const opponentPeople =
    opponentIds.length > 0
      ? await prisma.person.findMany({
          where: { id: { in: opponentIds } },
          select: {
            id: true,
            slug: true,
            displayNameJa: true,
            displayNameKana: true,
            displayNameRoman: true,
            displayNameZh: true,
            displayNameEn: true,
          },
        })
      : [];
  const opponentById = new Map(opponentPeople.map((person) => [person.id, person]));
  const opponentOptionMap = new Map<string, HeadToHeadOpponentOption>();
  for (const entry of h2hRelations) {
    const person = opponentById.get(entry.relatedPersonId);
    if (!person) continue;
    opponentOptionMap.set(person.slug, {
      slug: person.slug,
      name: localizePersonName(person, locale),
      matchupCount: entry.matchupCount,
    });
  }
  const leftName = localizePersonName(leftPlayer, locale);
  const rightName = localizePersonName(rightPlayer, locale);
  if (!opponentOptionMap.has(rightPlayer.slug)) {
    opponentOptionMap.set(rightPlayer.slug, {
      slug: rightPlayer.slug,
      name: rightName,
      matchupCount: payload.summary.matchupCount,
    });
  }
  const opponentOptions = [...opponentOptionMap.values()];

  // Athlete profile summaries & Tasuki themes
  const leftCurrent = getCurrentMembership(leftPlayer.memberships);
  const leftUniversity = getUniversityMembership(leftPlayer.memberships);
  const leftHighSchool = getHighSchoolMembership(leftPlayer.memberships);
  const leftJuniorHigh = getJuniorHighSchoolMembership(leftPlayer.memberships);
  const leftGrade = inferCurrentUniversityGrade(leftUniversity);

  const rightCurrent = getCurrentMembership(rightPlayer.memberships);
  const rightUniversity = getUniversityMembership(rightPlayer.memberships);
  const rightHighSchool = getHighSchoolMembership(rightPlayer.memberships);
  const rightJuniorHigh = getJuniorHighSchoolMembership(rightPlayer.memberships);
  const rightGrade = inferCurrentUniversityGrade(rightUniversity);

  const leftPrimaryOrg =
    leftCurrent?.organization ??
    leftUniversity?.organization ??
    leftHighSchool?.organization ??
    leftJuniorHigh?.organization;
  const rightPrimaryOrg =
    rightCurrent?.organization ??
    rightUniversity?.organization ??
    rightHighSchool?.organization ??
    rightJuniorHigh?.organization;

  const { leftTheme, rightTheme } = resolveDistinctThemes({
    leftPrimaryOrg,
    rightPrimaryOrg,
    rightFallbackOrg: rightUniversity?.organization ?? rightHighSchool?.organization,
  });

  const buildOrgChips = (
    current: typeof leftCurrent,
    university: typeof leftUniversity,
    highSchool: typeof leftHighSchool,
  ) => {
    const seen = new Set<string>();
    const chips: Array<{ roleLabel: string; org: NonNullable<typeof leftPrimaryOrg> }> = [];
    for (const item of [
      { roleLabel: t.currentOrgLabel, org: current?.organization },
      { roleLabel: t.universityOrgLabel, org: university?.organization },
      { roleLabel: t.highSchoolOrgLabel, org: highSchool?.organization },
    ]) {
      if (!item.org || seen.has(item.org.id)) continue;
      seen.add(item.org.id);
      chips.push({ roleLabel: item.roleLabel, org: item.org });
    }
    return chips;
  };

  const leftOrgChips = buildOrgChips(leftCurrent, leftUniversity, leftHighSchool);
  const rightOrgChips = buildOrgChips(rightCurrent, rightUniversity, rightHighSchool);

  const yearSpan = formatYearSpan(payload.summary.firstMatchAt, payload.summary.latestMatchAt);
  const activeStageCount = payload.summary.breakdowns.byStage.length;
  const activeDisciplineCount = payload.summary.breakdowns.byDiscipline.length;

  const decidedTotal =
    payload.summary.leftAheadCount + payload.summary.rightAheadCount + payload.summary.tieCount;
  const leftWinPct = decidedTotal > 0 ? (payload.summary.leftAheadCount / decidedTotal) * 100 : 50;
  const tiePct = decidedTotal > 0 ? (payload.summary.tieCount / decidedTotal) * 100 : 0;
  const rightWinPct = decidedTotal > 0 ? (payload.summary.rightAheadCount / decidedTotal) * 100 : 50;

  const editorialSummary = t.summaryEditorial({
    started: payload.summary.startedMatchupCount,
    comparable: payload.summary.comparableCount,
    leftName,
    rightName,
    leftAhead: payload.summary.leftAheadCount,
    rightAhead: payload.summary.rightAheadCount,
    tie: payload.summary.tieCount,
    yearSpan,
    stageCount: activeStageCount,
  });

  const pbComparisons = buildPersonalBestComparisons(
    leftPlayer.personalBests,
    rightPlayer.personalBests,
  );

  const hasSharedContext =
    payload.context.sharedOrganizations.length > 0 || Boolean(payload.context.sharedHometownName);

  const showCategoryBreakdown = payload.summary.breakdowns.byCategory.length >= 2;
  const showDisciplineBreakdown = payload.summary.breakdowns.byDiscipline.length >= 2;
  const showStageBreakdown = payload.summary.breakdowns.byStage.length >= 2;
  const hasBreakdowns = showCategoryBreakdown || showDisciplineBreakdown || showStageBreakdown;

  // Prepare serializable match view models for the interactive client history panel
  const historyItems: HeadToHeadHistoryItemView[] = payload.matches.map((match) => {
    const competitionLabel = match.competitionEdition
      ? localizeCompetitionEditionName(match.competitionEdition, locale)
      : match.competitionName;
    const competitionHref =
      match.competitionEditionSlug &&
      match.competitionEditionIsListed &&
      isPublicCompetitionType(match.competitionType)
        ? `/${locale}/competitions/${match.competitionEditionSlug}`
        : null;

    const toSideView = (side: HeadToHeadMatch["left"]) => {
      const orgName = side.organization
        ? localizeOrganizationName(side.organization, locale)
        : side.organizationNameSnapshot;
      const orgTheme = side.organization
        ? getTasukiTheme(side.organization.nameJa, side.organization.type)
        : null;
      const rankLabel =
        formatRankWithNotes(side.rank, side.notes, locale) || dictionary.common.emptyDash;
      const markLabel = side.mark
        ? formatRaceMark(side.mark, locale)
        : dictionary.common.notEntered;
      const notesLabel = formatRaceResultNotes(side.notes, locale) || null;

      return {
        rank: side.rank,
        rankLabel,
        markLabel,
        notesLabel,
        isDns: side.isDns,
        orgName,
        orgSlug: side.organization ? `/${locale}/organizations/${side.organization.slug}` : null,
        orgColor: orgTheme?.primary ?? null,
      };
    };

    return {
      raceId: match.raceId,
      raceDate: formatDate(match.raceDate ? new Date(match.raceDate) : null) || null,
      competitionLabel,
      competitionHref,
      raceLabel: localizeRaceName(match.raceName, locale),
      category: match.category,
      stage: match.stage,
      stageLabel: match.stage ? t.stageLabels[match.stage] : null,
      hasDns: match.hasDns,
      status: match.comparison.status,
      outcomeLabel: formatMatchOutcomeLabel({ t, match, leftName, rightName }),
      left: toSideView(match.left),
      right: toSideView(match.right),
    };
  });

  const pageUrl = buildLocalizedUrl(locale, `/players/${slug}/head-to-head/${rightSlug}`);
  const pageTitle = interpolate(dictionary.players.headToHeadTitle, {
    left: leftName,
    right: rightName,
  });

  const athleteCards = [
    {
      side: "left" as const,
      player: leftPlayer,
      name: leftName,
      theme: leftTheme,
      orgChips: leftOrgChips,
      grade: leftGrade,
    },
    {
      side: "right" as const,
      player: rightPlayer,
      name: rightName,
      theme: rightTheme,
      orgChips: rightOrgChips,
      grade: rightGrade,
    },
  ];

  const ekidenSharePct =
    payload.summary.startedMatchupCount > 0
      ? Math.round((payload.summary.ekidenStartedMatchupCount / payload.summary.startedMatchupCount) * 100)
      : 0;

  return (
    <PageShell locale={locale} path={`/players/${slug}/head-to-head/${rightSlug}`}>
      {/* Top Navigation + Swap + Rival Switcher */}
      <HeadToHeadSwitcher
        locale={locale}
        leftSlug={leftPlayer.slug}
        rightSlug={rightPlayer.slug}
        leftName={leftName}
        opponentOptions={opponentOptions}
      />

      {/* Dual-Tasuki Matchup Hero */}
      <header className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div
          className="h-2.5 w-full"
          style={{
            backgroundImage: `linear-gradient(115deg, ${leftTheme.primary} 0%, ${leftTheme.primary} 49.5%, ${rightTheme.primary} 50.5%, ${rightTheme.primary} 100%)`,
          }}
        />
        <div className="p-5 sm:p-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="page-kicker">{t.kicker}</p>
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0c1117] sm:text-4xl">
                {pageTitle}
              </h1>
            </div>
            <div className="shrink-0">
              <ShareBar
                locale={locale}
                url={pageUrl}
                title={pageTitle}
                shareText={`${leftName} vs ${rightName} (${payload.summary.leftAheadCount}–${payload.summary.rightAheadCount})`}
              />
            </div>
          </div>

          <p className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-sm leading-6 text-slate-600">
            {editorialSummary}
          </p>

          {/* 3-Column Scoreboard Stage */}
          <div className="mt-6 grid items-stretch gap-4 lg:grid-cols-[1fr_minmax(220px,260px)_1fr]">
            {/* Left Athlete Card */}
            {athleteCards.slice(0, 1).map(({ player, name, theme, orgChips, grade }) => (
              <div
                key={player.id}
                className="relative flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200/80 bg-white p-4 pl-5 shadow-2xs"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-1.5"
                  style={{ backgroundColor: theme.primary }}
                />
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/${locale}/players/${player.slug}`}
                        className="group inline-flex items-center gap-1.5 text-lg font-extrabold text-[#0c1117] underline-offset-4 hover:underline sm:text-xl"
                      >
                        <span className="truncate">{name}</span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#0c1117]" aria-hidden="true" />
                      </Link>
                      {player.displayNameKana || player.displayNameRoman ? (
                        <p className="mt-0.5 truncate text-xs text-slate-400">
                          {locale === "en" ? player.displayNameRoman ?? player.displayNameKana : player.displayNameKana ?? player.displayNameRoman}
                        </p>
                      ) : null}
                    </div>
                    {grade ? (
                      <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[0.68rem] font-bold text-slate-600">
                        {interpolate(dictionary.players.gradeValue, { grade })}
                      </span>
                    ) : null}
                  </div>

                  {orgChips.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {orgChips.map(({ roleLabel, org }) => {
                        const chipTheme = getTasukiTheme(org.nameJa, org.type);
                        return (
                          <Link
                            key={org.id}
                            href={`/${locale}/organizations/${org.slug}`}
                            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-slate-50/80 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-[#0c1117] hover:bg-white hover:text-[#0c1117]"
                          >
                            <span
                              aria-hidden="true"
                              className="inline-block h-2 w-2 rounded-full"
                              style={{ backgroundColor: chipTheme.primary }}
                            />
                            <span className="text-[0.68rem] text-slate-400">{roleLabel}</span>
                            <span>{localizeOrganizationName(org, locale)}</span>
                          </Link>
                        );
                      })}
                    </div>
                  ) : null}
                </div>

                {player.hometown || player.birthDate ? (
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                    {player.hometown ? <span>{localizeJapanPrefecture(player.hometown, locale)}</span> : null}
                    {player.birthDate ? (
                      <span className="stat-num font-mono text-slate-400">{formatDate(player.birthDate)}</span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ))}

            {/* Center Scoreboard + Win Ratio Bar + Recent Form */}
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-5 text-center">
              <div className="stat-num flex items-baseline justify-center gap-3 font-mono">
                <span className="text-4xl font-extrabold sm:text-5xl" style={{ color: leftTheme.primary }}>
                  {payload.summary.leftAheadCount}
                </span>
                <span className="text-xl font-bold text-slate-300">–</span>
                <span className="text-4xl font-extrabold sm:text-5xl" style={{ color: rightTheme.primary }}>
                  {payload.summary.rightAheadCount}
                </span>
              </div>

              {payload.summary.tieCount > 0 ? (
                <span className="mt-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[0.68rem] font-semibold text-slate-500">
                  {t.tiesBadge(payload.summary.tieCount)}
                </span>
              ) : null}

              {/* Proportional Win Bar */}
              <div className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                {decidedTotal > 0 ? (
                  <>
                    <div style={{ width: `${leftWinPct}%`, backgroundColor: leftTheme.primary }} />
                    {tiePct > 0 ? <div style={{ width: `${tiePct}%`, backgroundColor: "#cbd5e1" }} /> : null}
                    <div style={{ width: `${rightWinPct}%`, backgroundColor: rightTheme.primary }} />
                  </>
                ) : null}
              </div>

              {/* Recent 5 Comparable Form Strip */}
              {payload.summary.recentForm.length > 0 ? (
                <div className="mt-4 w-full">
                  <p className="text-[0.68rem] font-bold uppercase tracking-[0.08em] text-slate-400">
                    {t.recentFormLabel}
                  </p>
                  <div className="mt-1.5 flex items-center justify-center gap-1.5">
                    {payload.summary.recentForm.map((item) => {
                      const dotColor =
                        item.status === "left_ahead"
                          ? leftTheme.primary
                          : item.status === "right_ahead"
                            ? rightTheme.primary
                            : "#94a3b8";
                      const winnerShort =
                        item.status === "left_ahead"
                          ? leftName
                          : item.status === "right_ahead"
                            ? rightName
                            : t.tieLabel;
                      const dotTitle = [
                        item.raceDate?.slice(0, 10),
                        item.competitionName,
                        item.raceName,
                        winnerShort,
                      ]
                        .filter(Boolean)
                        .join(" · ");

                      return (
                        <span
                          key={item.raceId}
                          title={dotTitle}
                          aria-label={dotTitle}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[0.62rem] font-extrabold text-white shadow-2xs"
                          style={{ backgroundColor: dotColor }}
                        >
                          {item.status === "left_ahead" ? "L" : item.status === "right_ahead" ? "R" : "="}
                        </span>
                      );
                    })}
                  </div>
                  <p className="mt-1 text-[0.65rem] text-slate-400">{t.recentFormCaption}</p>
                </div>
              ) : null}
            </div>

            {/* Right Athlete Card */}
            {athleteCards.slice(1, 2).map(({ player, name, theme, orgChips, grade }) => (
              <div
                key={player.id}
                className="relative flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200/80 bg-white p-4 pr-5 shadow-2xs"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 right-0 w-1.5"
                  style={{ backgroundColor: theme.primary }}
                />
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/${locale}/players/${player.slug}`}
                        className="group inline-flex items-center gap-1.5 text-lg font-extrabold text-[#0c1117] underline-offset-4 hover:underline sm:text-xl"
                      >
                        <span className="truncate">{name}</span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#0c1117]" aria-hidden="true" />
                      </Link>
                      {player.displayNameKana || player.displayNameRoman ? (
                        <p className="mt-0.5 truncate text-xs text-slate-400">
                          {locale === "en" ? player.displayNameRoman ?? player.displayNameKana : player.displayNameKana ?? player.displayNameRoman}
                        </p>
                      ) : null}
                    </div>
                    {grade ? (
                      <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[0.68rem] font-bold text-slate-600">
                        {interpolate(dictionary.players.gradeValue, { grade })}
                      </span>
                    ) : null}
                  </div>

                  {orgChips.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {orgChips.map(({ roleLabel, org }) => {
                        const chipTheme = getTasukiTheme(org.nameJa, org.type);
                        return (
                          <Link
                            key={org.id}
                            href={`/${locale}/organizations/${org.slug}`}
                            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-slate-50/80 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-[#0c1117] hover:bg-white hover:text-[#0c1117]"
                          >
                            <span
                              aria-hidden="true"
                              className="inline-block h-2 w-2 rounded-full"
                              style={{ backgroundColor: chipTheme.primary }}
                            />
                            <span className="text-[0.68rem] text-slate-400">{roleLabel}</span>
                            <span>{localizeOrganizationName(org, locale)}</span>
                          </Link>
                        );
                      })}
                    </div>
                  ) : null}
                </div>

                {player.hometown || player.birthDate ? (
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                    {player.hometown ? <span>{localizeJapanPrefecture(player.hometown, locale)}</span> : null}
                    {player.birthDate ? (
                      <span className="stat-num font-mono text-slate-400">{formatDate(player.birthDate)}</span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          {/* 4 Non-Redundant KPI Tiles */}
          <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
              <dt className="text-[0.68rem] font-bold uppercase tracking-[0.1em] text-slate-500">
                {t.startedMeetings}
              </dt>
              <dd className="stat-num mt-1 font-mono text-2xl font-extrabold text-[#0c1117]">
                {payload.summary.startedMatchupCount}
              </dd>
              {payload.summary.dnsMatchupCount > 0 ? (
                <p className="mt-0.5 text-[0.7rem] text-slate-400">
                  {t.dnsExcludedHint(payload.summary.dnsMatchupCount)}
                </p>
              ) : null}
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
              <dt className="text-[0.68rem] font-bold uppercase tracking-[0.1em] text-slate-500">
                {t.ekidenMeetings}
              </dt>
              <dd className="stat-num mt-1 font-mono text-2xl font-extrabold text-[#0c1117]">
                {payload.summary.ekidenStartedMatchupCount}
              </dd>
              {payload.summary.startedMatchupCount > 0 ? (
                <p className="stat-num mt-0.5 font-mono text-[0.7rem] text-slate-400">
                  {ekidenSharePct}%
                </p>
              ) : null}
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
              <dt className="text-[0.68rem] font-bold uppercase tracking-[0.1em] text-slate-500">
                {t.spanLabel}
              </dt>
              <dd className="stat-num mt-1 font-mono text-xl font-extrabold text-[#0c1117] sm:text-2xl">
                {yearSpan ?? dictionary.common.emptyDash}
              </dd>
              {payload.summary.latestMatchAt ? (
                <p className="stat-num mt-0.5 font-mono text-[0.7rem] text-slate-400">
                  {t.latestPrefix} {payload.summary.latestMatchAt.slice(0, 10)}
                </p>
              ) : null}
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
              <dt className="text-[0.68rem] font-bold uppercase tracking-[0.1em] text-slate-500">
                {t.stagesLabel}
              </dt>
              <dd className="stat-num mt-1 text-xl font-extrabold text-[#0c1117] sm:text-2xl">
                {activeStageCount > 0
                  ? t.stageCountValue(activeStageCount)
                  : t.disciplinesCountValue(activeDisciplineCount)}
              </dd>
              {activeDisciplineCount > 0 ? (
                <p className="mt-0.5 text-[0.7rem] text-slate-400">
                  {t.disciplinesCountValue(activeDisciplineCount)}
                </p>
              ) : null}
            </div>
          </dl>
        </div>
      </header>

      {/* Shared Lineage & Context (Named Organizations + Overlap Years + Hometown) */}
      {hasSharedContext ? (
        <section className="panel">
          <div className="flex items-center gap-2 border-b border-black/8 pb-3">
            <Users className="h-4 w-4 text-[#0c1117]" aria-hidden="true" />
            <h2 className="text-lg font-extrabold tracking-tight text-[#0c1117]">
              {t.sharedLineageTitle}
            </h2>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {payload.context.sharedOrganizations.map((item) => {
              const orgTheme = getTasukiTheme(item.organization.nameJa, item.organization.type);
              const badgeLabel = item.isTeammate
                ? item.overlapYears > 0
                  ? t.teammateOverlap(item.overlapYears)
                  : t.teammateNoYears
                : t.sameOriginBadge;

              return (
                <Link
                  key={item.organization.id}
                  href={`/${locale}/organizations/${item.organization.slug}`}
                  className="group relative overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 pl-4 transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white hover:shadow-xs"
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-1.5"
                    style={{ backgroundColor: orgTheme.primary }}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[0.68rem] font-bold uppercase tracking-[0.08em] text-slate-500">
                      {formatOrganizationType(item.organization.type, locale)}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[0.66rem] font-bold ${
                        item.isTeammate
                          ? "bg-teal-50 text-teal-800 ring-1 ring-teal-200"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {badgeLabel}
                    </span>
                  </div>
                  <p className="mt-1.5 truncate text-base font-extrabold text-[#0c1117] group-hover:underline">
                    {localizeOrganizationName(item.organization, locale)}
                  </p>
                </Link>
              );
            })}

            {payload.context.sharedHometownName ? (
              <div className="relative flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[0.68rem] font-bold uppercase tracking-[0.08em] text-slate-500">
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    {dictionary.players.hometown}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[0.66rem] font-bold text-slate-600">
                    {t.sameHometownBadge}
                  </span>
                </div>
                <p className="mt-1.5 text-base font-extrabold text-[#0c1117]">
                  {localizeJapanPrefecture(payload.context.sharedHometownName, locale)}
                </p>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Analytical Comparison Row: Personal Bests + Record Breakdowns */}
      {pbComparisons.length > 0 || hasBreakdowns ? (
        <div
          className={`grid gap-6 ${
            pbComparisons.length > 0 && hasBreakdowns ? "lg:grid-cols-2" : ""
          }`}
        >
          {/* Symmetric PB Comparison */}
          {pbComparisons.length > 0 ? (
            <section className="panel">
              <div className="border-b border-black/8 pb-3">
                <div className="flex items-center gap-2">
                  <Timer className="h-4 w-4 text-[#0c1117]" aria-hidden="true" />
                  <h2 className="text-lg font-extrabold tracking-tight text-[#0c1117]">
                    {t.pbComparisonTitle}
                  </h2>
                </div>
                <p className="mt-1 text-xs text-slate-500">{t.pbComparisonSubtitle}</p>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[320px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-[0.7rem] font-bold uppercase tracking-[0.06em] text-slate-500">
                      <th className="py-2 pr-2 text-left">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            aria-hidden="true"
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: leftTheme.primary }}
                          />
                          <span className="truncate">{leftName}</span>
                        </span>
                      </th>
                      <th className="px-2 py-2 text-center">{t.pbDisciplineCol}</th>
                      <th className="py-2 pl-2 text-right">
                        <span className="inline-flex items-center justify-end gap-1.5">
                          <span className="truncate">{rightName}</span>
                          <span
                            aria-hidden="true"
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: rightTheme.primary }}
                          />
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pbComparisons.map((row) => {
                      const diffLabel = formatHeadToHeadMarkDiff(row.diffMillis);
                      const leftFaster = row.winner === "left";
                      const rightFaster = row.winner === "right";

                      return (
                        <tr key={row.discipline} className="align-middle">
                          <td className="py-2.5 pr-2 text-left">
                            {row.left ? (
                              <div
                                className={`inline-flex flex-col rounded-lg px-2 py-1 ${
                                  leftFaster ? "font-extrabold text-[#0c1117]" : "text-slate-600"
                                }`}
                                style={leftFaster ? { backgroundColor: leftTheme.tint } : undefined}
                              >
                                <span className="stat-num font-mono text-sm font-bold">{row.left.mark}</span>
                                <span className="stat-num font-mono text-[0.66rem] text-slate-400">
                                  {leftFaster && diffLabel
                                    ? t.pbFasterBy(diffLabel)
                                    : row.left.achievedOn?.slice(0, 7) ?? ""}
                                </span>
                              </div>
                            ) : (
                              <span className="px-2 font-mono text-xs text-slate-300">—</span>
                            )}
                          </td>

                          <td className="px-2 py-2.5 text-center">
                            <span className="inline-block rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[0.7rem] font-bold text-slate-700">
                              {formatDiscipline(row.discipline, locale)}
                            </span>
                            {row.winner === "tie" ? (
                              <span className="mt-0.5 block text-[0.64rem] text-slate-400">{t.pbTied}</span>
                            ) : null}
                          </td>

                          <td className="py-2.5 pl-2 text-right">
                            {row.right ? (
                              <div
                                className={`inline-flex flex-col items-end rounded-lg px-2 py-1 ${
                                  rightFaster ? "font-extrabold text-[#0c1117]" : "text-slate-600"
                                }`}
                                style={rightFaster ? { backgroundColor: rightTheme.tint } : undefined}
                              >
                                <span className="stat-num font-mono text-sm font-bold">{row.right.mark}</span>
                                <span className="stat-num font-mono text-[0.66rem] text-slate-400">
                                  {rightFaster && diffLabel
                                    ? t.pbFasterBy(diffLabel)
                                    : row.right.achievedOn?.slice(0, 7) ?? ""}
                                </span>
                              </div>
                            ) : (
                              <span className="px-2 font-mono text-xs text-slate-300">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {/* Record Breakdown by Discipline / Category / Stage */}
          {hasBreakdowns ? (
            <section className="panel">
              <div className="flex items-center justify-between gap-2 border-b border-black/8 pb-3">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-[#0c1117]" aria-hidden="true" />
                  <h2 className="text-lg font-extrabold tracking-tight text-[#0c1117]">
                    {t.breakdownTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-3 text-[0.7rem] font-semibold text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: leftTheme.primary }} />
                    {leftName}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: rightTheme.primary }} />
                    {rightName}
                  </span>
                </div>
              </div>

              <div className="mt-4 space-y-5">
                {showDisciplineBreakdown ? (
                  <BreakdownGroup
                    title={t.breakdownByDiscipline}
                    rows={payload.summary.breakdowns.byDiscipline.slice(0, 6)}
                    formatLabel={(key) => formatDiscipline(key as EventDiscipline, locale)}
                    leftColor={leftTheme.primary}
                    rightColor={rightTheme.primary}
                    comparableNote={t.breakdownComparableNote}
                  />
                ) : showCategoryBreakdown ? (
                  <BreakdownGroup
                    title={t.breakdownByCategory}
                    rows={payload.summary.breakdowns.byCategory}
                    formatLabel={(key) => t.categoryLabels[key as HeadToHeadCategory] ?? key}
                    leftColor={leftTheme.primary}
                    rightColor={rightTheme.primary}
                    comparableNote={t.breakdownComparableNote}
                  />
                ) : null}

                {showStageBreakdown ? (
                  <BreakdownGroup
                    title={t.breakdownByStage}
                    rows={payload.summary.breakdowns.byStage}
                    formatLabel={(key) => t.stageLabels[key as RelationStageKey] ?? key}
                    leftColor={leftTheme.primary}
                    rightColor={rightTheme.primary}
                    comparableNote={t.breakdownComparableNote}
                  />
                ) : null}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}

      {/* Interactive Filterable Matchup History */}
      <HeadToHeadHistoryPanel
        locale={locale}
        title={dictionary.players.headToHeadHistory}
        emptyLabel={dictionary.players.headToHeadNoData}
        leftName={leftName}
        rightName={rightName}
        leftAccentColor={leftTheme.primary}
        leftAccentTint={leftTheme.tint}
        rightAccentColor={rightTheme.primary}
        rightAccentTint={rightTheme.tint}
        items={historyItems}
      />
    </PageShell>
  );
}
