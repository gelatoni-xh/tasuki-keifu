import type { EventDiscipline } from "@prisma/client";
import { getScopeVersion } from "@/lib/cache-invalidation";
import { getUniversityMembership, inferCurrentUniversityGrade } from "@/lib/membership";
import {
  inferNewYear71Region,
  type NewYear71EntryRunner,
  type NewYear71TeamEntry,
  type NewYear71UniversityPipeline,
} from "@/lib/new-year-71-diagnostics";
import { prisma } from "@/lib/prisma";
import { getCachedValue } from "@/lib/server-cache";

const HUB_CACHE_TTL_MS = 1000 * 60 * 15;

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

    const latestHakone = hakoneEditions[0] ?? null;
    const seededTeams = latestHakone?.teamCompetitionResults.slice(0, 10) ?? [];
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
      hakoneEditions,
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
  return getCachedValue(`seo-ranking:hakone-leg-${leg}:top10:${scope}:v2:${scopeVersion}`, HUB_CACHE_TTL_MS, async () => {
    const results = await prisma.raceResult.findMany({
      where: {
        markMillis: { gt: 0 },
        mark: { not: null },
        ...(scope === "jp" ? { person: JAPANESE_PERSON_WHERE } : {}),
        race: {
          leg,
          competitionEdition: {
            slug: { startsWith: "hakone-ekiden-" },
          },
        },
      },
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
  return getCachedValue(`seo-hub:hakone-103-entries:v2:${scopeVersion}`, HUB_CACHE_TTL_MS, async () => {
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
      const team = row.organization;
      if (!team) continue;

      const highSchoolMembership = row.person.memberships.find((m) => m.organization.type === "high_school");
      const realUniMembership =
        team.slug === "kanto-student-union"
          ? row.person.memberships.find((m) => m.organization.type === "university")
          : null;

      const pbByDisc = new Map<string, string>();
      for (const pb of row.person.personalBests) {
        if (!pbByDisc.has(pb.discipline) && pb.mark) {
          pbByDisc.set(pb.discipline, pb.mark);
        }
      }

      const uniMembership = getUniversityMembership(row.person.memberships);
      const grade = uniMembership ? inferCurrentUniversityGrade(uniMembership) : null;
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

    const latestEdition = editions[0] ?? null;
    const top8Teams = latestEdition?.teamCompetitionResults.slice(0, 8) ?? [];

    return {
      editions,
      latestEdition,
      top8Teams,
    };
  });
}

export async function getNewYear71EntryData(lastYearRankBySlug: Record<string, number> = {}) {
  const scopeVersion = await getScopeVersion("competition-detail");
  return getCachedValue(`seo-hub:new-year-71-entries:v2:${scopeVersion}`, HUB_CACHE_TTL_MS, async () => {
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
      const team = row.organization;
      if (!team) continue;

      const univMembership = row.person.memberships.find((m) => m.organization.type === "university");
      const hsMembership = row.person.memberships.find((m) => m.organization.type === "high_school");
      const corpMembership = row.person.memberships.find(
        (m) => m.organization.id === team.id || m.organization.type === "corporate_team",
      );

      const isRookie =
        corpMembership?.startYear === 2026 ||
        univMembership?.endYear === 2026 ||
        (row.notes ?? "").includes("新人") ||
        (row.notes ?? "").includes("ルーキー");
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
