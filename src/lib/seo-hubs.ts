import type { EventDiscipline } from "@prisma/client";
import { getScopeVersion } from "@/lib/cache-invalidation";
import { isEntryOnlyRaceSlug, isLegEntryRaceSlug, parseLegEntryRow } from "@/lib/entry-races";
import { buildHakoneLegRankingWhere } from "@/lib/hakone-leg-rankings";
import {
  computeStandingRankDelta,
  determineHubLivePhase,
  formatGapFromLeader,
  parseTimeMarkToMillis,
  reconcileLegLineup,
  type EkidenLegLineupData,
  type EkidenLineupRunner,
  type HubLiveData,
  type HubLiveLegRunnerRow,
  type HubLiveLegSummary,
  type HubLiveStandingRow,
  type HubLocalizedOrg,
  type RawLegEntryAssignment,
  type RawLiveLegRun,
} from "@/lib/hub-live-status";
import {
  findTeamMembership,
  getHighSchoolMembership,
  getUniversityMembership,
  inferCorporateTeamJoinYear,
  inferCorporateTeamTenureYear,
  inferCurrentUniversityGrade,
} from "@/lib/membership";
import {
  inferNewYear71Region,
  type NewYear71EntryRunner,
  type NewYear71TeamEntry,
  type NewYear71UniversityPipeline,
} from "@/lib/new-year-71-diagnostics";
import { prisma } from "@/lib/prisma";
import { getCachedValue } from "@/lib/server-cache";

const HUB_CACHE_TTL_MS = 1000 * 60 * 15;
const LIVE_HUB_CACHE_TTL_MS = 1000 * 60 * 3;

/**
 * Public rankings feature flags:
 * - Hakone Leg 1-10 all-time top 10 is 100% verified against official hakone-ekiden.jp records
 *   (including pre-2020 historical records stored in unlisted shells).
 * - PB leaderboards stay disabled until Japan all-time top-50 PB backfill finishes verification.
 */
export const ENABLE_HAKONE_LEG_RANKINGS = true;
export const ENABLE_PB_RANKINGS = true;
export const ENABLE_SEASON_2026_RANKINGS = true;
export const ENABLE_PUBLIC_RANKINGS =
  ENABLE_HAKONE_LEG_RANKINGS || ENABLE_PB_RANKINGS || ENABLE_SEASON_2026_RANKINGS;

export const SEO_HUB_SLUGS = ["hakone-2027", "new-year-ekiden-2027"] as const;
export type SeoHubSlug = (typeof SEO_HUB_SLUGS)[number];

export const HAKONE_LEG_RANKING_SLUGS = [
  "hakone-leg-1",
  "hakone-leg-2",
  "hakone-leg-3",
  "hakone-leg-4",
  "hakone-leg-5",
  "hakone-leg-6",
  "hakone-leg-7",
  "hakone-leg-8",
  "hakone-leg-9",
  "hakone-leg-10",
] as const;

export const PB_RANKING_SLUGS = ["pb-5000m", "pb-10000m", "pb-half-marathon", "pb-marathon"] as const;

export const SEASON_2026_RANKING_SLUGS = [
  "2026-5000m",
  "2026-10000m",
  "2026-half-marathon",
  "2026-marathon",
] as const;

export const SEO_RANKING_SLUGS = [
  ...HAKONE_LEG_RANKING_SLUGS,
  ...PB_RANKING_SLUGS,
  ...SEASON_2026_RANKING_SLUGS,
] as const;
export type SeoRankingSlug = (typeof SEO_RANKING_SLUGS)[number];

export type RankingScope = "jp" | "all";

export function parseRankingScope(value: string | string[] | undefined, defaultScope: RankingScope): RankingScope {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === "jp" || raw === "all") return raw;
  return defaultScope;
}

export function isForeignNationality(nationality: string | null | undefined): boolean {
  const normalized = nationality?.trim().toUpperCase();
  return Boolean(normalized && normalized !== "JPN");
}

const JAPANESE_PERSON_WHERE = {
  OR: [{ nationality: null }, { nationality: "JPN" }],
};

export const ENABLED_SEO_RANKING_SLUGS: readonly SeoRankingSlug[] = [
  ...(ENABLE_HAKONE_LEG_RANKINGS ? HAKONE_LEG_RANKING_SLUGS : []),
  ...(ENABLE_PB_RANKINGS ? PB_RANKING_SLUGS : []),
  ...(ENABLE_SEASON_2026_RANKINGS ? SEASON_2026_RANKING_SLUGS : []),
];

export function isRankingSlugEnabled(slug: string): boolean {
  return (ENABLED_SEO_RANKING_SLUGS as readonly string[]).includes(slug);
}

export const FEATURED_COMPARE_PAIRS = [
  "aoyama-gakuin-university-vs-komazawa-university",
  "aoyama-gakuin-university-vs-kokugakuin-university",
  "komazawa-university-vs-chuo-university",
  "aoyama-gakuin-university-vs-chuo-university",
  "aoyama-gakuin-university-vs-waseda-university",
  "komazawa-university-vs-kokugakuin-university",
  "waseda-university-vs-josai-university",
  "soka-university-vs-toyo-university",
  "chuo-university-vs-waseda-university",
  "kokugakuin-university-vs-soka-university",
  "saku-chosei-high-school-vs-rakunan-high-school",
  "saku-chosei-high-school-vs-sendai-ikuei-high-school",
] as const;

export function parseComparePair(pair: string): { leftSlug: string; rightSlug: string } | null {
  const parts = pair.split("-vs-");
  if (parts.length !== 2) return null;
  const [leftSlug, rightSlug] = parts;
  if (!leftSlug || !rightSlug || leftSlug === rightSlug) return null;
  return { leftSlug, rightSlug };
}

export function isSeoHubSlug(slug: string): slug is SeoHubSlug {
  return (SEO_HUB_SLUGS as readonly string[]).includes(slug);
}

export function isSeoRankingSlug(slug: string): slug is SeoRankingSlug {
  return (SEO_RANKING_SLUGS as readonly string[]).includes(slug);
}

export function parseHakoneLegSlug(slug: string): number | null {
  const match = slug.match(/^hakone-leg-(\d+)$/);
  if (!match) return null;
  const leg = Number(match[1]);
  return leg >= 1 && leg <= 10 ? leg : null;
}

export function parsePbRankingSlug(slug: string): { discipline: EventDiscipline; label: string } | null {
  if (slug === "pb-5000m") return { discipline: "m5000", label: "5000m" };
  if (slug === "pb-10000m") return { discipline: "m10000", label: "10000m" };
  if (slug === "pb-half-marathon") return { discipline: "half_marathon", label: "Half Marathon" };
  if (slug === "pb-marathon") return { discipline: "marathon", label: "Marathon" };
  return null;
}

export function parseSeasonRankingSlug(
  slug: string,
): { year: number; discipline: EventDiscipline; label: string } | null {
  if (slug === "2026-5000m") return { year: 2026, discipline: "m5000", label: "5000m" };
  if (slug === "2026-10000m") return { year: 2026, discipline: "m10000", label: "10000m" };
  if (slug === "2026-half-marathon") return { year: 2026, discipline: "half_marathon", label: "Half Marathon" };
  if (slug === "2026-marathon") return { year: 2026, discipline: "marathon", label: "Marathon" };
  return null;
}

