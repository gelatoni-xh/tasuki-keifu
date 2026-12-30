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
  "international",
  "track_championship",
  "track_invitational",
  "track_time_trial",
  "marathon",
  "road_race",
] as const;

export type CompetitionCategoryKey = (typeof COMPETITION_CATEGORY_KEYS)[number];

export type CompetitionCategoryTarget = {
  type: CompetitionType | null | undefined;
  slug?: string | null;
};

const INTERNATIONAL_COMPETITION_SLUGS = new Set([
  "olympic-games",
  "world-athletics-championships",
  "asian-games",
  "asian-athletics-championships",
]);

const TRACK_INVITATIONAL_SLUGS = new Set([
  "seiko-golden-grand-prix",
  "oda-memorial-track-meet",
  "kanaguri",
  "hyogo-relay-carnival",
  "shizuoka-international-athletics-meet",
  "golden-games-in-nobeoka",
  "all-star-night-athletics",
  "athletics-challenge-cup",
  "kinami-michitaka-memorial",
  "edion-distance-challenge-osaka",
]);

const TRACK_TIME_TRIAL_SLUGS = new Set([
  "nittaidai-long-distance-meet",
  "hokuren-distance-challenge",
  "hachioji-long-distance",
  "all-japan-university-ekiden-kanto-qualifier",
  "kgrr-10000m-record-challenge",
  "march-taiko",
]);

const CATEGORY_TO_TYPES: Record<CompetitionCategoryKey, readonly CompetitionType[]> = {
  university_ekiden: ["university_ekiden"],
  corporate_ekiden: ["corporate_ekiden"],
  school_mixed_ekiden: ["high_school_ekiden", "mixed_ekiden"],
  international: ["track_meet"],
  track_championship: ["track_meet"],
  track_invitational: ["track_meet"],
  track_time_trial: ["track_meet"],
  marathon: ["marathon"],
  road_race: ["road_race"],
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

export function getCompetitionCategory(
  competition: CompetitionCategoryTarget | null | undefined,
): CompetitionCategoryKey | null {
  const type = competition?.type;
  if (!type) {
    return null;
  }

  switch (type) {
    case "university_ekiden":
      return "university_ekiden";
    case "corporate_ekiden":
      return "corporate_ekiden";
    case "high_school_ekiden":
    case "mixed_ekiden":
      return "school_mixed_ekiden";
    case "marathon":
      return "marathon";
    case "road_race":
      return "road_race";
    case "track_meet": {
      const slug = competition?.slug?.trim() ?? "";
      if (INTERNATIONAL_COMPETITION_SLUGS.has(slug)) {
        return "international";
      }
      if (TRACK_INVITATIONAL_SLUGS.has(slug)) {
        return "track_invitational";
      }
      if (TRACK_TIME_TRIAL_SLUGS.has(slug)) {
        return "track_time_trial";
      }
      return "track_championship";
    }
    default:
      return null;
  }
}

export function getCompetitionCategoryForType(type: CompetitionType | null | undefined): CompetitionCategoryKey | null {
  return getCompetitionCategory({ type });
}

export function matchesCompetitionCategory(
  competition: CompetitionCategoryTarget | CompetitionType | null | undefined,
  category: CompetitionCategoryKey | null | undefined,
): boolean {
  if (!category) {
    return true;
  }

  const target =
    typeof competition === "string" || competition === null || competition === undefined
      ? { type: competition }
      : competition;
  const resolved = getCompetitionCategory(target);

  return resolved === category;
}
