import type { Membership, OrganizationType } from "@prisma/client";
import type { Locale } from "@/lib/i18n";
import {
  inferCurrentSchoolGrade,
  inferSchoolGraduationYear,
  isSchoolOrganizationType,
  type SchoolOrganizationType,
} from "@/lib/membership";

export type OrganizationMemberRelatedOrg = {
  slug: string;
  name: string;
  color: string;
  direction: "from" | "to";
};

export type OrganizationMemberPbData = {
  m5000?: { mark: string; ms: number } | null;
  m10000?: { mark: string; ms: number } | null;
  half_marathon?: { mark: string; ms: number } | null;
  marathon?: { mark: string; ms: number } | null;
};

export type OrganizationMemberItem = {
  id: string;
  slug: string;
  name: string;
  searchText: string;
  roleLabel: string;
  period: string;
  linkType: string;
  badge?: string;
  directoryScore?: number;
  gradeOrCohortLabel?: string;
  gradeOrCohortTitle?: string;
  primaryPbLabel?: string;
  pbs?: OrganizationMemberPbData;
  relatedOrg?: OrganizationMemberRelatedOrg;
  hasLegAward?: boolean;
};

export type OrganizationMemberGroup = {
  key: string;
  label: string;
  shortLabel?: string;
  sublabel?: string;
  statsSummary?: string;
  kind: "grade" | "cohort" | "staff" | "other";
  items: OrganizationMemberItem[];
};

export type RosterMemberEntry = {
  item: OrganizationMemberItem;
  membership: Pick<
    Membership,
    "startDate" | "endDate" | "startYear" | "endYear" | "endState" | "role"
  >;
};

export type RosterCopy = {
  allGradesLabel: string;
  peopleCountTemplate: string;
  showMoreCohortsTemplate: string;
  showFewerCohortsLabel: string;
};

function getAcademicYearStartYear(date: Date) {
  const month = date.getUTCMonth() + 1;
  const year = date.getUTCFullYear();
  return month >= 4 ? year : year - 1;
}

export function getRosterCopy(locale: Locale): RosterCopy {
  switch (locale) {
    case "en":
      return {
        allGradesLabel: "All years",
        peopleCountTemplate: "{count}",
        showMoreCohortsTemplate: "Show older classes (+{groups} classes, {people} more)",
        showFewerCohortsLabel: "Show recent classes only",
      };
    case "zh":
      return {
        allGradesLabel: "全部学年",
        peopleCountTemplate: "{count}人",
        showMoreCohortsTemplate: "展开更早届次（其余 {groups} 届 · {people} 人）",
        showFewerCohortsLabel: "只看近期届次",
      };
    case "zh-Hant":
      return {
        allGradesLabel: "全部學年",
        peopleCountTemplate: "{count}人",
        showMoreCohortsTemplate: "展開更早屆次（其餘 {groups} 屆 · {people} 人）",
        showFewerCohortsLabel: "只看近期屆次",
      };
    case "ko":
      return {
        allGradesLabel: "전체 학년",
        peopleCountTemplate: "{count}명",
        showMoreCohortsTemplate: "이전 졸업 기수 더 보기 (+{groups}기 · {people}명)",
        showFewerCohortsLabel: "최근 기수만 보기",
      };
    case "ja":
    default:
      return {
        allGradesLabel: "全学年",
        peopleCountTemplate: "{count}人",
        showMoreCohortsTemplate: "過去の世代をすべて表示（残り{groups}世代・{people}人）",
        showFewerCohortsLabel: "直近の世代のみ表示",
      };
  }
}