export async function getHakone2027HubData() {
  const scopeVersion = await getScopeVersion("competition-detail");
  return getCachedValue(`seo-hub:hakone-2027:${scopeVersion}`, HUB_CACHE_TTL_MS, async () => {
    const [hakoneEditions, qualifier103, izumo38, allJapan58] = await Promise.all([
      prisma.competitionEdition.findMany({
        where: {
          isListed: true,
          competition: { is: { slug: "hakone-ekiden" } },
        },
        include: {
          competition: true,
          teamCompetitionResults: {
            where: { finalRank: { not: null } },
            include: { organization: true },
            orderBy: { finalRank: "asc" },
            take: 25,
          },
        },
        orderBy: [{ editionNumber: "desc" }, { year: "desc" }],
        take: 10,
      }),
      prisma.competitionEdition.findUnique({
        where: { slug: "hakone-qualifier-103" },
        include: {
          competition: true,
          teamCompetitionResults: {
            where: { finalRank: { not: null } },
            include: { organization: true },
            orderBy: { finalRank: "asc" },
            take: 12,
          },
        },
      }),
      prisma.competitionEdition.findFirst({
        where: { competition: { is: { slug: "izumo-ekiden" } } },
        include: {
          competition: true,
          teamCompetitionResults: {
            where: { finalRank: { not: null } },
            include: { organization: true },
            orderBy: { finalRank: "asc" },
            take: 25,
          },
        },
        orderBy: [{ year: "desc" }, { editionNumber: "desc" }],
      }),
      prisma.competitionEdition.findFirst({
        where: {
          competition: { is: { slug: "all-japan-university-ekiden" } },
        },
        include: {
          competition: true,
          teamCompetitionResults: {
            where: { finalRank: { not: null } },
            include: { organization: true },
            orderBy: { finalRank: "asc" },
            take: 25,
          },
        },
        orderBy: [{ year: "desc" }, { editionNumber: "desc" }],
      }),
    ]);

    // Always pin seeded teams / previous-edition rank to the 102nd edition (< 103)
    // so flipping hakone-ekiden-103 to isListed=true during race day never blanks
    // or shifts the "Seeded Top 10" and "Last Year Rank" tables.
    const previousHakone =
      hakoneEditions.find(
        (ed) => ed.slug === "hakone-ekiden-102" || (ed.editionNumber !== null && ed.editionNumber < 103),
      ) ?? null;
    const historyEditions = hakoneEditions.filter((ed) => ed.teamCompetitionResults.length > 0);
    const latestHakone = previousHakone;
    const seededTeams = previousHakone?.teamCompetitionResults.slice(0, 10) ?? [];
    const qualifiedTeams = qualifier103?.teamCompetitionResults.slice(0, 10) ?? [];
    const compareSlugs = Array.from(
      new Set(
        FEATURED_COMPARE_PAIRS.slice(0, 9).flatMap((pair) => {
          const parsed = parseComparePair(pair);
          return parsed ? [parsed.leftSlug, parsed.rightSlug] : [];
        }),
      ),
    );
    const compareOrgs = await prisma.organization.findMany({
      where: { slug: { in: compareSlugs } },
      select: { slug: true, nameJa: true, nameKana: true, nameRoman: true, nameZh: true, nameEn: true, shortName: true, type: true },
    });

    return {
      hakoneEditions: historyEditions,
      latestHakone,
      seededTeams,
      qualifier103,
      qualifiedTeams,
      izumo38,
      allJapan58,
      compareOrgs,
    };
  });
}

export async function getRankingsIndexData() {
  const [season2026Results, pbResults, legResults] = await Promise.all([
    Promise.all(
      SEASON_2026_RANKING_SLUGS.map(async (slug) => {
        const spec = parseSeasonRankingSlug(slug)!;
        const rows = await getSeasonBestRankingData(spec.year, spec.discipline);
        return {
          slug,
          year: spec.year,
          discipline: spec.discipline,
          label: spec.label,
          totalCount: rows.length,
          top3: rows.slice(0, 3),
        };
      }),
    ),
    Promise.all(
      PB_RANKING_SLUGS.map(async (slug) => {
        const spec = parsePbRankingSlug(slug)!;
        const jpRows = await getPersonalBestRankingData(spec.discipline);
        return {
          slug,
          discipline: spec.discipline,
          label: spec.label,
          totalCount: jpRows.length,
          top3: jpRows.slice(0, 3),
        };
      }),
    ),
    Promise.all(
      HAKONE_LEG_RANKING_SLUGS.map(async (slug) => {
        const leg = parseHakoneLegSlug(slug)!;
        const rows = await getHakoneLegRankingData(leg, "all");
        const record = rows[0] ?? null;
        const japaneseRecord =
          record && isForeignNationality(record.person.nationality)
            ? (await getHakoneLegRankingData(leg, "jp"))[0] ?? null
            : null;
        return {
          slug,
          leg,
          totalCount: rows.length,
          record,
          japaneseRecord,
        };
      }),
    ),
  ]);

  return {
    season2026Rankings: season2026Results,
    pbRankings: pbResults,
    hakoneLegs: legResults,
  };
}

export async function getHakoneLegRankingData(leg: number, scope: RankingScope = "all") {
  const scopeVersion = await getScopeVersion("competition-detail");
  return getCachedValue(`seo-ranking:hakone-leg-${leg}:top10:${scope}:v3:${scopeVersion}`, HUB_CACHE_TTL_MS, async () => {
    const results = await prisma.raceResult.findMany({
      where: buildHakoneLegRankingWhere(leg, {
        personWhere: scope === "jp" ? JAPANESE_PERSON_WHERE : undefined,
      }),
      include: {
        person: true,
        organization: true,
        race: {
          include: {
            competitionEdition: {
              include: { competition: true },
            },
          },
        },
      },
      orderBy: [{ markMillis: "asc" }, { rank: "asc" }],
      take: 10,
    });

    return results;
  });
}

export async function getPersonalBestRankingData(discipline: EventDiscipline) {
  const scopeVersion = await getScopeVersion("player-detail");
  return getCachedValue(`seo-ranking:pb-${discipline}:jp:v3:${scopeVersion}`, HUB_CACHE_TTL_MS, async () => {
    const records = await prisma.personalBest.findMany({
      where: {
        discipline,
        markMillis: { gt: 0 },
        person: JAPANESE_PERSON_WHERE,
      },
      include: {
        person: {
          include: {
            memberships: {
              include: { organization: true },
              orderBy: [
                { startYear: { sort: "desc", nulls: "last" } },
                { startDate: { sort: "desc", nulls: "last" } },
              ],
            },
          },
        },
      },
      orderBy: [{ markMillis: "asc" }, { achievedOn: "desc" }],
      take: 50,
    });

    return records;
  });
}

export async function getSeasonBestRankingData(year: number, discipline: EventDiscipline) {
  const scopeVersion = await getScopeVersion("player-detail");
  return getCachedValue(`seo-ranking:season-${year}-${discipline}:jp:outdoor:v1:${scopeVersion}`, HUB_CACHE_TTL_MS, async () => {
    const records = await prisma.seasonBest.findMany({
      where: {
        seasonYear: year,
        discipline,
        isIndoor: false,
        markMillis: { gt: 0 },
        person: JAPANESE_PERSON_WHERE,
      },
      include: {
        person: {
          include: {
            memberships: {
              include: { organization: true },
              orderBy: [
                { startYear: { sort: "desc", nulls: "last" } },
                { startDate: { sort: "desc", nulls: "last" } },
              ],
            },
          },
        },
      },
      orderBy: [{ markMillis: "asc" }, { achievedOn: "asc" }],
      take: 50,
    });

    return records;
  });
}

export async function getOrganizationCompareData(leftSlug: string, rightSlug: string) {
  const scopeVersion = await getScopeVersion("organization-detail");
  return getCachedValue(`seo-compare:v3:${leftSlug}:${rightSlug}:${scopeVersion}`, HUB_CACHE_TTL_MS, async () => {
    const [left, right] = await Promise.all([
      prisma.organization.findUnique({
        where: { slug: leftSlug },
        include: {
          _count: { select: { memberships: true, raceResults: true, teamCompetitionResults: true } },
          teamCompetitionResults: {
            where: { finalRank: { not: null }, competitionEdition: { isListed: true } },
            include: { competitionEdition: { include: { competition: true } } },
            orderBy: [
              { competitionEdition: { year: "desc" } },
              { competitionEdition: { startsOn: "desc" } },
              { finalRank: "asc" },
            ],
          },
        },
      }),
      prisma.organization.findUnique({
        where: { slug: rightSlug },
        include: {
          _count: { select: { memberships: true, raceResults: true, teamCompetitionResults: true } },
          teamCompetitionResults: {
            where: { finalRank: { not: null }, competitionEdition: { isListed: true } },
            include: { competitionEdition: { include: { competition: true } } },
            orderBy: [
              { competitionEdition: { year: "desc" } },
              { competitionEdition: { startsOn: "desc" } },
              { finalRank: "asc" },
            ],
          },
        },
      }),
    ]);

    if (!left || !right) return null;

    // Pick best-ranked squad per edition for each organization so multi-squad entries (A/B/C) do not double-count H2H meetings.
    const pickBestByEdition = <T extends { competitionEditionId: string; finalRank: number | null }>(rows: T[]) => {
      const map = new Map<string, T>();
      for (const row of rows) {
        const existing = map.get(row.competitionEditionId);
        if (!existing || (row.finalRank ?? 999) < (existing.finalRank ?? 999)) {
          map.set(row.competitionEditionId, row);
        }
      }
      return map;
    };

    const leftByEdition = pickBestByEdition(left.teamCompetitionResults);
    const rightByEdition = pickBestByEdition(right.teamCompetitionResults);
    const sharedMeetings = Array.from(leftByEdition.values())
      .filter((row) => rightByEdition.has(row.competitionEditionId))
      .map((leftRow) => ({
        edition: leftRow.competitionEdition,
        leftResult: leftRow,
        rightResult: rightByEdition.get(leftRow.competitionEditionId)!,
      }))
      .sort((a, b) => b.edition.year - a.edition.year);

    let leftWins = 0;
    let rightWins = 0;
    for (const meeting of sharedMeetings) {
      if ((meeting.leftResult.finalRank ?? 999) < (meeting.rightResult.finalRank ?? 999)) {
        leftWins += 1;
      } else if ((meeting.rightResult.finalRank ?? 999) < (meeting.leftResult.finalRank ?? 999)) {
        rightWins += 1;
      }
    }

    return {
      left,
      right,
      sharedMeetings,
      leftWins,
      rightWins,
    };
  });
}

