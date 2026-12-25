export type RelationsLabOrgType = "high_school" | "university" | "corporate_team";

export type RelationsLabOrganization = {
  id: string;
  slug: string;
  name: string;
  nameJa: string;
  searchText: string;
  type: RelationsLabOrgType;
  count: number;
};

export type CompactRelationsLabOrganization = {
  id: string;
  slug: string;
  name: string;
  nameJa?: string;
  searchText: string;
  type: RelationsLabOrgType;
  count: number;
};

export type RelationsLabMembership = {
  org: string;
  start: number | null;
  end: number | null;
  ongoing: boolean;
};

export type RelationsLabPerson = {
  id: string;
  slug: string;
  name: string;
  nameJa: string;
  score: number;
  memberships: RelationsLabMembership[];
};

export type PathPersonPreview = {
  id: string;
  slug: string;
  name: string;
  primaryOrgName: string | null;
  orgCount: number;
  resultCount: number;
};

/**
 * Compact wire format passed from Server Component to Client Component to avoid
 * repeating 25+ char organization CUIDs across memberships in RSC HTML.
 * Tuple: [orgIndex, startYear, endYear, ongoingFlag(0|1)]
 */
export type CompactMembershipTuple = [number, number | null, number | null, 0 | 1];

export type CompactRelationsLabPerson = {
  id: string;
  slug: string;
  name: string;
  nameJa?: string;
  m: CompactMembershipTuple[];
};

export type CompactRelationsLabData = {
  organizations: CompactRelationsLabOrganization[];
  people: CompactRelationsLabPerson[];
  totalAthleteCount: number;
  defaultPathPeople: [PathPersonPreview | null, PathPersonPreview | null];
};

export type OrgPair = {
  source: string;
  target: string;
  people: RelationsLabPerson[];
  crossStage: boolean;
};

export type EgoConnectionItem = {
  org: RelationsLabOrganization;
  count: number;
  samplePeople: Array<{ id: string; slug: string; name: string }>;
};

export type EgoPipelineData = {
  center: RelationsLabOrganization;
  upstream: EgoConnectionItem[];
  downstream: EgoConnectionItem[];
  sameStage: EgoConnectionItem[];
};

export type FlowNode = {
  id: string;
  slug: string;
  name: string;
  type: RelationsLabOrgType;
};

export type FlowLink = {
  source: number;
  target: number;
  value: number;
};

export type FlowDataset = {
  nodes: FlowNode[];
  links: FlowLink[];
  minEdgeValue: number;
  safeHeight: number;
  nodePadding: number;
};

export type OverlapRelationKind = "teammate" | "unknown_period" | "different_era";

export type MembershipOverlapResult = {
  kind: OverlapRelationKind;
  overlapYears: number;
  overlapStart: number | null;
  overlapEnd: number | null;
};

export type WeightedPathHop = {
  fromPersonId: string;
  toPersonId: string;
  orgId: string;
  orgSlug: string;
  orgName: string;
  orgType: RelationsLabOrgType;
  relation: MembershipOverlapResult;
};

export type WeightedPathPersonDetail = {
  id: string;
  slug: string;
  name: string;
  memberships: Array<{
    orgId: string;
    orgSlug: string;
    orgName: string;
    orgType: RelationsLabOrgType;
    start: number | null;
    end: number | null;
    ongoing: boolean;
  }>;
};

export type WeightedPathResult = {
  found: boolean;
  samePerson: boolean;
  from: PathPersonPreview | null;
  to: PathPersonPreview | null;
  hops: WeightedPathHop[];
  people: WeightedPathPersonDetail[];
};

export const STAGE_ORDER: Record<RelationsLabOrgType, number> = {
  high_school: 0,
  university: 1,
  corporate_team: 2,
};

export function isGraduateSchoolOrg(nameJa: string): boolean {
  return nameJa.includes("大学院");
}

function membershipRichnessScore(m: RelationsLabMembership): number {
  let score = 0;
  if (m.ongoing) score += 8;
  if (m.start !== null) score += 4;
  if (m.end !== null) score += 2;
  return score;
}