export function formatSchoolGradeLabel(
  grade: number,
  organizationType: SchoolOrganizationType,
  locale: Locale,
  isOverflow = false,
): { label: string; shortLabel: string } {
  if (isOverflow) {
    const threshold = organizationType === "university" ? 5 : 4;
    switch (locale) {
      case "en":
        return { label: `${threshold}th Year+`, shortLabel: `Y${threshold}+` };
      case "zh":
        return {
          label: organizationType === "university" ? "高年级 / 研" : `${threshold}年级以上`,
          shortLabel: organizationType === "university" ? "高年级" : `${threshold}年+`,
        };
      case "zh-Hant":
        return {
          label: organizationType === "university" ? "高年級 / 研" : `${threshold}年級以上`,
          shortLabel: organizationType === "university" ? "高年級" : `${threshold}年+`,
        };
      case "ko":
        return { label: `${threshold}학년 이상`, shortLabel: `${threshold}학년+` };
      case "ja":
      default:
        return { label: `${threshold}年生以上`, shortLabel: `${threshold}年+` };
    }
  }

  const zhNums = ["", "一", "二", "三", "四", "五", "六"];
  const zhNum = zhNums[grade] ?? String(grade);

  switch (locale) {
    case "en": {
      const ordinal =
        grade === 1 ? "1st" : grade === 2 ? "2nd" : grade === 3 ? "3rd" : `${grade}th`;
      return { label: `${ordinal} Year`, shortLabel: `Y${grade}` };
    }
    case "zh": {
      const prefix =
        organizationType === "university"
          ? "大"
          : organizationType === "high_school"
            ? "高"
            : "初";
      return { label: `${prefix}${zhNum}`, shortLabel: `${prefix}${zhNum}` };
    }
    case "zh-Hant": {
      const prefix =
        organizationType === "university"
          ? "大"
          : organizationType === "high_school"
            ? "高"
            : "國";
      return { label: `${prefix}${zhNum}`, shortLabel: `${prefix}${zhNum}` };
    }
    case "ko":
      return { label: `${grade}학년`, shortLabel: `${grade}학년` };
    case "ja":
    default:
      return { label: `${grade}年生`, shortLabel: `${grade}年` };
  }
}

export function formatEnrollmentYearSublabel(enrollmentYear: number, locale: Locale) {
  switch (locale) {
    case "en":
      return `Entered ${enrollmentYear}`;
    case "zh":
      return `${enrollmentYear}年度入学`;
    case "zh-Hant":
      return `${enrollmentYear}學年度入學`;
    case "ko":
      return `${enrollmentYear}학년도 입학`;
    case "ja":
    default:
      return `${enrollmentYear}年度入学`;
  }
}

export function formatGraduationCohortLabel(graduationYear: number, locale: Locale) {
  switch (locale) {
    case "en":
      return `Class of ${graduationYear}`;
    case "zh":
      return `${graduationYear}届毕业`;
    case "zh-Hant":
      return `${graduationYear}屆畢業`;
    case "ko":
      return `${graduationYear}년 졸업`;
    case "ja":
    default:
      return `${graduationYear}年卒`;
  }
}

function getSpecialGroupLabels(locale: Locale) {
  switch (locale) {
    case "en":
      return {
        staff: "Coaches & Staff",
        staffShort: "Staff",
        unknownGrade: "Grade unknown",
        unknownGradeShort: "Other",
        unknownGrad: "Graduation year unknown",
        athletes: "Athletes",
      };
    case "zh":
      return {
        staff: "教练与工作人员",
        staffShort: "教练",
        unknownGrade: "学年未定",
        unknownGradeShort: "其他",
        unknownGrad: "毕业年份未定",
        athletes: "选手",
      };
    case "zh-Hant":
      return {
        staff: "教練與工作人員",
        staffShort: "教練",
        unknownGrade: "學年未定",
        unknownGradeShort: "其他",
        unknownGrad: "畢業年份未定",
        athletes: "選手",
      };
    case "ko":
      return {
        staff: "지도자・스태프",
        staffShort: "지도자",
        unknownGrade: "학년 미상",
        unknownGradeShort: "기타",
        unknownGrad: "졸업 연도 미상",
        athletes: "선수",
      };
    case "ja":
    default:
      return {
        staff: "指導者・スタッフ",
        staffShort: "指導者",
        unknownGrade: "学年不明",
        unknownGradeShort: "その他",
        unknownGrad: "卒業年不明",
        athletes: "選手",
      };
  }
}

function sortMemberItemsByScore(items: OrganizationMemberItem[]): OrganizationMemberItem[] {
  return [...items].sort((a, b) => {
    const scoreA = a.directoryScore ?? 0;
    const scoreB = b.directoryScore ?? 0;
    if (scoreA !== scoreB) return scoreB - scoreA;
    return 0;
  });
}