const HAKONE_103_TEAM_ORDER = [
  "aoyama-gakuin-university",
  "kokugakuin-university",
  "juntendo-university",
  "waseda-university",
  "chuo-university",
  "komazawa-university",
  "josai-university",
  "soka-university",
  "teikyo-university",
  "nihon-university",
  "toyo-university",
  "chuo-gakuin-university",
  "tokai-university",
  "senshu-university",
  "tokyo-university-of-agriculture",
  "yamanashi-gakuin-university",
  "daito-bunka-university",
  "kanagawa-university",
  "nippon-sport-science-university",
  "hosei-university",
  "kanto-student-union",
];

export type Hakone103EntryRunner = {
  personId: string;
  slug: string;
  nameJa: string;
  nameZh: string | null;
  nameEn: string | null;
  displayNameKana: string | null;
  grade: number | null;
  isCaptain: boolean;
  teamSlug: string;
  teamNameJa: string;
  teamNameKana?: string | null;
  teamNameRoman?: string | null;
  teamNameZh: string | null;
  teamNameEn: string | null;
  realUniversity: {
    slug: string;
    nameJa: string;
    nameKana?: string | null;
    nameRoman?: string | null;
    nameZh: string | null;
    nameEn: string | null;
  } | null;
  highSchool: {
    slug: string;
    nameJa: string;
    nameKana?: string | null;
    nameRoman?: string | null;
    nameZh: string | null;
    nameEn: string | null;
    prefecture: string | null;
  } | null;
  pb5000: string | null;
  pb10000: string | null;
  pbHalf: string | null;
};

export type Hakone103TeamEntry = {
  slug: string;
  nameJa: string;
  nameKana?: string | null;
  nameRoman?: string | null;
  nameZh: string | null;
  nameEn: string | null;
  type: string;
  orderIndex: number;
  hasOrgPage?: boolean;
  runners: Hakone103EntryRunner[];
};

export type Hakone103HighSchoolPipeline = {
  slug: string;
  nameJa: string;
  nameKana?: string | null;
  nameRoman?: string | null;
  nameZh: string | null;
  nameEn: string | null;
  prefecture: string | null;
  runnerCount: number;
  destinations: Array<{
    teamSlug: string;
    teamNameJa: string;
    teamNameKana?: string | null;
    teamNameRoman?: string | null;
    teamNameZh: string | null;
    teamNameEn: string | null;
    count: number;
  }>;
  runners: Array<{
    personSlug: string;
    displayNameKana?: string | null;
    nameJa: string;
    nameZh: string | null;
    nameEn: string | null;
    grade: number | null;
    teamSlug: string;
    teamNameJa: string;
    teamNameKana?: string | null;
    teamNameRoman?: string | null;
    teamNameZh: string | null;
    teamNameEn: string | null;
    pb10000: string | null;
  }>;
};

export async function getHakone103EntryData() {
  const scopeVersion = await getScopeVersion("competition-detail");
  return getCachedValue(`seo-hub:hakone-103-entries:v3:${scopeVersion}`, HUB_CACHE_TTL_MS, async () => {
    const rows = await prisma.raceResult.findMany({
      where: {
        race: { slug: "hakone-ekiden-103-team-entry" },
      },
      include: {
        organization: true,
        person: {
          include: {
            memberships: {
              include: { organization: true },
            },
            personalBests: {
              where: { discipline: { in: ["m5000", "m10000", "half_marathon"] } },
              orderBy: { markMillis: "asc" },
            },
          },
        },
      },
    });

    const teamMap = new Map<string, Hakone103TeamEntry>();
    const hsMap = new Map<
      string,
      {
        slug: string;
        nameJa: string;
        nameKana?: string | null;
        nameRoman?: string | null;
        nameZh: string | null;
        nameEn: string | null;
        prefecture: string | null;
        seenPersons: Set<string>;
        destMap: Map<string, { teamSlug: string; teamNameJa: string; teamNameKana?: string | null; teamNameRoman?: string | null; teamNameZh: string | null; teamNameEn: string | null; count: number }>;
        runners: Hakone103HighSchoolPipeline["runners"];
      }
    >();

    for (const row of rows) {
      const team = resolveEntryTeamOrg(row.organization, row.organizationNameSnapshot);
      if (!team) continue;

      const highSchoolMembership = getHighSchoolMembership(row.person.memberships);
      const realUniMembership =
        team.slug === "kanto-student-union"
          ? getUniversityMembership(row.person.memberships)
          : null;

      const pbByDisc = new Map<string, string>();
      for (const pb of row.person.personalBests) {
        if (!pbByDisc.has(pb.discipline) && pb.mark) {
          pbByDisc.set(pb.discipline, pb.mark);
        }
      }

      const uniMembership = getUniversityMembership(row.person.memberships);
      const grade = row.gradeAtRace ?? (uniMembership ? inferCurrentUniversityGrade(uniMembership) : null);
      const isCaptain = Boolean(row.notes?.includes("主将"));
      const runner: Hakone103EntryRunner = {
        personId: row.person.id,
        slug: row.person.slug,
        nameJa: row.person.displayNameJa,
        nameZh: row.person.displayNameZh,
        nameEn: row.person.displayNameEn ?? row.person.displayNameRoman,
        displayNameKana: row.person.displayNameKana,
        grade,
        isCaptain,
        teamSlug: team.slug,
        teamNameJa: team.nameJa,
        teamNameKana: team.nameKana,
        teamNameRoman: team.nameRoman,
        teamNameZh: team.nameZh,
        teamNameEn: team.nameEn,
        realUniversity: realUniMembership
          ? {
              slug: realUniMembership.organization.slug,
              nameJa: realUniMembership.organization.nameJa,
              nameKana: realUniMembership.organization.nameKana,
              nameRoman: realUniMembership.organization.nameRoman,
              nameZh: realUniMembership.organization.nameZh,
              nameEn: realUniMembership.organization.nameEn,
            }
          : null,
        highSchool: highSchoolMembership
          ? {
              slug: highSchoolMembership.organization.slug,
              nameJa: highSchoolMembership.organization.nameJa,
              nameKana: highSchoolMembership.organization.nameKana,
              nameRoman: highSchoolMembership.organization.nameRoman,
              nameZh: highSchoolMembership.organization.nameZh,
              nameEn: highSchoolMembership.organization.nameEn,
              prefecture: highSchoolMembership.organization.prefecture,
            }
          : null,
        pb5000: pbByDisc.get("m5000") ?? null,
        pb10000: pbByDisc.get("m10000") ?? null,
        pbHalf: pbByDisc.get("half_marathon") ?? null,
      };

      const orderIdx = HAKONE_103_TEAM_ORDER.indexOf(team.slug);
      let teamEntry = teamMap.get(team.slug);
      if (!teamEntry) {
        teamEntry = {
          slug: team.slug,
          nameJa: team.nameJa,
          nameKana: team.nameKana,
          nameRoman: team.nameRoman,
          nameZh: team.nameZh,
          nameEn: team.nameEn,
          type: team.type,
          orderIndex: orderIdx >= 0 ? orderIdx : 99,
          hasOrgPage: team.hasOrgPage,
          runners: [],
        };
        teamMap.set(team.slug, teamEntry);
      }
      if (!teamEntry.runners.some((r) => r.personId === runner.personId)) {
        teamEntry.runners.push(runner);
      }

      if (runner.highSchool) {
        const hs = runner.highSchool;
        let hsEntry = hsMap.get(hs.slug);
        if (!hsEntry) {
          hsEntry = {
            slug: hs.slug,
            nameJa: hs.nameJa,
            nameKana: hs.nameKana,
            nameRoman: hs.nameRoman,
            nameZh: hs.nameZh,
            nameEn: hs.nameEn,
            prefecture: hs.prefecture,
            seenPersons: new Set(),
            destMap: new Map(),
            runners: [],
          };
          hsMap.set(hs.slug, hsEntry);
        }
        if (!hsEntry.seenPersons.has(runner.personId)) {
          hsEntry.seenPersons.add(runner.personId);
          const existingDest = hsEntry.destMap.get(team.slug);
          if (existingDest) {
            existingDest.count += 1;
          } else {
            hsEntry.destMap.set(team.slug, {
              teamSlug: team.slug,
              teamNameJa: team.nameJa,
              teamNameKana: team.nameKana,
              teamNameRoman: team.nameRoman,
              teamNameZh: team.nameZh,
              teamNameEn: team.nameEn,
              count: 1,
            });
          }
          hsEntry.runners.push({
            personSlug: runner.slug,
            nameJa: runner.nameJa,
            nameZh: runner.nameZh,
            nameEn: runner.nameEn,
            displayNameKana: runner.displayNameKana,
            grade: runner.grade,
            teamSlug: team.slug,
            teamNameJa: team.nameJa,
            teamNameKana: team.nameKana,
            teamNameRoman: team.nameRoman,
            teamNameZh: team.nameZh,
            teamNameEn: team.nameEn,
            pb10000: runner.pb10000,
          });
        }
      }
    }

    const teams = Array.from(teamMap.values())
      .sort((a, b) => a.orderIndex - b.orderIndex || a.nameJa.localeCompare(b.nameJa, "ja"))
      .map((t) => ({
        ...t,
        runners: t.runners.sort(
          (a, b) =>
            (b.grade ?? 0) - (a.grade ?? 0) ||
            (a.displayNameKana ?? a.nameJa).localeCompare(b.displayNameKana ?? b.nameJa, "ja"),
        ),
      }));

    const highSchoolPipelines: Hakone103HighSchoolPipeline[] = Array.from(hsMap.values())
      .map((hs) => ({
        slug: hs.slug,
        nameJa: hs.nameJa,
        nameKana: hs.nameKana,
        nameRoman: hs.nameRoman,
        nameZh: hs.nameZh,
        nameEn: hs.nameEn,
        prefecture: hs.prefecture,
        runnerCount: hs.seenPersons.size,
        destinations: Array.from(hs.destMap.values()).sort((a, b) => b.count - a.count || a.teamNameJa.localeCompare(b.teamNameJa, "ja")),
        runners: hs.runners.sort((a, b) => (b.grade ?? 0) - (a.grade ?? 0) || a.teamNameJa.localeCompare(b.teamNameJa, "ja")),
      }))
      .sort((a, b) => b.runnerCount - a.runnerCount || a.nameJa.localeCompare(b.nameJa, "ja"));

    const totalRunners = teams.reduce((sum, t) => sum + t.runners.length, 0);

    return {
      totalRunners,
      totalTeams: teams.length,
      totalHighSchools: highSchoolPipelines.length,
      teams,
      highSchoolPipelines: highSchoolPipelines.slice(0, 25),
    };
  });
}

