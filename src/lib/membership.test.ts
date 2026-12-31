import assert from "node:assert/strict";
import test from "node:test";
import {
  getDisplayMembership,
  sortMembershipsByStartDate,
  type MembershipWithOrganization,
} from "./membership";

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
