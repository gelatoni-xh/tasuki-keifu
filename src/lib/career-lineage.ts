import type { MembershipRole, OrganizationType } from "@prisma/client";

export type LineageStepInput = {
  id: string;
  organization: {
    slug: string;
    nameJa: string;
    nameKana?: string | null;
    nameRoman?: string | null;
    nameZh?: string | null;
    nameEn?: string | null;
    shortName?: string | null;
    type: OrganizationType;
  };
  periodLabel: string;
  isCurrent?: boolean;
  startDate?: Date | null;
  endDate?: Date | null;
  startYear?: number | null;
  endYear?: number | null;
  endState?: string | null;
  role?: MembershipRole | null;
};

export type LineageAttachment<T extends LineageStepInput = LineageStepInput> = {
  step: T;
  /** Inclusive 0-based start index on the primary spine. */
  startSpineIndex: number;
  /** Inclusive 0-based end index on the primary spine. */
  endSpineIndex: number;
  /** 0-based visual lane below the spine for collision-free desktop placement. */
  lane: number;
  /** 1-based CSS grid start column (in a 2*N-1 track grid). */
  gridColStart: number;
  /** 1-based CSS grid end column (exclusive, matching CSS grid-column syntax). */
  gridColEnd: number;
  /** 1-based CSS grid start column for the vertical connector. */
  connectorColStart: number;
  /** 1-based CSS grid end column (exclusive) for the vertical connector. */
  connectorColEnd: number;
};

export type CareerLineageLayout<T extends LineageStepInput = LineageStepInput> = {
  spine: T[];
  attachments: LineageAttachment<T>[];
  laneCount: number;
};

const STAGE_ORDER: Partial<Record<OrganizationType, number>> = {
  junior_high_school: 1,
  high_school: 2,
  university: 3,
  student_union_select: 3,
  corporate_team: 4,
  company: 4,
  club: 5,
};

/**
 * Brief handoff/entry tolerance (31 days) so adjacent transfers recorded a few
 * days apart are not misclassified as parallel affiliations.
 */
const EXACT_OVERLAP_GRACE_MS = 31 * 24 * 60 * 60 * 1000;

type Endpoint =
  | { kind: "exact"; ms: number; year: number }
  | { kind: "year"; year: number }
  | { kind: "ongoing" };

type ResolvedInterval = {
  start: Exclude<Endpoint, { kind: "ongoing" }>;
  end: Endpoint;
};

function resolveStart(step: LineageStepInput): Exclude<Endpoint, { kind: "ongoing" }> | null {
  if (step.startDate) {
    return { kind: "exact", ms: step.startDate.getTime(), year: step.startDate.getUTCFullYear() };
  }
  if (step.startYear != null) {
    return { kind: "year", year: step.startYear };
  }
  return null;
}

function resolveEnd(step: LineageStepInput): Endpoint | null {
  if (step.endDate) {
    return { kind: "exact", ms: step.endDate.getTime(), year: step.endDate.getUTCFullYear() };
  }
  if (step.endYear != null) {
    return { kind: "year", year: step.endYear };
  }
  if (step.endState === "ongoing" || step.isCurrent) {
    return { kind: "ongoing" };
  }
  return null;
}

function resolveInterval(step: LineageStepInput): ResolvedInterval | null {
  const start = resolveStart(step);
  const end = resolveEnd(step);
  if (!start || !end) {
    return null;
  }
  return { start, end };
}

/**
 * True when `end` is strictly later than `start` (beyond handoff grace when both
 * endpoints have exact dates; strictly greater year when either endpoint is year-only).
 */
function isEndStrictlyAfterStart(
  end: Endpoint,
  start: Exclude<Endpoint, { kind: "ongoing" }>,
): boolean {
  if (end.kind === "ongoing") {
    return true;
  }
  if (end.kind === "exact" && start.kind === "exact") {
    return end.ms - start.ms > EXACT_OVERLAP_GRACE_MS;
  }
  return end.year > start.year;
}

/**
 * Determines whether two memberships represent a genuine concurrent/parallel
 * affiliation rather than a sequential graduation or transfer sharing a boundary
 * year (e.g. 2007-2010 high school -> 2010-2014 university).
 */