/**
 * Deduplicates multiple memberships for the same organization (keeping the most
 * informative record) and orders memberships chronologically by stage:
 * high_school -> university -> corporate_team, then start year ascending.
 */
export function dedupeAndSortMemberships(
  memberships: RelationsLabMembership[],
  orgMap: ReadonlyMap<string, Pick<RelationsLabOrganization, "type" | "name">>,
): RelationsLabMembership[] {
  const byOrg = new Map<string, RelationsLabMembership>();

  for (const membership of memberships) {
    const existing = byOrg.get(membership.org);
    if (!existing) {
      byOrg.set(membership.org, membership);
      continue;
    }

    const existingRichness = membershipRichnessScore(existing);
    const nextRichness = membershipRichnessScore(membership);

    const preferred =
      nextRichness > existingRichness ||
      (nextRichness === existingRichness && (membership.start ?? -Infinity) > (existing.start ?? -Infinity))
        ? membership
        : existing;
    const secondary = preferred === membership ? existing : membership;

    byOrg.set(membership.org, {
      org: membership.org,
      start: preferred.start ?? secondary.start,
      end: preferred.end ?? secondary.end,
      ongoing: preferred.ongoing || secondary.ongoing,
    });
  }

  return [...byOrg.values()].sort((a, b) => {
    const orgA = orgMap.get(a.org);
    const orgB = orgMap.get(b.org);
    const stageDiff =
      (orgA ? STAGE_ORDER[orgA.type] : 99) - (orgB ? STAGE_ORDER[orgB.type] : 99);
    if (stageDiff !== 0) return stageDiff;

    const startA = a.start ?? Number.POSITIVE_INFINITY;
    const startB = b.start ?? Number.POSITIVE_INFINITY;
    if (startA !== startB) return startA - startB;

    const endA = a.ongoing ? Number.POSITIVE_INFINITY : (a.end ?? Number.POSITIVE_INFINITY);
    const endB = b.ongoing ? Number.POSITIVE_INFINITY : (b.end ?? Number.POSITIVE_INFINITY);
    if (endA !== endB) return endA - endB;

    return (orgA?.name ?? a.org).localeCompare(orgB?.name ?? b.org, "ja");
  });
}

