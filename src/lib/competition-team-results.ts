import type { Locale } from "@/lib/i18n";
import { formatGapFromLeader, parseTimeMarkToMillis } from "@/lib/hub-live-status";

export type CompetitionTeamSnapshotLike = {
  leg: number;
  cumulativeRank: number | null;
  cumulativeMark: string | null;
  cumulativeMarkMillis: number | null;
  gapFromLeader?: string | null;
  notes?: string | null;
};

export type CompetitionTeamResultLike = {
  id: string;
  finalRank: number | null;
  finalMark: string | null;
  finalMarkMillis?: number | null;
  notes: string | null;
  teamNameSnapshot?: string | null;
  organization?: { nameJa: string } | null;
  legSnapshots?: CompetitionTeamSnapshotLike[];
};

export type ResolvedCompetitionTeamStandingRow<T extends CompetitionTeamResultLike> = {
  result: T;
  displayRank: number | null;
  displayMark: string | null;
  displayGap: string | null;
  displayNotes: string | null;
  snapshotLeg: number | null;
};

export type ResolvedCompetitionTeamStandings<T extends CompetitionTeamResultLike> = {
  isInterim: boolean;
  interimLeg: number | null;
  rows: Array<ResolvedCompetitionTeamStandingRow<T>>;
};

export type ProgressionChartTeamLike = {
  id: string;
  name: string;
  finalRank: number | null;
  snapshots: Array<{
    leg: number;
    rank: number | null;
    mark: string | null;
  }>;
};

function hasUsableSnapshot(snapshot: CompetitionTeamSnapshotLike): boolean {
  return snapshot.cumulativeRank !== null || Boolean(snapshot.cumulativeMark?.trim());
}

function getTeamSortName(result: CompetitionTeamResultLike): string {
  return result.organization?.nameJa ?? result.teamNameSnapshot ?? "";
}

/**
 * Resolves display order and rank/mark values for competition team results.
 *
 * - Completed competitions (any team has finalRank or finalMark): preserves DB order
 *   and displays official finalRank / finalMark untouched.
 * - In-progress ekiden competitions (all finalRank/finalMark are null, but leg snapshots
 *   exist — e.g. Hakone Day 1 Outbound completed): sorts by the latest completed leg
 *   snapshot and surfaces interim cumulative rank, cumulative mark, and gap from leader.
 */
export function resolveCompetitionTeamStandings<T extends CompetitionTeamResultLike>(
  teamResults: T[],
): ResolvedCompetitionTeamStandings<T> {
  if (teamResults.length === 0) {
    return { isInterim: false, interimLeg: null, rows: [] };
  }

  const hasAnyFinalResult = teamResults.some(
    (row) => row.finalRank !== null || Boolean(row.finalMark?.trim()),
  );

  let maxSnapshotLeg = 0;
  for (const row of teamResults) {
    for (const snap of row.legSnapshots ?? []) {
      if (hasUsableSnapshot(snap) && snap.leg > maxSnapshotLeg) {
        maxSnapshotLeg = snap.leg;
      }
    }
  }

  if (hasAnyFinalResult || maxSnapshotLeg === 0) {
    return {
      isInterim: false,
      interimLeg: null,
      rows: teamResults.map((result) => ({
        result,
        displayRank: result.finalRank,
        displayMark: result.finalMark,
        displayGap: null,
        displayNotes: result.notes,
        snapshotLeg: null,
      })),
    };
  }

  const entries = teamResults.map((result) => {
    const usableSnaps = (result.legSnapshots ?? []).filter(hasUsableSnapshot);
    const exactSnap = usableSnaps.find((snap) => snap.leg === maxSnapshotLeg) ?? null;
    const latestSnap =
      exactSnap ??
      usableSnaps.reduce<CompetitionTeamSnapshotLike | null>(
        (best, snap) => (!best || snap.leg > best.leg ? snap : best),
        null,
      );
    const markMillis =
      latestSnap?.cumulativeMarkMillis ?? parseTimeMarkToMillis(latestSnap?.cumulativeMark);

    return {
      result,
      snap: latestSnap,
      snapshotLeg: latestSnap?.leg ?? null,
      markMillis,
    };
  });

  entries.sort((a, b) => {
    const legA = a.snapshotLeg ?? -1;
    const legB = b.snapshotLeg ?? -1;
    if (legA !== legB) return legB - legA;

    const rankA = a.snap?.cumulativeRank ?? Number.MAX_SAFE_INTEGER;
    const rankB = b.snap?.cumulativeRank ?? Number.MAX_SAFE_INTEGER;
    if (rankA !== rankB) return rankA - rankB;

    const millisA = a.markMillis ?? Number.MAX_SAFE_INTEGER;
    const millisB = b.markMillis ?? Number.MAX_SAFE_INTEGER;
    if (millisA !== millisB) return millisA - millisB;

    return getTeamSortName(a.result).localeCompare(getTeamSortName(b.result), "ja");
  });

  const latestLegEntries = entries.filter((entry) => entry.snapshotLeg === maxSnapshotLeg);
  const leaderEntry =
    latestLegEntries.find((entry) => entry.snap?.cumulativeRank === 1) ?? latestLegEntries[0];
  const leaderMillis = leaderEntry?.markMillis ?? null;

  return {
    isInterim: true,
    interimLeg: maxSnapshotLeg,
    rows: entries.map(({ result, snap, snapshotLeg, markMillis }) => {
      const displayRank = snap?.cumulativeRank ?? null;
      const displayMark = snap?.cumulativeMark ?? null;
      const isAtMaxLeg = snapshotLeg === maxSnapshotLeg;
      const computedGap =
        isAtMaxLeg && displayRank !== 1
          ? formatGapFromLeader(markMillis, leaderMillis)
          : null;
      const displayGap = snap?.gapFromLeader?.trim() || computedGap;
      const displayNotes = snap?.notes ?? result.notes;

      return {
        result,
        displayRank,
        displayMark,
        displayGap,
        displayNotes,
        snapshotLeg,
      };
    }),
  };
}

