import type { Membership, MembershipRole, Organization, Race, RaceResult } from "@prisma/client";
import type { Locale } from "@/lib/i18n";
import { getDictionary } from "@/lib/i18n";

export type MembershipWithOrganization = Membership & {
  organization: Organization;
};

export type RaceResultWithOrganizationAndRace = RaceResult & {
  organization: Organization | null;
  race: Pick<Race, "startsAt">;
};

export function sortMembershipsByStartDate(memberships: MembershipWithOrganization[]) {
  const startSortKey = (m: Pick<Membership, "startDate" | "startYear">) =>
    m.startDate?.getTime() ?? (m.startYear != null ? Date.UTC(m.startYear, 0, 1) : 0);

  return [...memberships].sort((a, b) => startSortKey(a) - startSortKey(b));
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

export function getHighSchoolMembership(memberships: MembershipWithOrganization[]) {
  return (
    memberships.find((membership) => membership.organization.type === "high_school") ??
    null
  );
}

export function getUniversityMembership(memberships: MembershipWithOrganization[]) {
  return (
    memberships.find((membership) => membership.organization.type === "university") ??
    null
  );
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

function getAcademicYearStartYear(date: Date) {
  const month = date.getUTCMonth() + 1;
  const year = date.getUTCFullYear();

  return month >= 4 ? year : year - 1;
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