function formatCohortStatsSummary(
  items: OrganizationMemberItem[],
  organizationType: SchoolOrganizationType,
  locale: Locale,
): string | undefined {
  const nextStageCount = items.filter((item) => item.relatedOrg?.direction === "to").length;
  const legAwardCount = items.filter((item) => item.hasLegAward).length;
  const parts: string[] = [];

  if (nextStageCount > 0) {
    if (organizationType === "university") {
      switch (locale) {
        case "zh":
          parts.push(`实业团去向 ${nextStageCount}人`);
          break;
        case "zh-Hant":
          parts.push(`實業團去向 ${nextStageCount}人`);
          break;
        case "en":
          parts.push(`${nextStageCount} to corporate`);
          break;
        case "ko":
          parts.push(`실업팀 진로 ${nextStageCount}명`);
          break;
        case "ja":
        default:
          parts.push(`実業団進路 ${nextStageCount}人`);
          break;
      }
    } else {
      switch (locale) {
        case "zh":
          parts.push(`升学/职业去向 ${nextStageCount}人`);
          break;
        case "zh-Hant":
          parts.push(`升學/職業去向 ${nextStageCount}人`);
          break;
        case "en":
          parts.push(`${nextStageCount} next-stage`);
          break;
        case "ko":
          parts.push(`진학·진로 ${nextStageCount}명`);
          break;
        case "ja":
        default:
          parts.push(`進路確認 ${nextStageCount}人`);
          break;
      }
    }
  }

  if (legAwardCount > 0) {
    switch (locale) {
      case "zh":
        parts.push(`区间赏 ${legAwardCount}人`);
        break;
      case "zh-Hant":
        parts.push(`區間賞 ${legAwardCount}人`);
        break;
      case "en":
        parts.push(`${legAwardCount} stage winners`);
        break;
      case "ko":
        parts.push(`구간상 ${legAwardCount}명`);
        break;
      case "ja":
      default:
        parts.push(`区間賞経験 ${legAwardCount}人`);
        break;
    }
  }

  return parts.length > 0 ? parts.join(" · ") : undefined;
}

export function buildCurrentMemberGroups(
  entries: RosterMemberEntry[],
  organizationType: OrganizationType,
  locale: Locale,
  now = new Date(),
): OrganizationMemberGroup[] | undefined {
  if (entries.length === 0) {
    return undefined;
  }

  const labels = getSpecialGroupLabels(locale);

  if (!isSchoolOrganizationType(organizationType)) {
    const athletes = sortMemberItemsByScore(
      entries.filter((e) => e.membership.role === "athlete").map((e) => e.item),
    );
    const staff = entries
      .filter((e) => e.membership.role !== "athlete")
      .map((e) => ({ ...e.item, badge: e.item.roleLabel }));

    if (athletes.length > 0 && staff.length > 0) {
      return [
        { key: "athletes", label: labels.athletes, kind: "other", items: athletes },
        { key: "staff", label: labels.staff, shortLabel: labels.staffShort, kind: "staff", items: staff },
      ];
    }
    return undefined;
  }

  const standardGrades = organizationType === "university" ? [4, 3, 2, 1] : [3, 2, 1];
  const maxStandardGrade = standardGrades[0];
  const currentAcademicYear = getAcademicYearStartYear(now);

  const gradeBuckets = new Map<number, OrganizationMemberItem[]>();
  const overflowItems: OrganizationMemberItem[] = [];
  const unknownGradeItems: OrganizationMemberItem[] = [];
  const staffItems: OrganizationMemberItem[] = [];

  for (const entry of entries) {
    if (entry.membership.role !== "athlete") {
      staffItems.push({ ...entry.item, badge: entry.item.roleLabel });
      continue;
    }

    const grade = inferCurrentSchoolGrade(entry.membership, organizationType, now);
    if (grade == null) {
      unknownGradeItems.push(entry.item);
    } else if (grade > maxStandardGrade) {
      overflowItems.push(entry.item);
    } else {
      const bucket = gradeBuckets.get(grade) ?? [];
      bucket.push(entry.item);
      gradeBuckets.set(grade, bucket);
    }
  }

  const groups: OrganizationMemberGroup[] = [];

  for (const grade of standardGrades) {
    const items = gradeBuckets.get(grade);
    if (!items || items.length === 0) {
      continue;
    }
    const { label, shortLabel } = formatSchoolGradeLabel(grade, organizationType, locale);
    const enrollmentYear = currentAcademicYear - grade + 1;
    groups.push({
      key: `grade-${grade}`,
      label,
      shortLabel,
      sublabel: formatEnrollmentYearSublabel(enrollmentYear, locale),
      kind: "grade",
      items: sortMemberItemsByScore(items).map((item) => ({
        ...item,
        gradeOrCohortLabel: item.gradeOrCohortLabel ?? shortLabel,
      })),
    });
  }

  if (overflowItems.length > 0) {
    const { label, shortLabel } = formatSchoolGradeLabel(
      maxStandardGrade + 1,
      organizationType,
      locale,
      true,
    );
    groups.push({
      key: "grade-overflow",
      label,
      shortLabel,
      kind: "grade",
      items: sortMemberItemsByScore(overflowItems).map((item) => ({
        ...item,
        gradeOrCohortLabel: item.gradeOrCohortLabel ?? shortLabel,
      })),
    });
  }

  if (unknownGradeItems.length > 0) {
    groups.push({
      key: "grade-unknown",
      label: labels.unknownGrade,
      shortLabel: labels.unknownGradeShort,
      kind: "other",
      items: sortMemberItemsByScore(unknownGradeItems),
    });
  }

  if (staffItems.length > 0) {
    groups.push({
      key: "staff",
      label: labels.staff,
      shortLabel: labels.staffShort,
      kind: "staff",
      items: staffItems,
    });
  }

  return groups.length > 0 ? groups : undefined;
}