export function areStepsStrictlyOverlapping(a: LineageStepInput, b: LineageStepInput): boolean {
  const intervalA = resolveInterval(a);
  const intervalB = resolveInterval(b);
  if (!intervalA || !intervalB) {
    return false;
  }
  return (
    isEndStrictlyAfterStart(intervalA.end, intervalB.start) &&
    isEndStrictlyAfterStart(intervalB.end, intervalA.start)
  );
}

function getStageRank(type: OrganizationType): number {
  return STAGE_ORDER[type] ?? 99;
}

function getStartSortMs(step: LineageStepInput): number | null {
  if (step.startDate) return step.startDate.getTime();
  if (step.startYear != null) return Date.UTC(step.startYear, 0, 1);
  return null;
}

function getDurationYearsEstimate(step: LineageStepInput, nowYear: number): number {
  const startYear = step.startDate?.getUTCFullYear() ?? step.startYear ?? null;
  if (startYear == null) return 0;
  if (step.endDate) {
    return Math.max(0, (step.endDate.getTime() - (step.startDate?.getTime() ?? Date.UTC(startYear, 0, 1))) / (365.25 * 86_400_000));
  }
  if (step.endYear != null) {
    return Math.max(0, step.endYear - startYear);
  }
  if (step.endState === "ongoing" || step.isCurrent) {
    return Math.max(0, nowYear - startYear) + 0.5;
  }
  return 0;
}

function getRoleSpineRank(role: MembershipRole | null | undefined): number {
  switch (role) {
    case "athlete":
      return 0;
    case "coach":
      return 1;
    case "staff":
      return 2;
    default:
      return 0;
  }
}

function isOngoingStep(step: LineageStepInput): boolean {
  return Boolean(step.isCurrent) || step.endState === "ongoing";
}

function compareLineageCandidates(a: LineageStepInput, b: LineageStepInput, nowYear: number): number {
  const aStart = a.startDate?.getUTCFullYear() ?? a.startYear ?? null;
  const bStart = b.startDate?.getUTCFullYear() ?? b.startYear ?? null;
  const aEnd = a.endDate?.getUTCFullYear() ?? a.endYear ?? null;
  const bEnd = b.endDate?.getUTCFullYear() ?? b.endYear ?? null;
  const aAnchor = aStart ?? aEnd;
  const bAnchor = bStart ?? bEnd;

  if (aAnchor !== null && bAnchor !== null) {
    if (aAnchor !== bAnchor) return aAnchor - bAnchor;

    // Same anchor year: an affiliation that *ended* in this year (? - Y) precedes one that *started* in this year (Y - ...)
    if (aStart === null && bStart !== null) return -1;
    if (aStart !== null && bStart === null) return 1;

    // Both start in the same year: if both have exact dates in different months, sort chronologically
    if (a.startDate && b.startDate && Math.abs(a.startDate.getTime() - b.startDate.getTime()) > EXACT_OVERLAP_GRACE_MS) {
      return a.startDate.getTime() - b.startDate.getTime();
    }

    // Same anchor period: keep canonical school/corporate stage earlier on the spine
    const stageDelta = getStageRank(a.organization.type) - getStageRank(b.organization.type);
    if (stageDelta !== 0) return stageDelta;

    // If neither overlaps the other, ended affiliations always precede ongoing/current ones
    if (!areStepsStrictlyOverlapping(a, b)) {
      const ongoingDelta = Number(isOngoingStep(a)) - Number(isOngoingStep(b));
      if (ongoingDelta !== 0) return ongoingDelta;
    }

    // Same stage & start: prefer the longer-spanning membership on the spine so shorter
    // concurrent affiliations attach underneath cleanly
    const durationDelta = getDurationYearsEstimate(b, nowYear) - getDurationYearsEstimate(a, nowYear);
    if (Math.abs(durationDelta) > 0.01) return durationDelta;

    const roleDelta = getRoleSpineRank(a.role) - getRoleSpineRank(b.role);
    if (roleDelta !== 0) return roleDelta;

    const currentDelta = Number(Boolean(b.isCurrent)) - Number(Boolean(a.isCurrent));
    if (currentDelta !== 0) return currentDelta;

    const aMs = getStartSortMs(a) ?? 0;
    const bMs = getStartSortMs(b) ?? 0;
    return aMs - bMs;
  }

  const stageDelta = getStageRank(a.organization.type) - getStageRank(b.organization.type);
  if (stageDelta !== 0) return stageDelta;
  const ongoingDelta = Number(isOngoingStep(a)) - Number(isOngoingStep(b));
  if (ongoingDelta !== 0) return ongoingDelta;
  if (aAnchor !== null && bAnchor === null) return -1;
  if (aAnchor === null && bAnchor !== null) return 1;
  return 0;
}

