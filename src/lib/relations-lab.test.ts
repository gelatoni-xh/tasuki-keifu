import assert from "node:assert/strict";
import test from "node:test";
import {
  buildFlowData,
  buildOrgPairs,
  computePersonPickerScore,
  dedupeAndSortMemberships,
  formatMembershipPeriod,
  getPriorityLabelNodeIds,
  getValidCohortYears,
  inflateRelationsLabData,
  pickDefaultIntersectionPair,
  pickDefaultPathPair,
  type RelationsLabOrganization,
  type RelationsLabPerson,
} from "./relations-lab";

const sampleOrgs: RelationsLabOrganization[] = [
  { id: "cg", name: "中央学院大学", nameJa: "中央学院大学", type: "university", count: 162 },
  { id: "chuo", name: "中央大学", nameJa: "中央大学", type: "university", count: 148 },
  { id: "todai", name: "東京大学", nameJa: "東京大学", type: "university", count: 120 },
  { id: "todai-grad", name: "東京大学大学院", nameJa: "東京大学大学院", type: "university", count: 30 },
  { id: "rakunan", name: "洛南高校", nameJa: "洛南高校", type: "high_school", count: 60 },
  { id: "toyota", name: "トヨタ自動車", nameJa: "トヨタ自動車", type: "corporate_team", count: 45 },
  { id: "press-hs", name: "プレス工業", nameJa: "プレス工業", type: "high_school", count: 10 },
  { id: "press-corp", name: "プレス工業", nameJa: "プレス工業", type: "corporate_team", count: 35 },
];

const orgMap = new Map(sampleOrgs.map((o) => [o.id, o]));

test("dedupeAndSortMemberships deduplicates same-org records and orders HS -> Univ -> Corp", () => {
  const result = dedupeAndSortMemberships(
    [
      { org: "toyota", start: 2024, end: null, ongoing: true },
      { org: "chuo", start: null, end: 2024, ongoing: false },
      { org: "chuo", start: 2020, end: null, ongoing: false },
      { org: "rakunan", start: 2017, end: 2020, ongoing: false },
    ],
    orgMap,
  );

  assert.deepEqual(result, [
    { org: "rakunan", start: 2017, end: 2020, ongoing: false },
    { org: "chuo", start: 2020, end: 2024, ongoing: false },
    { org: "toyota", start: 2024, end: null, ongoing: true },
  ]);
});

test("formatMembershipPeriod suppresses ugly unknown-start/unknown-end strings", () => {
  assert.equal(formatMembershipPeriod({ start: null, end: null, ongoing: false }, "現在"), "");
  assert.equal(formatMembershipPeriod({ start: 2024, end: null, ongoing: false }, "現在"), "2024〜");
  assert.equal(formatMembershipPeriod({ start: 2024, end: null, ongoing: true }, "現在"), "2024 — 現在");
  assert.equal(formatMembershipPeriod({ start: 2020, end: 2024, ongoing: false }, "現在"), "2020–2024");
  assert.equal(formatMembershipPeriod({ start: 2024, end: 2024, ongoing: false }, "現在"), "2024");
  assert.equal(formatMembershipPeriod({ start: null, end: 2023, ongoing: false }, "現在"), "〜2023");
  assert.equal(formatMembershipPeriod({ start: null, end: null, ongoing: true }, "現在"), "現在");
});

test("computePersonPickerScore ranks clean multi-stage athletes far above dirty ASCII names", () => {
  const star = computePersonPickerScore(
    {
      nameJa: "吉居大和",
      memberships: [
        { org: "rakunan", start: 2017, end: 2020, ongoing: false },
        { org: "chuo", start: 2020, end: 2024, ongoing: false },
        { org: "toyota", start: 2024, end: null, ongoing: true },
      ],
    },
    orgMap,
  );
  const dirty1 = computePersonPickerScore(
    { nameJa: "Chen,Syuan-Ren台湾大", memberships: [{ org: "chuo", start: null, end: null, ongoing: false }] },
    orgMap,
  );
  const dirty2 = computePersonPickerScore(
    { nameJa: "ChebotibinEzekiel", memberships: [{ org: "toyota", start: null, end: null, ongoing: false }] },
    orgMap,
  );

  assert.ok(star > dirty1 + 300);
  assert.ok(star > dirty2 + 300);
});

