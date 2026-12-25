import { matchesMultilingualQueryClient } from "@/lib/multilingual-search-client";

export type RelationMatrixNode = {
  id: string;
  slug: string;
  name: string;
  searchText: string;
  matchupCount: number;
  rawScore: number;
  sameHometown: boolean;
  origins: {
    highSchool: boolean;
    university: boolean;
    corporateTeam: boolean;
  };
  overlapYears: {
    highSchool?: number;
    university?: number;
    corporateTeam?: number;
  };
  hasHeadToHeadDetail: boolean;
  latestMatchAt: string | null;
  latestCompetitionName: string | null;
};

export type RelationMatrixFilter =
  | "all"
  | "rivals"
  | "shared"
  | "highSchool"
  | "university"
  | "corporateTeam"
  | "hometown";

export type RelationMatrixSort = "relevance" | "matchups" | "recent" | "overlap";

export function hasSharedAffiliation(node: RelationMatrixNode) {
  return (
    Boolean(node.overlapYears.highSchool) ||
    Boolean(node.overlapYears.university) ||
    Boolean(node.overlapYears.corporateTeam) ||
    node.origins.highSchool ||
    node.origins.university ||
    node.origins.corporateTeam
  );
}

export function getTotalOverlapYears(node: RelationMatrixNode) {
  return (
    (node.overlapYears.highSchool ?? 0) +
    (node.overlapYears.university ?? 0) +
    (node.overlapYears.corporateTeam ?? 0)
  );
}

export function matchesRelationFilter(
  node: RelationMatrixNode,
  filter: RelationMatrixFilter,
) {
  switch (filter) {
    case "rivals":
      return node.hasHeadToHeadDetail;
    case "shared":
      return hasSharedAffiliation(node);
    case "highSchool":
      return Boolean(node.overlapYears.highSchool) || node.origins.highSchool;
    case "university":
      return Boolean(node.overlapYears.university) || node.origins.university;
    case "corporateTeam":
      return Boolean(node.overlapYears.corporateTeam) || node.origins.corporateTeam;
    case "hometown":
      return node.sameHometown;
    case "all":
    default:
      return true;
  }
}

export function filterAndSortRelationNodes(
  nodes: RelationMatrixNode[],
  {
    query,
    filter,
    sort,
  }: {
    query: string;
    filter: RelationMatrixFilter;
    sort: RelationMatrixSort;
  },
) {
  const normalizedQuery = query.trim().toLowerCase();

  const filtered = nodes.filter((node) => {
    if (!matchesRelationFilter(node, filter)) {
      return false;
    }
    if (normalizedQuery && !matchesMultilingualQueryClient([node.searchText, node.name], query)) {
      return false;
    }
    return true;
  });

  if (sort === "relevance") {
    return filtered;
  }

  return [...filtered].sort((left, right) => {
    if (sort === "matchups") {
      return right.matchupCount - left.matchupCount || right.rawScore - left.rawScore;
    }
    if (sort === "recent") {
      const rightTime = right.latestMatchAt ? Date.parse(right.latestMatchAt) : 0;
      const leftTime = left.latestMatchAt ? Date.parse(left.latestMatchAt) : 0;
      return rightTime - leftTime || right.matchupCount - left.matchupCount;
    }
    // overlap
    return (
      getTotalOverlapYears(right) - getTotalOverlapYears(left) ||
      Number(hasSharedAffiliation(right)) - Number(hasSharedAffiliation(left)) ||
      right.matchupCount - left.matchupCount
    );
  });
}

export function summarizeRelationNodes(nodes: RelationMatrixNode[]) {
  const sharedCount = nodes.filter(hasSharedAffiliation).length;
  const rivalCount = nodes.filter((node) => node.hasHeadToHeadDetail).length;
  const topRival =
    [...nodes]
      .filter((node) => node.matchupCount > 0)
      .sort((a, b) => b.matchupCount - a.matchupCount || b.rawScore - a.rawScore)[0] ?? null;

  return {
    totalCount: nodes.length,
    sharedCount,
    rivalCount,
    topRival,
  };
}
