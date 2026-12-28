import type { DataStatus, OrganizationType } from "@prisma/client";

export const publicOrganizationTypes: OrganizationType[] = [
  "junior_high_school",
  "high_school",
  "university",
  "prefecture_representative",
  "corporate_team",
];

export function isPublicOrganizationType(type: OrganizationType | null | undefined) {
  if (!type) {
    return false;
  }

  return publicOrganizationTypes.includes(type);
}

export function isVisibleInOrganizationsDirectory(organization: {
  type: OrganizationType;
  _count: { memberships: number };
}) {
  if (!isPublicOrganizationType(organization.type)) {
    return false;
  }

  if (organization.type === "prefecture_representative") {
    return true;
  }

  return organization._count.memberships > 0;
}

export function isInactiveCorporateTeam(
  organization: { type: OrganizationType; isActive: boolean } | null | undefined,
) {
  return Boolean(organization && organization.type === "corporate_team" && !organization.isActive);
}

export type SortableDirectoryOrganization = {
  status: DataStatus;
  nameJa: string;
  updatedAt: Date;
  _count: {
    memberships: number;
    teamCompetitionResults: number;
    raceResults: number;
  };
};

function getDirectoryStatusTier(status: DataStatus) {
  switch (status) {
    case "verified":
    case "pending":
      return 0;
    case "conflicting":
      return 1;
    case "missing":
    default:
      return 2;
  }
}

function getStatusTieBreaker(status: DataStatus) {
  switch (status) {
    case "verified":
      return 0;
    case "pending":
      return 1;
    case "conflicting":
      return 2;
    case "missing":
    default:
      return 3;
  }
}

export function compareOrganizationsForDirectory(
  left: SortableDirectoryOrganization,
  right: SortableDirectoryOrganization,
) {
  const statusTierDelta = getDirectoryStatusTier(left.status) - getDirectoryStatusTier(right.status);
  if (statusTierDelta !== 0) {
    return statusTierDelta;
  }

  const membershipDelta = right._count.memberships - left._count.memberships;
  if (membershipDelta !== 0) {
    return membershipDelta;
  }

  const teamResultDelta = right._count.teamCompetitionResults - left._count.teamCompetitionResults;
  if (teamResultDelta !== 0) {
    return teamResultDelta;
  }

  const raceResultDelta = right._count.raceResults - left._count.raceResults;
  if (raceResultDelta !== 0) {
    return raceResultDelta;
  }

  const statusTieBreakerDelta = getStatusTieBreaker(left.status) - getStatusTieBreaker(right.status);
  if (statusTieBreakerDelta !== 0) {
    return statusTieBreakerDelta;
  }

  const updatedAtDelta = right.updatedAt.getTime() - left.updatedAt.getTime();
  if (updatedAtDelta !== 0) {
    return updatedAtDelta;
  }

  return left.nameJa.localeCompare(right.nameJa, "ja");
}
