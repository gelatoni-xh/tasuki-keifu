import assert from "node:assert/strict";
import test from "node:test";
import {
  buildEgoPipeline,
  buildFlowData,
  buildOrgPairs,
  computeMembershipOverlap,
  computePersonPickerScore,
  dedupeAndSortMemberships,
  findWeightedAthletePath,
  formatMembershipPeriod,
  getValidCohortYears,
  inflateRelationsLabData,
  pickDefaultEgoOrganization,
  pickDefaultIntersectionPair,
  pickDefaultPathPair,
  type PathGraphOrg,
  type PathGraphPerson,
  type RelationsLabMembership,
  type RelationsLabOrganization,
  type RelationsLabPerson,
} from "./relations-lab";

const sampleOrgs: RelationsLabOrganization[] = [
  { id: "cg", slug: "chuo-gakuin", name: "中央学院大学", nameJa: "中央学院大学", searchText: "中央学院大学 chuo gakuin", type: "university", count: 162 },
  { id: "chuo", slug: "chuo", name: "中央大学", nameJa: "中央大学", searchText: "中央大学 chuo university 주오 대학", type: "university", count: 148 },
  { id: "todai", slug: "todai", name: "東京大学", nameJa: "東京大学", searchText: "東京大学 tokyo university", type: "university", count: 120 },
  { id: "todai-grad", slug: "todai-grad", name: "東京大学大学院", nameJa: "東京大学大学院", searchText: "東京大学大学院", type: "university", count: 30 },
  { id: "rakunan", slug: "rakunan", name: "洛南高校", nameJa: "洛南高校", searchText: "洛南高校 rakunan high school", type: "high_school", count: 60 },
  { id: "toyota", slug: "toyota", name: "トヨタ自動車", nameJa: "トヨタ自動車", searchText: "トヨタ自動車 toyota motor 丰田汽车", type: "corporate_team", count: 45 },
  { id: "press-hs", slug: "press-hs", name: "プレス工業", nameJa: "プレス工業", searchText: "プレス工業", type: "high_school", count: 10 },
  { id: "press-corp", slug: "press-corp", name: "プレス工業", nameJa: "プレス工業", searchText: "プレス工業", type: "corporate_team", count: 35 },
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

test("computePersonPickerScore ranks clean active/multi-stage athletes far above dirty ASCII names", () => {
  const star = computePersonPickerScore(
    {
      nameJa: "吉居大和",
      resultCount: 40,
      memberships: [
        { org: "rakunan", start: 2017, end: 2020, ongoing: false },
        { org: "chuo", start: 2020, end: 2024, ongoing: false },
        { org: "toyota", start: 2024, end: null, ongoing: true },
      ],
    },
    orgMap,
  );
  const dirty = computePersonPickerScore(
    { nameJa: "Chen,Syuan-Ren台湾大", resultCount: 1, memberships: [{ org: "chuo", start: null, end: null, ongoing: false }] },
    orgMap,
  );

  assert.ok(star > dirty + 400);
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
});

test("buildEgoPipeline splits upstream feeders and downstream destinations cleanly", () => {
  const people: RelationsLabPerson[] = [
    {
      id: "p1",
      slug: "p1",
      name: "選手1",
      nameJa: "選手1",
      score: 300,
      memberships: [
        { org: "rakunan", start: 2017, end: 2020, ongoing: false },
        { org: "chuo", start: 2020, end: 2024, ongoing: false },
        { org: "toyota", start: 2024, end: null, ongoing: true },
      ],
    },
  ];
  const pairs = buildOrgPairs(people, orgMap, false);
  const ego = buildEgoPipeline({
    centerOrgId: "chuo",
    pairs,
    orgMap,
    minimumShared: 1,
    includeSameStage: false,
  });

  assert.ok(ego);
  assert.equal(ego.upstream.length, 1);
  assert.equal(ego.upstream[0].org.id, "rakunan");
  assert.equal(ego.downstream.length, 1);
  assert.equal(ego.downstream[0].org.id, "toyota");
  assert.equal(pickDefaultEgoOrganization(sampleOrgs, pairs), "chuo");
});

test("computeMembershipOverlap distinguishes overlapping teammates, academic-year boundaries, and unknown periods", () => {
  const overlap = computeMembershipOverlap(
    { start: 2020, end: 2024, ongoing: false },
    { start: 2022, end: 2026, ongoing: false },
    "university",
    2026,
  );
  assert.equal(overlap.kind, "teammate");
  assert.equal(overlap.overlapYears, 2);
  assert.equal(overlap.overlapStart, 2022);
  assert.equal(overlap.overlapEnd, 2024);

  // March 2024 graduate vs April 2024 freshman -> NOT overlapping teammates
  const boundary = computeMembershipOverlap(
    { start: 2020, end: 2024, ongoing: false },
    { start: 2024, end: 2028, ongoing: false },
    "university",
    2026,
  );
  assert.equal(boundary.kind, "different_era");

  const bothOngoing = computeMembershipOverlap(
    { start: 2023, end: null, ongoing: true },
    { start: 2024, end: null, ongoing: true },
    "corporate_team",
    2026,
  );
  assert.equal(bothOngoing.kind, "teammate");
  assert.equal(bothOngoing.overlapYears, 3);

  const unknown = computeMembershipOverlap(
    { start: null, end: null, ongoing: false },
    { start: 2024, end: null, ongoing: false },
    "corporate_team",
    2026,
  );
  assert.equal(unknown.kind, "unknown_period");
});

test("findWeightedAthletePath prefers confirmed teammate chain over non-overlapping alumni shortcut and supports single-org leaf endpoints", () => {
  const graphOrgs = new Map<string, PathGraphOrg>([
    ["u1", { id: "u1", slug: "u1", name: "大学A", nameJa: "大学A", type: "university" }],
    ["c1", { id: "c1", slug: "c1", name: "実業団B", nameJa: "実業団B", type: "corporate_team" }],
    ["u2", { id: "u2", slug: "u2", name: "大学C", nameJa: "大学C", type: "university" }],
  ]);

  // Direct shortcut via u1 between start (2022-2026) and end (2010-2014) is different_era (cost 65).
  // 2-hop teammate path start -> bridge (u1 2021-2025, c1 2025-ongoing) -> end via c1 (2014-ongoing) costs ~17 -> wins!
  const people: PathGraphPerson[] = [
    {
      id: "start",
      slug: "start",
      name: "大一新星",
      // Single-org leaf athlete!
      memberships: [{ org: "u1", start: 2022, end: 2026, ongoing: false }],
    },
    {
      id: "bridge",
      slug: "bridge",
      name: "先輩",
      memberships: [
        { org: "u1", start: 2021, end: 2025, ongoing: false },
        { org: "c1", start: 2025, end: null, ongoing: true },
      ],
    },
    {
      id: "end",
      slug: "end",
      name: "ベテラン",
      memberships: [
        { org: "u1", start: 2010, end: 2014, ongoing: false },
        { org: "c1", start: 2014, end: null, ongoing: true },
      ],
    },
  ];

  const peopleById = new Map(people.map((p) => [p.id, p]));
  const orgMembers = new Map<string, Array<{ personId: string; membership: RelationsLabMembership }>>();
  for (const p of people) {
    for (const m of p.memberships) {
      const list = orgMembers.get(m.org) ?? [];
      list.push({ personId: p.id, membership: m });
      orgMembers.set(m.org, list);
    }
  }

  const res = findWeightedAthletePath({
    fromId: "start",
    toId: "end",
    peopleById,
    orgMap: graphOrgs,
    orgMembers,
    nowYear: 2026,
  });

  assert.equal(res.found, true);
  assert.deepEqual(res.personIds, ["start", "bridge", "end"]);
  assert.equal(res.hops.length, 2);
  assert.equal(res.hops[0].relation.kind, "teammate");
  assert.equal(res.hops[1].relation.kind, "teammate");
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
    totalAthleteCount: 2,
    defaultPathPeople: [null, null],
  });

  assert.equal(inflated.people[0].memberships[0].org, "chuo");
  assert.equal(inflated.people[0].memberships[1].ongoing, true);
  assert.deepEqual(pickDefaultPathPair(inflated.people), ["p1", "p2"]);
});