test("buildOrgPairs excludes same-name self-edges and defaults to cross-stage pipelines without grad school noise", () => {
  const people: RelationsLabPerson[] = [
    {
      id: "p1",
      slug: "p1",
      name: "選手A",
      nameJa: "選手A",
      score: 100,
      memberships: [
        { org: "todai", start: 2018, end: 2022, ongoing: false },
        { org: "todai-grad", start: 2022, end: 2024, ongoing: false },
      ],
    },
    {
      id: "p2",
      slug: "p2",
      name: "選手B",
      nameJa: "選手B",
      score: 100,
      memberships: [
        { org: "press-hs", start: null, end: null, ongoing: false },
        { org: "press-corp", start: null, end: null, ongoing: false },
      ],
    },
    {
      id: "p3",
      slug: "p3",
      name: "選手C",
      nameJa: "選手C",
      score: 200,
      memberships: [
        { org: "chuo", start: 2020, end: 2024, ongoing: false },
        { org: "toyota", start: 2024, end: null, ongoing: true },
      ],
    },
  ];

  const defaultPairs = buildOrgPairs(people, orgMap, false);
  assert.equal(defaultPairs.length, 1);
  assert.equal(defaultPairs[0].source, "chuo");
  assert.equal(defaultPairs[0].target, "toyota");

  const withSameStage = buildOrgPairs(people, orgMap, true);
  assert.equal(withSameStage.length, 2);
  assert.ok(!withSameStage.some((p) => p.source === "press-corp" || p.target === "press-corp"));
});

test("pickDefaultIntersectionPair avoids matching 中央学院大学 when 中央大学 has shared athletes", () => {
  const people: RelationsLabPerson[] = [
    {
      id: "p1",
      slug: "yoshii",
      name: "吉居大和",
      nameJa: "吉居大和",
      score: 400,
      memberships: [
        { org: "chuo", start: 2020, end: 2024, ongoing: false },
        { org: "toyota", start: 2024, end: null, ongoing: true },
      ],
    },
  ];
  const pairs = buildOrgPairs(people, orgMap, false);
  assert.deepEqual(pickDefaultIntersectionPair(sampleOrgs, pairs, people), ["chuo", "toyota"]);
});

test("buildFlowData lowers threshold to 1 when filtering by cohort year and computes safe positive height", () => {
  const people: RelationsLabPerson[] = [
    {
      id: "p1",
      slug: "p1",
      name: "選手1",
      nameJa: "選手1",
      score: 300,
      memberships: [
        { org: "rakunan", start: 2019, end: 2022, ongoing: false },
        { org: "chuo", start: 2022, end: 2026, ongoing: false },
        { org: "toyota", start: 2026, end: null, ongoing: true },
      ],
    },
  ];

  const cohortFlow = buildFlowData({
    people,
    orgMap,
    cohort: "2022",
    flowOrganization: "",
    flowLimit: 36,
  });

  assert.equal(cohortFlow.minEdgeValue, 1);
  assert.equal(cohortFlow.links.length, 2);
  assert.ok(cohortFlow.safeHeight >= 580);
});

test("getValidCohortYears drops sparse outlier/future years when dense cohorts exist", () => {
  const people: RelationsLabPerson[] = [
    ...Array.from({ length: 12 }, (_, idx) => ({
      id: `u2022-${idx}`,
      slug: `u2022-${idx}`,
      name: `選手${idx}`,
      nameJa: `選手${idx}`,
      score: 100,
      memberships: [{ org: "chuo", start: 2022, end: 2026, ongoing: false }],
    })),
    {
      id: "outlier-1995",
      slug: "o1995",
      name: "古参",
      nameJa: "古参",
      score: 50,
      memberships: [{ org: "chuo", start: 1995, end: 1999, ongoing: false }],
    },
    {
      id: "outlier-future",
      slug: "ofuture",
      name: "未来",
      nameJa: "未来",
      score: 50,
      memberships: [{ org: "chuo", start: 2027, end: null, ongoing: false }],
    },
  ];

  assert.deepEqual(getValidCohortYears(people, orgMap, { minPeople: 10, maxYear: 2026 }), [2022]);
});

test("inflateRelationsLabData round-trips compact memberships and pickDefaultPathPair picks exact stars", () => {
  const inflated = inflateRelationsLabData({
    organizations: sampleOrgs,
    people: [
      { id: "p1", slug: "yoshii", name: "吉居大和", m: [[1, 2020, 2024, 0], [5, 2024, null, 1]] },
      { id: "p2", slug: "tazawa", name: "田澤廉", m: [[5, 2023, null, 1]] },
    ],
  });

  assert.equal(inflated.people[0].memberships[0].org, "chuo");
  assert.equal(inflated.people[0].memberships[1].ongoing, true);
  assert.deepEqual(pickDefaultPathPair(inflated.people), ["p1", "p2"]);
});

test("getPriorityLabelNodeIds includes top nodes across all three types and handles D3-mutated object endpoints on selection", () => {
  const visible = getPriorityLabelNodeIds(
    sampleOrgs,
    [
      { source: { id: "rakunan" }, target: { id: "chuo" }, count: 8 },
      { source: { id: "chuo" }, target: { id: "toyota" }, count: 5 },
    ],
    "chuo",
    1,
  );
  assert.ok(visible.has("rakunan"));
  assert.ok(visible.has("chuo"));
  assert.ok(visible.has("toyota"));
  assert.ok(!visible.has("cg"));
});
