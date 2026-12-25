export type RelationsLabOrgType = "high_school" | "university" | "corporate_team";

export type RelationsLabOrganization = {
  id: string;
  name: string;
  nameJa: string;
  type: RelationsLabOrgType;
  count: number;
};

export type CompactRelationsLabOrganization = {
  id: string;
  name: string;
  nameJa?: string;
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

/**
 * Compact wire format passed from Server Component to Client Component to avoid
 * repeating 25+ char organization CUIDs across ~20k memberships in RSC HTML.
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
};

export type OrgPair = {
  source: string;
  target: string;
  people: RelationsLabPerson[];
  crossStage: boolean;
};

export type FlowNode = {
  id: string;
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

    // Merge non-null boundary fields if both records belong to the same org,
    // preferring the richer / more recent record when fields conflict.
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
  // Mixed ASCII letters directly concatenated with CJK/school suffixes (e.g. "Chen,Syuan-Ren台湾大")
  if (/[A-Za-z]/.test(trimmed) && /[\p{Script=Han}\p{Script=Hiragana}]/u.test(trimmed)) return true;
  // Comma-formatted raw imports (e.g. "Chou, Ting-Yin")
  if (trimmed.includes(",")) return true;
  // Leading single ASCII initial + space/dot + katakana (e.g. "K アブラハム...", "L.グレ")
  if (/^[A-Za-z][.\s]/.test(trimmed)) return true;
  // Pure ASCII with no spaces and internal camelCase or ALL CAPS (e.g. "ChebotibinEzekiel", "KIMOSOPVICTOR")
  if (/^[A-Za-z0-9'’.-]+$/.test(trimmed)) return true;
  if (/^[A-Z0-9\s'’.-]+$/.test(trimmed)) return true;
  return false;
}

/**
 * Ranks athletes so the unfiltered Path picker surfaces real multi-stage ekiden
 * athletes at the top while pushing malformed/dirty names down (still searchable).
 */
export function computePersonPickerScore(
  person: { nameJa: string; memberships: RelationsLabMembership[] },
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

  let score = stages.size * 120 + person.memberships.length * 25 + knownYears * 8;
  if (hasOngoing) score += 15;
  if (/[\p{Script=Han}]/u.test(person.nameJa) && !/[A-Za-z]/.test(person.nameJa)) {
    score += 30;
  }
  if (hasMalformedDisplayName(person.nameJa)) {
    score -= 250;
  }
  return score;
}

export function inflateRelationsLabData(compact: CompactRelationsLabData): {
  organizations: RelationsLabOrganization[];
  people: RelationsLabPerson[];
} {
  const orgs: RelationsLabOrganization[] = compact.organizations.map((org) => ({
    id: org.id,
    name: org.name,
    nameJa: org.nameJa ?? org.name,
    type: org.type,
    count: org.count,
  }));
  const total = compact.people.length;
  const people: RelationsLabPerson[] = compact.people.map((person, index) => ({
    id: person.id,
    slug: person.slug,
    name: person.name,
    nameJa: person.nameJa ?? person.name,
    // Server sends people pre-sorted by picker score descending.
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

/**
 * Filters noisy organization pairs:
 * - Always excludes same-name self-edges (e.g. misclassified high_school vs corporate_team with identical name).
 * - Excludes graduate-school internal edges (e.g. 東京大学 <-> 東京大学大学院) unless same-stage edges are explicitly included.
 * - By default keeps cross-stage pipelines (HS<->Univ, Univ<->Corp, HS<->Corp).
 */
export function isIncludedOrgPair(
  orgA: RelationsLabOrganization,
  orgB: RelationsLabOrganization,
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
  // Keep universities in the middle column by pulling in their strongest feeder school when available.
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
    return { id, name: org.name, type: org.type };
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
  // Guarantee positive node heights in Recharts Sankey even at 120+ links.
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

/**
 * Formats membership period cleanly without exposing ugly "開始年不明 — 終了年不明" placeholders.
 * Returns empty string when both dates are unknown and not ongoing.
 */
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

export type GraphLinkEndpoint = string | { id?: string | number };

export function getGraphLinkEndpointId(endpoint: GraphLinkEndpoint): string {
  if (typeof endpoint === "object" && endpoint !== null) {
    return endpoint.id !== undefined ? String(endpoint.id) : "";
  }
  return String(endpoint);
}

/**
 * Computes which nodes should display labels at default zoom so all three
 * organization types (HS / Univ / Corp) stay readable without hairball pileups.
 * Handles both raw string link endpoints and D3-mutated node object references.
 */
export function getPriorityLabelNodeIds(
  nodes: Array<{ id: string; type: RelationsLabOrgType; count: number }>,
  links: Array<{ source: GraphLinkEndpoint; target: GraphLinkEndpoint; count: number }>,
  selectedId: string | null,
  maxPerType = 6,
): Set<string> {
  const degree = new Map<string, number>();
  const neighborIds = new Set<string>();

  for (const link of links) {
    const sourceId = getGraphLinkEndpointId(link.source);
    const targetId = getGraphLinkEndpointId(link.target);
    degree.set(sourceId, (degree.get(sourceId) ?? 0) + link.count);
    degree.set(targetId, (degree.get(targetId) ?? 0) + link.count);
    if (selectedId) {
      if (sourceId === selectedId) neighborIds.add(targetId);
      if (targetId === selectedId) neighborIds.add(sourceId);
    }
  }

  const visible = new Set<string>();
  if (selectedId) {
    visible.add(selectedId);
    for (const neighbor of neighborIds) visible.add(neighbor);
    return visible;
  }

  for (const type of ["high_school", "university", "corporate_team"] as const) {
    const top = nodes
      .filter((node) => node.type === type)
      .sort((a, b) => (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0) || b.count - a.count)
      .slice(0, maxPerType);
    for (const node of top) visible.add(node.id);
  }

  return visible;
}