/**
 * Splits a player's career lineage steps into a clean sequential primary spine
 * and any strictly overlapping parallel affiliations attached underneath their
 * corresponding spine column(s).
 */
export function buildCareerLineageLayout<T extends LineageStepInput>(
  steps: T[],
  now = new Date(),
): CareerLineageLayout<T> {
  if (steps.length <= 1) {
    return { spine: [...steps], attachments: [], laneCount: 0 };
  }

  const nowYear = now.getUTCFullYear();
  const ordered = [...steps].sort((a, b) => compareLineageCandidates(a, b, nowYear));

  const spine: T[] = [];
  const parallelPool: T[] = [];

  for (const candidate of ordered) {
    const overlapsSpine = spine.some((existing) => areStepsStrictlyOverlapping(existing, candidate));
    if (overlapsSpine) {
      parallelPool.push(candidate);
    } else {
      spine.push(candidate);
    }
  }

  if (parallelPool.length === 0) {
    return { spine, attachments: [], laneCount: 0 };
  }

  const totalCols = spine.length * 2 - 1;

  // Map each parallel membership to the exact spine column(s) it overlaps
  const rawAttachments = parallelPool.map((step) => {
    const matchedIndices: number[] = [];
    for (let i = 0; i < spine.length; i += 1) {
      if (areStepsStrictlyOverlapping(spine[i], step)) {
        matchedIndices.push(i);
      }
    }

    const startSpineIndex = matchedIndices.length > 0 ? matchedIndices[0] : Math.max(0, spine.length - 1);
    const endSpineIndex = matchedIndices.length > 0 ? matchedIndices[matchedIndices.length - 1] : startSpineIndex;

    const connectorColStart = startSpineIndex * 2 + 1;
    const connectorColEnd = endSpineIndex * 2 + 2;

    let gridColStart = connectorColStart;
    let gridColEnd = connectorColEnd;

    // For a single-column attachment on a 4+ stage spine, allow the card to breathe
    // across one adjacent track so long organization names (e.g. GMOインターネットグループ)
    // never truncate awkwardly.
    if (startSpineIndex === endSpineIndex && spine.length >= 4) {
      if (connectorColStart + 2 <= totalCols) {
        gridColStart = connectorColStart;
        gridColEnd = connectorColStart + 3;
      } else if (connectorColStart - 2 >= 1) {
        gridColStart = connectorColStart - 2;
        gridColEnd = connectorColStart + 1;
      }
    }

    return {
      step,
      startSpineIndex,
      endSpineIndex,
      gridColStart,
      gridColEnd,
      connectorColStart,
      connectorColEnd,
    };
  });

  // Pack attachments into non-colliding horizontal lanes below the spine
  const laneOccupiedEndCols: number[] = [];
  const attachments: LineageAttachment<T>[] = rawAttachments
    .sort((a, b) => a.startSpineIndex - b.startSpineIndex || a.endSpineIndex - b.endSpineIndex)
    .map((item) => {
      let assignedLane = -1;
      for (let lane = 0; lane < laneOccupiedEndCols.length; lane += 1) {
        // Require at least the arrow gap between cards on the same lane
        if (laneOccupiedEndCols[lane] < item.gridColStart) {
          assignedLane = lane;
          laneOccupiedEndCols[lane] = item.gridColEnd - 1;
          break;
        }
      }
      if (assignedLane === -1) {
        assignedLane = laneOccupiedEndCols.length;
        laneOccupiedEndCols.push(item.gridColEnd - 1);
      }

      return {
        ...item,
        lane: assignedLane,
      };
    });

  return {
    spine,
    attachments,
    laneCount: laneOccupiedEndCols.length,
  };
}
