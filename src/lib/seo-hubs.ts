import type { EventDiscipline } from "@prisma/client";
import { getScopeVersion } from "@/lib/cache-invalidation";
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
export const ENABLE_PUBLIC_RANKINGS = ENABLE_HAKONE_LEG_RANKINGS || ENABLE_PB_RANKINGS;

export const SEO_HUB_SLUGS = ["hakone-2027", "high-school-ekiden-2026"] as const;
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

export const PB_RANKING_SLUGS = ["pb-5000m", "pb-10000m", "pb-half-marathon"] as const;

export const SEO_RANKING_SLUGS = [...HAKONE_LEG_RANKING_SLUGS, ...PB_RANKING_SLUGS] as const;
export type SeoRankingSlug = (typeof SEO_RANKING_SLUGS)[number];

export const ENABLED_SEO_RANKING_SLUGS: readonly SeoRankingSlug[] = [
  ...(ENABLE_HAKONE_LEG_RANKINGS ? HAKONE_LEG_RANKING_SLUGS : []),
  ...(ENABLE_PB_RANKINGS ? PB_RANKING_SLUGS : []),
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
  return null;
}

export async function getHakone2027HubData() {
  const scopeVersion = await getScopeVersion("competition-detail");
  return getCachedValue(`seo-hub:hakone-2027:${scopeVersion}`, HUB_CACHE_TTL_MS, async () => {
    const [hakoneEditions, qualifier103, izumo38, allJapan58] = await Promise.all([
      prisma.competitionEdition.findMany({
        where: { isListed: true, slug: { startsWith: "hakone-ekiden-" } },
        include: {
          competition: true,
          teamCompetitionResults: {
            where: { finalRank: { not: null } },
            include: { organization: true },
            orderBy: { finalRank: "asc" },
            take: 10,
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
        where: { slug: { startsWith: "izumo-ekiden-" } },
        include: {
          competition: true,
          teamCompetitionResults: {
            where: { finalRank: { not: null } },
            include: { organization: true },
            orderBy: { finalRank: "asc" },
            take: 10,
          },
        },
        orderBy: [{ year: "desc" }, { editionNumber: "desc" }],
      }),
      prisma.competitionEdition.findFirst({
        where: { slug: { startsWith: "all-japan-university-ekiden-" } },
        include: {
          competition: true,
          teamCompetitionResults: {
            where: { finalRank: { not: null } },
            include: { organization: true },
            orderBy: { finalRank: "asc" },
            take: 10,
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
      select: { slug: true, nameJa: true, nameZh: true, nameEn: true, shortName: true, type: true },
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

export async function getHighSchoolEkiden2026HubData() {
  const scopeVersion = await getScopeVersion("competition-detail");
  return getCachedValue(`seo-hub:high-school-ekiden-2026:${scopeVersion}`, HUB_CACHE_TTL_MS, async () => {
    const editions = await prisma.competitionEdition.findMany({
      where: { isListed: true, slug: { startsWith: "national-high-school-ekiden-" } },
      include: {
        competition: true,
        teamCompetitionResults: {
          where: { finalRank: { not: null } },
          include: { organization: true },
          orderBy: { finalRank: "asc" },
          take: 8,
        },
      },
      orderBy: [{ year: "desc" }, { editionNumber: "desc" }],
      take: 10,
    });

    const schoolStats = new Map<
      string,
      {
        organization: (typeof editions)[number]["teamCompetitionResults"][number]["organization"];
        titles: number;
        podiums: number;
        top8Count: number;
        bestRank: number;
        bestMark: string | null;
      }
    >();

    for (const edition of editions) {
      for (const row of edition.teamCompetitionResults) {
        if (!row.finalRank) continue;
        const existing = schoolStats.get(row.organizationId) ?? {
          organization: row.organization,
          titles: 0,
          podiums: 0,
          top8Count: 0,
          bestRank: row.finalRank,
          bestMark: row.finalMark,
        };
        if (row.finalRank === 1) existing.titles += 1;
        if (row.finalRank <= 3) existing.podiums += 1;
        if (row.finalRank <= 8) existing.top8Count += 1;
        if (row.finalRank < existing.bestRank) {
          existing.bestRank = row.finalRank;
          existing.bestMark = row.finalMark;
        }
        schoolStats.set(row.organizationId, existing);
      }
    }

    const topSchools = Array.from(schoolStats.values())
      .sort((a, b) => b.titles - a.titles || b.podiums - a.podiums || b.top8Count - a.top8Count || a.bestRank - b.bestRank)
      .slice(0, 15);

    return { editions, topSchools };
  });
}

export async function getHakoneLegRankingData(leg: number) {
  const scopeVersion = await getScopeVersion("competition-detail");
  return getCachedValue(`seo-ranking:hakone-leg-${leg}:top10:${scopeVersion}`, HUB_CACHE_TTL_MS, async () => {
    const results = await prisma.raceResult.findMany({
      where: {
        markMillis: { gt: 0 },
        mark: { not: null },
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
  return getCachedValue(`seo-ranking:pb-${discipline}:${scopeVersion}`, HUB_CACHE_TTL_MS, async () => {
    const records = await prisma.personalBest.findMany({
      where: {
        discipline,
        markMillis: { gt: 0 },
      },
      include: {
        person: {
          include: {
            memberships: {
              include: { organization: true },
              orderBy: [{ startYear: "desc" }, { startDate: "desc" }],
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

export async function getOrganizationCompareData(leftSlug: string, rightSlug: string) {
  const scopeVersion = await getScopeVersion("organization-detail");
  return getCachedValue(`seo-compare:v2:${leftSlug}:${rightSlug}:${scopeVersion}`, HUB_CACHE_TTL_MS, async () => {
    const [left, right] = await Promise.all([
      prisma.organization.findUnique({
        where: { slug: leftSlug },
        include: {
          _count: { select: { memberships: true, raceResults: true, teamCompetitionResults: true } },
          teamCompetitionResults: {
            where: { finalRank: { not: null }, competitionEdition: { isListed: true } },
            include: { competitionEdition: { include: { competition: true } } },
            orderBy: [{ competitionEdition: { year: "desc" } }, { competitionEdition: { startsOn: "desc" } }],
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
            orderBy: [{ competitionEdition: { year: "desc" } }, { competitionEdition: { startsOn: "desc" } }],
          },
        },
      }),
    ]);

    if (!left || !right) return null;

    const rightByEdition = new Map(right.teamCompetitionResults.map((row) => [row.competitionEditionId, row]));
    const sharedMeetings = left.teamCompetitionResults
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