function hasMalformedDisplayName(nameJa: string): boolean {
  const trimmed = nameJa.trim();
  if (!trimmed) return true;
  if (/[A-Za-z]/.test(trimmed) && /[\p{Script=Han}\p{Script=Hiragana}]/u.test(trimmed)) return true;
  if (trimmed.includes(",")) return true;
  if (/^[A-Za-z][.\s]/.test(trimmed)) return true;
  if (/^[A-Za-z0-9'’.-]+$/.test(trimmed)) return true;
  if (/^[A-Z0-9\s'’.-]+$/.test(trimmed)) return true;
  return false;
}

/**
 * Ranks athletes so pickers surface well-known active/multi-stage ekiden athletes
 * first while keeping malformed/marginal entries searchable without dominating defaults.
 */
export function computePersonPickerScore(
  person: { nameJa: string; memberships: RelationsLabMembership[]; resultCount?: number },
  orgMap: ReadonlyMap<string, Pick<RelationsLabOrganization, "type">>,
): number {
  const stages = new Set<RelationsLabOrgType>();
  let knownYears = 0;
  let hasOngoing = false;

  for (const m of person.memberships) {
    const org = orgMap.get(m.org);
    if (org) stages.add(org.type);
    if (m.start !== null) knownYears += 1;
    if (m.end !== null) knownYears += 1;
    if (m.ongoing) hasOngoing = true;
  }

  const resultBonus = Math.min(180, Math.round(Math.sqrt(person.resultCount ?? 0) * 28));
  let score = stages.size * 120 + person.memberships.length * 25 + knownYears * 8 + resultBonus;
  if (hasOngoing) score += 15;
  if (/[\p{Script=Han}]/u.test(person.nameJa) && !/[A-Za-z]/.test(person.nameJa)) {
    score += 30;
  }
  if (hasMalformedDisplayName(person.nameJa)) {
    score -= 260;
  }
  return score;
}

export function inflateRelationsLabData(compact: CompactRelationsLabData): {
  organizations: RelationsLabOrganization[];
  people: RelationsLabPerson[];
} {
  const orgs: RelationsLabOrganization[] = compact.organizations.map((org) => ({
    id: org.id,
    slug: org.slug,
    name: org.name,
    nameJa: org.nameJa ?? org.name,
    searchText: org.searchText,
    type: org.type,
    count: org.count,
  }));
  const total = compact.people.length;
  const people: RelationsLabPerson[] = compact.people.map((person, index) => ({
    id: person.id,
    slug: person.slug,
    name: person.name,
    nameJa: person.nameJa ?? person.name,
    score: total - index,
    memberships: person.m
      .filter(([orgIndex]) => orgIndex >= 0 && orgIndex < orgs.length)
      .map(([orgIndex, start, end, ongoing]) => ({
        org: orgs[orgIndex].id,
        start,
        end,
        ongoing: ongoing === 1,
      })),
  }));

  return { organizations: orgs, people };
}

export function isIncludedOrgPair(
  orgA: Pick<RelationsLabOrganization, "name" | "nameJa" | "type">,
  orgB: Pick<RelationsLabOrganization, "name" | "nameJa" | "type">,
  includeSameStage: boolean,
): boolean {
  const nameJaA = orgA.nameJa.trim();
  const nameJaB = orgB.nameJa.trim();
  if (nameJaA === nameJaB || orgA.name.trim() === orgB.name.trim()) {
    return false;
  }

  const sameStage = orgA.type === orgB.type;
  if (sameStage && !includeSameStage) {
    return false;
  }

  if (!includeSameStage && (isGraduateSchoolOrg(nameJaA) || isGraduateSchoolOrg(nameJaB))) {
    return false;
  }

  return true;
}

export function buildOrgPairs(
  people: RelationsLabPerson[],
  orgMap: ReadonlyMap<string, RelationsLabOrganization>,
  includeSameStage: boolean,
): OrgPair[] {
  const map = new Map<string, OrgPair>();

  for (const person of people) {
    if (person.memberships.length < 2) continue;
    const ids = [...new Set(person.memberships.map((m) => m.org))].sort();
    for (let i = 0; i < ids.length; i += 1) {
      const a = ids[i];
      const orgA = orgMap.get(a);
      if (!orgA) continue;
      for (let j = i + 1; j < ids.length; j += 1) {
        const b = ids[j];
        const orgB = orgMap.get(b);
        if (!orgB || !isIncludedOrgPair(orgA, orgB, includeSameStage)) continue;
        const key = `${a}:${b}`;
        let entry = map.get(key);
        if (!entry) {
          entry = {
            source: a,
            target: b,
            people: [],
            crossStage: orgA.type !== orgB.type,
          };
          map.set(key, entry);
        }
        entry.people.push(person);
      }
    }
  }

  return [...map.values()];
}

export function pickDefaultEgoOrganization(
  organizations: RelationsLabOrganization[],
  pairs: OrgPair[],
): string {
  const degree = new Map<string, number>();
  for (const pair of pairs) {
    degree.set(pair.source, (degree.get(pair.source) ?? 0) + pair.people.length);
    degree.set(pair.target, (degree.get(pair.target) ?? 0) + pair.people.length);
  }

  const preferred = organizations.find(
    (o) => o.nameJa === "青山学院大学" && (degree.get(o.id) ?? 0) > 0,
  );
  if (preferred) return preferred.id;

  const topUniversity = organizations
    .filter((o) => o.type === "university" && (degree.get(o.id) ?? 0) > 0)
    .sort((a, b) => (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0) || b.count - a.count)[0];
  if (topUniversity) return topUniversity.id;

  return organizations[0]?.id ?? "";
}

/**
 * Builds the 3-column Ego pipeline for a selected organization:
 * upstream feeders -> center organization -> downstream destinations (+ optional same-stage moves).
 */
export function buildEgoPipeline({
  centerOrgId,
  pairs,
  orgMap,
  minimumShared,
  includeSameStage,
}: {
  centerOrgId: string;
  pairs: OrgPair[];
  orgMap: ReadonlyMap<string, RelationsLabOrganization>;
  minimumShared: number;
  includeSameStage: boolean;
}): EgoPipelineData | null {
  const center = orgMap.get(centerOrgId);
  if (!center) return null;

  const centerRank = STAGE_ORDER[center.type];
  const upstream: EgoConnectionItem[] = [];
  const downstream: EgoConnectionItem[] = [];
  const sameStage: EgoConnectionItem[] = [];

  for (const pair of pairs) {
    if (pair.people.length < minimumShared) continue;
    if (pair.source !== centerOrgId && pair.target !== centerOrgId) continue;

    const otherId = pair.source === centerOrgId ? pair.target : pair.source;
    const other = orgMap.get(otherId);
    if (!other) continue;

    const item: EgoConnectionItem = {
      org: other,
      count: pair.people.length,
      samplePeople: pair.people.slice(0, 3).map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
      })),
    };

    const otherRank = STAGE_ORDER[other.type];
    if (otherRank < centerRank) {
      upstream.push(item);
    } else if (otherRank > centerRank) {
      downstream.push(item);
    } else if (includeSameStage) {
      sameStage.push(item);
    }
  }

  const sortItems = (a: EgoConnectionItem, b: EgoConnectionItem) =>
    b.count - a.count || b.org.count - a.org.count || a.org.name.localeCompare(b.org.name, "ja");

  upstream.sort(sortItems);
  downstream.sort(sortItems);
  sameStage.sort(sortItems);

  return { center, upstream, downstream, sameStage };
}

export function pickDefaultIntersectionPair(
  organizations: RelationsLabOrganization[],
  pairs: OrgPair[],
  people: RelationsLabPerson[],
): [string, string] {
  const chuo = organizations.find((o) => o.nameJa === "中央大学");
  const toyota = organizations.find((o) => o.nameJa === "トヨタ自動車");

  if (chuo && toyota) {
    const hasShared = people.some(
      (p) =>
        p.memberships.length >= 2 &&
        p.memberships.some((m) => m.org === chuo.id) &&
        p.memberships.some((m) => m.org === toyota.id),
    );
    if (hasShared) {
      return [chuo.id, toyota.id];
    }
  }

  const bestCrossStage = pairs
    .filter((pair) => pair.crossStage)
    .sort((a, b) => b.people.length - a.people.length)[0];
  if (bestCrossStage) {
    return [bestCrossStage.source, bestCrossStage.target];
  }

  const bestAny = [...pairs].sort((a, b) => b.people.length - a.people.length)[0];
  if (bestAny) {
    return [bestAny.source, bestAny.target];
  }

  return [organizations[0]?.id ?? "", organizations[1]?.id ?? organizations[0]?.id ?? ""];
}

export function pickDefaultPathPair(people: RelationsLabPerson[]): [string, string] {
  const yoshii = people.find((p) => p.nameJa === "吉居大和");
  const tazawa = people.find((p) => p.nameJa === "田澤廉");
  if (yoshii && tazawa && yoshii.id !== tazawa.id) {
    return [yoshii.id, tazawa.id];
  }

  const ranked = [...people]
    .filter((p) => p.memberships.length >= 2)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "ja"));

  if (ranked.length >= 2) {
    return [ranked[0].id, ranked[1].id];
  }

  return [people[0]?.id ?? "", people[1]?.id ?? people[0]?.id ?? ""];
}

