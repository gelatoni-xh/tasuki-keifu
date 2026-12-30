import { NON_ENTRY_RACE_WHERE } from "@/lib/entry-races";
import { prisma } from "@/lib/prisma";
import {
  buildHeadToHeadMatches,
  buildHeadToHeadSummary,
} from "@/lib/player-relations/head-to-head-helpers";
import { countOverlapYears, getStageLabel, windowsOverlap } from "@/lib/player-relations/relation-helpers";
import type {
  HeadToHeadOrganizationSnapshot,
  HeadToHeadSharedOrganization,
  MembershipWindow,
  PlayerHeadToHeadContext,
  PlayerHeadToHeadPayload,
  RelationStageKey,
} from "@/lib/player-relations/types";

const ORGANIZATION_SNAPSHOT_SELECT = {
  id: true,
  slug: true,
  nameJa: true,
  nameKana: true,
  nameRoman: true,
  nameZh: true,
  nameEn: true,
  shortName: true,
  type: true,
} as const;

type SharedContextInput = {
  hometown: string | null;
  memberships: Array<{
    organizationId: string;
    organization: HeadToHeadOrganizationSnapshot;
    startDate: Date | null;
    endDate: Date | null;
    startYear: number | null;
    endYear: number | null;
    endState: string | null;
  }>;
};

const STAGE_SORT_ORDER: Record<RelationStageKey, number> = {
  junior_high_school: 0,
  high_school: 1,
  university: 2,
  corporate_team: 3,
};

function buildPairKey(leftPersonId: string, rightPersonId: string) {
  return [leftPersonId, rightPersonId].sort().join(":");
}

function toMembershipWindow(membership: SharedContextInput["memberships"][number]): MembershipWindow {
  return {
    organizationId: membership.organizationId,
    organizationType: membership.organization.type,
    startDate: membership.startDate,
    endDate: membership.endDate,
    startYear: membership.startYear,
    endYear: membership.endYear,
    endState: membership.endState,
  };
}

function buildSharedContext(left: SharedContextInput, right: SharedContextInput): PlayerHeadToHeadContext {
  const sharedTeamStages = new Set<RelationStageKey>();
  const teamOverlapYears = {
    juniorHighSchool: 0,
    highSchool: 0,
    university: 0,
  };
  const sharedOrganizationMap = new Map<string, HeadToHeadSharedOrganization>();

  for (const leftMembership of left.memberships) {
    const leftWindow = toMembershipWindow(leftMembership);
    for (const rightMembership of right.memberships) {
      if (leftMembership.organizationId !== rightMembership.organizationId) {
        continue;
      }

      const rightWindow = toMembershipWindow(rightMembership);
      const stage = getStageLabel(leftMembership.organization.type);
      const overlaps = windowsOverlap(leftWindow, rightWindow);
      const overlapYears = overlaps ? countOverlapYears(leftWindow, rightWindow) : 0;

      const existing = sharedOrganizationMap.get(leftMembership.organizationId);
      if (!existing) {
        sharedOrganizationMap.set(leftMembership.organizationId, {
          organization: leftMembership.organization,
          stage,
          overlapYears,
          isTeammate: overlaps,
        });
      } else {
        existing.overlapYears = Math.max(existing.overlapYears, overlapYears);
        existing.isTeammate = existing.isTeammate || overlaps;
      }

      if (!overlaps) {
        continue;
      }

      if (stage) {
        sharedTeamStages.add(stage);
      }

      if (leftMembership.organization.type === "junior_high_school") {
        teamOverlapYears.juniorHighSchool = Math.max(teamOverlapYears.juniorHighSchool, overlapYears);
      } else if (leftMembership.organization.type === "high_school") {
        teamOverlapYears.highSchool = Math.max(teamOverlapYears.highSchool, overlapYears);
      } else if (leftMembership.organization.type === "university") {
        teamOverlapYears.university = Math.max(teamOverlapYears.university, overlapYears);
      }
    }
  }

  const leftJuniorHighIds = new Set(
    left.memberships.filter((membership) => membership.organization.type === "junior_high_school").map((membership) => membership.organizationId),
  );
  const leftHighSchoolIds = new Set(
    left.memberships.filter((membership) => membership.organization.type === "high_school").map((membership) => membership.organizationId),
  );
  const leftUniversityIds = new Set(
    left.memberships.filter((membership) => membership.organization.type === "university").map((membership) => membership.organizationId),
  );
  const leftCorporateTeamIds = new Set(
    left.memberships.filter((membership) => membership.organization.type === "corporate_team").map((membership) => membership.organizationId),
  );
  const rightJuniorHighIds = new Set(
    right.memberships.filter((membership) => membership.organization.type === "junior_high_school").map((membership) => membership.organizationId),
  );
  const rightHighSchoolIds = new Set(
    right.memberships.filter((membership) => membership.organization.type === "high_school").map((membership) => membership.organizationId),
  );
  const rightUniversityIds = new Set(
    right.memberships.filter((membership) => membership.organization.type === "university").map((membership) => membership.organizationId),
  );
  const rightCorporateTeamIds = new Set(
    right.memberships.filter((membership) => membership.organization.type === "corporate_team").map((membership) => membership.organizationId),
  );
  const sameHometown = Boolean(left.hometown && right.hometown && left.hometown === right.hometown);
  const sharedJuniorHighSchool = [...leftJuniorHighIds].some((id) => rightJuniorHighIds.has(id));
  const sharedHighSchool = [...leftHighSchoolIds].some((id) => rightHighSchoolIds.has(id));
  const sharedUniversity = [...leftUniversityIds].some((id) => rightUniversityIds.has(id));
  const sharedCorporateTeam = [...leftCorporateTeamIds].some((id) => rightCorporateTeamIds.has(id));

  const sharedOrganizations = [...sharedOrganizationMap.values()].sort((a, b) => {
    const aOrder = a.stage ? STAGE_SORT_ORDER[a.stage] : 99;
    const bOrder = b.stage ? STAGE_SORT_ORDER[b.stage] : 99;
    if (aOrder !== bOrder) {
      return aOrder - bOrder;
    }
    if (a.isTeammate !== b.isTeammate) {
      return a.isTeammate ? -1 : 1;
    }
    return a.organization.nameJa.localeCompare(b.organization.nameJa);
  });

  return {
    sameHometown,
    sharedHometownName: sameHometown ? left.hometown : null,
    sharedOrganizations,
    sharedOrigins: {
      juniorHighSchool: sharedJuniorHighSchool,
      highSchool: sharedHighSchool,
      university: sharedUniversity,
      corporateTeam: sharedCorporateTeam,
    },
    teamOverlapYears: {
      juniorHighSchool: teamOverlapYears.juniorHighSchool || undefined,
      highSchool: teamOverlapYears.highSchool || undefined,
      university: teamOverlapYears.university || undefined,
    },
    sharedTeamStages: [...sharedTeamStages],
    sharedHometown: sameHometown,
    sharedHighSchool,
    sharedUniversity,
  };
}

