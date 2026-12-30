import { NON_ENTRY_RACE_WHERE, isEntryOnlyRaceSlug } from "@/lib/entry-races";
import { prisma } from "@/lib/prisma";
import { getStageLabel } from "@/lib/player-relations/relation-helpers";
import type { DirectMatchupAggregate, RelationStageKey } from "@/lib/player-relations/types";

export async function buildDirectMatchups(personId: string) {
  const playerResults = await prisma.raceResult.findMany({
    where: {
      personId,
      race: NON_ENTRY_RACE_WHERE,
    },
    select: {
      raceId: true,
      organization: {
        select: {
          type: true,
        },
      },
      race: {
        select: {
          slug: true,
        },
      },
    },
  });

  const eligiblePlayerResults = playerResults.filter((result) => !isEntryOnlyRaceSlug(result.race.slug));
  const raceIds = Array.from(new Set(eligiblePlayerResults.map((result) => result.raceId)));

  if (raceIds.length === 0) {
    return new Map<string, DirectMatchupAggregate>();
  }

  const stageByRaceId = new Map(
    eligiblePlayerResults.map((result) => [result.raceId, getStageLabel(result.organization?.type)]),
  );

  const opponentResults = await prisma.raceResult.findMany({
    where: {
      raceId: { in: raceIds },
      personId: { not: personId },
      race: NON_ENTRY_RACE_WHERE,
    },
    select: {
      personId: true,
      raceId: true,
      organization: {
        select: {
          type: true,
        },
      },
      race: {
        select: {
          slug: true,
          competitionEditionId: true,
          name: true,
          discipline: true,
          leg: true,
          startsAt: true,
          competitionEdition: {
            select: {
              officialName: true,
              startsOn: true,
              competition: {
                select: {
                  type: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const aggregates = new Map<string, DirectMatchupAggregate>();

  for (const result of opponentResults) {
    if (isEntryOnlyRaceSlug(result.race.slug)) {
      continue;
    }
    const current: DirectMatchupAggregate = aggregates.get(result.personId) ?? {
      relatedPersonId: result.personId,
      count: 0,
      ekidenCount: 0,
      stages: new Set<RelationStageKey>(),
      races: [],
    };

    current.count += 1;

    if (result.race.competitionEdition.competition.type?.includes("ekiden") || result.race.leg !== null) {
      current.ekidenCount += 1;
    }

    const stageLabel = stageByRaceId.get(result.raceId) ?? getStageLabel(result.organization?.type);

    if (stageLabel) {
      current.stages.add(stageLabel);
    }

      current.races.push({
        raceId: result.raceId,
        raceName: result.race.name,
        leg: result.race.leg,
        startsAt: result.race.startsAt,
        competitionEditionId: result.race.competitionEditionId,
        competitionEditionStartsOn: result.race.competitionEdition.startsOn,
        competitionType: result.race.competitionEdition.competition.type,
        competitionName: result.race.competitionEdition.officialName,
        discipline: result.race.discipline,
      });

    aggregates.set(result.personId, current);
  }

  return aggregates;
}
