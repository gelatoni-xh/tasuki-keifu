import assert from "node:assert/strict";
import test from "node:test";
import {
  buildHeadToHeadMatches,
  buildHeadToHeadSummary,
  buildPersonalBestComparisons,
  compareHeadToHeadResults,
  formatHeadToHeadMarkDiff,
  isDidNotStartResult,
  parseMarkToMillis,
  resolveMatchStage,
  type HeadToHeadLeftResultRow,
} from "./head-to-head-helpers";

function makeLeftRow(overrides: {
  id: string;
  raceId: string;
  raceSlug: string;
  raceName: string;
  discipline?: "ekiden_leg" | "m5000" | "m10000" | "m1500" | "half_marathon";
  leg?: number | null;
  rank?: number | null;
  mark?: string | null;
  markMillis?: number | null;
  notes?: string | null;
  isStarter?: boolean;
  orgType?: "high_school" | "university" | "corporate_team";
  startsAt?: string;
  editionName?: string;
  competitionType?: "university_ekiden" | "corporate_ekiden" | "high_school_ekiden" | "track_meet" | "road_race";
}): HeadToHeadLeftResultRow {
  const startsAt = new Date(overrides.startsAt ?? "2027-01-02T00:00:00.000Z");
  return {
    id: overrides.id,
    personId: "left-1",
    raceId: overrides.raceId,
    isStarter: overrides.isStarter ?? true,
    rank: overrides.rank ?? null,
    mark: overrides.mark ?? null,
    markMillis: overrides.markMillis ?? null,
    notes: overrides.notes ?? null,
    organization: { type: overrides.orgType ?? "university" },
    race: {
      id: overrides.raceId,
      slug: overrides.raceSlug,
      name: overrides.raceName,
      leg: overrides.leg ?? null,
      startsAt,
      discipline: overrides.discipline ?? "ekiden_leg",
      competitionEditionId: "ed-1",
      competitionEdition: {
        slug: "hakone-102",
        isListed: true,
        officialName: overrides.editionName ?? "第103回 東京箱根間往復大学駅伝競走",
        shortName: null,
        editionNumber: 103,
        year: 2027,
        startsOn: startsAt,
        competition: {
          type: overrides.competitionType ?? "university_ekiden",
          nameJa: "箱根駅伝",
          nameKana: null,
          nameRoman: null,
          nameZh: null,
          nameEn: null,
        },
      },
    },
  };
}

test("buildHeadToHeadMatches excludes Hakone and New Year Ekiden hub entry races", () => {
  const matches = buildHeadToHeadMatches({
    leftPersonId: "left-1",
    rightPersonId: "right-1",
    leftResults: [
      makeLeftRow({
        id: "l-hakone-team",
        raceId: "r-hakone-team",
        raceSlug: "hakone-ekiden-103-team-entry",
        raceName: "チームエントリー (16名)",
        startsAt: "2026-12-10T00:00:00.000Z",
      }),
      makeLeftRow({
        id: "l-hakone-leg-entry",
        raceId: "r-hakone-leg-entry",
        raceSlug: "hakone-ekiden-103-leg-entry",
        raceName: "区間エントリー・補欠",
        rank: 1,
        startsAt: "2027-01-02T00:00:00.000Z",
      }),
      makeLeftRow({
        id: "l-ny-team",
        raceId: "r-ny-team",
        raceSlug: "new-year-ekiden-71-team-entry",
        raceName: "チームエントリー",
        editionName: "第71回全日本実業団対抗駅伝競走大会",
        competitionType: "corporate_ekiden",
        startsAt: "2026-12-15T00:00:00.000Z",
      }),
      makeLeftRow({
        id: "l-ny-leg-entry",
        raceId: "r-ny-leg-entry",
        raceSlug: "new-year-ekiden-71-leg-entry-4",
        raceName: "区間エントリー 4区",
        rank: 4,
        editionName: "第71回全日本実業団対抗駅伝競走大会",
        competitionType: "corporate_ekiden",
        startsAt: "2027-01-01T00:00:00.000Z",
      }),
      makeLeftRow({
        id: "l-real-leg",
        raceId: "r-real-leg",
        raceSlug: "hakone-ekiden-102-leg-1",
        raceName: "1区",
        leg: 1,
        rank: 3,
        mark: "1:01:20",
        markMillis: 3680000,
        startsAt: "2026-01-02T00:00:00.000Z",
      }),
    ],
    rightResults: [
      {
        id: "r-hakone-team-res",
        personId: "right-1",
        raceId: "r-hakone-team",
        rank: null,
        mark: null,
        markMillis: null,
        notes: null,
      },
      {
        id: "r-hakone-leg-entry-res",
        personId: "right-1",
        raceId: "r-hakone-leg-entry",
        rank: 1,
        mark: null,
        markMillis: null,
        notes: null,
      },
      {
        id: "r-ny-team-res",
        personId: "right-1",
        raceId: "r-ny-team",
        rank: null,
        mark: null,
        markMillis: null,
        notes: null,
      },
      {
        id: "r-ny-leg-entry-res",
        personId: "right-1",
        raceId: "r-ny-leg-entry",
        rank: 4,
        mark: null,
        markMillis: null,
        notes: null,
      },
      {
        id: "r-real-leg-res",
        personId: "right-1",
        raceId: "r-real-leg",
        rank: 5,
        mark: "1:01:45",
        markMillis: 3705000,
        notes: null,
      },
    ],
  });

  assert.equal(matches.length, 1);
  assert.equal(matches[0]?.raceId, "r-real-leg");
  assert.equal(matches[0]?.comparison.status, "left_ahead");
  assert.equal(matches[0]?.comparison.rankDiff, -2);
  assert.equal(matches[0]?.comparison.markDiffMillis, -25000);
});

