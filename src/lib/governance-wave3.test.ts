import assert from "node:assert/strict";
import test from "node:test";
import {
  getCurrentMembership,
  isCurrentMembership,
  isMembershipPeriodUnknown,
  type MembershipWithOrganization,
} from "./membership";
import { buildGraphSource, graphNode } from "./observability-graph";
import { countOverlapYears, windowsOverlap } from "./player-relations/relation-helpers";

test("isCurrentMembership respects endState ongoing/ended and year-only bounds", () => {
  const now = new Date("2026-12-14T00:00:00Z");

  // Explicit ongoing corporate membership without dates is current
  assert.equal(
    isCurrentMembership({
      startDate: null,
      endDate: null,
      startYear: null,
      endYear: null,
      endState: "ongoing",
    }, now),
    true,
  );
  assert.equal(
    isMembershipPeriodUnknown({
      startDate: null,
      endDate: null,
      startYear: null,
      endYear: null,
      endState: "ongoing",
    }),
    false,
  );

  // Explicit ended membership is never current even without endDate
  assert.equal(
    isCurrentMembership({
      startDate: new Date("2021-04-01T00:00:00Z"),
      endDate: null,
      startYear: 2021,
      endYear: null,
      endState: "ended",
    }, now),
    false,
  );
  assert.equal(
    isCurrentMembership({
      startDate: null,
      endDate: null,
      startYear: 2021,
      endYear: 2027,
      endState: "ended",
    }, now),
    false,
  );

  // Legacy unknown endState: dated active range remains current, undated remains non-current
  assert.equal(
    isCurrentMembership({
      startDate: new Date("2024-04-01T00:00:00Z"),
      endDate: new Date("2028-03-31T00:00:00Z"),
      startYear: 2024,
      endYear: 2028,
      endState: "unknown",
    }, now),
    true,
  );
  assert.equal(
    isCurrentMembership({
      startDate: null,
      endDate: null,
      startYear: null,
      endYear: null,
      endState: "unknown",
    }, now),
    false,
  );
  assert.equal(
    isCurrentMembership({
      startDate: null,
      endDate: null,
      startYear: 2020,
      endYear: null,
      endState: "unknown",
    }, now),
    false,
  );

  // getCurrentMembership prioritizes explicit ongoing over legacy unknown when role matches
  const legacyUniversity = {
    id: "m-legacy",
    role: "athlete",
    startDate: new Date("2023-04-01T00:00:00Z"),
    endDate: new Date("2027-03-31T00:00:00Z"),
    startYear: 2023,
    endYear: 2027,
    endState: "unknown",
    organization: { id: "org-u", type: "university", nameJa: "A大学" },
  } as unknown as MembershipWithOrganization;
  const ongoingCorporate = {
    id: "m-ongoing",
    role: "athlete",
    startDate: null,
    endDate: null,
    startYear: null,
    endYear: null,
    endState: "ongoing",
    organization: { id: "org-c", type: "corporate_team", nameJa: "B実業団" },
  } as unknown as MembershipWithOrganization;

  assert.equal(getCurrentMembership([legacyUniversity, ongoingCorporate], now)?.id, "m-ongoing");
});

test("windowsOverlap and countOverlapYears reject undated alumni and respect endState", () => {
  const now = new Date("2026-12-14T00:00:00Z");

  const undatedLeft = {
    organizationId: "hs-1",
    organizationType: "high_school" as const,
    startDate: null,
    endDate: null,
    startYear: null,
    endYear: null,
    endState: "unknown",
  };
  const undatedRight = { ...undatedLeft };

  assert.equal(windowsOverlap(undatedLeft, undatedRight, now), false);
  assert.equal(countOverlapYears(undatedLeft, undatedRight, now), 0);

  // Ended without explicit endYear cannot assume currentYear overlap
  const endedUnknownEnd = {
    organizationId: "corp-1",
    organizationType: "corporate_team" as const,
    startDate: new Date("2018-04-01T00:00:00Z"),
    endDate: null,
    startYear: 2018,
    endYear: null,
    endState: "ended",
  };
  const ongoingCurrent = {
    organizationId: "corp-1",
    organizationType: "corporate_team" as const,
    startDate: new Date("2024-04-01T00:00:00Z"),
    endDate: null,
    startYear: 2024,
    endYear: null,
    endState: "ongoing",
  };

  assert.equal(windowsOverlap(endedUnknownEnd, ongoingCurrent, now), false);
  assert.equal(countOverlapYears(endedUnknownEnd, ongoingCurrent, now), 0);

  // Two ongoing corporate teammates overlap through current year
  const ongoingSenior = {
    organizationId: "corp-1",
    organizationType: "corporate_team" as const,
    startDate: new Date("2022-04-01T00:00:00Z"),
    endDate: null,
    startYear: 2022,
    endYear: null,
    endState: "ongoing",
  };
  assert.equal(windowsOverlap(ongoingSenior, ongoingCurrent, now), true);
  assert.equal(countOverlapYears(ongoingSenior, ongoingCurrent, now), 3); // 2024, 2025, 2026
});

test("observability graph reflects unknown org lookup and zero-dispute cross-check skip", () => {
  const zhGraph = buildGraphSource("zh");
  assert.ok(zhGraph.includes("无争议规则直通"));
  assert.ok(zhGraph.includes("prepare_cross_check -. \"无争议规则直通\" .-> finalize_normalization"));
  const orgRules = graphNode("organization_rules");
  assert.ok(orgRules.checks?.some((line) => line[0].includes("unknown 先按规范名与别名精确检索已有正式组织")));
  const llmCross = graphNode("llm_cross");
  assert.ok(llmCross.trigger?.[0].includes("干净组织且仅剩待深研/已排除项时跳过"));
  assert.ok(llmCross.trigger?.[1].includes("clean-org unresolved/distinct-only chunks"));
  assert.ok(orgRules.checks?.some((line) => line[0].includes("student_union_select")));
  assert.ok(orgRules.checks?.some((line) => line[0].includes("東海大学九州") && line[1].includes("regional student-federation team level")));
  const factPb = graphNode("fact_pb");
  assert.ok(factPb.checks?.some((line) => line[0].includes("马拉松（marathon）单场成绩不从零新建 PB")));
  const writerNode = graphNode("business_writer");
  assert.ok(writerNode.checks?.some((line) => line[0].includes("squadLabel")));
});
