import assert from "node:assert/strict";
import test from "node:test";
import {
  findTeamMembership,
  getDisplayMembership,
  getHighSchoolMembership,
  getUniversityMembership,
  inferCorporateTeamJoinYear,
  inferCorporateTeamTenureYear,
  sortMembershipsByStartDate,
  type MembershipWithOrganization,
} from "./membership";
import { formatCorporateJoinYearTooltip, formatCorporateTenureLabel } from "./format";

function makeMembership(overrides: {
  id: string;
  orgName: string;
  orgType: MembershipWithOrganization["organization"]["type"];
  startDate?: Date | null;
  endDate?: Date | null;
  startYear?: number | null;
  endYear?: number | null;
  endState?: MembershipWithOrganization["endState"];
  role?: MembershipWithOrganization["role"];
  createdAt?: Date;
}): MembershipWithOrganization {
  const now = overrides.createdAt ?? new Date("2026-01-01T00:00:00Z");
  return {
    id: overrides.id,
    personId: "p-1",
    organizationId: `org-${overrides.id}`,
    type: "enrolled",
    role: overrides.role ?? "athlete",
    startDate: overrides.startDate ?? null,
    endDate: overrides.endDate ?? null,
    startYear: overrides.startYear ?? null,
    endYear: overrides.endYear ?? null,
    startDateBasis: "unknown",
    endDateBasis: "unknown",
    endState: overrides.endState ?? "unknown",
    dateEvidence: null,
    exclusivityGroup: null,
    faculty: null,
    department: null,
    cohort: null,
    status: "verified",
    notes: null,
    sourceId: null,
    createdAt: now,
    updatedAt: now,
    organization: {
      id: `org-${overrides.id}`,
      slug: `org-${overrides.id}`,
      nameJa: overrides.orgName,
      nameJaSearch: overrides.orgName,
      nameKana: null,
      nameEn: null,
      nameZh: null,
      shortNameJa: null,
      type: overrides.orgType,
      prefecture: null,
      region: null,
      websiteUrl: null,
      notes: null,
      status: "verified",
      createdAt: now,
      updatedAt: now,
    },
  } as unknown as MembershipWithOrganization;
}

test("getDisplayMembership never lets an undated junior high school override active university", () => {
  const now = new Date("2026-12-23T00:00:00Z");
  const jhs = makeMembership({ id: "jhs", orgName: "津幡町立津幡南中学校", orgType: "junior_high_school" });
  const hs = makeMembership({
    id: "hs",
    orgName: "佐久長聖高校",
    orgType: "high_school",
    startDate: new Date("2021-04-01T00:00:00Z"),
    endDate: new Date("2024-03-31T00:00:00Z"),
    startYear: 2021,
    endYear: 2024,
    endState: "ended",
  });
  const uni = makeMembership({
    id: "uni",
    orgName: "早稲田大学",
    orgType: "university",
    startDate: new Date("2024-04-01T00:00:00Z"),
    endDate: new Date("2028-03-31T00:00:00Z"),
    startYear: 2024,
    endYear: 2028,
    endState: "ongoing",
  });

  // Even when undated JHS appears first (like Postgres DESC NULLS FIRST), university wins
  assert.equal(getDisplayMembership([jhs, uni, hs], now)?.id, "uni");
});

test("getDisplayMembership prefers higher career stage over undated earlier school when retired", () => {
  const now = new Date("2026-12-23T00:00:00Z");
  const jhs = makeMembership({ id: "jhs", orgName: "〇〇中学校", orgType: "junior_high_school" });
  const uni = makeMembership({
    id: "uni",
    orgName: "早稲田大学",
    orgType: "university",
    startDate: new Date("2018-04-01T00:00:00Z"),
    endDate: new Date("2022-03-31T00:00:00Z"),
    endState: "ended",
  });
  assert.equal(getDisplayMembership([jhs, uni], now)?.id, "uni");

  const corp = makeMembership({ id: "corp", orgName: "富士通", orgType: "corporate_team" });
  assert.equal(getDisplayMembership([jhs, uni, corp], now)?.id, "corp");
});