export async function getNewYearEkiden2027HubData() {
  const scopeVersion = await getScopeVersion("competition-detail");
  return getCachedValue(`seo-hub:new-year-ekiden-2027:v1:${scopeVersion}`, HUB_CACHE_TTL_MS, async () => {
    const editions = await prisma.competitionEdition.findMany({
      where: { isListed: true, slug: { startsWith: "new-year-ekiden-" } },
      include: {
        competition: true,
        teamCompetitionResults: {
          where: { finalRank: { not: null } },
          include: { organization: true },
          orderBy: { finalRank: "asc" },
          take: 45,
        },
      },
      orderBy: [{ editionNumber: "desc" }, { year: "desc" }],
      take: 10,
    });

    // Always pin "Previous Edition (70th)" Top 8 & last-year rank map to < 71
    // so flipping new-year-ekiden-71 to isListed=true on Jan 1 never shifts them.
    const previousEdition =
      editions.find(
        (ed) => ed.slug === "new-year-ekiden-70" || (ed.editionNumber !== null && ed.editionNumber < 71),
      ) ?? null;
    const historyEditions = editions.filter((ed) => ed.teamCompetitionResults.length > 0);
    const latestEdition = previousEdition;
    const top8Teams = previousEdition?.teamCompetitionResults.slice(0, 8) ?? [];

    return {
      editions: historyEditions,
      latestEdition,
      top8Teams,
    };
  });
}

const NEW_YEAR_71_RACE_DATE = new Date("2027-01-01T00:00:00Z");

