import assert from "node:assert/strict";
import test from "node:test";
import {
  formatMembershipPeriod,
  inferCurrentUniversityGrade,
  sortMembershipsByStartDate,
  type MembershipWithOrganization,
} from "./membership";
import { isFallbackOrganizationSlug } from "./seo";
import { sanitizeAgentMetrics, sanitizeTaskSummary } from "./observability-sanitize";
import { buildGraphSource, graphSummary } from "./observability-graph";
import { observabilityText } from "./observability-copy";

test("formatMembershipPeriod renders year-only memberships and respects ended state", () => {
  assert.equal(
    formatMembershipPeriod(
      { startDate: null, endDate: null, startYear: 2024, endYear: null, endState: "ongoing" },
      "ja",
    ),
    "2024 - 現在",
  );
  assert.equal(
    formatMembershipPeriod(
      { startDate: null, endDate: null, startYear: 2020, endYear: 2024, endState: "ended" },
      "ja",
    ),
    "2020 - 2024",
  );
  assert.equal(
    formatMembershipPeriod(
      { startDate: new Date("2020-04-01T00:00:00Z"), endDate: null, startYear: 2020, endYear: null, endState: "ended" },
      "ja",
    ),
    "2020 - ?",
  );
  assert.equal(
    formatMembershipPeriod(
      { startDate: null, endDate: null, startYear: null, endYear: null, endState: "unknown" },
      "ja",
    ),
    "",
  );
});

test("sortMembershipsByStartDate orders year-only records alongside dated ones", () => {
  const list = [
    { id: "dated-2024", startDate: new Date("2024-04-01T00:00:00Z"), startYear: 2024 },
    { id: "year-2021", startDate: null, startYear: 2021 },
    { id: "dated-2018", startDate: new Date("2018-04-01T00:00:00Z"), startYear: 2018 },
  ] as unknown as MembershipWithOrganization[];
  assert.deepEqual(
    sortMembershipsByStartDate(list).map((m) => m.id),
    ["dated-2018", "year-2021", "dated-2024"],
  );
});

test("inferCurrentUniversityGrade bounds open-ended alumni records and respects ended state", () => {
  const now = new Date("2026-10-01T00:00:00Z");
  assert.equal(
    inferCurrentUniversityGrade({ startDate: new Date("2024-04-01T00:00:00Z"), endDate: null, endState: "unknown" }, now),
    3,
  );
  assert.equal(
    inferCurrentUniversityGrade({ startDate: new Date("2018-04-01T00:00:00Z"), endDate: null, endState: "unknown" }, now),
    null,
  );
  assert.equal(
    inferCurrentUniversityGrade({ startDate: new Date("2024-04-01T00:00:00Z"), endDate: null, endState: "ended" }, now),
    null,
  );
  assert.equal(
    inferCurrentUniversityGrade({ startDate: new Date("2022-04-01T00:00:00Z"), endDate: new Date("2027-03-31T00:00:00Z"), endState: "unknown" }, now),
    5,
  );
});

test("isFallbackOrganizationSlug recognizes Governance v2 generated organization slugs", () => {
  assert.equal(isFallbackOrganizationSlug("organization-gov_abc123"), true);
  assert.equal(isFallbackOrganizationSlug("univ-123"), true);
  assert.equal(isFallbackOrganizationSlug("aoyama-gakuin-university"), false);
});

test("observability sanitizer strips private execution details when signed out", () => {
  const rawMetrics = {
    llmCalls: 3,
    networkCalls: 1,
    inputTokens: 1000,
    outputTokens: 200,
    durationMs: 4200,
    researchCalls: [{ endpoint: "https://relay.internal/v1", providerRequestId: "req-1" }],
    personIdentityTriage: [{ subjectRef: "r1", verdict: "unresolved" }],
    normalizationRuleMatches: [{ subjectRef: "r2", targetId: "p2" }],
  };
  const publicMetrics = sanitizeAgentMetrics(rawMetrics, false)!;
  assert.equal(publicMetrics.llmCalls, 3);
  assert.equal(publicMetrics.researchCalls, undefined);
  assert.equal(publicMetrics.personIdentityTriage, undefined);
  assert.equal(publicMetrics.normalizationRuleMatches, undefined);
  assert.equal(sanitizeAgentMetrics(rawMetrics, true), rawMetrics);

  const rawSummary = {
    importedRows: 10,
    unresolved: 1,
    error: "internal error",
    unresolvedDetails: [{ subjectRef: "r1", reason: "private" }],
  };
  const publicSummary = sanitizeTaskSummary(rawSummary, false)!;
  assert.equal(publicSummary.importedRows, 10);
  assert.equal(publicSummary.error, undefined);
  assert.equal(publicSummary.unresolvedDetails, undefined);
});

test("observability graph reflects nine membership nodes, standalone person facts entry, and Japanese labels", () => {
  assert.match(graphSummary("govern_membership")[0], /九个真实节点/);
  assert.match(buildGraphSource("zh"), /PERSON_FACTS_ONLY/);
  assert.equal(observabilityText("ja", "个人事实冲突", "Person fact conflict"), "人物情報の矛盾");
  assert.equal(observabilityText("ja", "合并人物", "Merge person"), "人物を統合");
});