test("sortMembershipsByStartDate keeps undated corporate after dated university and undated JHS before dated HS", () => {
  const jhs = makeMembership({ id: "jhs", orgName: "〇〇中学校", orgType: "junior_high_school" });
  const hs = makeMembership({
    id: "hs",
    orgName: "〇〇高校",
    orgType: "high_school",
    startDate: new Date("2015-04-01T00:00:00Z"),
  });
  const uni = makeMembership({
    id: "uni",
    orgName: "〇〇大学",
    orgType: "university",
    startDate: new Date("2018-04-01T00:00:00Z"),
  });
  const corp = makeMembership({ id: "corp", orgName: "富士通", orgType: "corporate_team" });

  assert.deepEqual(
    sortMembershipsByStartDate([corp, uni, hs, jhs]).map((m) => m.id),
    ["jhs", "hs", "uni", "corp"],
  );
});

test("sortMembershipsByStartDate places ended (? - 2022) memberships before ongoing (2022 - present) membership", () => {
  const hiramatsu = makeMembership({
    id: "hiramatsu",
    orgName: "ひらまつ病院",
    orgType: "corporate_team",
    startYear: 2017,
    endYear: 2019,
    endState: "ended",
  });
  const obrs = makeMembership({
    id: "obrs",
    orgName: "OBRS",
    orgType: "corporate_team",
    startYear: 2022,
    endState: "ongoing",
  });
  const ntn = makeMembership({
    id: "ntn",
    orgName: "NTN",
    orgType: "corporate_team",
    endYear: 2022,
    endState: "ended",
  });

  assert.deepEqual(
    sortMembershipsByStartDate([obrs, ntn, hiramatsu]).map((m) => m.id),
    ["hiramatsu", "ntn", "obrs"],
  );
});

test("inferCorporateTeamTenureYear computes 1-indexed tenure for April joins, mid-year transfers, and Jan-Mar transfers", () => {
  const ny71Date = new Date("2027-01-01T00:00:00Z");

  // 2026-04-01 rookie -> 1年目
  assert.equal(
    inferCorporateTeamTenureYear(
      makeMembership({
        id: "r1",
        orgName: "GMOインターネットグループ",
        orgType: "corporate_team",
        startDate: new Date("2026-04-01T00:00:00Z"),
        startYear: 2026,
        endState: "ongoing",
      }),
      ny71Date,
    ),
    1,
  );

  // 2024-11-18 mid-year transfer -> 3年目
  assert.equal(
    inferCorporateTeamTenureYear(
      makeMembership({
        id: "r2",
        orgName: "GMOインターネットグループ",
        orgType: "corporate_team",
        startDate: new Date("2024-11-18T00:00:00Z"),
        startYear: 2024,
        endState: "ongoing",
      }),
      ny71Date,
    ),
    3,
  );

  // 2023-02-01 early-year transfer -> 4年目 (2024, 2025, 2026, 2027)
  assert.equal(
    inferCorporateTeamTenureYear(
      makeMembership({
        id: "r3",
        orgName: "トヨタ自動車",
        orgType: "corporate_team",
        startDate: new Date("2023-02-01T00:00:00Z"),
        startYear: 2023,
        endState: "ongoing",
      }),
      ny71Date,
    ),
    4,
  );

  // 2026-03-16 early-year transfer -> 1年目
  assert.equal(
    inferCorporateTeamTenureYear(
      makeMembership({
        id: "r4",
        orgName: "コモディイイダ",
        orgType: "corporate_team",
        startDate: new Date("2026-03-16T00:00:00Z"),
        startYear: 2026,
        endState: "ongoing",
      }),
      ny71Date,
    ),
    1,
  );

  // Undated membership -> null
  assert.equal(
    inferCorporateTeamTenureYear(
      makeMembership({
        id: "r5",
        orgName: "SGホールディングス",
        orgType: "corporate_team",
        endState: "ongoing",
      }),
      ny71Date,
    ),
    null,
  );

  // Coach role -> null
  assert.equal(
    inferCorporateTeamTenureYear(
      makeMembership({
        id: "r6",
        orgName: "GMOインターネットグループ",
        orgType: "corporate_team",
        startYear: 2020,
        endState: "ongoing",
        role: "coach",
      }),
      ny71Date,
    ),
    null,
  );

  // Advances on April 1 of next fiscal year
  const fy2027 = new Date("2027-04-01T00:00:00Z");
  assert.equal(
    inferCorporateTeamTenureYear(
      makeMembership({
        id: "r7",
        orgName: "GMOインターネットグループ",
        orgType: "corporate_team",
        startDate: new Date("2026-04-01T00:00:00Z"),
        startYear: 2026,
        endState: "ongoing",
      }),
      fy2027,
    ),
    2,
  );
});