export async function getNewYear71EntryData(lastYearRankBySlug: Record<string, number> = {}) {
  const scopeVersion = await getScopeVersion("competition-detail");
  return getCachedValue(`seo-hub:new-year-71-entries:v3:${scopeVersion}`, HUB_CACHE_TTL_MS, async () => {
    const rows = await prisma.raceResult.findMany({
      where: {
        race: { slug: "new-year-ekiden-71-team-entry" },
      },
      include: {
        organization: true,
        person: {
          include: {
            memberships: {
              include: { organization: true },
            },
            personalBests: {
              where: { discipline: { in: ["m5000", "m10000", "half_marathon"] } },
              orderBy: { markMillis: "asc" },
            },
          },
        },
      },
    });

    const teamMap = new Map<string, NewYear71TeamEntry>();
    const univMap = new Map<
      string,
      {
        slug: string;
        nameJa: string;
        nameKana?: string | null;
        nameRoman?: string | null;
        nameZh: string | null;
        nameEn: string | null;
        seenPersons: Set<string>;
        destMap: Map<string, { teamSlug: string; teamNameJa: string; teamNameKana?: string | null; teamNameRoman?: string | null; teamNameZh: string | null; teamNameEn: string | null; count: number }>;
        runners: NewYear71UniversityPipeline["runners"];
      }
    >();

    for (const row of rows) {
      const team = resolveEntryTeamOrg(row.organization, row.organizationNameSnapshot);
      if (!team) continue;

      const univMembership = getUniversityMembership(row.person.memberships);
      const hsMembership = getHighSchoolMembership(row.person.memberships);
      const corpMembership = findTeamMembership(row.person.memberships, team.slug);
      const teamTenureYear = inferCorporateTeamTenureYear(corpMembership, NEW_YEAR_71_RACE_DATE);
      const teamJoinedYear = inferCorporateTeamJoinYear(corpMembership);
      const hasPriorCorporateTeam = row.person.memberships.some(
        (m) =>
          m.organization.type === "corporate_team" &&
          m.organization.slug !== team.slug &&
          (m.endState === "ended" || (m.startYear != null && m.startYear < 2026)),
      );

      const isRookie =
        (row.notes ?? "").includes("新人") ||
        (row.notes ?? "").includes("ルーキー") ||
        univMembership?.endYear === 2026 ||
        (!hasPriorCorporateTeam && corpMembership?.startYear === 2026);
      const isCaptain = (row.notes ?? "").includes("主将") || (row.notes ?? "").includes("キャプテン");

      const pbByDisc = new Map<string, string>();
      for (const pb of row.person.personalBests) {
        if (!pbByDisc.has(pb.discipline) && pb.mark) {
          pbByDisc.set(pb.discipline, pb.mark);
        }
      }

      const runner: NewYear71EntryRunner = {
        personId: row.person.id,
        slug: row.person.slug,
        nameJa: row.person.displayNameJa,
        nameZh: row.person.displayNameZh,
        nameEn: row.person.displayNameEn ?? row.person.displayNameRoman,
        displayNameKana: row.person.displayNameKana,
        isRookie,
        isCaptain,
        teamTenureYear,
        teamJoinedYear,
        teamSlug: team.slug,
        teamNameJa: team.nameJa,
        teamNameKana: team.nameKana,
        teamNameRoman: team.nameRoman,
        teamNameZh: team.nameZh,
        teamNameEn: team.nameEn,
        university: univMembership
          ? {
              slug: univMembership.organization.slug,
              nameJa: univMembership.organization.nameJa,
              nameKana: univMembership.organization.nameKana,
              nameRoman: univMembership.organization.nameRoman,
              nameZh: univMembership.organization.nameZh,
              nameEn: univMembership.organization.nameEn,
            }
          : null,
        highSchool: hsMembership
          ? {
              slug: hsMembership.organization.slug,
              nameJa: hsMembership.organization.nameJa,
              nameKana: hsMembership.organization.nameKana,
              nameRoman: hsMembership.organization.nameRoman,
              nameZh: hsMembership.organization.nameZh,
              nameEn: hsMembership.organization.nameEn,
            }
          : null,
        pb5000: pbByDisc.get("m5000") ?? null,
        pb10000: pbByDisc.get("m10000") ?? null,
        pbHalf: pbByDisc.get("half_marathon") ?? null,
      };

      let teamEntry = teamMap.get(team.slug);
      if (!teamEntry) {
        teamEntry = {
          slug: team.slug,
          nameJa: team.nameJa,
          nameKana: team.nameKana,
          nameRoman: team.nameRoman,
          nameZh: team.nameZh,
          nameEn: team.nameEn,
          type: team.type,
          region: inferNewYear71Region(team.nameJa),
          lastYearRank: lastYearRankBySlug[team.slug] ?? null,
          runners: [],
        };
        teamMap.set(team.slug, teamEntry);
      }
      if (!teamEntry.runners.some((r) => r.personId === runner.personId)) {
        teamEntry.runners.push(runner);
      }

      if (runner.university) {
        const u = runner.university;
        let uEntry = univMap.get(u.slug);
        if (!uEntry) {
          uEntry = {
            slug: u.slug,
            nameJa: u.nameJa,
            nameKana: u.nameKana,
            nameRoman: u.nameRoman,
            nameZh: u.nameZh,
            nameEn: u.nameEn,
            seenPersons: new Set<string>(),
            destMap: new Map(),
            runners: [],
          };
          univMap.set(u.slug, uEntry);
        }
        if (!uEntry.seenPersons.has(runner.personId)) {
          uEntry.seenPersons.add(runner.personId);
          const existingDest = uEntry.destMap.get(team.slug);
          if (existingDest) {
            existingDest.count += 1;
          } else {
            uEntry.destMap.set(team.slug, {
              teamSlug: team.slug,
              teamNameJa: team.nameJa,
              teamNameKana: team.nameKana,
              teamNameRoman: team.nameRoman,
              teamNameZh: team.nameZh,
              teamNameEn: team.nameEn,
              count: 1,
            });
          }
          uEntry.runners.push({
            personSlug: runner.slug,
            nameJa: runner.nameJa,
            nameZh: runner.nameZh,
            nameEn: runner.nameEn,
            displayNameKana: runner.displayNameKana,
            isRookie: runner.isRookie,
            teamTenureYear: runner.teamTenureYear,
            teamJoinedYear: runner.teamJoinedYear,
            teamSlug: team.slug,
            teamNameJa: team.nameJa,
            teamNameKana: team.nameKana,
            teamNameRoman: team.nameRoman,
            teamNameZh: team.nameZh,
            teamNameEn: team.nameEn,
            pb10000: runner.pb10000,
          });
        }
      }
    }

    const teams = Array.from(teamMap.values())
      .sort((a, b) => (a.lastYearRank ?? 999) - (b.lastYearRank ?? 999) || a.nameJa.localeCompare(b.nameJa, "ja"))
      .map((t) => ({
        ...t,
        runners: t.runners.sort(
          (a, b) =>
            Number(b.isCaptain) - Number(a.isCaptain) ||
            Number(b.isRookie) - Number(a.isRookie) ||
            (a.displayNameKana ?? a.nameJa).localeCompare(b.displayNameKana ?? b.nameJa, "ja"),
        ),
      }));

    const universityPipelines: NewYear71UniversityPipeline[] = Array.from(univMap.values())
      .map((u) => ({
        slug: u.slug,
        nameJa: u.nameJa,
        nameKana: u.nameKana,
        nameRoman: u.nameRoman,
        nameZh: u.nameZh,
        nameEn: u.nameEn,
        runnerCount: u.seenPersons.size,
        destinations: Array.from(u.destMap.values()).sort((a, b) => b.count - a.count || a.teamNameJa.localeCompare(b.teamNameJa, "ja")),
        runners: u.runners.sort((a, b) => Number(b.isRookie) - Number(a.isRookie) || a.teamNameJa.localeCompare(b.teamNameJa, "ja")),
      }))
      .sort((a, b) => b.runnerCount - a.runnerCount || a.nameJa.localeCompare(b.nameJa, "ja"));

    const totalRunners = teams.reduce((sum, t) => sum + t.runners.length, 0);

    return {
      totalRunners,
      totalTeams: teams.length,
      totalUniversities: universityPipelines.length,
      teams,
      universityPipelines: universityPipelines.slice(0, 20),
    };
  });
}

type ResolvedEntryOrg = {
  slug: string;
  nameJa: string;
  nameKana: string | null;
  nameRoman: string | null;
  nameZh: string | null;
  nameEn: string | null;
  type: string;
  hasOrgPage: boolean;
};

function resolveEntryTeamOrg(
  organization: {
    slug: string;
    nameJa: string;
    nameKana: string | null;
    nameRoman: string | null;
    nameZh: string | null;
    nameEn: string | null;
    type: string;
  } | null,
  snapshot: string | null | undefined,
): ResolvedEntryOrg | null {
  if (organization) {
    return {
      slug: organization.slug,
      nameJa: organization.nameJa,
      nameKana: organization.nameKana,
      nameRoman: organization.nameRoman,
      nameZh: organization.nameZh,
      nameEn: organization.nameEn,
      type: organization.type,
      hasOrgPage: true,
    };
  }
  const normalizedSnapshot = snapshot?.trim() ?? "";
  if (!normalizedSnapshot) return null;
  if (normalizedSnapshot.includes("関東学生連合") || normalizedSnapshot.includes("関東学連選抜")) {
    return {
      slug: "kanto-student-union",
      nameJa: "関東学生連合",
      nameKana: "かんとうがくせいれんごう",
      nameRoman: "Kanto Student Union",
      nameZh: "关东学生联合",
      nameEn: "Kanto Student Union",
      type: "student_union_select",
      hasOrgPage: false,
    };
  }
  const slug = `snapshot-${Buffer.from(normalizedSnapshot).toString("hex").slice(0, 16)}`;
  return {
    slug,
    nameJa: normalizedSnapshot,
    nameKana: null,
    nameRoman: null,
    nameZh: null,
    nameEn: null,
    type: "unknown",
    hasOrgPage: false,
  };
}

function isCompletedRaceResult(row: {
  mark: string | null;
  markMillis: number | null;
  rank: number | null;
  notes: string | null;
}): boolean {
  if (row.mark && row.mark.trim().length > 0) return true;
  if (typeof row.markMillis === "number" && row.markMillis > 0) return true;
  if (typeof row.rank === "number" && row.rank > 0) return true;
  return false;
}

function toHubLocalizedOrg(org: ResolvedEntryOrg | null): HubLocalizedOrg | null {
  if (!org) return null;
  return {
    slug: org.slug,
    nameJa: org.nameJa,
    nameKana: org.nameKana,
    nameRoman: org.nameRoman,
    nameZh: org.nameZh,
    nameEn: org.nameEn,
    type: org.type,
    hasOrgPage: org.hasOrgPage,
  };
}

