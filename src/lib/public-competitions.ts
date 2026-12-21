import type { CompetitionType } from "@prisma/client";

export const publicCompetitionTypes: CompetitionType[] = [
  "university_ekiden",
  "high_school_ekiden",
  "corporate_ekiden",
  "mixed_ekiden",
  "track_meet",
  "road_race",
  "marathon",
];

export const COMPETITION_CATEGORY_KEYS = [
  "university_ekiden",
  "corporate_ekiden",
  "school_mixed_ekiden",
  "track_meet",
  "road_marathon",
] as const;

export type CompetitionCategoryKey = (typeof COMPETITION_CATEGORY_KEYS)[number];

const CATEGORY_TO_TYPES: Record<CompetitionCategoryKey, readonly CompetitionType[]> = {
  university_ekiden: ["university_ekiden"],
  corporate_ekiden: ["corporate_ekiden"],
  school_mixed_ekiden: ["high_school_ekiden", "mixed_ekiden"],
  track_meet: ["track_meet"],
  road_marathon: ["road_race", "marathon"],
};

export function isPublicCompetitionType(type: CompetitionType | null | undefined) {
  if (!type) {
    return false;
  }

  return publicCompetitionTypes.includes(type);
}

export function isCompetitionCategoryKey(value: string | null | undefined): value is CompetitionCategoryKey {
  if (!value) {
    return false;
  }

  return (COMPETITION_CATEGORY_KEYS as readonly string[]).includes(value);
}

export function getCompetitionTypesForCategory(category: CompetitionCategoryKey): readonly CompetitionType[] {
  return CATEGORY_TO_TYPES[category];
}

export function getCompetitionCategoryForType(type: CompetitionType | null | undefined): CompetitionCategoryKey | null {
  if (!type) {
    return null;
  }

  for (const key of COMPETITION_CATEGORY_KEYS) {
    if (CATEGORY_TO_TYPES[key].includes(type)) {
      return key;
    }
  }

  return null;
}

export function matchesCompetitionCategory(
  type: CompetitionType | null | undefined,
  category: CompetitionCategoryKey | null | undefined,
): boolean {
  if (!category) {
    return true;
  }

  if (!type) {
    return false;
  }

  return CATEGORY_TO_TYPES[category].includes(type);
}
