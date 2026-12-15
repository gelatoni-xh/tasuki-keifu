import assert from "node:assert/strict";
import test from "node:test";
import {
  buildNewYear71Comparison,
  inferNewYear71Region,
  type NewYear71TeamEntry,
} from "./new-year-71-diagnostics";

test("inferNewYear71Region maps all 6 official regions accurately", () => {
  assert.equal(inferNewYear71Region("GMOインターネットグループ"), "east");
  assert.equal(inferNewYear71Region("トヨタ自動車"), "chubu");
  assert.equal(inferNewYear71Region("YKK"), "hokuriku");
  assert.equal(inferNewYear71Region("SGホールディングス"), "kansai");
  assert.equal(inferNewYear71Region("中国電力"), "chugoku");
  assert.equal(inferNewYear71Region("旭化成"), "kyushu");
});

test("buildNewYear71Comparison computes Top-7 averages, sub-28 counts, and rookie leaders", () => {
  const makeRunner = (idx: number, teamSlug: string, teamNameJa: string, isRookie: boolean, pb10000: string, pbHalf: string) => ({
    personId: `id-${idx}`,
    slug: `runner-${idx}`,
    nameJa: `選手${idx}`,
    nameZh: null,
    nameEn: null,
    displayNameKana: null,
    isRookie,
    isCaptain: idx === 1,
    teamSlug,
    teamNameJa,
    teamNameZh: null,
    teamNameEn: null,
    university: null,
    highSchool: null,
    pb5000: "13:30.00",
    pb10000,
    pbHalf,
  });

  const teams: NewYear71TeamEntry[] = [
    {
      slug: "toyota-motor",
      nameJa: "トヨタ自動車",
      nameZh: null,
      nameEn: null,
      type: "corporate_team",
      region: "chubu",
      lastYearRank: 2,
      runners: [
        makeRunner(1, "toyota-motor", "トヨタ自動車", false, "27:20.00", "1:00:30"),
        makeRunner(2, "toyota-motor", "トヨタ自動車", true, "27:45.00", "1:01:00"),
      ],
    },
    {
      slug: "gmo-internet",
      nameJa: "GMOインターネットグループ",
      nameZh: null,
      nameEn: null,
      type: "corporate_team",
      region: "east",
      lastYearRank: 1,
      runners: [
        makeRunner(3, "gmo-internet", "GMOインターネットグループ", true, "27:55.00", "1:01:10"),
        makeRunner(4, "gmo-internet", "GMOインターネットグループ", true, "28:20.00", "1:01:40"),
      ],
    },
  ];

  const summary = buildNewYear71Comparison(teams);
  assert.equal(summary.teams.length, 2);
  assert.equal(summary.leaders.fastest10k?.slug, "toyota-motor");
  assert.equal(summary.leaders.mostSub28?.slug, "toyota-motor");
  assert.equal(summary.leaders.mostRookies?.slug, "gmo-internet");
  assert.equal(summary.teams[0].metrics.m10000.rank, 1);
  assert.equal(summary.teams[1].rookieCount, 2);
});