export function buildFormerMemberGroups(
  entries: RosterMemberEntry[],
  organizationType: OrganizationType,
  locale: Locale,
  now = new Date(),
): OrganizationMemberGroup[] | undefined {
  if (entries.length === 0 || !isSchoolOrganizationType(organizationType)) {
    return undefined;
  }

  const labels = getSpecialGroupLabels(locale);
  const maxCompletedGraduationYear = getAcademicYearStartYear(now);
  const cohortBuckets = new Map<number, OrganizationMemberItem[]>();
  const unknownGradItems: OrganizationMemberItem[] = [];
  const staffItems: OrganizationMemberItem[] = [];

  for (const entry of entries) {
    if (entry.membership.role !== "athlete") {
      staffItems.push({ ...entry.item, badge: entry.item.roleLabel });
      continue;
    }

    const gradYear = inferSchoolGraduationYear(entry.membership, organizationType);
    if (gradYear == null || gradYear > maxCompletedGraduationYear) {
      unknownGradItems.push(entry.item);
    } else {
      const bucket = cohortBuckets.get(gradYear) ?? [];
      bucket.push(entry.item);
      cohortBuckets.set(gradYear, bucket);
    }
  }

  const sortedYears = Array.from(cohortBuckets.keys()).sort((a, b) => b - a);
  const groups: OrganizationMemberGroup[] = sortedYears.map((year) => {
    const label = formatGraduationCohortLabel(year, locale);
    const items = sortMemberItemsByScore(cohortBuckets.get(year) ?? []).map((item) => ({
      ...item,
      gradeOrCohortLabel: item.gradeOrCohortLabel ?? label,
    }));
    return {
      key: `cohort-${year}`,
      label,
      statsSummary: formatCohortStatsSummary(items, organizationType, locale),
      kind: "cohort",
      items,
    };
  });

  if (unknownGradItems.length > 0) {
    groups.push({
      key: "cohort-unknown",
      label: labels.unknownGrad,
      kind: "other",
      items: sortMemberItemsByScore(unknownGradItems),
    });
  }

  if (staffItems.length > 0) {
    groups.push({
      key: "staff",
      label: labels.staff,
      shortLabel: labels.staffShort,
      kind: "staff",
      items: staffItems,
    });
  }

  return groups.length > 0 ? groups : undefined;
}
