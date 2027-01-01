import type { Membership, MembershipRole, Organization, OrganizationType, Race, RaceResult } from "@prisma/client";
import type { Locale } from "@/lib/i18n";
import { getDictionary } from "@/lib/i18n";

export type MembershipWithOrganization = Membership & {
  organization: Organization;
};

export type RaceResultWithOrganizationAndRace = RaceResult & {
  organization: Organization | null;
  race: Pick<Race, "startsAt">;
};

function getOrganizationStageOrder(type: OrganizationType): number {
  switch (type) {
    case "junior_high_school":
      return 1;
    case "high_school":
      return 2;
    case "university":
    case "student_union_select":
      return 3;
    case "corporate_team":
      return 4;
    default:
      return 0;
  }
}

function getMembershipStartSortKey(m: Pick<Membership, "startDate" | "startYear">): number | null {
  if (m.startDate) return m.startDate.getTime();
  if (m.startYear != null) return Date.UTC(m.startYear, 0, 1);
  return null;
}

function getMembershipEndSortKey(m: Pick<Membership, "endDate" | "endYear">): number | null {
  if (m.endDate) return m.endDate.getTime();
  if (m.endYear != null) return Date.UTC(m.endYear, 11, 31);
  return null;
}

export function sortMembershipsByStartDate(memberships: MembershipWithOrganization[]) {
  return [...memberships].sort((a, b) => {
    const aStart = getMembershipStartSortKey(a);
    const bStart = getMembershipStartSortKey(b);
    const aEnd = getMembershipEndSortKey(a);
    const bEnd = getMembershipEndSortKey(b);
    const aAnchor = aStart ?? aEnd;
    const bAnchor = bStart ?? bEnd;

    if (aAnchor !== null && bAnchor !== null) {
      const aYear = new Date(aAnchor).getUTCFullYear();
      const bYear = new Date(bAnchor).getUTCFullYear();
      if (aYear !== bYear) return aYear - bYear;
      if (aStart === null && bStart !== null) return -1;
      if (aStart !== null && bStart === null) return 1;
      if (aStart !== null && bStart !== null && aStart !== bStart) return aStart - bStart;
      return getOrganizationStageOrder(a.organization.type) - getOrganizationStageOrder(b.organization.type);
    }
    const stageDelta =
      getOrganizationStageOrder(a.organization.type) - getOrganizationStageOrder(b.organization.type);
    if (stageDelta !== 0) return stageDelta;
    if (aAnchor !== null) return 1;
    if (bAnchor !== null) return -1;
    return a.createdAt.getTime() - b.createdAt.getTime();
  });
}

export function getCurrentMembership(memberships: MembershipWithOrganization[], now = new Date()) {
  const startSortKey = (m: Pick<Membership, "startDate" | "startYear">) =>
    m.startDate?.getTime() ?? (m.startYear != null ? Date.UTC(m.startYear, 0, 1) : 0);

  return (
    getCurrentMemberships(memberships, now).sort((left, right) => {
      const roleDelta = getMembershipRolePriority(right.role) - getMembershipRolePriority(left.role);
      if (roleDelta !== 0) return roleDelta;
      const ongoingDelta = Number(right.endState === "ongoing") - Number(left.endState === "ongoing");
      if (ongoingDelta !== 0) return ongoingDelta;
      return startSortKey(right) - startSortKey(left);
    })[0] ?? null
  );
}

/**
 * Defensive display-affiliation selector for leaderboards, cards, and OG images.
 * Prefers an active current membership; otherwise falls back to the latest/highest-stage
 * membership without allowing undated earlier-stage schools (e.g. junior high with NULL dates)
 * to override later-stage affiliations.
 */
export function getDisplayMembership(memberships: MembershipWithOrganization[], now = new Date()) {
  const current = getCurrentMembership(memberships, now);
  if (current) {
    return current;
  }

  return (
    [...memberships].sort((left, right) => {
      const leftDate = getMembershipEndSortKey(left) ?? getMembershipStartSortKey(left);
      const rightDate = getMembershipEndSortKey(right) ?? getMembershipStartSortKey(right);
      const leftStage = getOrganizationStageOrder(left.organization.type);
      const rightStage = getOrganizationStageOrder(right.organization.type);

      if (leftDate !== null && rightDate !== null) {
        if (rightDate !== leftDate) return rightDate - leftDate;
        if (rightStage !== leftStage) return rightStage - leftStage;
      } else if (leftDate !== null || rightDate !== null) {
        if (rightStage !== leftStage) return rightStage - leftStage;
        return rightDate !== null ? 1 : -1;
      } else {
        if (rightStage !== leftStage) return rightStage - leftStage;
      }

      const roleDelta = getMembershipRolePriority(right.role) - getMembershipRolePriority(left.role);
      if (roleDelta !== 0) return roleDelta;
      return right.createdAt.getTime() - left.createdAt.getTime();
    })[0] ?? null
  );
}

