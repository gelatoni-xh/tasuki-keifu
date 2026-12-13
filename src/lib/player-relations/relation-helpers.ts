import type { MembershipWindow, RelationStageKey } from "@/lib/player-relations/types";

export function getStageLabel(organizationType: string | null | undefined): RelationStageKey | null {
  switch (organizationType) {
    case "junior_high_school":
      return "junior_high_school";
    case "high_school":
      return "high_school";
    case "university":
      return "university";
    case "corporate_team":
      return "corporate_team";
    default:
      return null;
  }
}

function toBoundaryYear(date: Date | null | undefined, fallback: number | null | undefined) {
  if (date) {
    return date.getUTCFullYear();
  }

  return fallback ?? null;
}

function resolveEndYear(window: MembershipWindow, currentYear: number) {
  const explicitEnd = toBoundaryYear(window.endDate, window.endYear);
  if (explicitEnd !== null) {
    return explicitEnd;
  }

  if (window.endState === "ongoing") {
    return currentYear;
  }

  return null;
}

export function windowsOverlap(left: MembershipWindow, right: MembershipWindow, now = new Date()) {
  if (left.organizationId !== right.organizationId) {
    return false;
  }

  const currentYear = now.getUTCFullYear();
  const leftStart = toBoundaryYear(left.startDate, left.startYear);
  const leftEnd = resolveEndYear(left, currentYear);
  const rightStart = toBoundaryYear(right.startDate, right.startYear);
  const rightEnd = resolveEndYear(right, currentYear);

  if (leftStart === null || leftEnd === null || rightStart === null || rightEnd === null) {
    return false;
  }

  return leftStart <= rightEnd && rightStart <= leftEnd;
}

export function countOverlapYears(left: MembershipWindow, right: MembershipWindow, now = new Date()) {
  if (left.organizationId !== right.organizationId) {
    return 0;
  }

  const currentYear = now.getUTCFullYear();
  const leftStart = toBoundaryYear(left.startDate, left.startYear);
  const leftEnd = resolveEndYear(left, currentYear);
  const rightStart = toBoundaryYear(right.startDate, right.startYear);
  const rightEnd = resolveEndYear(right, currentYear);

  if (leftStart === null || leftEnd === null || rightStart === null || rightEnd === null) {
    return 0;
  }

  const start = Math.max(leftStart, rightStart);
  const end = Math.min(leftEnd, rightEnd);

  return Math.max(0, end - start + 1);
}
