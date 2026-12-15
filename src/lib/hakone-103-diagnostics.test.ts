import assert from "node:assert/strict";
import test from "node:test";
import {
  buildHakone103Comparison,
  formatDeltaSeconds,
  formatMillisToMark,
  parseMarkToMillis,
} from "./hakone-103-diagnostics";
import type { Hakone103TeamEntry } from "./seo-hubs";

test("parseMarkToMillis and formatMillisToMark round-trip cleanly", () => {
  assert.equal(parseMarkToMillis("27:55.93"), 1675930);
  assert.equal(parseMarkToMillis("1:01:23"), 3683000);
  assert.equal(parseMarkToMillis(null), null);
  assert.equal(formatMillisToMark(1675930, "m10000"), "27:55.93");
  assert.equal(formatMillisToMark(3683000, "half"), "1:01:23");
  assert.equal(formatDeltaSeconds(12400), "+12.4s");
  assert.equal(formatDeltaSeconds(75000), "+1:15");
});

test("buildHakone103Comparison computes objective team stats, leaders, and grade rankings", () => {
  const makeRunner = (idx: number, teamSlug: string, teamNameJa: string, grade: number, pb10000: string, pbHalf: string) => ({
    personId: `id-${idx}`,
    slug: `runner-${idx}`,
    nameJa: `選手${idx}`,
    nameZh: null,
    nameEn: null,
    displayNameKana: null,
    grade,
    isCaptain: idx === 1,
    teamSlug,
    teamNameJa,
    teamNameZh: null,
    teamNameEn: null,
    realUniversity: null,
    highSchool: null,
    pb5000: "13:50.00",
    pb10000,
    pbHalf,
  });

  const teams: Hakone103TeamEntry[] = [
    {
      slug: "team-fast",
      nameJa: "強豪大学",
      nameZh: null,
      nameEn: null,
      type: "university",
      orderIndex: 1,
      runners: [
        makeRunner(1, "team-fast", "強豪大学", 4, "27:40.00", "1:01:10"),
        makeRunner(2, "team-fast", "強豪大学", 3, "28:10.00", "1:01:50"),
        makeRunner(3, "team-fast", "強豪大学", 1, "28:30.00", "1:02:30"),
      ],
    },
    {
      slug: "team-young",
      nameJa: "若手大学",
      nameZh: null,
      nameEn: null,
      type: "university",
      orderIndex: 2,
      runners: [
        makeRunner(4, "team-young", "若手大学", 2, "28:50.00", "1:02:40"),
        makeRunner(5, "team-young", "若手大学", 1, "29:10.00", "1:03:20"),
      ],
    },
  ];

  const summary = buildHakone103Comparison(teams, {
    "team-fast": { izumoRank: 1, allJapanRank: 1, lastHakoneRank: 4 },
  });

  assert.equal(summary.teams.length, 2);
  assert.equal(summary.leaders.fastest10k?.slug, "team-fast");
  assert.equal(summary.leaders.mostSub29?.slug, "team-fast");
  assert.equal(summary.leaders.mostUnderclass?.slug, "team-young");
  assert.equal(summary.teams[0].seasonRecord.izumoRank, 1);
  assert.equal(summary.teams[0].sub28Count, 1);
  assert.equal(summary.teams[0].sub29Count, 3);
  assert.equal(summary.gradeGroups.find((g) => g.grade === 4)?.top10000[0]?.personSlug, "runner-1");
});