/**
 * Unknown membership periods are intentionally not treated as current. For
 * directory views, use the latest dated race observation as a display fallback.
 */
export function getLatestRaceResultOrganization(
  raceResults: RaceResultWithOrganizationAndRace[],
) {
  return (
    [...raceResults]
      .filter((result) => result.organization)
      .sort((left, right) => {
        const leftTime = left.race.startsAt?.getTime() ?? 0;
        const rightTime = right.race.startsAt?.getTime() ?? 0;

        return rightTime - leftTime || right.createdAt.getTime() - left.createdAt.getTime();
      })[0]?.organization ?? null
  );
}

export function getJuniorHighSchoolMembership(memberships: MembershipWithOrganization[]) {
  return (
    memberships.find((membership) => membership.organization.type === "junior_high_school") ??
    null
  );
}

function selectLatestSchoolMembership<
  T extends Pick<Membership, "startDate" | "endDate" | "startYear" | "endYear" | "endState" | "role" | "createdAt"> & {
    organization: { type: OrganizationType };
  },
>(memberships: T[], orgType: "high_school" | "university"): T | null {
  const matched = memberships.filter((membership) => membership.organization.type === orgType);
  if (matched.length === 0) return null;
  if (matched.length === 1) return matched[0]!;

  return (
    [...matched].sort((left, right) => {
      // Prefer athlete membership over coach/staff when selecting alma mater
      const leftIsAthlete = left.role === "athlete" ? 1 : 0;
      const rightIsAthlete = right.role === "athlete" ? 1 : 0;
      if (rightIsAthlete !== leftIsAthlete) return rightIsAthlete - leftIsAthlete;

      // Prefer ongoing enrollment over ended enrollment
      const leftOngoing = left.endState === "ongoing" ? 1 : 0;
      const rightOngoing = right.endState === "ongoing" ? 1 : 0;
      if (rightOngoing !== leftOngoing) return rightOngoing - leftOngoing;

      // Prefer latest graduation / end year (critical for high school transfer students)
      const leftEnd = getMembershipEndSortKey(left);
      const rightEnd = getMembershipEndSortKey(right);
      const leftStart = getMembershipStartSortKey(left);
      const rightStart = getMembershipStartSortKey(right);

      if (leftEnd !== null && rightEnd !== null && rightEnd !== leftEnd) {
        return rightEnd - leftEnd;
      }
      if (leftEnd !== null && rightEnd === null) {
        if (rightStart !== null && rightStart > leftEnd) return 1;
        return -1;
      }
      if (leftEnd === null && rightEnd !== null) {
        if (leftStart !== null && leftStart > rightEnd) return -1;
        return 1;
      }

      if (leftStart !== null && rightStart !== null && rightStart !== leftStart) {
        return rightStart - leftStart;
      }
      if (leftStart !== null && rightStart === null) return -1;
      if (leftStart === null && rightStart !== null) return 1;

      return right.createdAt.getTime() - left.createdAt.getTime();
    })[0] ?? null
  );
}

export function getHighSchoolMembership<
  T extends Pick<Membership, "startDate" | "endDate" | "startYear" | "endYear" | "endState" | "role" | "createdAt"> & {
    organization: { type: OrganizationType };
  },
>(memberships: T[]): T | null {
  return selectLatestSchoolMembership(memberships, "high_school");
}

export function getUniversityMembership<
  T extends Pick<Membership, "startDate" | "endDate" | "startYear" | "endYear" | "endState" | "role" | "createdAt"> & {
    organization: { type: OrganizationType };
  },
>(memberships: T[]): T | null {
  return selectLatestSchoolMembership(memberships, "university");
}