test("parseMarkToMillis and formatHeadToHeadMarkDiff handle athletics time strings", () => {
  assert.equal(parseMarkToMillis("1:09:46"), 4186000);
  assert.equal(parseMarkToMillis("13:45.34"), 825340);
  assert.equal(parseMarkToMillis("27:05.92"), 1625920);
  assert.equal(parseMarkToMillis("DNS"), null);
  assert.equal(parseMarkToMillis("DNF"), null);

  assert.equal(formatHeadToHeadMarkDiff(670), "0.67s");
  assert.equal(formatHeadToHeadMarkDiff(-18000), "18s");
  assert.equal(formatHeadToHeadMarkDiff(78000), "1:18");
  assert.equal(formatHeadToHeadMarkDiff(78450), "1:18.45");
  assert.equal(formatHeadToHeadMarkDiff(null), null);
});

test("compareHeadToHeadResults computes both rankDiff and markDiffMillis with mark fallback", () => {
  const result = compareHeadToHeadResults({
    leftRank: 3,
    rightRank: 2,
    leftMarkMillis: null,
    rightMarkMillis: null,
    leftMark: "1:09:46",
    rightMark: "1:09:28",
  });

  assert.equal(result.status, "right_ahead");
  assert.equal(result.rankDiff, 1);
  assert.equal(result.markDiffMillis, 18000);
});

test("isDidNotStartResult distinguishes DNS from DNF and finished results", () => {
  assert.equal(isDidNotStartResult({ rank: null, mark: "DNS", notes: "DNS", isStarter: false }), true);
  assert.equal(isDidNotStartResult({ rank: null, mark: null, notes: "欠場", isStarter: true }), true);
  assert.equal(isDidNotStartResult({ rank: null, mark: "DNF", notes: "DNF", isStarter: false }), false);
  assert.equal(isDidNotStartResult({ rank: 8, mark: "28:05.22", notes: null, isStarter: false }), false);
});