export async function buildPlayerHeadToHead(leftPersonId: string, rightPersonId: string): Promise<PlayerHeadToHeadPayload> {
  const pairKey = buildPairKey(leftPersonId, rightPersonId);
  const [leftPlayer, rightPlayer, leftResults, rightResults] = await Promise.all([
    prisma.person.findUniqueOrThrow({
      where: { id: leftPersonId },
      select: {
        hometown: true,
        memberships: {
          select: {
            organizationId: true,
            startDate: true,
            endDate: true,
            startYear: true,
            endYear: true,
            endState: true,
            organization: {
              select: ORGANIZATION_SNAPSHOT_SELECT,
            },
          },
        },
      },
    }),
    prisma.person.findUniqueOrThrow({
      where: { id: rightPersonId },
      select: {
        hometown: true,
        memberships: {
          select: {
            organizationId: true,
            startDate: true,
            endDate: true,
            startYear: true,
            endYear: true,
            endState: true,
            organization: {
              select: ORGANIZATION_SNAPSHOT_SELECT,
            },
          },
        },
      },
    }),
    prisma.raceResult.findMany({
      where: {
        personId: leftPersonId,
        race: NON_ENTRY_RACE_WHERE,
      },
      select: {
        id: true,
        personId: true,
        raceId: true,
        isStarter: true,
        rank: true,
        mark: true,
        markMillis: true,
        notes: true,
        organizationNameSnapshot: true,
        organization: {
          select: ORGANIZATION_SNAPSHOT_SELECT,
        },
        race: {
          select: {
            id: true,
            slug: true,
            name: true,
            leg: true,
            startsAt: true,
            discipline: true,
            competitionEditionId: true,
            competitionEdition: {
              select: {
                slug: true,
                isListed: true,
                officialName: true,
                shortName: true,
                editionNumber: true,
                year: true,
                startsOn: true,
                competition: {
                  select: {
                    type: true,
                    nameJa: true,
                    nameKana: true,
                    nameRoman: true,
                    nameZh: true,
                    nameEn: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.raceResult.findMany({
      where: {
        personId: rightPersonId,
        race: NON_ENTRY_RACE_WHERE,
      },
      select: {
        id: true,
        personId: true,
        raceId: true,
        isStarter: true,
        rank: true,
        mark: true,
        markMillis: true,
        notes: true,
        organizationNameSnapshot: true,
        organization: {
          select: ORGANIZATION_SNAPSHOT_SELECT,
        },
      },
    }),
  ]);

  const matches = buildHeadToHeadMatches({
    leftPersonId,
    rightPersonId,
    leftResults,
    rightResults,
  });

  const summary = buildHeadToHeadSummary(matches);

  return {
    pairKey,
    leftPersonId,
    rightPersonId,
    generatedAt: new Date().toISOString(),
    summary,
    context: buildSharedContext(leftPlayer, rightPlayer),
    matches,
  };
}