test("findTeamMembership selects matching team slug and prefers active record", () => {
  const prevTeam = makeMembership({
    id: "sumitomo",
    orgName: "住友電工",
    orgType: "corporate_team",
    startYear: 2020,
    endYear: 2024,
    endState: "ended",
  });
  const currentTeam = makeMembership({
    id: "gmo",
    orgName: "GMOインターネットグループ",
    orgType: "corporate_team",
    startDate: new Date("2024-11-18T00:00:00Z"),
    startYear: 2024,
    endState: "ongoing",
  });

  const matched = findTeamMembership([prevTeam, currentTeam], "org-gmo");
  assert.equal(matched?.id, "gmo");
  assert.equal(inferCorporateTeamJoinYear(matched), 2024);
  assert.equal(findTeamMembership([prevTeam], "org-gmo"), null);
});

test("formatCorporateTenureLabel and formatCorporateJoinYearTooltip support all 5 locales", () => {
  assert.equal(formatCorporateTenureLabel(3, "ja"), "3年目");
  assert.equal(formatCorporateTenureLabel(3, "zh"), "第3年");
  assert.equal(formatCorporateTenureLabel(3, "zh-Hant"), "第3年");
  assert.equal(formatCorporateTenureLabel(3, "ko"), "3년차");
  assert.equal(formatCorporateTenureLabel(3, "en"), "Yr 3");

  assert.equal(formatCorporateJoinYearTooltip(2024, "ja"), "2024年〜");
  assert.equal(formatCorporateJoinYearTooltip(2024, "zh"), "2024年加入");
  assert.equal(formatCorporateJoinYearTooltip(2024, "en"), "Since 2024");
});

test("getHighSchoolMembership selects graduating high school for transfer students regardless of array order", () => {
  const omuta = makeMembership({
    id: "omuta",
    orgName: "大牟田高校",
    orgType: "high_school",
    startDate: new Date("2023-04-01T00:00:00Z"),
    endDate: new Date("2025-03-31T00:00:00Z"),
    startYear: 2023,
    endYear: 2025,
    endState: "ended",
  });
  const tottoriJohoku = makeMembership({
    id: "tottori-johoku",
    orgName: "鳥取城北高校",
    orgType: "high_school",
    startDate: new Date("2025-04-01T00:00:00Z"),
    endDate: new Date("2026-03-31T00:00:00Z"),
    startYear: 2025,
    endYear: 2026,
    endState: "ended",
  });
  const waseda = makeMembership({
    id: "waseda",
    orgName: "早稲田大学",
    orgType: "university",
    startDate: new Date("2026-04-01T00:00:00Z"),
    endDate: new Date("2030-03-31T00:00:00Z"),
    startYear: 2026,
    endYear: 2030,
    endState: "ongoing",
  });

  // Even when Omuta appears first in DB result order, Tottori Johoku (graduated 2026) wins
  assert.equal(getHighSchoolMembership([omuta, waseda, tottoriJohoku])?.id, "tottori-johoku");
  assert.equal(getHighSchoolMembership([tottoriJohoku, omuta, waseda])?.id, "tottori-johoku");

  // Athlete membership is preferred over coach role at another high school
  const hsCoach = makeMembership({
    id: "coach-hs",
    orgName: "指導校高校",
    orgType: "high_school",
    startYear: 2026,
    endState: "ongoing",
    role: "coach",
  });
  assert.equal(getHighSchoolMembership([hsCoach, omuta, tottoriJohoku])?.id, "tottori-johoku");
});

test("getUniversityMembership prefers latest/ongoing university membership", () => {
  const prevUni = makeMembership({
    id: "u1",
    orgName: "旧大学",
    orgType: "university",
    startYear: 2021,
    endYear: 2022,
    endState: "ended",
  });
  const currentUni = makeMembership({
    id: "u2",
    orgName: "新大学",
    orgType: "university",
    startYear: 2022,
    endYear: 2026,
    endState: "ongoing",
  });

  assert.equal(getUniversityMembership([prevUni, currentUni])?.id, "u2");
  assert.equal(getUniversityMembership([currentUni, prevUni])?.id, "u2");
});