export function getValidCohortYears(
  people: RelationsLabPerson[],
  orgMap: ReadonlyMap<string, Pick<RelationsLabOrganization, "type">>,
  { minPeople = 10, maxYear = new Date().getFullYear() }: { minPeople?: number; maxYear?: number } = {},
): number[] {
  const counts = new Map<number, number>();
  for (const person of people) {
    const years = new Set<number>();
    for (const m of person.memberships) {
      if (orgMap.get(m.org)?.type === "university" && m.start !== null) {
        years.add(m.start);
      }
    }
    for (const year of years) {
      counts.set(year, (counts.get(year) ?? 0) + 1);
    }
  }

  const clean = [...counts.entries()]
    .filter(([year, count]) => year >= 2000 && year <= maxYear && count >= minPeople)
    .map(([year]) => year)
    .sort((a, b) => b - a);

  if (clean.length > 0) return clean;

  return [...counts.keys()]
    .filter((year) => year >= 2000 && year <= maxYear)
    .sort((a, b) => b - a);
}

export function buildFlowData({
  people,
  orgMap,
  cohort,
  flowOrganization,
  flowLimit,
}: {
  people: RelationsLabPerson[];
  orgMap: ReadonlyMap<string, RelationsLabOrganization>;
  cohort: string;
  flowOrganization: string;
  flowLimit: number;
}): FlowDataset {
  const edges = new Map<string, { source: string; target: string; value: number }>();

  for (const p of people) {
    if (p.memberships.length < 2) continue;
    for (const [a, b] of [
      ["high_school", "university"],
      ["university", "corporate_team"],
    ] as const) {
      const from = [...new Set(p.memberships.filter((m) => orgMap.get(m.org)?.type === a).map((m) => m.org))];
      const to = [...new Set(p.memberships.filter((m) => orgMap.get(m.org)?.type === b).map((m) => m.org))];
      for (const source of from) {
        const sourceOrg = orgMap.get(source);
        if (!sourceOrg || isGraduateSchoolOrg(sourceOrg.nameJa)) continue;
        for (const target of to) {
          const targetOrg = orgMap.get(target);
          if (!targetOrg || isGraduateSchoolOrg(targetOrg.nameJa)) continue;
          if (sourceOrg.nameJa === targetOrg.nameJa) continue;
          const key = `${source}:${target}`;
          const edge = edges.get(key) ?? { source, target, value: 0 };
          edge.value += 1;
          edges.set(key, edge);
        }
      }
    }
  }

  const allSorted = [...edges.values()].sort((a, b) => b.value - a.value);
  const isFiltered = cohort !== "all" || flowOrganization !== "";

  let minEdgeValue = isFiltered ? 1 : 3;
  let ranked = allSorted.filter((edge) => edge.value >= minEdgeValue);

  if (!ranked.length && !isFiltered) {
    for (const fallbackThreshold of [2, 1]) {
      const candidate = allSorted.filter((edge) => edge.value >= fallbackThreshold);
      if (candidate.length) {
        minEdgeValue = fallbackThreshold;
        ranked = candidate;
        break;
      }
    }
  }

  const strongest = ranked.slice(0, flowLimit);
  for (const edge of [...strongest]) {
    if (orgMap.get(edge.source)?.type !== "university") continue;
    const feeder = ranked.find((candidate) => candidate.target === edge.source);
    if (feeder && !strongest.includes(feeder)) {
      strongest.push(feeder);
    }
  }

  const ids = [...new Set(strongest.flatMap((e) => [e.source, e.target]))];
  const nodes: FlowNode[] = ids.map((id) => {
    const org = orgMap.get(id)!;
    return { id, slug: org.slug, name: org.name, type: org.type };
  });
  const idIndex = new Map(ids.map((id, idx) => [id, idx]));
  const links: FlowLink[] = strongest.map((e) => ({
    source: idIndex.get(e.source)!,
    target: idIndex.get(e.target)!,
    value: e.value,
  }));

  const colCounts = { high_school: 0, university: 0, corporate_team: 0 };
  for (const node of nodes) {
    colCounts[node.type] += 1;
  }
  const maxColNodes = Math.max(colCounts.high_school, colCounts.university, colCounts.corporate_team, 1);
  const nodePadding = maxColNodes > 32 ? 12 : 16;
  const minPerNodeHeight = nodePadding + 22;
  const safeHeight = Math.max(580, maxColNodes * minPerNodeHeight + 100);

  return {
    nodes,
    links,
    minEdgeValue,
    safeHeight,
    nodePadding,
  };
}

