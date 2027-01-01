import assert from "node:assert/strict";
import test from "node:test";
import { locales } from "@/lib/i18n";
import {
  buildHubMeta,
  computeStandingRankDelta,
  determineHubLivePhase,
  formatGapFromLeader,
  parseTimeMarkToMillis,
  reconcileLegLineup,
  type EkidenLineupRunner,
  type HubLocalizedOrg,
} from "./hub-live-status";

test("determineHubLivePhase is strictly data-driven", () => {
  assert.equal(
    determineHubLivePhase({ totalLegs: 10, completedLegs: [], hasFinalChampion: false }),
    "pre",
  );
  assert.equal(
    determineHubLivePhase({ totalLegs: 10, completedLegs: [1], hasFinalChampion: false }),
    "live",
  );
  assert.equal(
    determineHubLivePhase({ totalLegs: 10, completedLegs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], hasFinalChampion: false }),
    "live",
  );
  assert.equal(
    determineHubLivePhase({ totalLegs: 10, completedLegs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], hasFinalChampion: true }),
    "final",
  );
  assert.equal(
    determineHubLivePhase({ totalLegs: 7, completedLegs: [1, 2, 3, 4, 5, 6, 7], hasFinalChampion: true }),
    "final",
  );
});

test("buildHubMeta stays pre-race with 0 results and switches all 5 locales once 1 leg result exists", () => {
  for (const slug of ["hakone-2027", "new-year-ekiden-2027"] as const) {
    for (const locale of locales) {
      const preMeta = buildHubMeta(slug, locale, {
        phase: "pre",
        hasLiveResults: false,
        hasLegEntry: false,
        latestLeg: null,
        hasOuroComplete: false,
        standings: [],
      });
      const preWithLineup = buildHubMeta(slug, locale, {
        phase: "pre",
        hasLiveResults: false,
        hasLegEntry: true,
        latestLeg: null,
        hasOuroComplete: false,
        standings: [],
      });
      const liveMeta = buildHubMeta(slug, locale, {
        phase: "live",
        hasLiveResults: true,
        hasLegEntry: true,
        latestLeg: 2,
        hasOuroComplete: false,
        standings: [
          {
            key: "t1",
            rank: 1,
            cumulativeMark: "2:07:30",
            gapFromLeader: "0:00",
            notes: null,
            organization: {
              slug: "aoyama-gakuin-university",
              nameJa: "青山学院大学",
              nameZh: "青山学院大学",
              nameEn: "Aoyama Gakuin University",
            },
            teamNameSnapshot: null,
            isFinalRank: false,
          },
        ],
      });

      assert.notEqual(preMeta.title, liveMeta.title, `Title must switch for ${slug}/${locale}`);
      assert.notEqual(preMeta.h1, liveMeta.h1, `H1 must switch for ${slug}/${locale}`);
      assert.notEqual(preMeta.title, preWithLineup.title, `Lineup release should enhance pre-race title for ${slug}/${locale}`);

      if (locale === "ja") {
        assert.ok(preMeta.title.includes("エントリー"));
        assert.ok(!preMeta.title.includes("速報"));
        assert.ok(liveMeta.title.includes("速報"));
        assert.ok(liveMeta.title.includes("区間賞"));
        assert.ok(liveMeta.description.includes("青山学院大学"));
      }
      if (locale === "zh") {
        assert.ok(!preMeta.title.includes("速报"));
        assert.ok(liveMeta.title.includes("速报"));
        assert.ok(liveMeta.title.includes("区间赏"));
      }
    }
  }
});