export function isCurrentMembership(
  membership: Pick<Membership, "startDate" | "endDate"> &
    Partial<Pick<Membership, "startYear" | "endYear" | "endState">>,
  now = new Date(),
) {
  if (membership.endState === "ended") {
    return false;
  }

  const currentYear = now.getUTCFullYear();
  const startsBeforeNow = membership.startDate
    ? membership.startDate <= now
    : membership.startYear != null
      ? membership.startYear <= currentYear
      : true;
  const hasNotEnded = membership.endDate
    ? membership.endDate >= now
    : membership.endYear != null
      ? membership.endYear >= currentYear
      : true;

  if (membership.endState === "ongoing") {
    return startsBeforeNow && hasNotEnded;
  }

  if (!membership.startDate && !membership.endDate) {
    if (membership.startYear == null && membership.endYear == null) {
      return false;
    }
    if (membership.endYear == null) {
      return false;
    }
  }

  return startsBeforeNow && hasNotEnded;
}

export function isMembershipPeriodUnknown(
  membership: Pick<Membership, "startDate" | "endDate" | "startYear" | "endYear"> &
    Partial<Pick<Membership, "endState">>,
) {
  if (membership.endState === "ongoing") {
    return false;
  }

  return !membership.startDate && !membership.endDate && !membership.startYear && !membership.endYear;
}

export function getCurrentMemberships(memberships: MembershipWithOrganization[], now = new Date()) {
  return memberships.filter((membership) => isCurrentMembership(membership, now));
}

export function getMembershipRolePriority(role: MembershipRole | null | undefined) {
  switch (role) {
    case "coach":
      return 3;
    case "staff":
      return 2;
    case "athlete":
    default:
      return 1;
  }
}

export function groupMembershipsByRole<T extends Pick<Membership, "role">>(memberships: T[]) {
  return {
    athlete: memberships.filter((membership) => membership.role === "athlete"),
    coach: memberships.filter((membership) => membership.role === "coach"),
    staff: memberships.filter((membership) => membership.role === "staff"),
  };
}

export type SchoolOrganizationType = "junior_high_school" | "high_school" | "university";

export function isSchoolOrganizationType(type: OrganizationType): type is SchoolOrganizationType {
  return type === "junior_high_school" || type === "high_school" || type === "university";
}

function getAcademicYearStartYear(date: Date) {
  const month = date.getUTCMonth() + 1;
  const year = date.getUTCFullYear();

  return month >= 4 ? year : year - 1;
}

export function inferSchoolEnrollmentYear(
  membership: Pick<Membership, "startDate" | "startYear"> | null,
) {
  if (!membership) {
    return null;
  }

  if (membership.startDate) {
    return getAcademicYearStartYear(membership.startDate);
  }

  return membership.startYear ?? null;
}

export function inferCurrentSchoolGrade(
  membership:
    | (Pick<Membership, "startDate" | "endDate" | "endState"> &
        Partial<Pick<Membership, "startYear" | "endYear" | "role">>)
    | null,
  organizationType: OrganizationType,
  now = new Date(),
) {
  if (!membership || !isSchoolOrganizationType(organizationType) || membership.endState === "ended") {
    return null;
  }

  if (membership.role && membership.role !== "athlete") {
    return null;
  }

  const currentAcademicYear = getAcademicYearStartYear(now);
  let startAcademicYear: number | null = null;

  if (membership.startDate) {
    const startsBeforeNow = membership.startDate <= now;
    const hasNotEnded = !membership.endDate || membership.endDate >= now;
    if (!startsBeforeNow || !hasNotEnded) {
      return null;
    }
    startAcademicYear = getAcademicYearStartYear(membership.startDate);
  } else if (membership.startYear != null) {
    const startsBeforeNow = membership.startYear <= currentAcademicYear;
    const hasNotEnded = membership.endYear == null || membership.endYear >= currentAcademicYear;
    if (!startsBeforeNow || !hasNotEnded) {
      return null;
    }
    startAcademicYear = membership.startYear;
  } else {
    return null;
  }

  const grade = currentAcademicYear - startAcademicYear + 1;
  const hasExplicitEnd = Boolean(membership.endDate || membership.endYear != null);
  const maxGrade =
    organizationType === "university"
      ? hasExplicitEnd
        ? 6
        : 4
      : hasExplicitEnd
        ? 4
        : 3;

  return grade > 0 && grade <= maxGrade ? grade : null;
}

export function inferSchoolGraduationYear(
  membership:
    | (Pick<Membership, "endDate" | "endYear"> & Partial<Pick<Membership, "role">>)
    | null,
  organizationType: OrganizationType,
) {
  if (!membership || !isSchoolOrganizationType(organizationType)) {
    return null;
  }

  if (membership.role && membership.role !== "athlete") {
    return null;
  }

  if (membership.endDate) {
    return membership.endDate.getUTCFullYear();
  }

  return membership.endYear ?? null;
}

