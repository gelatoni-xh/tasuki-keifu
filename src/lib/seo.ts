import type { CompetitionType, OrganizationType } from "@prisma/client";
import { isPublicOrganizationType } from "@/lib/public-organizations";

export type SeoTier = "primary" | "secondary" | "thin";

export const MIN_INDEXABLE_RACE_FINISHERS = 3;

export const ekidenCompetitionTypes: CompetitionType[] = [
  "university_ekiden",
  "high_school_ekiden",
  "corporate_ekiden",
  "mixed_ekiden",
];

const organizationFallbackSlugPattern = /^(?:hs|jhs|club|univ|org)-|^organization-gov_/;

export function isOpaquePlayerSlug(slug: string) {
  return slug.startsWith("person-");
}

export function isFallbackOrganizationSlug(slug: string) {
  return organizationFallbackSlugPattern.test(slug);
}

export function isEkidenCompetitionType(type: CompetitionType | null | undefined) {
  if (!type) {
    return false;
  }

  return ekidenCompetitionTypes.includes(type);
}

export function getPlayerSeoTier({
  memberships,
  personalBests,
  results,
}: {
  memberships: number;
  personalBests: number;
  results: number;
}): SeoTier {
  if (results >= 5 || memberships >= 3 || personalBests >= 3) {
    return "primary";
  }

  if ((results >= 2 && memberships >= 1) || personalBests >= 1 || memberships >= 2) {
    return "secondary";
  }

  return "thin";
}

export function getOrganizationSeoTier({
  memberships,
  raceResults,
  teamResults,
}: {
  memberships: number;
  raceResults: number;
  teamResults: number;
}): SeoTier {
  if (memberships >= 15 || raceResults >= 28 || teamResults >= 4) {
    return "primary";
  }

  if (memberships >= 6 || raceResults >= 7 || teamResults >= 1) {
    return "secondary";
  }

  return "thin";
}

export function getCompetitionSeoTier({
  raceCount,
  resultCount,
  teamResultCount,
}: {
  raceCount: number;
  resultCount: number;
  teamResultCount: number;
}): SeoTier {
  if (raceCount >= 6 && resultCount >= 100 && teamResultCount >= 1) {
    return "primary";
  }

  if (resultCount >= 10 || raceCount >= 2) {
    return "secondary";
  }

  return "thin";
}

export function isIndexableSeoTier(seoTier: SeoTier) {
  return seoTier !== "thin";
}

export function shouldIndexPlayerPage({
  slug,
  memberships,
  personalBests,
  results,
}: {
  slug: string;
  memberships: number;
  personalBests: number;
  results: number;
}) {
  if (isOpaquePlayerSlug(slug)) {
    return false;
  }

  const seoTier = getPlayerSeoTier({ memberships, personalBests, results });
  if (isIndexableSeoTier(seoTier)) {
    return true;
  }

  return memberships >= 1 || personalBests >= 1 || results >= 1;
}

export function shouldIndexOrganizationPage({
  slug,
  type,
  memberships,
  raceResults,
  teamResults,
}: {
  slug: string;
  type?: OrganizationType;
  memberships: number;
  raceResults: number;
  teamResults: number;
}) {
  if (type !== undefined && !isPublicOrganizationType(type)) {
    return false;
  }

  if (isFallbackOrganizationSlug(slug)) {
    return false;
  }

  const seoTier = getOrganizationSeoTier({ memberships, raceResults, teamResults });
  if (isIndexableSeoTier(seoTier)) {
    return true;
  }

  return teamResults >= 1 || memberships >= 3 || raceResults >= 5;
}

export function shouldIndexCompetitionPage({
  raceCount,
  resultCount,
  teamResultCount,
}: {
  raceCount: number;
  resultCount: number;
  teamResultCount: number;
}) {
  const seoTier = getCompetitionSeoTier({ raceCount, resultCount, teamResultCount });
  if (isIndexableSeoTier(seoTier)) {
    return true;
  }

  return teamResultCount >= 1;
}

export function shouldIndexCompetitionRacePage({
  competitionType,
  finisherCount,
}: {
  competitionType: CompetitionType | null | undefined;
  finisherCount: number;
}) {
  if (!isEkidenCompetitionType(competitionType)) {
    return false;
  }

  return finisherCount >= MIN_INDEXABLE_RACE_FINISHERS;
}
