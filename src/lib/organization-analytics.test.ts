import assert from "node:assert/strict";
import test from "node:test";
import {
  buildOrganizationEkidenTrends,
  buildOrganizationHeroKpis,
  buildPersonPbSummary,
  classifyLegAward,
  formatMillisAsAverageMark,
  pickPrimaryPbDisplay,
  type AnalyticsMemberSnapshot,
  type AnalyticsTeamResult,
} from "./organization-analytics";

function makeMember(
  id: string,
  opts: {
    isCurrent?: boolean;
    role?: "athlete" | "coach" | "staff";
    startDate?: string | null;
    endDate?: string | null;
    pb10kMs?: number;
    pb5kMs?: number;
    pbHalfMs?: number;
  } = {},
): AnalyticsMemberSnapshot {
  return {
    personId: id,
    role: opts.role ?? "athlete",
    isCurrent: opts.isCurrent ?? true,
    startDate: opts.startDate ? new Date(`${opts.startDate}T00:00:00Z`) : null,
    endDate: opts.endDate ? new Date(`${opts.endDate}T00:00:00Z`) : null,
    startYear: null,
    endYear: null,
    endState: opts.isCurrent === false ? "ended" : "ongoing",
    pbs: {
      m10000: opts.pb10kMs ? { mark: "28:00.00", markMillis: opts.pb10kMs } : null,
      m5000: opts.pb5kMs ? { mark: "13:50.00", markMillis: opts.pb5kMs } : null,
      half_marathon: opts.pbHalfMs ? { mark: "1:01:30", markMillis: opts.pbHalfMs } : null,
    },
  };
}

test("formatMillisAsAverageMark formats track and road marks cleanly", () => {
  assert.equal(formatMillisAsAverageMark(28 * 60 * 1000 + 24300, "m10000"), "28:24.3");
  assert.equal(formatMillisAsAverageMark(13 * 60 * 1000 + 5800, "m5000"), "13:05.8");
  assert.equal(formatMillisAsAverageMark(61 * 60 * 1000 + 42000, "half_marathon"), "1:01:42");
});

test("classifyLegAward excludes OP/reference results and detects leg winners & records", () => {
  assert.deepEqual(
    classifyLegAward({ leg: 5, rank: 1, notes: "区間賞 / 区間新", isStarter: true }),
    { isLegWinner: true, isLegRecord: true },
  );
  assert.deepEqual(
    classifyLegAward({ leg: 2, rank: 1, notes: null, isStarter: true }),
    { isLegWinner: true, isLegRecord: false },
  );
  assert.deepEqual(
    classifyLegAward({ leg: 2, rank: 1, notes: "OP", isStarter: true }),
    { isLegWinner: false, isLegRecord: false },
  );
  assert.deepEqual(
    classifyLegAward({ leg: null, rank: 1, notes: null, isStarter: true }),
    { isLegWinner: false, isLegRecord: false },
  );
});

test("buildPersonPbSummary picks fastest mark per discipline and pickPrimaryPbDisplay adapts by org type", () => {
  const summary = buildPersonPbSummary([
    { discipline: "m5000", mark: "14:02.00", markMillis: 842000 },
    { discipline: "m5000", mark: "13:51.20", markMillis: 831200 },
    { discipline: "m10000", mark: "28:10.50", markMillis: 1690500 },
  ]);
  assert.equal(summary.m5000?.mark, "13:51.20");
  assert.equal(pickPrimaryPbDisplay(summary, "high_school")?.fullText, "5000m 13:51.20");
  assert.equal(pickPrimaryPbDisplay(summary, "university")?.fullText, "10000m 28:10.50");
});

test("buildOrganizationHeroKpis computes university Top-N 10000m average and senior graduation impact", () => {
  const now = new Date("2026-12-29T00:00:00Z");
  const members: AnalyticsMemberSnapshot[] = [
    makeMember("p1", { startDate: "2023-04-01", endDate: "2027-03-31", pb10kMs: 1670000 }), // senior sub-28
    makeMember("p2", { startDate: "2023-04-01", endDate: "2027-03-31", pb10kMs: 1690000 }), // senior sub-29
    makeMember("p3", { startDate: "2024-04-01", endDate: "2028-03-31", pb10kMs: 1700000 }),
    makeMember("p4", { startDate: "2025-04-01", endDate: "2029-03-31", pb10kMs: 1710000 }),
    makeMember("p5", { startDate: "2026-04-01", endDate: "2030-03-31", pb10kMs: 1730000 }),
    makeMember("ob1", { isCurrent: false, pb10kMs: 1640000 }), // former should be excluded from active avg
  ];

  const ekidenResults: AnalyticsTeamResult[] = [
    {
      id: "r1",
      competitionEditionId: "ed1",
      competitionSlug: "hakone-ekiden",
      competitionName: "箱根駅伝",
      editionYear: 2026,
      editionNumber: 102,
      finalRank: 1,
      finalMark: "10:37:34",
      notes: null,
      squadLabel: "",
    },
    {
      id: "r2",
      competitionEditionId: "ed2",
      competitionSlug: "hakone-ekiden",
      competitionName: "箱根駅伝",
      editionYear: 2025,
      editionNumber: 101,
      finalRank: 1,
      finalMark: "10:41:19",
      notes: null,
      squadLabel: "",
    },
  ];

  const kpis = buildOrganizationHeroKpis({
    organizationType: "university",
    locale: "ja",
    members,
    ekidenResults,
    legAwardCount: 12,
    legRecordCount: 3,
    downstreamTotalCount: 20,
    downstreamActiveCount: 8,
    now,
  });

  assert.equal(kpis.length, 4);
  assert.equal(kpis[0].key, "power-10k");
  assert.equal(kpis[0].value, "28:20.0");
  assert.match(kpis[0].sublabel ?? "", /27分台 1人/);
  assert.equal(kpis[1].value, "5人");
  assert.match(kpis[1].sublabel ?? "", /卒業学年 2人 · 上位5名中 2人/);
  assert.equal(kpis[2].value, "優勝 2回");
  assert.equal(kpis[3].value, "12回");
  assert.match(kpis[3].sublabel ?? "", /区間新 3回/);
});