function emptyLiveData(editionSlug: string, totalLegs: number): HubLiveData {
  return {
    editionSlug,
    totalLegs,
    isEditionListed: false,
    phase: "pre",
    hasLiveResults: false,
    hasLegEntry: false,
    legEntryCount: 0,
    raceDayChangeCount: 0,
    totalLegResults: 0,
    completedLegs: [],
    latestLeg: null,
    latestSnapshotLeg: null,
    hasOuroComplete: false,
    hasFukuroComplete: false,
    latestUpdatedAt: null,
    standings: [],
    standingsByLeg: {},
    legs: [],
  };
}

async function getEkiden2027LiveBundle(editionSlug: string, totalLegs: number) {
  const scopeVersion = await getScopeVersion("competition-detail");
  return getCachedValue(
    `seo-hub:live-bundle:${editionSlug}:v4:${scopeVersion}`,
    LIVE_HUB_CACHE_TTL_MS,
    async () => {
      const edition = await prisma.competitionEdition.findUnique({
        where: { slug: editionSlug },
        select: {
          id: true,
          slug: true,
          isListed: true,
          updatedAt: true,
          races: {
            select: {
              id: true,
              slug: true,
              name: true,
              leg: true,
              distanceMeters: true,
              updatedAt: true,
              raceResults: {
                select: {
                  id: true,
                  personId: true,
                  rank: true,
                  mark: true,
                  markMillis: true,
                  gradeAtRace: true,
                  notes: true,
                  isEntry: true,
                  isStarter: true,
                  isRaceDayChange: true,
                  updatedAt: true,
                  organizationNameSnapshot: true,
                  organization: {
                    select: {
                      slug: true,
                      nameJa: true,
                      nameKana: true,
                      nameRoman: true,
                      nameZh: true,
                      nameEn: true,
                      type: true,
                    },
                  },
                  person: {
                    select: {
                      id: true,
                      slug: true,
                      displayNameJa: true,
                      displayNameKana: true,
                      displayNameRoman: true,
                      displayNameZh: true,
                      displayNameEn: true,
                      memberships: {
                        include: {
                          organization: true,
                        },
                      },
                      personalBests: {
                        where: { discipline: { in: ["m5000", "m10000", "half_marathon"] } },
                        orderBy: { markMillis: "asc" },
                        select: { discipline: true, mark: true },
                      },
                    },
                  },
                },
                orderBy: [{ rank: "asc" }, { markMillis: "asc" }, { id: "asc" }],
              },
            },
            orderBy: [{ leg: "asc" }, { slug: "asc" }],
          },
          teamCompetitionResults: {
            include: {
              organization: {
                select: {
                  slug: true,
                  nameJa: true,
                  nameKana: true,
                  nameRoman: true,
                  nameZh: true,
                  nameEn: true,
                  type: true,
                },
              },
              legSnapshots: {
                orderBy: { leg: "asc" },
              },
            },
            orderBy: [{ finalRank: "asc" }, { finalMarkMillis: "asc" }],
          },
        },
      });

      if (!edition) {
        return {
          live: emptyLiveData(editionSlug, totalLegs),
          legEntryAssignments: [] as RawLegEntryAssignment[],
          liveLegRuns: [] as RawLiveLegRun[],
        };
      }

      const legEntryAssignments: RawLegEntryAssignment[] = [];
      const liveLegRuns: RawLiveLegRun[] = [];
      const legs: HubLiveLegSummary[] = [];
      let totalLegResults = 0;
      let latestUpdatedMs = 0;

      const touchTimestamp = (d: Date | null | undefined) => {
        if (!d) return;
        const ms = d.getTime();
        if (ms > latestUpdatedMs) latestUpdatedMs = ms;
      };

      const buildLineupRunner = (
        row: (typeof edition.races)[number]["raceResults"][number],
        teamSlug: string,
      ): EkidenLineupRunner => {
        const pbByDisc = new Map<string, string>();
        for (const pb of row.person.personalBests) {
          if (!pbByDisc.has(pb.discipline) && pb.mark) {
            pbByDisc.set(pb.discipline, pb.mark);
          }
        }
        const uniMembership = getUniversityMembership(row.person.memberships);
        const hsMembership = getHighSchoolMembership(row.person.memberships);
        const isNewYear = editionSlug.startsWith("new-year-ekiden-");
        const grade = isNewYear
          ? null
          : (row.gradeAtRace ?? (uniMembership ? inferCurrentUniversityGrade(uniMembership) : null));
        const teamMembership = isNewYear
          ? findTeamMembership(row.person.memberships, teamSlug)
          : null;
        const teamTenureYear = isNewYear
          ? inferCorporateTeamTenureYear(teamMembership, NEW_YEAR_71_RACE_DATE)
          : null;
        const teamJoinedYear = isNewYear ? inferCorporateTeamJoinYear(teamMembership) : null;
        const hasPriorCorporateTeam = isNewYear
          ? row.person.memberships.some(
              (m) =>
                m.organization.type === "corporate_team" &&
                m.organization.slug !== teamSlug &&
                (m.endState === "ended" || (m.startYear != null && m.startYear < 2026)),
            )
          : false;
        const isRookie = isNewYear
          ? Boolean(
              row.notes?.includes("新人") ||
                row.notes?.includes("ルーキー") ||
                uniMembership?.endYear === 2026 ||
                (!hasPriorCorporateTeam && teamMembership?.startYear === 2026),
            )
          : false;
        const hsOrg = hsMembership?.organization;
        const univOrg = uniMembership?.organization;
        const secondaryOrg = editionSlug.startsWith("hakone-") ? hsOrg : univOrg;
        const isHakoneUnion = teamSlug === "kanto-student-union";

        return {
          personId: row.person.id,
          slug: row.person.slug,
          nameJa: row.person.displayNameJa,
          nameZh: row.person.displayNameZh,
          nameEn: row.person.displayNameEn ?? row.person.displayNameRoman,
          displayNameKana: row.person.displayNameKana,
          grade,
          teamTenureYear,
          teamJoinedYear,
          isCaptain: Boolean(row.notes?.includes("主将") || row.notes?.includes("キャプテン")),
          isRookie,
          pb5000: pbByDisc.get("m5000") ?? null,
          pb10000: pbByDisc.get("m10000") ?? null,
          pbHalf: pbByDisc.get("half_marathon") ?? null,
          secondarySchoolLabel: secondaryOrg
            ? {
                slug: secondaryOrg.slug,
                nameJa: secondaryOrg.nameJa,
                nameKana: secondaryOrg.nameKana,
                nameRoman: secondaryOrg.nameRoman,
                nameZh: secondaryOrg.nameZh,
                nameEn: secondaryOrg.nameEn,
                type: secondaryOrg.type,
                hasOrgPage: true,
              }
            : null,
          realUniversity:
            isHakoneUnion && univOrg
              ? {
                  slug: univOrg.slug,
                  nameJa: univOrg.nameJa,
                  nameKana: univOrg.nameKana,
                  nameRoman: univOrg.nameRoman,
                  nameZh: univOrg.nameZh,
                  nameEn: univOrg.nameEn,
                  type: univOrg.type,
                  hasOrgPage: true,
                }
              : null,
        };
      };

      for (const race of edition.races) {
        // 1. Leg-entry / reserve-entry races
        if (isLegEntryRaceSlug(editionSlug, race.slug)) {
          for (const row of race.raceResults) {
            const team = resolveEntryTeamOrg(row.organization, row.organizationNameSnapshot);
            if (!team) continue;
            touchTimestamp(row.updatedAt);
            const parsed = parseLegEntryRow({
              editionSlug,
              raceSlug: race.slug,
              raceLeg: race.leg,
              rank: row.rank,
              isRaceDayChange: row.isRaceDayChange,
              notes: row.notes,
              maxLeg: totalLegs,
            });
            legEntryAssignments.push({
              teamSlug: team.slug,
              team: toHubLocalizedOrg(team)!,
              runner: buildLineupRunner(row, team.slug),
              assignedLeg: parsed.assignedLeg,
              isRaceDayChange: parsed.isRaceDayChange,
              isReplacedOut: parsed.isReplacedOut,
              replacedFromLeg: parsed.replacedFromLeg,
              replacedRunnerNote: parsed.replacedRunnerNote,
              notes: row.notes,
            });
          }
          continue;
        }

        // 2. Ignore other entry-only races (such as *-team-entry)
        if (isEntryOnlyRaceSlug(race.slug)) continue;

        // 3. Actual ekiden leg results (leg 1..totalLegs)
        if (typeof race.leg !== "number" || race.leg < 1 || race.leg > totalLegs) continue;
        const completedRows = race.raceResults.filter(isCompletedRaceResult);
        if (completedRows.length === 0) continue;

        touchTimestamp(race.updatedAt);
        totalLegResults += completedRows.length;

        const mappedResults: HubLiveLegRunnerRow[] = completedRows.map((row) => {
          touchTimestamp(row.updatedAt);
          const resolvedOrg = resolveEntryTeamOrg(row.organization, row.organizationNameSnapshot);
          const isRaceDayChange = Boolean(
            row.isRaceDayChange ||
              /(?:当日変更|区間変更|変更\s*IN)/iu.test(row.notes ?? ""),
          );

          const lineupRunner = buildLineupRunner(row, resolvedOrg?.slug ?? "");

          if (resolvedOrg) {
            liveLegRuns.push({
              teamSlug: resolvedOrg.slug,
              team: toHubLocalizedOrg(resolvedOrg)!,
              leg: race.leg!,
              runner: lineupRunner,
              mark: row.mark,
              rank: row.rank,
              isRaceDayChange,
              notes: row.notes,
            });
          }

          return {
            id: row.id,
            rank: row.rank,
            mark: row.mark,
            markMillis: row.markMillis,
            notes: row.notes,
            isRaceDayChange,
            grade: lineupRunner.grade,
            isRookie: lineupRunner.isRookie,
            secondarySchool: lineupRunner.secondarySchoolLabel ?? null,
            person: {
              personId: row.person.id,
              slug: row.person.slug,
              nameJa: row.person.displayNameJa,
              nameZh: row.person.displayNameZh,
              nameEn: row.person.displayNameEn ?? row.person.displayNameRoman,
              displayNameKana: row.person.displayNameKana,
            },
            organization: toHubLocalizedOrg(resolvedOrg),
            organizationNameSnapshot: row.organizationNameSnapshot,
          };
        });

        const winner =
          mappedResults.find((r) => r.notes?.includes("区間賞")) ??
          mappedResults.find((r) => r.rank === 1) ??
          mappedResults[0] ??
          null;

        legs.push({
          leg: race.leg,
          raceSlug: race.slug,
          raceName: race.name,
          distanceMeters: race.distanceMeters,
          runnerCount: mappedResults.length,
          winner,
          results: mappedResults,
        });
      }

      legs.sort((a, b) => a.leg - b.leg);
      const completedLegs = legs.map((l) => l.leg);
      const latestLeg = completedLegs.length > 0 ? completedLegs[completedLegs.length - 1]! : null;

      // Determine standings:
      // 1) Official final TeamCompetitionResult if ranked rows exist
      // 2) Latest TeamCompetitionLegSnapshot across teams
      // 3) Fallback to latest leg's results when snapshots haven't been imported yet
      let standings: HubLiveStandingRow[] = [];
      let latestSnapshotLeg: number | null = null;
      let hasFinalChampion = false;

      const finalTeamRows = edition.teamCompetitionResults.filter(
        (t) => t.finalRank !== null || (t.finalMark && t.finalMark.trim().length > 0),
      );

      for (const teamRow of edition.teamCompetitionResults) {
        touchTimestamp(teamRow.updatedAt);
        for (const snap of teamRow.legSnapshots) {
          touchTimestamp(snap.updatedAt);
          if (latestSnapshotLeg === null || snap.leg > latestSnapshotLeg) {
            latestSnapshotLeg = snap.leg;
          }
        }
      }

      const hasFullFinalRanks =
        completedLegs.length >= totalLegs &&
        finalTeamRows.some((t) => t.finalRank === 1);

      const buildSnapshotStandingsForLeg = (targetLeg: number): HubLiveStandingRow[] => {
        const snapshotRows = edition.teamCompetitionResults
          .map((teamRow) => {
            const snap = teamRow.legSnapshots.find((s) => s.leg === targetLeg);
            if (!snap) return null;
            const prevSnap =
              targetLeg > 1
                ? teamRow.legSnapshots.find((s) => s.leg === targetLeg - 1)
                : undefined;
            return { teamRow, snap, prevSnap };
          })
          .filter((item): item is NonNullable<typeof item> => Boolean(item))
          .sort(
            (a, b) =>
              (a.snap.cumulativeRank ?? 999) - (b.snap.cumulativeRank ?? 999) ||
              (a.snap.cumulativeMarkMillis ?? Number.MAX_SAFE_INTEGER) -
                (b.snap.cumulativeMarkMillis ?? Number.MAX_SAFE_INTEGER),
          );

        if (snapshotRows.length === 0) return [];

        const leaderSnap = snapshotRows.find((r) => r.snap.cumulativeRank === 1) ?? snapshotRows[0];
        const leaderMillis =
          leaderSnap?.snap.cumulativeMarkMillis ??
          parseTimeMarkToMillis(leaderSnap?.snap.cumulativeMark);

        return snapshotRows.map(({ teamRow, snap, prevSnap }) => {
          const resolved = resolveEntryTeamOrg(teamRow.organization, teamRow.teamNameSnapshot);
          const rowMillis =
            snap.cumulativeMarkMillis ?? parseTimeMarkToMillis(snap.cumulativeMark);
          const gapFromLeader =
            snap.gapFromLeader ??
            (snap.cumulativeRank === 1 ? null : formatGapFromLeader(rowMillis, leaderMillis));

          return {
            key: `${teamRow.id}-leg-${snap.leg}`,
            rank: snap.cumulativeRank,
            rankDelta: computeStandingRankDelta(snap.cumulativeRank, prevSnap?.cumulativeRank),
            cumulativeMark: snap.cumulativeMark,
            gapFromLeader,
            notes: snap.notes ?? teamRow.notes,
            organization: toHubLocalizedOrg(resolved),
            teamNameSnapshot: teamRow.teamNameSnapshot,
            isFinalRank: false,
          };
        });
      };

      if (hasFullFinalRanks) {
        hasFinalChampion = true;
        const sortedFinalRows = [...finalTeamRows].sort(
          (a, b) =>
            (a.finalRank ?? 999) - (b.finalRank ?? 999) ||
            (a.finalMarkMillis ?? Number.MAX_SAFE_INTEGER) -
              (b.finalMarkMillis ?? Number.MAX_SAFE_INTEGER),
        );
        const leaderRow = sortedFinalRows.find((r) => r.finalRank === 1) ?? sortedFinalRows[0];
        const leaderMillis =
          leaderRow?.finalMarkMillis ?? parseTimeMarkToMillis(leaderRow?.finalMark);

        standings = sortedFinalRows.map((row) => {
          const resolved = resolveEntryTeamOrg(row.organization, row.teamNameSnapshot);
          const rowMillis = row.finalMarkMillis ?? parseTimeMarkToMillis(row.finalMark);
          const prevSnap = row.legSnapshots.find((s) => s.leg === totalLegs - 1);
          const finalSnap = row.legSnapshots.find((s) => s.leg === totalLegs);
          const computedGap =
            row.finalRank === 1
              ? null
              : (formatGapFromLeader(rowMillis, leaderMillis) ?? finalSnap?.gapFromLeader ?? null);

          return {
            key: row.id,
            rank: row.finalRank,
            rankDelta: computeStandingRankDelta(row.finalRank, prevSnap?.cumulativeRank),
            cumulativeMark: row.finalMark,
            gapFromLeader: computedGap,
            notes: row.notes,
            organization: toHubLocalizedOrg(resolved),
            teamNameSnapshot: row.teamNameSnapshot,
            isFinalRank: true,
          };
        });
      } else if (latestSnapshotLeg !== null) {
        standings = buildSnapshotStandingsForLeg(latestSnapshotLeg);
      } else if (finalTeamRows.length > 0) {
        const sortedFinalRows = [...finalTeamRows].sort(
          (a, b) =>
            (a.finalRank ?? 999) - (b.finalRank ?? 999) ||
            (a.finalMarkMillis ?? Number.MAX_SAFE_INTEGER) -
              (b.finalMarkMillis ?? Number.MAX_SAFE_INTEGER),
        );
        const leaderRow = sortedFinalRows.find((r) => r.finalRank === 1) ?? sortedFinalRows[0];
        const leaderMillis =
          leaderRow?.finalMarkMillis ?? parseTimeMarkToMillis(leaderRow?.finalMark);

        standings = sortedFinalRows.map((row) => {
          const resolved = resolveEntryTeamOrg(row.organization, row.teamNameSnapshot);
          const rowMillis = row.finalMarkMillis ?? parseTimeMarkToMillis(row.finalMark);
          return {
            key: row.id,
            rank: row.finalRank,
            rankDelta: null,
            cumulativeMark: row.finalMark,
            gapFromLeader:
              row.finalRank === 1 ? null : formatGapFromLeader(rowMillis, leaderMillis),
            notes: row.notes,
            organization: toHubLocalizedOrg(resolved),
            teamNameSnapshot: row.teamNameSnapshot,
            isFinalRank: true,
          };
        });
      } else if (legs.length === 1 && legs[0]!.leg === 1) {
        const leaderMillis =
          legs[0]!.results[0]?.markMillis ?? parseTimeMarkToMillis(legs[0]!.results[0]?.mark);
        standings = legs[0]!.results.map((r) => {
          const rowMillis = r.markMillis ?? parseTimeMarkToMillis(r.mark);
          return {
            key: `leg1-${r.id}`,
            rank: r.rank,
            rankDelta: null,
            cumulativeMark: r.mark,
            gapFromLeader: r.rank === 1 ? null : formatGapFromLeader(rowMillis, leaderMillis),
            notes: r.notes,
            organization: r.organization,
            teamNameSnapshot: r.organizationNameSnapshot,
            isFinalRank: false,
          };
        });
      }

      const standingsByLeg: Record<number, HubLiveStandingRow[]> = {};
      for (const legNum of completedLegs) {
        if (hasFullFinalRanks && legNum === totalLegs) {
          standingsByLeg[legNum] = standings;
          continue;
        }
        const legSnapStandings = buildSnapshotStandingsForLeg(legNum);
        if (legSnapStandings.length > 0) {
          standingsByLeg[legNum] = legSnapStandings;
        } else if (legNum === 1) {
          const leg1 = legs.find((l) => l.leg === 1);
          if (leg1 && leg1.results.length > 0) {
            const leaderMillis =
              leg1.results[0]?.markMillis ?? parseTimeMarkToMillis(leg1.results[0]?.mark);
            standingsByLeg[1] = leg1.results.map((r) => {
              const rowMillis = r.markMillis ?? parseTimeMarkToMillis(r.mark);
              return {
                key: `leg1-${r.id}`,
                rank: r.rank,
                rankDelta: null,
                cumulativeMark: r.mark,
                gapFromLeader: r.rank === 1 ? null : formatGapFromLeader(rowMillis, leaderMillis),
                notes: r.notes,
                organization: r.organization,
                teamNameSnapshot: r.organizationNameSnapshot,
                isFinalRank: false,
              };
            });
          }
        }
      }

      const phase = determineHubLivePhase({
        totalLegs,
        completedLegs,
        hasFinalChampion,
      });

      const legEntryStarterCount = legEntryAssignments.filter((a) => a.assignedLeg !== null).length;
      const raceDayChangeCount =
        legEntryAssignments.filter((a) => a.isRaceDayChange).length +
        liveLegRuns.filter((r) => r.isRaceDayChange).length;

      const live: HubLiveData = {
        editionSlug,
        totalLegs,
        isEditionListed: edition.isListed,
        phase,
        hasLiveResults: completedLegs.length > 0,
        hasLegEntry: legEntryStarterCount > 0 || legEntryAssignments.length > 0,
        legEntryCount: legEntryStarterCount,
        raceDayChangeCount,
        totalLegResults,
        completedLegs,
        latestLeg,
        latestSnapshotLeg,
        hasOuroComplete: totalLegs === 10 && completedLegs.includes(5),
        hasFukuroComplete: totalLegs === 10 && completedLegs.includes(10),
        latestUpdatedAt: latestUpdatedMs > 0 ? new Date(latestUpdatedMs).toISOString() : null,
        standings,
        standingsByLeg,
        legs,
      };

      return {
        live,
        legEntryAssignments,
        liveLegRuns,
      };
    },
  );
}

