import assert from "node:assert/strict";
import test from "node:test";
import {
  filterAndSortRelationNodes,
  summarizeRelationNodes,
  type RelationMatrixNode,
} from "./relation-matrix-helpers";

const sampleNodes: RelationMatrixNode[] = [
  {
    id: "p1",
    slug: "nakamura-kaito",
    name: "中村海斗",
    searchText: "中村海斗 nakamura kaito",
    matchupCount: 9,
    rawScore: 80,
    sameHometown: false,
    origins: { highSchool: false, university: true, corporateTeam: false },
    overlapYears: { university: 3 },
    hasHeadToHeadDetail: true,
    latestMatchAt: "2026-01-03T00:00:00Z",
    latestCompetitionName: "第102回箱根駅伝",
  },
  {
    id: "p2",
    slug: "shigeyama-hironori",
    name: "重山弘徳",
    searchText: "重山弘徳 shigeyama hironori",
    matchupCount: 6,
    rawScore: 55,
    sameHometown: true,
    origins: { highSchool: false, university: false, corporateTeam: false },
    overlapYears: {},
    hasHeadToHeadDetail: true,
    latestMatchAt: "2026-11-01T00:00:00Z",
    latestCompetitionName: "第58回全日本大学駅伝",
  },
  {
    id: "p3",
    slug: "orita-sota",
    name: "折田壮太",
    searchText: "折田壮太 orita sota",
    matchupCount: 3,
    rawScore: 60,
    sameHometown: false,
    origins: { highSchool: true, university: false, corporateTeam: false },
    overlapYears: { highSchool: 2 },
    hasHeadToHeadDetail: false,
    latestMatchAt: "2024-12-22T00:00:00Z",
    latestCompetitionName: "全国高校駅伝",
  },
];

test("summarizeRelationNodes computes real total, shared, rival count, and top rival", () => {
  const summary = summarizeRelationNodes(sampleNodes);
  assert.equal(summary.totalCount, 3);
  assert.equal(summary.sharedCount, 2);
  assert.equal(summary.rivalCount, 2);
  assert.equal(summary.topRival?.slug, "nakamura-kaito");
});

test("filterAndSortRelationNodes filters by category and search query", () => {
  assert.deepEqual(
    filterAndSortRelationNodes(sampleNodes, { query: "", filter: "rivals", sort: "relevance" }).map((n) => n.id),
    ["p1", "p2"],
  );
  assert.deepEqual(
    filterAndSortRelationNodes(sampleNodes, { query: "", filter: "highSchool", sort: "relevance" }).map((n) => n.id),
    ["p3"],
  );
  assert.deepEqual(
    filterAndSortRelationNodes(sampleNodes, { query: "", filter: "hometown", sort: "relevance" }).map((n) => n.id),
    ["p2"],
  );
  assert.deepEqual(
    filterAndSortRelationNodes(sampleNodes, { query: "nakamura", filter: "all", sort: "relevance" }).map((n) => n.id),
    ["p1"],
  );
});

test("filterAndSortRelationNodes sorts by matchups, recent, and overlap years", () => {
  assert.deepEqual(
    filterAndSortRelationNodes(sampleNodes, { query: "", filter: "all", sort: "matchups" }).map((n) => n.id),
    ["p1", "p2", "p3"],
  );
  assert.deepEqual(
    filterAndSortRelationNodes(sampleNodes, { query: "", filter: "all", sort: "recent" }).map((n) => n.id),
    ["p2", "p1", "p3"],
  );
  assert.deepEqual(
    filterAndSortRelationNodes(sampleNodes, { query: "", filter: "all", sort: "overlap" }).map((n) => n.id),
    ["p1", "p3", "p2"],
  );
});