test("buildHeadToHeadSummary isolates DNS matches and computes recentForm and breakdowns", () => {
  const matches = buildHeadToHeadMatches({
    leftPersonId: "left-1",
    rightPersonId: "right-1",
    leftResults: [
      makeLeftRow({
        id: "l1",
        raceId: "r1",
        raceSlug: "race-1",
        raceName: "男子10000m 7組",
        discipline: "m10000",
        competitionType: "track_meet",
        orgType: "corporate_team",
        rank: 13,
        mark: "27:31.90",
        markMillis: 1651900,
        startsAt: "2025-11-22T00:00:00.000Z",
      }),
      makeLeftRow({
        id: "l2",
        raceId: "r2",
        raceSlug: "race-2",
        raceName: "男子5000m 予選",
        discipline: "m5000",
        competitionType: "track_meet",
        orgType: "corporate_team",
        rank: 4,
        mark: "13:25.30",
        markMillis: 805300,
        startsAt: "2025-07-04T00:00:00.000Z",
      }),
      makeLeftRow({
        id: "l3",
        raceId: "r3",
        raceSlug: "race-3",
        raceName: "2区",
        discipline: "ekiden_leg",
        leg: 2,
        competitionType: "university_ekiden",
        orgType: "university",
        rank: 3,
        mark: "1:06:34",
        markMillis: 3994000,
        startsAt: "2023-01-02T00:00:00.000Z",
      }),
      makeLeftRow({
        id: "l4",
        raceId: "r4",
        raceSlug: "race-4",
        raceName: "男子10000m 7組",
        discipline: "m10000",
        competitionType: "track_meet",
        orgType: "university",
        rank: null,
        mark: "DNS",
        notes: "DNS",
        isStarter: false,
        startsAt: "2022-11-26T00:00:00.000Z",
      }),
    ],
    rightResults: [
      {
        id: "r1-res",
        personId: "right-1",
        raceId: "r1",
        rank: 6,
        mark: "27:05.92",
        markMillis: 1625920,
        notes: null,
        organization: { type: "corporate_team" },
      },
      {
        id: "r2-res",
        personId: "right-1",
        raceId: "r2",
        rank: 8,
        mark: "13:33.10",
        markMillis: 813100,
        notes: null,
        organization: { type: "corporate_team" },
      },
      {
        id: "r3-res",
        personId: "right-1",
        raceId: "r3",
        rank: 1,
        mark: "1:06:22",
        markMillis: 3982000,
        notes: "区間賞",
        organization: { type: "university" },
      },
      {
        id: "r4-res",
        personId: "right-1",
        raceId: "r4",
        rank: null,
        mark: "DNS",
        markMillis: null,
        notes: "DNS",
        isStarter: false,
        organization: { type: "university" },
      },
    ],
  });

  const summary = buildHeadToHeadSummary(matches);

  assert.equal(summary.matchupCount, 4);
  assert.equal(summary.startedMatchupCount, 3);
  assert.equal(summary.dnsMatchupCount, 1);
  assert.equal(summary.leftAheadCount, 1);
  assert.equal(summary.rightAheadCount, 2);
  assert.equal(summary.ekidenStartedMatchupCount, 1);
  // recentForm is ordered oldest -> newest
  assert.deepEqual(
    summary.recentForm.map((item) => [item.raceId, item.status]),
    [
      ["r3", "right_ahead"],
      ["r2", "left_ahead"],
      ["r1", "right_ahead"],
    ],
  );
  assert.deepEqual(
    summary.breakdowns.byStage.map((row) => [row.key, row.leftAhead, row.rightAhead]),
    [
      ["university", 0, 1],
      ["corporate_team", 1, 1],
    ],
  );
});

test("buildPersonalBestComparisons deduplicates by discipline and orders comparable rows first", () => {
  const rows = buildPersonalBestComparisons(
    [
      { discipline: "m10000", mark: "27:35.05", markMillis: 1655050, achievedOn: new Date("2024-05-03") },
      { discipline: "m10000", mark: "27:09.80", markMillis: 1629800, achievedOn: new Date("2023-12-10") },
      { discipline: "m5000", mark: "13:27.04", markMillis: 807040, achievedOn: new Date("2024-04-13") },
      { discipline: "m3000sc", mark: "8:03.43", markMillis: 483430, achievedOn: new Date("2025-07-11") },
    ],
    [
      { discipline: "m10000", mark: "27:05.92", markMillis: 1625920, achievedOn: new Date("2025-11-22") },
      { discipline: "m5000", mark: "13:13.80", markMillis: 793800, achievedOn: new Date("2025-07-19") },
      { discipline: "half_marathon", mark: "1:00:11", markMillis: null, achievedOn: new Date("2024-02-04") },
    ],
  );

  assert.deepEqual(
    rows.map((row) => row.discipline),
    ["m5000", "m10000", "m3000sc", "half_marathon"],
  );
  assert.equal(rows[0]?.winner, "right");
  assert.equal(rows[0]?.diffMillis, 13240);
  assert.equal(rows[1]?.left?.mark, "27:09.80");
  assert.equal(rows[1]?.winner, "right");
  assert.equal(rows[1]?.diffMillis, 3880);
  assert.equal(rows[2]?.right, null);
  assert.equal(rows[2]?.winner, null);
  assert.equal(rows[3]?.left, null);
  assert.equal(rows[3]?.right?.markMillis, 3611000);
});

test("resolveMatchStage handles ekiden types and cross-stage open track meets", () => {
  assert.equal(
    resolveMatchStage({ competitionType: "university_ekiden", leftOrgType: "university", rightOrgType: "university" }),
    "university",
  );
  assert.equal(
    resolveMatchStage({ competitionType: "track_meet", leftOrgType: "university", rightOrgType: "corporate_team" }),
    "corporate_team",
  );
  assert.equal(
    resolveMatchStage({ competitionType: "track_meet", leftOrgType: null, rightOrgType: "high_school" }),
    "high_school",
  );
});