test("reconcileLegLineup auto-fills reserves from team-entry and detects live race-day substitutions", () => {
  const team: HubLocalizedOrg = {
    slug: "aoyama-gakuin-university",
    nameJa: "青山学院大学",
    nameZh: "青山学院大学",
    nameEn: "Aoyama Gakuin University",
    type: "university",
    hasOrgPage: true,
  };

  const makeRunner = (id: string, nameJa: string, pb10000: string): EkidenLineupRunner => ({
    personId: id,
    slug: id,
    nameJa,
    nameZh: nameJa,
    nameEn: id,
    displayNameKana: nameJa,
    grade: 4,
    isCaptain: false,
    isRookie: false,
    pb5000: null,
    pb10000,
    pbHalf: null,
  });

  const r1 = makeRunner("p1", "選手A", "28:10.00");
  const r2 = makeRunner("p2", "選手B", "27:45.00");
  const r3 = makeRunner("p3", "選手C", "27:55.00");

  // Pre-race: r1 assigned Leg 1, r2 assigned Leg 2, r3 left in base team roster -> auto-filled as reserve
  const preRace = reconcileLegLineup({
    totalLegs: 10,
    baseTeams: [{ team, orderIndex: 0, runners: [r1, r2, r3] }],
    legEntryAssignments: [
      {
        teamSlug: team.slug,
        team,
        runner: r1,
        assignedLeg: 1,
        isRaceDayChange: false,
        isReplacedOut: false,
        replacedFromLeg: null,
        replacedRunnerNote: null,
        notes: null,
      },
      {
        teamSlug: team.slug,
        team,
        runner: r2,
        assignedLeg: 2,
        isRaceDayChange: false,
        isReplacedOut: false,
        replacedFromLeg: null,
        replacedRunnerNote: null,
        notes: null,
      },
    ],
    liveLegRuns: [],
  });

  assert.equal(preRace.hasData, true);
  assert.equal(preRace.starterCount, 2);
  assert.equal(preRace.reserveCount, 1);
  assert.equal(preRace.teams[0]!.reserves[0]!.personId, "p3");

  // Race day: r3 actually runs Leg 1 instead of r1 -> auto-detected as race-day change, r1 moves to reserves (OUT)
  const raceDay = reconcileLegLineup({
    totalLegs: 10,
    baseTeams: [{ team, orderIndex: 0, runners: [r1, r2, r3] }],
    legEntryAssignments: [
      {
        teamSlug: team.slug,
        team,
        runner: r1,
        assignedLeg: 1,
        isRaceDayChange: false,
        isReplacedOut: false,
        replacedFromLeg: null,
        replacedRunnerNote: null,
        notes: null,
      },
      {
        teamSlug: team.slug,
        team,
        runner: r2,
        assignedLeg: 2,
        isRaceDayChange: false,
        isReplacedOut: false,
        replacedFromLeg: null,
        replacedRunnerNote: null,
        notes: null,
      },
    ],
    liveLegRuns: [
      {
        teamSlug: team.slug,
        team,
        leg: 1,
        runner: r3,
        mark: "1:01:20",
        rank: 1,
        isRaceDayChange: false,
        notes: "区間賞",
      },
    ],
  });

  assert.equal(raceDay.hasActualLiveOverrides, true);
  assert.equal(raceDay.raceDayChangeCount, 1);
  const leg1Slot = raceDay.teams[0]!.legs[0]!;
  assert.equal(leg1Slot.runner?.personId, "p3");
  assert.equal(leg1Slot.isRaceDayChange, true);
  assert.equal(leg1Slot.replacedRunnerName, "選手A");
  assert.equal(leg1Slot.liveMark, "1:01:20");
  assert.equal(raceDay.teams[0]!.reserves[0]!.personId, "p1");
  assert.equal(raceDay.teams[0]!.reserves[0]!.isReplacedOut, true);
  assert.equal(raceDay.teams[0]!.reserves[0]!.replacedFromLeg, 1);
});

test("computeStandingRankDelta computes upward/downward movement and hides zero or missing deltas", () => {
  assert.equal(computeStandingRankDelta(2, 12), 10);
  assert.equal(computeStandingRankDelta(5, 3), -2);
  assert.equal(computeStandingRankDelta(4, 4), null);
  assert.equal(computeStandingRankDelta(null, 3), null);
  assert.equal(computeStandingRankDelta(1, null), null);
  assert.equal(computeStandingRankDelta(0, 3), null);
});

test("parseTimeMarkToMillis and formatGapFromLeader compute final cumulative gaps accurately", () => {
  const leaderMs = parseTimeMarkToMillis("4:47:12");
  const secondMs = parseTimeMarkToMillis("4:50:46");
  const distantMs = parseTimeMarkToMillis("5:49:17");

  assert.equal(leaderMs, (4 * 3600 + 47 * 60 + 12) * 1000);
  assert.equal(parseTimeMarkToMillis("1:01:20"), (3600 + 60 + 20) * 1000);
  assert.equal(parseTimeMarkToMillis("28:15.50"), (28 * 60 + 15.5) * 1000);
  assert.equal(parseTimeMarkToMillis(null), null);
  assert.equal(parseTimeMarkToMillis("DNF"), null);

  assert.equal(formatGapFromLeader(leaderMs, leaderMs), null);
  assert.equal(formatGapFromLeader(secondMs, leaderMs), "+3:34");
  assert.equal(formatGapFromLeader(leaderMs! + 8000, leaderMs), "+0:08");
  assert.equal(formatGapFromLeader(distantMs, leaderMs), "+1:02:05");
  assert.equal(formatGapFromLeader(null, leaderMs), null);
});
