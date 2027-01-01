import assert from "node:assert/strict";
import test from "node:test";
import { locales } from "@/lib/i18n";
import {
  formatInterimStandingsBadge,
  getEkidenProgressionDisplayRank,
  resolveCompetitionTeamStandings,
  sortEkidenProgressionTeams,
  type CompetitionTeamResultLike,
  type ProgressionChartTeamLike,
} from "./competition-team-results";

test("resolveCompetitionTeamStandings preserves finalized competition order and finalRank/finalMark", () => {
  const input: CompetitionTeamResultLike[] = [
    {
      id: "t1",
      finalRank: 1,
      finalMark: "10:41:25",
      notes: null,
      organization: { nameJa: "青山学院大学" },
      legSnapshots: [
        { leg: 5, cumulativeRank: 2, cumulativeMark: "5:20:10", cumulativeMarkMillis: 19210000 },
        { leg: 10, cumulativeRank: 1, cumulativeMark: "10:41:25", cumulativeMarkMillis: 38485000 },
      ],
    },
    {
      id: "t2",
      finalRank: 2,
      finalMark: "10:44:00",
      notes: null,
      organization: { nameJa: "駒澤大学" },
      legSnapshots: [
        { leg: 5, cumulativeRank: 1, cumulativeMark: "5:19:50", cumulativeMarkMillis: 19190000 },
        { leg: 10, cumulativeRank: 2, cumulativeMark: "10:44:00", cumulativeMarkMillis: 38640000 },
      ],
    },
    {
      id: "t-op",
      finalRank: null,
      finalMark: "11:18:10",
      notes: "OP",
      teamNameSnapshot: "関東学生連合",
      legSnapshots: [],
    },
  ];

  const resolved = resolveCompetitionTeamStandings(input);
  assert.equal(resolved.isInterim, false);
  assert.equal(resolved.interimLeg, null);
  assert.deepEqual(
    resolved.rows.map((r) => [r.result.id, r.displayRank, r.displayMark]),
    [
      ["t1", 1, "10:41:25"],
      ["t2", 2, "10:44:00"],
      ["t-op", null, "11:18:10"],
    ],
  );
});

test("resolveCompetitionTeamStandings sorts in-progress ekiden by latest leg snapshot and computes gaps", () => {
  // Alphabetical input order (simulating DB orderBy finalRank asc, organization.nameJa asc when finalRank is null)
  const input: CompetitionTeamResultLike[] = [
    {
      id: "chuo",
      finalRank: null,
      finalMark: null,
      notes: null,
      organization: { nameJa: "中央大学" },
      legSnapshots: [
        { leg: 4, cumulativeRank: 3, cumulativeMark: "4:10:00", cumulativeMarkMillis: 15000000 },
        { leg: 5, cumulativeRank: 3, cumulativeMark: "5:22:05", cumulativeMarkMillis: 19325000, gapFromLeader: null },
      ],
    },
    {
      id: "dnf-team",
      finalRank: null,
      finalMark: null,
      notes: null,
      organization: { nameJa: "早稲田大学" },
      legSnapshots: [
        { leg: 4, cumulativeRank: 1, cumulativeMark: "4:08:00", cumulativeMarkMillis: 14880000 },
      ],
    },
    {
      id: "aogaku",
      finalRank: null,
      finalMark: null,
      notes: null,
      organization: { nameJa: "青山学院大学" },
      legSnapshots: [
        { leg: 4, cumulativeRank: 2, cumulativeMark: "4:09:10", cumulativeMarkMillis: 14950000 },
        { leg: 5, cumulativeRank: 1, cumulativeMark: "5:20:00", cumulativeMarkMillis: 19200000, gapFromLeader: null },
      ],
    },
    {
      id: "komazawa",
      finalRank: null,
      finalMark: null,
      notes: null,
      organization: { nameJa: "駒澤大学" },
      legSnapshots: [
        { leg: 4, cumulativeRank: 4, cumulativeMark: "4:11:00", cumulativeMarkMillis: 15060000 },
        { leg: 5, cumulativeRank: 2, cumulativeMark: "5:20:42", cumulativeMarkMillis: 19242000, gapFromLeader: "+0:42" },
      ],
    },
  ];

  const resolved = resolveCompetitionTeamStandings(input);
  assert.equal(resolved.isInterim, true);
  assert.equal(resolved.interimLeg, 5);
  assert.deepEqual(
    resolved.rows.map((r) => ({
      id: r.result.id,
      rank: r.displayRank,
      mark: r.displayMark,
      gap: r.displayGap,
      leg: r.snapshotLeg,
    })),
    [
      { id: "aogaku", rank: 1, mark: "5:20:00", gap: null, leg: 5 },
      { id: "komazawa", rank: 2, mark: "5:20:42", gap: "+0:42", leg: 5 },
      { id: "chuo", rank: 3, mark: "5:22:05", gap: "+2:05", leg: 5 },
      // Team stopped at Leg 4 ranks behind Leg 5 finishers even though its Leg 4 rank was 1
      { id: "dnf-team", rank: 1, mark: "4:08:00", gap: null, leg: 4 },
    ],
  );
});

test("sortEkidenProgressionTeams and getEkidenProgressionDisplayRank rank in-progress teams by latest leg", () => {
  const teams: ProgressionChartTeamLike[] = [
    {
      id: "alpha-3rd",
      name: "中央大学",
      finalRank: null,
      snapshots: [
        { leg: 1, rank: 1, mark: "1:01:00" },
        { leg: 5, rank: 3, mark: "5:22:00" },
      ],
    },
    {
      id: "beta-1st",
      name: "青山学院大学",
      finalRank: null,
      snapshots: [
        { leg: 1, rank: 8, mark: "1:02:10" },
        { leg: 5, rank: 1, mark: "5:20:00" },
      ],
    },
    {
      id: "gamma-2nd",
      name: "駒澤大学",
      finalRank: null,
      snapshots: [
        { leg: 1, rank: 4, mark: "1:01:30" },
        { leg: 5, rank: 2, mark: "5:20:40" },
      ],
    },
  ];

  const sorted = sortEkidenProgressionTeams(teams);
  assert.deepEqual(
    sorted.map((t) => [t.id, getEkidenProgressionDisplayRank(t)]),
    [
      ["beta-1st", 1],
      ["gamma-2nd", 2],
      ["alpha-3rd", 3],
    ],
  );
});

test("formatInterimStandingsBadge returns localized copy for all 5 locales", () => {
  for (const locale of locales) {
    const label = formatInterimStandingsBadge(5, locale);
    assert.ok(label.includes("5"), `Expected leg number in badge for ${locale}: ${label}`);
  }
});
