import type { CompetitionType, EventDiscipline, OrganizationType } from "@prisma/client";
import { isEntryOnlyRaceSlug } from "../entry-races";
import { classifyRaceResultCategory } from "../player-race-results";
import { getStageLabel } from "./relation-helpers";
import type {
  HeadToHeadBreakdownRow,
  HeadToHeadCategory,
  HeadToHeadComparisonStatus,
  HeadToHeadMatch,
  HeadToHeadOrganizationSnapshot,
  HeadToHeadRecentFormItem,
  HeadToHeadSummary,
  RelationStageKey,
} from "./types";

export type HeadToHeadLeftResultRow = {
  id: string;
  personId: string;
  raceId: string;
  isStarter?: boolean;
  rank: number | null;
  mark: string | null;
  markMillis: number | null;
  notes: string | null;
  organizationNameSnapshot?: string | null;
  organization:
    | HeadToHeadOrganizationSnapshot
    | {
        type: OrganizationType;
      }
    | null;
  race: {
    id: string;
    slug: string;
    name: string;
    leg: number | null;
    startsAt: Date | null;
    discipline: EventDiscipline;
    competitionEditionId: string;
    competitionEdition: {
      slug?: string | null;
      isListed?: boolean;
      officialName: string;
      shortName: string | null;
      editionNumber: number | null;
      year: number;
      startsOn: Date | null;
      competition: {
        type: CompetitionType | null;
        nameJa: string;
        nameKana: string | null;
        nameRoman: string | null;
        nameZh: string | null;
        nameEn: string | null;
      };
    };
  };
};

export type HeadToHeadRightResultRow = {
  id: string;
  personId: string;
  raceId: string;
  isStarter?: boolean;
  rank: number | null;
  mark: string | null;
  markMillis: number | null;
  notes: string | null;
  organizationNameSnapshot?: string | null;
  organization?:
    | HeadToHeadOrganizationSnapshot
    | {
        type: OrganizationType;
      }
    | null;
};

export type PersonalBestRowInput = {
  discipline: EventDiscipline;
  mark: string;
  markMillis: number | null;
  achievedOn: Date | null;
};

export type PersonalBestComparisonRow = {
  discipline: EventDiscipline;
  left: {
    mark: string;
    markMillis: number | null;
    achievedOn: string | null;
  } | null;
  right: {
    mark: string;
    markMillis: number | null;
    achievedOn: string | null;
  } | null;
  winner: "left" | "right" | "tie" | null;
  diffMillis: number | null;
};

const CANONICAL_PB_DISCIPLINE_ORDER: readonly EventDiscipline[] = [
  "m800",
  "m1500",
  "m2000sc",
  "m3000",
  "m3000sc",
  "m5000",
  "m10000",
  "ten_mile",
  "road_20k",
  "half_marathon",
  "road_30k",
  "marathon",
];

const STAGE_ORDER: readonly RelationStageKey[] = [
  "junior_high_school",
  "high_school",
  "university",
  "corporate_team",
];

const CATEGORY_ORDER: readonly HeadToHeadCategory[] = ["ekiden", "track", "road"];

function toOrganizationSnapshot(
  organization:
    | HeadToHeadOrganizationSnapshot
    | {
        type: OrganizationType;
      }
    | null
    | undefined,
): HeadToHeadOrganizationSnapshot | null {
  if (!organization || !("id" in organization) || !("slug" in organization) || !("nameJa" in organization)) {
    return null;
  }

  return organization;
}

/**
 * Parse athletics time strings ("1:09:46", "27:35.05", "13:44.67", "3:36.59", "58.12")
 * into milliseconds when markMillis is not populated in the database.
 */
