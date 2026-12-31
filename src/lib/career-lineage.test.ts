import assert from "node:assert/strict";
import test from "node:test";
import {
  areStepsStrictlyOverlapping,
  buildCareerLineageLayout,
  type LineageStepInput,
} from "./career-lineage";

function makeStep(overrides: {
  id: string;
  nameJa: string;
  type: LineageStepInput["organization"]["type"];
  startYear?: number | null;
  endYear?: number | null;
  startDate?: Date | null;
  endDate?: Date | null;
  endState?: string | null;
  isCurrent?: boolean;
  role?: LineageStepInput["role"];
}): LineageStepInput {
  return {
    id: overrides.id,
    organization: {
      slug: overrides.id,
      nameJa: overrides.nameJa,
      type: overrides.type,
    },
    periodLabel: `${overrides.startYear ?? "?"} - ${overrides.endYear ?? (overrides.isCurrent ? "現在" : "?")}`,
    startYear: overrides.startYear ?? null,
    endYear: overrides.endYear ?? null,
    startDate: overrides.startDate ?? null,
    endDate: overrides.endDate ?? null,
    endState: overrides.endState ?? null,
    isCurrent: overrides.isCurrent ?? false,
    role: overrides.role ?? "athlete",
  };
}

test("adjacent school and corporate years (e.g. 2007-2010 -> 2010-2014) stay strictly linear", () => {
  const steps = [
    makeStep({ id: "hs", nameJa: "佐久長聖高校", type: "high_school", startYear: 2007, endYear: 2010, endState: "ended" }),
    makeStep({ id: "uni", nameJa: "早稲田大学", type: "university", startYear: 2010, endYear: 2014, endState: "ended" }),
    makeStep({ id: "nissin", nameJa: "日清食品グループ", type: "corporate_team", startYear: 2014, endYear: 2015, endState: "ended" }),
  ];

  const layout = buildCareerLineageLayout(steps);
  assert.deepEqual(layout.spine.map((s) => s.id), ["hs", "uni", "nissin"]);
  assert.equal(layout.attachments.length, 0);
  assert.equal(layout.laneCount, 0);
});

test("Suguru Osako case: GMO (2022-2024) attaches cleanly underneath Nike (2015-2025) while LI-NING (2025-present) stays sequential", () => {
  const steps = [
    makeStep({ id: "hs", nameJa: "佐久長聖高校", type: "high_school", startYear: 2007, endYear: 2010, endState: "ended" }),
    makeStep({ id: "uni", nameJa: "早稲田大学", type: "university", startYear: 2010, endYear: 2014, endState: "ended" }),
    makeStep({ id: "nissin", nameJa: "日清食品グループ", type: "corporate_team", startYear: 2014, endYear: 2015, endState: "ended" }),
    makeStep({ id: "nike", nameJa: "Nike", type: "corporate_team", startYear: 2015, endYear: 2025, endState: "ended" }),
    makeStep({ id: "gmo", nameJa: "GMOインターネットグループ", type: "corporate_team", startYear: 2022, endYear: 2024, endState: "ended" }),
    makeStep({ id: "lining", nameJa: "LI-NING", type: "corporate_team", startYear: 2025, endState: "ongoing", isCurrent: true }),
  ];

  const layout = buildCareerLineageLayout(steps);
  assert.deepEqual(layout.spine.map((s) => s.id), ["hs", "uni", "nissin", "nike", "lining"]);
  assert.equal(layout.attachments.length, 1);
  assert.equal(layout.laneCount, 1);

  const gmo = layout.attachments[0];
  assert.equal(gmo.step.id, "gmo");
  assert.equal(gmo.startSpineIndex, 3);
  assert.equal(gmo.endSpineIndex, 3);
  assert.equal(gmo.connectorColStart, 7);
  assert.equal(gmo.connectorColEnd, 8);
  assert.equal(gmo.gridColStart, 7);
  assert.equal(gmo.gridColEnd, 10);
});

test("mixed precision boundary (exact endDate in 2025 vs year-only startYear 2025) does not falsely mark as parallel", () => {
  const nike = makeStep({
    id: "nike",
    nameJa: "Nike",
    type: "corporate_team",
    startDate: new Date("2015-03-01T00:00:00Z"),
    endDate: new Date("2025-10-31T00:00:00Z"),
    startYear: 2015,
    endYear: 2025,
    endState: "ended",
  });
  const lining = makeStep({
    id: "lining",
    nameJa: "LI-NING",
    type: "corporate_team",
    startYear: 2025,
    endState: "ongoing",
    isCurrent: true,
  });

  assert.equal(areStepsStrictlyOverlapping(nike, lining), false);
});

test("parallel membership spanning two spine stages covers both spine columns", () => {
  const steps = [
    makeStep({ id: "uni", nameJa: "早稲田大学", type: "university", startYear: 2016, endYear: 2020, endState: "ended" }),
    makeStep({ id: "club", nameJa: "Pro Club", type: "club", startYear: 2018, endYear: 2023, endState: "ended" }),
    makeStep({ id: "corp", nameJa: "富士通", type: "corporate_team", startYear: 2020, endYear: 2024, endState: "ended" }),
  ];

  const layout = buildCareerLineageLayout(steps);
  assert.deepEqual(layout.spine.map((s) => s.id), ["uni", "corp"]);
  assert.equal(layout.attachments.length, 1);

  const club = layout.attachments[0];
  assert.equal(club.step.id, "club");
  assert.equal(club.startSpineIndex, 0);
  assert.equal(club.endSpineIndex, 1);
  assert.equal(club.gridColStart, 1);
  assert.equal(club.gridColEnd, 4);
});