test("buildOrganizationHeroKpis handles prefecture_representative without memberships", () => {
  const kpis = buildOrganizationHeroKpis({
    organizationType: "prefecture_representative",
    locale: "zh",
    members: [],
    ekidenResults: [
      {
        id: "r1",
        competitionEditionId: "e1",
        competitionSlug: "national-prefectural-ekiden-men",
        competitionName: "全国都道府县对抗男子驿传",
        editionYear: 2026,
        editionNumber: 31,
        finalRank: 1,
        finalMark: "2:17:00",
        notes: null,
        squadLabel: "",
      },
    ],
    legAwardCount: 14,
    legRecordCount: 2,
    downstreamTotalCount: 0,
    downstreamActiveCount: 0,
    prefectureStarterCount: 45,
  });

  assert.equal(kpis[0].value, "45人");
  assert.equal(kpis[1].value, "1届");
  assert.equal(kpis[2].value, "夺冠 1次");
  assert.equal(kpis[3].value, "14次");
});

test("buildOrganizationEkidenTrends prioritizes major ekidens, deduplicates A/B squads, and requires >= 3 editions", () => {
  const results: AnalyticsTeamResult[] = [
    // Hakone: 3 years
    { id: "h1", competitionEditionId: "h1", competitionSlug: "hakone-ekiden", competitionName: "箱根駅伝", editionYear: 2024, editionNumber: 100, finalRank: 1, finalMark: "10:41:25", notes: null, squadLabel: "" },
    { id: "h2", competitionEditionId: "h2", competitionSlug: "hakone-ekiden", competitionName: "箱根駅伝", editionYear: 2025, editionNumber: 101, finalRank: 1, finalMark: "10:41:19", notes: null, squadLabel: "" },
    { id: "h3", competitionEditionId: "h3", competitionSlug: "hakone-ekiden", competitionName: "箱根駅伝", editionYear: 2026, editionNumber: 102, finalRank: 1, finalMark: "10:37:34", notes: null, squadLabel: "" },
    // Izumo: only 2 years -> excluded
    { id: "i1", competitionEditionId: "i1", competitionSlug: "izumo-ekiden", competitionName: "出雲駅伝", editionYear: 2025, editionNumber: 37, finalRank: 6, finalMark: null, notes: null, squadLabel: "" },
    { id: "i2", competitionEditionId: "i2", competitionSlug: "izumo-ekiden", competitionName: "出雲駅伝", editionYear: 2026, editionNumber: 38, finalRank: 11, finalMark: null, notes: null, squadLabel: "" },
    // Okukuma: 3 years with A/B squad in 2026 -> should pick best rank (3, not 5)
    { id: "o1", competitionEditionId: "o1", competitionSlug: "okukuma-ekiden-college", competitionName: "奥球磨駅伝", editionYear: 2024, editionNumber: 3, finalRank: 2, finalMark: null, notes: null, squadLabel: "A" },
    { id: "o2", competitionEditionId: "o2", competitionSlug: "okukuma-ekiden-college", competitionName: "奥球磨駅伝", editionYear: 2025, editionNumber: 4, finalRank: 2, finalMark: null, notes: null, squadLabel: "A" },
    { id: "o3a", competitionEditionId: "o3", competitionSlug: "okukuma-ekiden-college", competitionName: "奥球磨駅伝", editionYear: 2026, editionNumber: 5, finalRank: 5, finalMark: null, notes: null, squadLabel: "B" },
    { id: "o3b", competitionEditionId: "o3", competitionSlug: "okukuma-ekiden-college", competitionName: "奥球磨駅伝", editionYear: 2026, editionNumber: 5, finalRank: 3, finalMark: null, notes: null, squadLabel: "A" },
  ];

  const trend = buildOrganizationEkidenTrends(results);
  assert.ok(trend);
  assert.deepEqual(trend.series.map((s) => s.slug), ["hakone-ekiden", "okukuma-ekiden-college"]);
  assert.equal(trend.series[0].seedLineRank, 10);
  assert.equal(trend.series[1].points.find((p) => p.year === 2026)?.rank, 3);
});

test("buildOrganizationEkidenTrends fills absent intermediate years continuously", () => {
  const results: AnalyticsTeamResult[] = [
    { id: "h1", competitionEditionId: "h1", competitionSlug: "hakone-ekiden", competitionName: "箱根駅伝", editionYear: 2016, editionNumber: 92, finalRank: 17, finalMark: null, notes: null, squadLabel: "" },
    { id: "h2", competitionEditionId: "h2", competitionSlug: "hakone-ekiden", competitionName: "箱根駅伝", editionYear: 2018, editionNumber: 94, finalRank: 17, finalMark: null, notes: null, squadLabel: "" },
    { id: "h3", competitionEditionId: "h3", competitionSlug: "hakone-ekiden", competitionName: "箱根駅伝", editionYear: 2020, editionNumber: 96, finalRank: 5, finalMark: null, notes: null, squadLabel: "" },
  ];

  const trend = buildOrganizationEkidenTrends(results);
  assert.ok(trend);
  assert.deepEqual(trend.years, [2016, 2017, 2018, 2019, 2020]);
});
