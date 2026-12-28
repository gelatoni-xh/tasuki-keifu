import type { CompetitionType } from "@prisma/client";
import { getScopeVersion } from "@/lib/cache-invalidation";
import { NON_ENTRY_RACE_WHERE } from "@/lib/entry-races";
import { prisma } from "@/lib/prisma";
import { publicCompetitionTypes } from "@/lib/public-competitions";
import {
  getEkidenAwards,
  rankFeaturedTeams,
  sortFeaturedTeamGroups,
  type FeaturedEkidenType,
} from "@/lib/home-highlights";
import { getCachedValue } from "@/lib/server-cache";

const ekidenTypes: CompetitionType[] = ["university_ekiden", "high_school_ekiden", "corporate_ekiden", "mixed_ekiden"];
const featuredEkidenTypes: readonly FeaturedEkidenType[] = [
  "high_school_ekiden",
  "university_ekiden",
  "corporate_ekiden",
];
const HOME_DISCOVERY_CACHE_TTL_MS = 1000 * 60 * 60;

const competitionName = { select: { nameJa: true, nameKana: true, nameRoman: true, nameZh: true, nameEn: true, type: true } } as const;
const organizationName = { select: { slug: true, nameJa: true, nameKana: true, nameRoman: true, nameZh: true, nameEn: true } } as const;
const personName = { select: { slug: true, displayNameJa: true, displayNameKana: true, displayNameRoman: true, displayNameZh: true, displayNameEn: true } } as const;

export async function getHomeDiscovery() {
  const [competitionScopeVersion, playerScopeVersion] = await Promise.all([
    getScopeVersion("competition-detail"),
    getScopeVersion("player-detail"),
  ]);

  return getCachedValue(
    `home-discovery:v4:${competitionScopeVersion}:${playerScopeVersion}`,
    HOME_DISCOVERY_CACHE_TTL_MS,
    async () => {
  const now = new Date();
  const [recentCompetitions, latestEkiden, teamGroups] = await Promise.all([
    prisma.competitionEdition.findMany({
      where: {
        isListed: true,
        competition: { type: { in: publicCompetitionTypes } },
        startsOn: { lte: now },
        OR: [
          { races: { some: { ...NON_ENTRY_RACE_WHERE, raceResults: { some: {} } } } },
          { teamCompetitionResults: { some: {} } },
        ],
      },
      orderBy: [{ startsOn: "desc" }, { slug: "asc" }],
      take: 5,
      select: { slug: true, officialName: true, shortName: true, editionNumber: true, year: true, startsOn: true, competition: competitionName },
    }),
    (async () => {
      let skip = 0;
      while (true) {
        const editions = await prisma.competitionEdition.findMany({
          where: {
            isListed: true,
            competition: { type: { in: ekidenTypes } },
            startsOn: { lte: now },
            races: { some: { leg: { gt: 0 }, raceResults: { some: {
              markMillis: { gt: 0 }, status: { notIn: ["conflicting", "missing"] },
              OR: [{ notes: { contains: "区間賞" } }, { notes: { contains: "区間新" } }],
            } } } },
          },
          orderBy: [{ startsOn: "desc" }, { slug: "asc" }],
          skip,
          take: 10,
          select: {
            slug: true,
            officialName: true,
            shortName: true,
            editionNumber: true,
            year: true,
            competition: competitionName,
            races: {
              where: { leg: { gt: 0 } },
              orderBy: [{ leg: "asc" }, { slug: "asc" }],
              select: {
                slug: true, name: true,
                raceResults: {
                  where: { markMillis: { gt: 0 }, status: { notIn: ["conflicting", "missing"] }, notes: { contains: "区間" } },
                  orderBy: [{ rank: "asc" }, { id: "asc" }],
                  select: { id: true, mark: true, notes: true, person: personName, organization: organizationName },
                },
              },
            },
          },
        });
        for (const edition of editions) {
          const legs = edition.races.map((race) => ({
            slug: race.slug,
            name: race.name,
            results: race.raceResults.map((result) => ({ ...result, awards: getEkidenAwards(result.notes) })).filter((result) => result.awards.length > 0),
          })).filter((leg) => leg.results.length > 0);
          if (legs.length) {
            return {
              slug: edition.slug, officialName: edition.officialName, shortName: edition.shortName,
              editionNumber: edition.editionNumber, year: edition.year, competition: edition.competition, legs,
            };
          }
        }
        if (editions.length < 10) return null;
        skip += editions.length;
      }
    })(),
    Promise.all(featuredEkidenTypes.map(async (type) => {
      const editions = await prisma.competitionEdition.findMany({
        where: {
          isListed: true,
          competition: { type }, startsOn: { lte: now },
          teamCompetitionResults: { some: { finalRank: { gte: 1, lte: 5 }, status: { notIn: ["conflicting", "missing"] } } },
        },
        orderBy: [{ startsOn: "desc" }, { slug: "asc" }],
        take: 5,
        select: {
          slug: true,
          officialName: true,
          shortName: true,
          editionNumber: true,
          year: true,
          startsOn: true,
          competition: competitionName,
          teamCompetitionResults: {
            where: { finalRank: { gte: 1, lte: 5 }, status: { notIn: ["conflicting", "missing"] } },
            select: { finalRank: true, notes: true, organization: organizationName },
          },
        },
      });
      const latestEdition = editions[0]
        ? {
            slug: editions[0].slug,
            officialName: editions[0].officialName,
            shortName: editions[0].shortName,
            editionNumber: editions[0].editionNumber,
            year: editions[0].year,
            competition: editions[0].competition,
          }
        : null;
      return {
        type,
        latestStartsOn: editions[0]?.startsOn?.toISOString() ?? null,
        latestEdition,
        editions: editions.map(({ slug, officialName }) => ({ slug, officialName })),
        teams: rankFeaturedTeams(editions),
      };
    })),
  ]);
  return {
    recentCompetitions: recentCompetitions.map((edition) => ({ ...edition, startsOn: edition.startsOn?.toISOString() ?? null })),
    teamGroups: sortFeaturedTeamGroups(teamGroups.filter((group) => group.teams.length > 0)),
    latestEkiden,
  };
  });
}