export async function getHakone2027LiveData(): Promise<HubLiveData> {
  const bundle = await getEkiden2027LiveBundle("hakone-ekiden-103", 10);
  return bundle.live;
}

export async function getNewYearEkiden2027LiveData(): Promise<HubLiveData> {
  const bundle = await getEkiden2027LiveBundle("new-year-ekiden-71", 7);
  return bundle.live;
}

export async function getHakone103LegLineupData(
  entryTeams: Hakone103TeamEntry[],
): Promise<EkidenLegLineupData> {
  const bundle = await getEkiden2027LiveBundle("hakone-ekiden-103", 10);
  return reconcileLegLineup({
    totalLegs: 10,
    baseTeams: entryTeams.map((t) => ({
      team: {
        slug: t.slug,
        nameJa: t.nameJa,
        nameKana: t.nameKana,
        nameRoman: t.nameRoman,
        nameZh: t.nameZh,
        nameEn: t.nameEn,
        type: t.type,
        hasOrgPage: t.hasOrgPage ?? true,
      },
      orderIndex: t.orderIndex,
      runners: t.runners.map((r) => ({
        personId: r.personId,
        slug: r.slug,
        nameJa: r.nameJa,
        nameZh: r.nameZh,
        nameEn: r.nameEn,
        displayNameKana: r.displayNameKana,
        grade: r.grade,
        isCaptain: r.isCaptain,
        isRookie: false,
        pb5000: r.pb5000,
        pb10000: r.pb10000,
        pbHalf: r.pbHalf,
        secondarySchoolLabel: r.highSchool
          ? {
              slug: r.highSchool.slug,
              nameJa: r.highSchool.nameJa,
              nameKana: r.highSchool.nameKana,
              nameRoman: r.highSchool.nameRoman,
              nameZh: r.highSchool.nameZh,
              nameEn: r.highSchool.nameEn,
              type: "high_school",
              hasOrgPage: true,
            }
          : null,
        realUniversity: r.realUniversity
          ? {
              slug: r.realUniversity.slug,
              nameJa: r.realUniversity.nameJa,
              nameKana: r.realUniversity.nameKana,
              nameRoman: r.realUniversity.nameRoman,
              nameZh: r.realUniversity.nameZh,
              nameEn: r.realUniversity.nameEn,
              type: "university",
              hasOrgPage: true,
            }
          : null,
      })),
    })),
    legEntryAssignments: bundle.legEntryAssignments,
    liveLegRuns: bundle.liveLegRuns,
  });
}