export function formatMembershipPeriod(
  m: Pick<RelationsLabMembership, "start" | "end" | "ongoing">,
  presentLabel: string,
): string {
  if (m.start !== null && m.ongoing) {
    return `${m.start} — ${presentLabel}`;
  }
  if (m.start !== null && m.end !== null) {
    return m.start === m.end ? `${m.start}` : `${m.start}–${m.end}`;
  }
  if (m.start !== null) {
    return `${m.start}〜`;
  }
  if (m.ongoing) {
    return presentLabel;
  }
  if (m.end !== null) {
    return `〜${m.end}`;
  }
  return "";
}

/**
 * Determines whether two athletes sharing an organization were overlapping teammates,
 * from non-overlapping eras, or have insufficient date info.
 * Respects Japanese academic/fiscal year boundaries (graduating in March of year Y
 * and entering in April of year Y does NOT count as overlapping teammates).
 */
export function computeMembershipOverlap(
  a: Pick<RelationsLabMembership, "start" | "end" | "ongoing">,
  b: Pick<RelationsLabMembership, "start" | "end" | "ongoing">,
  orgType: RelationsLabOrgType,
  nowYear = new Date().getFullYear(),
): MembershipOverlapResult {
  const startA = a.start;
  const startB = b.start;
  const endA = a.ongoing ? nowYear : a.end;
  const endB = b.ongoing ? nowYear : b.end;

  // Both ongoing -> definitely current teammates
  if (a.ongoing && b.ongoing) {
    const overlapStart =
      startA !== null && startB !== null ? Math.max(startA, startB) : null;
    const overlapYears =
      overlapStart !== null ? Math.max(1, nowYear - overlapStart + 1) : 1;
    return {
      kind: "teammate",
      overlapYears,
      overlapStart,
      overlapEnd: nowYear,
    };
  }

  // Confirmed disjoint intervals even if one side only has one bound
  if (endA !== null && startB !== null && endA < startB) {
    return { kind: "different_era", overlapYears: 0, overlapStart: null, overlapEnd: null };
  }
  if (endB !== null && startA !== null && endB < startA) {
    return { kind: "different_era", overlapYears: 0, overlapStart: null, overlapEnd: null };
  }

  // Academic-year boundary: A graduates in March of year Y, B enters in April of year Y
  if (orgType !== "corporate_team") {
    if (endA !== null && !a.ongoing && startB !== null && endA === startB) {
      return { kind: "different_era", overlapYears: 0, overlapStart: null, overlapEnd: null };
    }
    if (endB !== null && !b.ongoing && startA !== null && endB === startA) {
      return { kind: "different_era", overlapYears: 0, overlapStart: null, overlapEnd: null };
    }
  }

  // Both intervals fully bounded
  if (startA !== null && endA !== null && startB !== null && endB !== null) {
    const overlapStart = Math.max(startA, startB);
    const overlapEnd = Math.min(endA, endB);

    if (overlapEnd > overlapStart) {
      return {
        kind: "teammate",
        overlapYears: overlapEnd - overlapStart,
        overlapStart,
        overlapEnd,
      };
    }

    if (overlapEnd === overlapStart) {
      // Single-year exact match or corporate April overlap
      if (orgType === "corporate_team" || (startA === endA && startB === endB)) {
        return {
          kind: "teammate",
          overlapYears: 1,
          overlapStart,
          overlapEnd,
        };
      }
      return { kind: "different_era", overlapYears: 0, overlapStart: null, overlapEnd: null };
    }

    return { kind: "different_era", overlapYears: 0, overlapStart: null, overlapEnd: null };
  }

  return { kind: "unknown_period", overlapYears: 0, overlapStart: null, overlapEnd: null };
}