export function parseMarkToMillis(mark: string | null | undefined): number | null {
  if (!mark) {
    return null;
  }

  const trimmed = mark
    .trim()
    .replace(/^[+＋]/, "")
    .replace(/[′’']/g, ":")
    .replace(/[″”"]/g, ".");

  // Ignore DNS / DNF / DQ / NM or multi-word text
  if (!/^\d+(?::\d{1,2}){0,2}(?:\.\d{1,3})?$/.test(trimmed)) {
    return null;
  }

  const parts = trimmed.split(":");
  let totalSeconds = 0;

  if (parts.length === 3) {
    const hours = Number(parts[0]);
    const minutes = Number(parts[1]);
    const seconds = Number(parts[2]);
    if (!Number.isFinite(hours) || !Number.isFinite(minutes) || !Number.isFinite(seconds) || minutes >= 60 || seconds >= 60) {
      return null;
    }
    totalSeconds = hours * 3600 + minutes * 60 + seconds;
  } else if (parts.length === 2) {
    const minutes = Number(parts[0]);
    const seconds = Number(parts[1]);
    if (!Number.isFinite(minutes) || !Number.isFinite(seconds) || seconds >= 60) {
      return null;
    }
    totalSeconds = minutes * 60 + seconds;
  } else if (parts.length === 1) {
    const seconds = Number(parts[0]);
    if (!Number.isFinite(seconds)) {
      return null;
    }
    totalSeconds = seconds;
  } else {
    return null;
  }

  return Math.round(totalSeconds * 1000);
}

/**
 * Format time difference cleanly for athletics:
 * - 670ms -> "0.67s"
 * - 18000ms -> "18s"
 * - 78000ms -> "1:18"
 * - 78450ms -> "1:18.45"
 */
export function formatHeadToHeadMarkDiff(diffMillis: number | null | undefined): string | null {
  if (diffMillis === null || diffMillis === undefined) {
    return null;
  }

  const absolute = Math.abs(Math.round(diffMillis));
  if (absolute === 0) {
    return "0.00s";
  }

  const totalSeconds = Math.floor(absolute / 1000);
  const millis = absolute % 1000;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  let fraction = "";
  if (millis > 0) {
    if (millis % 10 === 0) {
      fraction = `.${String(millis / 10).padStart(2, "0")}`;
    } else {
      fraction = `.${String(millis).padStart(3, "0")}`;
    }
  }

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}${fraction}`;
  }

  if (minutes > 0) {
    return `${minutes}:${String(seconds).padStart(2, "0")}${fraction}`;
  }

  return `${seconds}${fraction}s`;
}

function containsDnsToken(value: string | null | undefined): boolean {
  if (!value) {
    return false;
  }
  const normalized = value.normalize("NFKC").trim();
  if (!normalized) {
    return false;
  }
  const upper = normalized.toUpperCase();
  if (upper === "DNS" || upper === "欠" || upper === "欠場" || upper === "棄権") {
    return true;
  }
  return /\bDNS\b/i.test(normalized) || /(?:^|[\s/;、,])(?:欠場|欠)(?:$|[\s/;、,])/.test(normalized);
}

function containsDnfToken(value: string | null | undefined): boolean {
  if (!value) {
    return false;
  }
  const normalized = value.normalize("NFKC").trim();
  return /\b(?:DNF|DQ|DSQ)\b/i.test(normalized) || normalized.includes("途中棄権") || normalized.includes("失格");
}

export function isDidNotStartResult({
  rank,
  mark,
  notes,
  isStarter,
}: {
  rank: number | null;
  mark: string | null;
  notes: string | null;
  isStarter?: boolean;
}): boolean {
  if (rank !== null || parseMarkToMillis(mark) !== null) {
    return false;
  }

  if (containsDnsToken(mark) || containsDnsToken(notes)) {
    return true;
  }

  if (isStarter === false && !containsDnfToken(mark) && !containsDnfToken(notes)) {
    return true;
  }

  return false;
}

export function resolveMatchStage({
  competitionType,
  leftOrgType,
  rightOrgType,
}: {
  competitionType: CompetitionType | null;
  leftOrgType: OrganizationType | null | undefined;
  rightOrgType: OrganizationType | null | undefined;
}): RelationStageKey | null {
  switch (competitionType) {
    case "high_school_ekiden":
      return "high_school";
    case "university_ekiden":
      return "university";
    case "corporate_ekiden":
      return "corporate_team";
    default:
      break;
  }

  const leftStage = getStageLabel(leftOrgType);
  const rightStage = getStageLabel(rightOrgType);
  if (leftStage && rightStage) {
    if (leftStage === rightStage) {
      return leftStage;
    }
    // When athletes from adjacent stages meet in an open meet (e.g. university vs corporate),
    // prefer the higher/senior stage so the competition tier is represented accurately.
    return STAGE_ORDER.indexOf(leftStage) >= STAGE_ORDER.indexOf(rightStage) ? leftStage : rightStage;
  }

  return leftStage ?? rightStage;
}

export function compareHeadToHeadResults({
  leftRank,
  rightRank,
  leftMarkMillis,
  rightMarkMillis,
  leftMark,
  rightMark,
}: {
  leftRank: number | null;
  rightRank: number | null;
  leftMarkMillis: number | null;
  rightMarkMillis: number | null;
  leftMark?: string | null;
  rightMark?: string | null;
}) {
  let status: HeadToHeadComparisonStatus = "not_comparable";
  let rankDiff: number | null = null;
  const effectiveLeftMillis = leftMarkMillis ?? parseMarkToMillis(leftMark);
  const effectiveRightMillis = rightMarkMillis ?? parseMarkToMillis(rightMark);
  const markDiffMillis =
    effectiveLeftMillis !== null && effectiveRightMillis !== null
      ? effectiveLeftMillis - effectiveRightMillis
      : null;

  if (leftRank !== null && rightRank !== null) {
    rankDiff = leftRank - rightRank;
    if (leftRank < rightRank) {
      status = "left_ahead";
    } else if (leftRank > rightRank) {
      status = "right_ahead";
    } else if (markDiffMillis !== null && markDiffMillis !== 0) {
      status = markDiffMillis < 0 ? "left_ahead" : "right_ahead";
    } else {
      status = "tie";
    }

    return { status, rankDiff, markDiffMillis };
  }

  if (markDiffMillis !== null) {
    if (markDiffMillis < 0) {
      status = "left_ahead";
    } else if (markDiffMillis > 0) {
      status = "right_ahead";
    } else {
      status = "tie";
    }
  }

  return { status, rankDiff, markDiffMillis };
}

export function buildHeadToHeadMatches({
  leftPersonId,
  rightPersonId,
  leftResults,
  rightResults,
}: {
  leftPersonId: string;
  rightPersonId: string;
  leftResults: HeadToHeadLeftResultRow[];
  rightResults: HeadToHeadRightResultRow[];
}): HeadToHeadMatch[] {
  const rightResultsByRaceId = new Map(rightResults.map((result) => [result.raceId, result]));
  const matches: HeadToHeadMatch[] = [];

  for (const leftResult of leftResults) {
    if (isEntryOnlyRaceSlug(leftResult.race.slug)) {
      continue;
    }

    const rightResult = rightResultsByRaceId.get(leftResult.raceId);

    if (!rightResult) {
      continue;
    }

    const competitionType = leftResult.race.competitionEdition.competition.type;
    const stage = resolveMatchStage({
      competitionType,
      leftOrgType: leftResult.organization?.type,
      rightOrgType: rightResult.organization?.type,
    });
    const leftIsDns = isDidNotStartResult({
      rank: leftResult.rank,
      mark: leftResult.mark,
      notes: leftResult.notes,
      isStarter: leftResult.isStarter,
    });
    const rightIsDns = isDidNotStartResult({
      rank: rightResult.rank,
      mark: rightResult.mark,
      notes: rightResult.notes,
      isStarter: rightResult.isStarter,
    });
    const hasDns = leftIsDns || rightIsDns;
    const comparison = hasDns
      ? { status: "not_comparable" as const, rankDiff: null, markDiffMillis: null }
      : compareHeadToHeadResults({
          leftRank: leftResult.rank,
          rightRank: rightResult.rank,
          leftMarkMillis: leftResult.markMillis,
          rightMarkMillis: rightResult.markMillis,
          leftMark: leftResult.mark,
          rightMark: rightResult.mark,
        });

    const isEkiden =
      Boolean(leftResult.race.leg !== null) ||
      competitionType?.includes("ekiden") === true;
    const category = isEkiden
      ? "ekiden"
      : classifyRaceResultCategory(competitionType, leftResult.race.discipline);

    matches.push({
      raceId: leftResult.raceId,
      raceSlug: leftResult.race.slug,
      raceResultLeftId: leftResult.id,
      raceResultRightId: rightResult.id,
      raceDate: (leftResult.race.startsAt ?? leftResult.race.competitionEdition.startsOn)?.toISOString() ?? null,
      competitionEditionId: leftResult.race.competitionEditionId,
      competitionEditionSlug: leftResult.race.competitionEdition.slug ?? null,
      competitionEditionIsListed: leftResult.race.competitionEdition.isListed ?? true,
      competitionType,
      competitionName: leftResult.race.competitionEdition.officialName,
      competitionEdition: leftResult.race.competitionEdition,
      raceName: leftResult.race.name,
      stage,
      discipline: leftResult.race.discipline,
      category,
      isEkiden,
      hasDns,
      left: {
        personId: leftPersonId,
        rank: leftResult.rank,
        mark: leftResult.mark,
        markMillis: leftResult.markMillis ?? parseMarkToMillis(leftResult.mark),
        notes: leftResult.notes,
        isDns: leftIsDns,
        organization: toOrganizationSnapshot(leftResult.organization),
        organizationNameSnapshot: leftResult.organizationNameSnapshot ?? null,
      },
      right: {
        personId: rightPersonId,
        rank: rightResult.rank,
        mark: rightResult.mark,
        markMillis: rightResult.markMillis ?? parseMarkToMillis(rightResult.mark),
        notes: rightResult.notes,
        isDns: rightIsDns,
        organization: toOrganizationSnapshot(rightResult.organization),
        organizationNameSnapshot: rightResult.organizationNameSnapshot ?? null,
      },
      comparison,
    });
  }

  matches.sort((left, right) => {
    const rightTime = Date.parse(right.raceDate ?? "") || 0;
    const leftTime = Date.parse(left.raceDate ?? "") || 0;

    if (rightTime !== leftTime) {
      return rightTime - leftTime;
    }

    return left.raceName.localeCompare(right.raceName);
  });

  return matches;
}

function accumulateBreakdown(matches: HeadToHeadMatch[], getKey: (match: HeadToHeadMatch) => string | null): Map<string, HeadToHeadBreakdownRow> {
  const map = new Map<string, HeadToHeadBreakdownRow>();

  for (const match of matches) {
    const key = getKey(match);
    if (!key) {
      continue;
    }

    const row = map.get(key) ?? {
      key,
      total: 0,
      comparable: 0,
      leftAhead: 0,
      rightAhead: 0,
      tie: 0,
    };

    row.total += 1;
    if (match.comparison.status === "left_ahead") {
      row.comparable += 1;
      row.leftAhead += 1;
    } else if (match.comparison.status === "right_ahead") {
      row.comparable += 1;
      row.rightAhead += 1;
    } else if (match.comparison.status === "tie") {
      row.comparable += 1;
      row.tie += 1;
    }

    map.set(key, row);
  }

  return map;
}

export function buildHeadToHeadSummary(matches: HeadToHeadMatch[]): HeadToHeadSummary {
  const startedMatches = matches.filter((match) => !match.hasDns);
  const comparableMatches = startedMatches.filter((match) => match.comparison.status !== "not_comparable");
  const datedMatches = startedMatches.length > 0 ? startedMatches : matches;

  const recentForm: HeadToHeadRecentFormItem[] = comparableMatches
    .slice(0, 5)
    .reverse()
    .map((match) => ({
      raceId: match.raceId,
      raceDate: match.raceDate,
      competitionName: match.competitionName,
      raceName: match.raceName,
      status: match.comparison.status as Exclude<HeadToHeadComparisonStatus, "not_comparable">,
    }));

  const categoryMap = accumulateBreakdown(startedMatches, (match) => match.category);
  const byCategory = CATEGORY_ORDER.flatMap((key) => {
    const row = categoryMap.get(key);
    return row ? [row] : [];
  });

  const disciplineMap = accumulateBreakdown(startedMatches, (match) => match.discipline);
  const byDiscipline = [...disciplineMap.values()].sort((left, right) => {
    if (right.total !== left.total) {
      return right.total - left.total;
    }
    return left.key.localeCompare(right.key);
  });

  const stageMap = accumulateBreakdown(startedMatches, (match) => match.stage);
  const byStage = STAGE_ORDER.flatMap((key) => {
    const row = stageMap.get(key);
    return row ? [row] : [];
  });

  return {
    matchupCount: matches.length,
    startedMatchupCount: startedMatches.length,
    dnsMatchupCount: matches.length - startedMatches.length,
    leftAheadCount: comparableMatches.filter((match) => match.comparison.status === "left_ahead").length,
    rightAheadCount: comparableMatches.filter((match) => match.comparison.status === "right_ahead").length,
    tieCount: comparableMatches.filter((match) => match.comparison.status === "tie").length,
    comparableCount: comparableMatches.length,
    ekidenMatchupCount: matches.filter((match) => match.isEkiden).length,
    ekidenStartedMatchupCount: startedMatches.filter((match) => match.isEkiden).length,
    firstMatchAt: datedMatches.at(-1)?.raceDate ?? null,
    latestMatchAt: datedMatches[0]?.raceDate ?? null,
    stageCounts: {
      juniorHigh: startedMatches.filter((match) => match.stage === "junior_high_school").length,
      highSchool: startedMatches.filter((match) => match.stage === "high_school").length,
      university: startedMatches.filter((match) => match.stage === "university").length,
      corporateTeam: startedMatches.filter((match) => match.stage === "corporate_team").length,
    },
    recentForm,
    breakdowns: {
      byCategory,
      byDiscipline,
      byStage,
    },
  };
}

function pickBestPersonalBests(rows: PersonalBestRowInput[]) {
  const bestByDiscipline = new Map<
    EventDiscipline,
    { mark: string; markMillis: number | null; achievedOn: string | null }
  >();

  for (const row of rows) {
    if (row.discipline === "ekiden_leg") {
      continue;
    }

    const millis = row.markMillis ?? parseMarkToMillis(row.mark);
    const existing = bestByDiscipline.get(row.discipline);

    if (!existing) {
      bestByDiscipline.set(row.discipline, {
        mark: row.mark,
        markMillis: millis,
        achievedOn: row.achievedOn ? row.achievedOn.toISOString().slice(0, 10) : null,
      });
      continue;
    }

    if (millis !== null && (existing.markMillis === null || millis < existing.markMillis)) {
      bestByDiscipline.set(row.discipline, {
        mark: row.mark,
        markMillis: millis,
        achievedOn: row.achievedOn ? row.achievedOn.toISOString().slice(0, 10) : null,
      });
    }
  }

  return bestByDiscipline;
}

export function buildPersonalBestComparisons(
  leftRows: PersonalBestRowInput[],
  rightRows: PersonalBestRowInput[],
): PersonalBestComparisonRow[] {
  const leftMap = pickBestPersonalBests(leftRows);
  const rightMap = pickBestPersonalBests(rightRows);

  const disciplines = new Set<EventDiscipline>([...leftMap.keys(), ...rightMap.keys()]);
  const ordered = [...disciplines].sort((a, b) => {
    const aIdx = CANONICAL_PB_DISCIPLINE_ORDER.indexOf(a);
    const bIdx = CANONICAL_PB_DISCIPLINE_ORDER.indexOf(b);
    return (aIdx === -1 ? 999 : aIdx) - (bIdx === -1 ? 999 : bIdx);
  });

  const rows: PersonalBestComparisonRow[] = ordered.map((discipline) => {
    const left = leftMap.get(discipline) ?? null;
    const right = rightMap.get(discipline) ?? null;

    let winner: PersonalBestComparisonRow["winner"] = null;
    let diffMillis: number | null = null;

    if (left?.markMillis !== null && left?.markMillis !== undefined && right?.markMillis !== null && right?.markMillis !== undefined) {
      diffMillis = left.markMillis - right.markMillis;
      if (diffMillis < 0) {
        winner = "left";
      } else if (diffMillis > 0) {
        winner = "right";
      } else {
        winner = "tie";
      }
    }

    return {
      discipline,
      left,
      right,
      winner,
      diffMillis,
    };
  });

  // Put directly comparable (both athletes have a PB) disciplines first, preserving canonical distance order within each group.
  const comparable = rows.filter((row) => row.left !== null && row.right !== null);
  const singleSided = rows.filter((row) => row.left === null || row.right === null);

  return [...comparable, ...singleSided];
}