test("same start year puts longer-spanning membership on the spine and shorter one underneath", () => {
  const steps = [
    makeStep({ id: "short", nameJa: "GMO", type: "corporate_team", startYear: 2020, endYear: 2022, endState: "ended" }),
    makeStep({ id: "long", nameJa: "Nike", type: "corporate_team", startYear: 2020, endYear: 2025, endState: "ended" }),
  ];

  const layout = buildCareerLineageLayout(steps);
  assert.deepEqual(layout.spine.map((s) => s.id), ["long"]);
  assert.deepEqual(layout.attachments.map((a) => a.step.id), ["short"]);
});

test("attachment on the final column of a 4+ stage spine expands left instead of overflowing the grid", () => {
  const steps = [
    makeStep({ id: "hs", nameJa: "高校", type: "high_school", startYear: 2012, endYear: 2015, endState: "ended" }),
    makeStep({ id: "uni", nameJa: "大学", type: "university", startYear: 2015, endYear: 2019, endState: "ended" }),
    makeStep({ id: "corp1", nameJa: "実業団A", type: "corporate_team", startYear: 2019, endYear: 2021, endState: "ended" }),
    makeStep({ id: "corp2", nameJa: "実業団B", type: "corporate_team", startYear: 2021, endState: "ongoing", isCurrent: true }),
    makeStep({ id: "club", nameJa: "並行クラブ", type: "club", startYear: 2023, endState: "ongoing" }),
  ];

  const layout = buildCareerLineageLayout(steps);
  assert.equal(layout.spine.length, 4);
  assert.equal(layout.attachments.length, 1);

  const club = layout.attachments[0];
  assert.equal(club.connectorColStart, 7);
  assert.equal(club.connectorColEnd, 8);
  assert.equal(club.gridColStart, 5);
  assert.equal(club.gridColEnd, 8);
});

test("two attachments under the same spine stage stack into two non-colliding lanes", () => {
  const steps = [
    makeStep({ id: "hs", nameJa: "高校", type: "high_school", startYear: 2010, endYear: 2013, endState: "ended" }),
    makeStep({ id: "main", nameJa: "Nike", type: "corporate_team", startYear: 2015, endYear: 2025, endState: "ended" }),
    makeStep({ id: "sub1", nameJa: "GMO", type: "corporate_team", startYear: 2020, endYear: 2022, endState: "ended" }),
    makeStep({ id: "sub2", nameJa: "Sugar Elite", type: "club", startYear: 2021, endYear: 2024, endState: "ended" }),
  ];

  const layout = buildCareerLineageLayout(steps);
  assert.deepEqual(layout.spine.map((s) => s.id), ["hs", "main"]);
  assert.equal(layout.laneCount, 2);
  assert.deepEqual(layout.attachments.map((a) => a.lane), [0, 1]);
});

test("undated memberships never trigger false parallel attachment", () => {
  const steps = [
    makeStep({ id: "jhs", nameJa: "中学校", type: "junior_high_school" }),
    makeStep({ id: "hs", nameJa: "高校", type: "high_school", startYear: 2018, endYear: 2021, endState: "ended" }),
    makeStep({ id: "uni", nameJa: "大学", type: "university", startYear: 2021, endYear: 2025, endState: "ended" }),
  ];

  const layout = buildCareerLineageLayout(steps);
  assert.deepEqual(layout.spine.map((s) => s.id), ["jhs", "hs", "uni"]);
  assert.equal(layout.attachments.length, 0);
});

test("ended affiliations with unknown startYear (? - 2022) sort before ongoing current affiliation (2022 - 現在)", () => {
  const steps = [
    makeStep({ id: "hs", nameJa: "北稜高校", type: "high_school", startYear: 2000, endYear: 2003, endState: "ended" }),
    makeStep({ id: "uni", nameJa: "京都産業大学", type: "university", startYear: 2003, endYear: 2007, endState: "ended" }),
    makeStep({ id: "arata", nameJa: "アラタプロジェクト", type: "corporate_team", startYear: 2016, endYear: 2017, endState: "ended" }),
    makeStep({ id: "hiramatsu", nameJa: "ひらまつ病院", type: "corporate_team", startYear: 2017, endYear: 2019, endState: "ended" }),
    makeStep({ id: "obrs", nameJa: "OBRS", type: "corporate_team", startYear: 2022, endState: "ongoing", isCurrent: true }),
    makeStep({ id: "tape", nameJa: "TAPE JAPAN", type: "corporate_team", endYear: 2022, endState: "ended" }),
    makeStep({ id: "ntn", nameJa: "NTN", type: "corporate_team", endYear: 2022, endState: "ended" }),
    makeStep({ id: "sgh", nameJa: "SGホールディングス", type: "corporate_team", endYear: 2022, endState: "ended" }),
  ];

  const layout = buildCareerLineageLayout(steps);
  assert.equal(layout.attachments.length, 0);
  const ids = layout.spine.map((s) => s.id);
  assert.deepEqual(ids.slice(0, 4), ["hs", "uni", "arata", "hiramatsu"]);
  assert.equal(ids[ids.length - 1], "obrs");
  assert.deepEqual(new Set(ids.slice(4, 7)), new Set(["tape", "ntn", "sgh"]));
});