/**
 * Returns the rank to display on a progression chart team pill:
 * official finalRank when finalized, or latest available snapshot rank during an in-progress race.
 */
export function getEkidenProgressionDisplayRank(team: ProgressionChartTeamLike): number | null {
  if (typeof team.finalRank === "number" && team.finalRank > 0) {
    return team.finalRank;
  }
  let bestLeg = -1;
  let bestRank: number | null = null;
  for (const snap of team.snapshots) {
    if (typeof snap.rank === "number" && snap.rank > 0 && snap.leg > bestLeg) {
      bestLeg = snap.leg;
      bestRank = snap.rank;
    }
  }
  return bestRank;
}

/**
 * Sorts progression chart teams by finalRank when finalized, falling back to latest leg snapshot
 * rank during an in-progress race so "Top 6" / "Top 10" pick the actual leading teams.
 */
export function sortEkidenProgressionTeams<T extends ProgressionChartTeamLike>(teams: T[]): T[] {
  const getLatestRankedSnapshot = (team: T) => {
    let bestLeg = -1;
    let bestRank = Number.MAX_SAFE_INTEGER;
    for (const snap of team.snapshots) {
      if (typeof snap.rank === "number" && snap.rank > 0 && snap.leg > bestLeg) {
        bestLeg = snap.leg;
        bestRank = snap.rank;
      }
    }
    return { bestLeg, bestRank };
  };

  return [...teams].sort((a, b) => {
    const aHasFinal = typeof a.finalRank === "number" && a.finalRank > 0;
    const bHasFinal = typeof b.finalRank === "number" && b.finalRank > 0;
    if (aHasFinal && bHasFinal) return a.finalRank! - b.finalRank!;
    if (aHasFinal !== bHasFinal) return aHasFinal ? -1 : 1;

    const snapA = getLatestRankedSnapshot(a);
    const snapB = getLatestRankedSnapshot(b);
    if (snapA.bestLeg !== snapB.bestLeg) return snapB.bestLeg - snapA.bestLeg;
    if (snapA.bestRank !== snapB.bestRank) return snapA.bestRank - snapB.bestRank;

    return a.name.localeCompare(b.name, "ja");
  });
}

export function formatInterimStandingsBadge(leg: number, locale: Locale): string {
  switch (locale) {
    case "zh":
      return `速报 · 第${leg}区通过`;
    case "zh-Hant":
      return `速報 · 第${leg}區通過`;
    case "ko":
      return `속보 · ${leg}구간 통과`;
    case "en":
      return `Interim · After Leg ${leg}`;
    case "ja":
    default:
      return `速報・${leg}区通過`;
  }
}