function hopCost(relation: MembershipOverlapResult): number {
  if (relation.kind === "teammate") {
    // Strongly prefer true overlapping teammates (cost 8..10); longer overlap breaks ties
    return 10 - Math.min(relation.overlapYears, 4) * 0.5;
  }
  if (relation.kind === "unknown_period") {
    return 32;
  }
  return 65;
}

export type PathGraphPerson = {
  id: string;
  slug: string;
  name: string;
  memberships: RelationsLabMembership[];
};

export type PathGraphOrg = {
  id: string;
  slug: string;
  name: string;
  nameJa: string;
  type: RelationsLabOrgType;
};

/**
 * Weighted shortest path across athletes connected via shared organizations (2A):
 * - Strongly prioritizes confirmed overlapping teammates over unknown-period or cross-era links.
 * - Supports ALL athletes (including single-org leaf athletes) as start/end while only traversing
 *   multi-org athletes (+ target) as intermediate steps for sub-5ms runtime.
 */
export function findWeightedAthletePath({
  fromId,
  toId,
  peopleById,
  orgMap,
  orgMembers,
  nowYear = new Date().getFullYear(),
}: {
  fromId: string;
  toId: string;
  peopleById: ReadonlyMap<string, PathGraphPerson>;
  orgMap: ReadonlyMap<string, PathGraphOrg>;
  orgMembers: ReadonlyMap<string, Array<{ personId: string; membership: RelationsLabMembership }>>;
  nowYear?: number;
}): {
  found: boolean;
  samePerson: boolean;
  hops: WeightedPathHop[];
  personIds: string[];
} {
  const fromPerson = peopleById.get(fromId);
  const toPerson = peopleById.get(toId);
  if (!fromPerson || !toPerson) {
    return { found: false, samePerson: false, hops: [], personIds: [] };
  }
  if (fromId === toId) {
    return { found: true, samePerson: true, hops: [], personIds: [fromId] };
  }

  const dist = new Map<string, number>([[fromId, 0]]);
  const prev = new Map<
    string,
    { fromPersonId: string; orgId: string; relation: MembershipOverlapResult }
  >();
  const visited = new Set<string>();
  // Binary min-heap for fast Dijkstra
  const heap: Array<{ id: string; cost: number }> = [{ id: fromId, cost: 0 }];

  const heapPush = (item: { id: string; cost: number }) => {
    heap.push(item);
    let idx = heap.length - 1;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (heap[parent].cost <= heap[idx].cost) break;
      [heap[parent], heap[idx]] = [heap[idx], heap[parent]];
      idx = parent;
    }
  };

  const heapPop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let idx = 0;
      while (true) {
        const left = idx * 2 + 1;
        const right = idx * 2 + 2;
        let smallest = idx;
        if (left < heap.length && heap[left].cost < heap[smallest].cost) smallest = left;
        if (right < heap.length && heap[right].cost < heap[smallest].cost) smallest = right;
        if (smallest === idx) break;
        [heap[smallest], heap[idx]] = [heap[idx], heap[smallest]];
        idx = smallest;
      }
    }
    return top;
  };

  while (heap.length > 0) {
    const current = heapPop();
    if (visited.has(current.id)) continue;
    visited.add(current.id);

    if (current.id === toId) break;

    const currentPerson = peopleById.get(current.id);
    if (!currentPerson) continue;

    for (const mU of currentPerson.memberships) {
      const org = orgMap.get(mU.org);
      if (!org || isGraduateSchoolOrg(org.nameJa)) continue;
      const members = orgMembers.get(mU.org);
      if (!members) continue;

      for (const candidate of members) {
        const nextId = candidate.personId;
        if (nextId === current.id || visited.has(nextId)) continue;
        // Single-org athletes can only terminate at `toId`, never act as bridges.
        const nextPerson = peopleById.get(nextId);
        if (!nextPerson) continue;
        if (nextId !== toId && nextPerson.memberships.length < 2) continue;

        const relation = computeMembershipOverlap(mU, candidate.membership, org.type, nowYear);
        const nextCost = current.cost + hopCost(relation);
        const existingCost = dist.get(nextId);
        if (existingCost === undefined || nextCost < existingCost) {
          dist.set(nextId, nextCost);
          prev.set(nextId, { fromPersonId: current.id, orgId: mU.org, relation });
          heapPush({ id: nextId, cost: nextCost });
        }
      }
    }
  }

  if (!prev.has(toId)) {
    return { found: false, samePerson: false, hops: [], personIds: [] };
  }

  const hops: WeightedPathHop[] = [];
  const personIds: string[] = [toId];
  let cursor = toId;
  while (cursor !== fromId) {
    const step = prev.get(cursor);
    if (!step) break;
    const org = orgMap.get(step.orgId)!;
    hops.unshift({
      fromPersonId: step.fromPersonId,
      toPersonId: cursor,
      orgId: org.id,
      orgSlug: org.slug,
      orgName: org.name,
      orgType: org.type,
      relation: step.relation,
    });
    personIds.unshift(step.fromPersonId);
    cursor = step.fromPersonId;
  }

  return { found: true, samePerson: false, hops, personIds };
}
