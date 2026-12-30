import type { CompetitionType, EventDiscipline } from "@prisma/client";

export const DESKTOP_RACE_RESULTS_PAGE_SIZE = 20;
export const MOBILE_RACE_RESULTS_PAGE_SIZE = 10;

export type RaceResultCategory = "ekiden" | "track" | "road";
export type RaceResultFilter = "all" | RaceResultCategory;
export type PaginationItem = number | "ellipsis";

export function classifyRaceResultCategory(
  type: CompetitionType | null | undefined,
  discipline?: EventDiscipline | null,
): RaceResultCategory {
  switch (type) {
    case "university_ekiden":
    case "high_school_ekiden":
    case "corporate_ekiden":
    case "mixed_ekiden":
      return "ekiden";
    case "track_meet":
      return "track";
    case "road_race":
    case "marathon":
      return "road";
    default:
      break;
  }

  switch (discipline) {
    case "ekiden_leg":
      return "ekiden";
    case "ten_mile":
    case "road_20k":
    case "half_marathon":
    case "road_30k":
    case "marathon":
      return "road";
    default:
      return "track";
  }
}

export function countRaceResultsByCategory(
  categories: readonly RaceResultCategory[],
): Record<RaceResultFilter, number> {
  const counts: Record<RaceResultFilter, number> = {
    all: categories.length,
    ekiden: 0,
    track: 0,
    road: 0,
  };

  for (const category of categories) {
    counts[category] += 1;
  }

  return counts;
}

/**
 * Only show category filter pills when a player has enough race results to
 * paginate on mobile (> 10) and competes across at least two categories.
 */
export function shouldShowCategoryFilter(categories: readonly RaceResultCategory[]): boolean {
  if (categories.length <= MOBILE_RACE_RESULTS_PAGE_SIZE) {
    return false;
  }
  const counts = countRaceResultsByCategory(categories);
  const nonEmptyCategories = (["ekiden", "track", "road"] as const).filter((key) => counts[key] > 0);
  return nonEmptyCategories.length >= 2;
}

export function getPaginationSliceBounds(total: number, requestedPage: number, pageSize: number) {
  const safePageSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const currentPage = Math.min(Math.max(1, requestedPage), totalPages);
  const startIndex = (currentPage - 1) * safePageSize;
  const endIndex = Math.min(total, startIndex + safePageSize);

  return {
    currentPage,
    totalPages,
    startIndex,
    endIndex,
    displayStart: total === 0 ? 0 : startIndex + 1,
    displayEnd: endIndex,
  };
}

export function buildPaginationItems(currentPage: number, totalPages: number): PaginationItem[] {
  if (totalPages <= 1) {
    return [1];
  }

  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const clampedCurrent = Math.min(Math.max(1, currentPage), totalPages);
  const pages = new Set<number>([
    1,
    totalPages,
    Math.max(1, clampedCurrent - 1),
    clampedCurrent,
    Math.min(totalPages, clampedCurrent + 1),
  ]);

  if (clampedCurrent <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  }
  if (clampedCurrent >= totalPages - 2) {
    pages.add(totalPages - 3);
    pages.add(totalPages - 2);
    pages.add(totalPages - 1);
  }

  const sorted = Array.from(pages)
    .filter((page) => page >= 1 && page <= totalPages)
    .sort((a, b) => a - b);

  const items: PaginationItem[] = [];
  for (let i = 0; i < sorted.length; i += 1) {
    const page = sorted[i];
    const previous = sorted[i - 1];
    if (previous !== undefined) {
      const gap = page - previous;
      if (gap === 2) {
        items.push(previous + 1);
      } else if (gap > 2) {
        items.push("ellipsis");
      }
    }
    items.push(page);
  }

  return items;
}