export function inferCurrentUniversityGrade(
  membership: Pick<Membership, "startDate" | "endDate" | "endState"> | null,
  now = new Date(),
) {
  if (!membership?.startDate || membership.endState === "ended") {
    return null;
  }

  const startsBeforeNow = membership.startDate <= now;
  const hasNotEnded = !membership.endDate || membership.endDate >= now;

  if (!startsBeforeNow || !hasNotEnded) {
    return null;
  }

  const startAcademicYear = getAcademicYearStartYear(membership.startDate);
  const currentAcademicYear = getAcademicYearStartYear(now);
  const grade = currentAcademicYear - startAcademicYear + 1;
  const maxGrade = membership.endDate ? 6 : 4;

  return grade > 0 && grade <= maxGrade ? grade : null;
}

export function findTeamMembership<
  T extends Pick<Membership, "startDate" | "startYear" | "endDate" | "endYear" | "endState"> & {
    organization: { slug: string };
  },
>(memberships: T[], teamSlug: string): T | null {
  const matched = memberships.filter((m) => m.organization.slug === teamSlug);
  if (matched.length === 0) return null;
  if (matched.length === 1) return matched[0]!;

  return (
    [...matched].sort((left, right) => {
      const activeDelta =
        Number(right.endState !== "ended") - Number(left.endState !== "ended");
      if (activeDelta !== 0) return activeDelta;
      const leftStart = getMembershipStartSortKey(left) ?? 0;
      const rightStart = getMembershipStartSortKey(right) ?? 0;
      return rightStart - leftStart;
    })[0] ?? null
  );
}

export function inferCorporateTeamJoinYear(
  membership: Pick<Membership, "startDate" | "startYear"> | null | undefined,
): number | null {
  if (!membership) return null;
  if (membership.startDate) {
    return membership.startDate.getUTCFullYear();
  }
  return membership.startYear ?? null;
}

/**
 * Computes a runner's 1-indexed tenure year at a corporate team (e.g. 1 = 1年目, 3 = 3年目)
 * relative to the Japanese fiscal/ekiden year containing `referenceDate`.
 * For New Year Ekiden 71 (2027-01-01, FY2026), a 2026 joiner is 1年目, 2025 -> 2年目, 2024 -> 3年目, etc.
 */
export function inferCorporateTeamTenureYear(
  membership:
    | (Pick<Membership, "startDate" | "endDate" | "startYear" | "endYear" | "endState"> &
        Partial<Pick<Membership, "role">>)
    | null
    | undefined,
  referenceDate = new Date(),
): number | null {
  if (!membership) return null;
  if (membership.role && membership.role !== "athlete") {
    return null;
  }

  const refYear = referenceDate.getUTCFullYear();
  if (membership.startDate && membership.startDate > referenceDate) {
    return null;
  }
  if (membership.endDate && membership.endDate < referenceDate) {
    return null;
  }
  if (!membership.endDate && membership.endYear != null && membership.endYear < refYear) {
    return null;
  }
  if (membership.endState === "ended" && !membership.endDate && membership.endYear == null) {
    return null;
  }

  const joinYear = inferCorporateTeamJoinYear(membership);
  if (joinYear == null || joinYear > refYear) {
    return null;
  }

  const refFiscalYear = getAcademicYearStartYear(referenceDate);
  const rawTenure = refFiscalYear - joinYear + 1;
  const tenure = rawTenure <= 0 && joinYear === refYear ? 1 : rawTenure;

  return tenure > 0 && tenure <= 35 ? tenure : null;
}

export function formatMembershipPeriod(
  membership: Pick<Membership, "startDate" | "endDate" | "startYear" | "endYear" | "endState">,
  locale: Locale = "ja",
) {
  const start = membership.startDate
    ? `${membership.startDate.getUTCFullYear()}`
    : membership.startYear != null
      ? `${membership.startYear}`
      : "";
  const endYearLabel = membership.endDate
    ? `${membership.endDate.getUTCFullYear()}`
    : membership.endYear != null
      ? `${membership.endYear}`
      : "";

  if (!start && !endYearLabel) {
    return "";
  }

  const end = endYearLabel || (membership.endState === "ended" ? "?" : getDictionary(locale).common.present);

  return `${start || "?"} - ${end}`;
}