export async function getNewYear71LegLineupData(
  entryTeams: NewYear71TeamEntry[],
): Promise<EkidenLegLineupData> {
  const bundle = await getEkiden2027LiveBundle("new-year-ekiden-71", 7);
  return reconcileLegLineup({
    totalLegs: 7,
    baseTeams: entryTeams.map((t, index) => ({
      team: {
        slug: t.slug,
        nameJa: t.nameJa,
        nameKana: t.nameKana,
        nameRoman: t.nameRoman,
        nameZh: t.nameZh,
        nameEn: t.nameEn,
        type: t.type,
        hasOrgPage: true,
      },
      orderIndex: index,
      lastYearRank: t.lastYearRank,
      region: t.region,
      runners: t.runners.map((r) => ({
        personId: r.personId,
        slug: r.slug,
        nameJa: r.nameJa,
        nameZh: r.nameZh,
        nameEn: r.nameEn,
        displayNameKana: r.displayNameKana,
        grade: null,
        teamTenureYear: r.teamTenureYear ?? null,
        teamJoinedYear: r.teamJoinedYear ?? null,
        isCaptain: r.isCaptain,
        isRookie: r.isRookie,
        pb5000: r.pb5000,
        pb10000: r.pb10000,
        pbHalf: r.pbHalf,
        secondarySchoolLabel: r.university
          ? {
              slug: r.university.slug,
              nameJa: r.university.nameJa,
              nameKana: r.university.nameKana,
              nameRoman: r.university.nameRoman,
              nameZh: r.university.nameZh,
              nameEn: r.university.nameEn,
              type: "university",
              hasOrgPage: true,
            }
          : null,
      })),
    })),
    legEntryAssignments: bundle.legEntryAssignments,
    liveLegRuns: bundle.liveLegRuns,
  });
}
