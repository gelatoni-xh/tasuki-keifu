import type { Prisma } from "@prisma/client";

export const ENTRY_ONLY_RACE_SLUG_SUFFIXES = [
  "-team-entry",
  "-leg-entry",
  "-reserve-entry",
  "-entry",
] as const;

export const ENTRY_ONLY_RACE_SLUG_INFIXES = [
  "-leg-entry-",
] as const;

const ENTRY_ONLY_RACE_SLUG_PATTERN =
  /(?:^|-)(?:team-entry|leg-entry|reserve-entry|leg-\d+-entry|leg-entry-\d+)$/;

/**
 * Identifies races that hold pre-race team/leg/reserve rosters rather than
 * actual completed race results. Excluded from public competition result lists,
 * player race history, and sitemaps when an edition is listed.
 */
export function isEntryOnlyRaceSlug(slug: string): boolean {
  return ENTRY_ONLY_RACE_SLUG_PATTERN.test(slug.trim());
}

/**
 * Matches leg-entry and reserve-entry races belonging to a specific edition,
 * supporting both single-race (`<edition>-leg-entry`, `<edition>-reserve-entry`)
 * and per-leg (`<edition>-leg-1-entry`, `<edition>-leg-entry-1`) conventions.
 */
export function isLegEntryRaceSlug(editionSlug: string, raceSlug: string): boolean {
  const normalized = raceSlug.trim();
  if (
    normalized === `${editionSlug}-leg-entry` ||
    normalized === `${editionSlug}-reserve-entry`
  ) {
    return true;
  }
  const escaped = editionSlug.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${escaped}-(?:leg-\\d+-entry|leg-entry-\\d+)$`).test(normalized);
}

export function extractLegNumberFromEntryRaceSlug(
  editionSlug: string,
  raceSlug: string,
  maxLeg: number,
): number | null {
  const escaped = editionSlug.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = raceSlug
    .trim()
    .match(new RegExp(`^${escaped}-(?:leg-(\\d+)-entry|leg-entry-(\\d+))$`));
  if (!match) return null;
  const parsed = Number.parseInt(match[1] ?? match[2] ?? "", 10);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= maxLeg ? parsed : null;
}

/**
 * Prisma `RaceWhereInput` filter excluding entry-only races from public
 * competition views, player histories, and sitemap indexing.
 */
export const NON_ENTRY_RACE_WHERE: Prisma.RaceWhereInput = {
  NOT: [
    ...ENTRY_ONLY_RACE_SLUG_SUFFIXES.map((suffix) => ({
      slug: { endsWith: suffix },
    })),
    ...ENTRY_ONLY_RACE_SLUG_INFIXES.map((infix) => ({
      slug: { contains: infix },
    })),
  ],
};

export type ParsedLegEntryRow = {
  assignedLeg: number | null;
  isReserve: boolean;
  isRaceDayChange: boolean;
  isReplacedOut: boolean;
  replacedFromLeg: number | null;
  replacedRunnerNote: string | null;
};

const RESERVE_NOTE_PATTERN = /(?:補欠|リザーブ|reserve|変更\s*OUT|当日変更\s*OUT)/iu;
const RACE_DAY_CHANGE_OUT_PATTERN = /(?:変更\s*OUT|当日変更\s*OUT|区間変更\s*OUT)/iu;
const RACE_DAY_CHANGE_IN_PATTERN = /(?:当日変更|区間変更|変更\s*IN)/iu;

export function parseLegEntryRow(input: {
  editionSlug: string;
  raceSlug: string;
  raceLeg: number | null | undefined;
  rank: number | null | undefined;
  isRaceDayChange: boolean | null | undefined;
  notes: string | null | undefined;
  maxLeg: number;
}): ParsedLegEntryRow {
  const notes = input.notes?.trim() ?? "";
  const isReplacedOut = RACE_DAY_CHANGE_OUT_PATTERN.test(notes);
  const isReserveRace = input.raceSlug.trim() === `${input.editionSlug}-reserve-entry`;
  const isExplicitReserveNote = RESERVE_NOTE_PATTERN.test(notes);

  let replacedFromLeg: number | null = null;
  const fromLegMatch = notes.match(/(?:元|旧)\s*(\d+)\s*区/u);
  if (fromLegMatch) {
    const parsed = Number.parseInt(fromLegMatch[1]!, 10);
    if (parsed >= 1 && parsed <= input.maxLeg) {
      replacedFromLeg = parsed;
    }
  }

  let replacedRunnerNote: string | null = null;
  const replacedNameMatch = notes.match(/(?:元|旧|←)\s*[:：]?\s*([^\s/()（）,、]+)/u);
  if (replacedNameMatch && !/^\d+区$/u.test(replacedNameMatch[1]!)) {
    replacedRunnerNote = replacedNameMatch[1]!.trim();
  }

  let assignedLeg: number | null = null;
  if (!isReserveRace && !isExplicitReserveNote) {
    if (
      typeof input.raceLeg === "number" &&
      input.raceLeg >= 1 &&
      input.raceLeg <= input.maxLeg
    ) {
      assignedLeg = input.raceLeg;
    } else {
      const slugLeg = extractLegNumberFromEntryRaceSlug(
        input.editionSlug,
        input.raceSlug,
        input.maxLeg,
      );
      if (slugLeg !== null) {
        assignedLeg = slugLeg;
      } else if (
        typeof input.rank === "number" &&
        input.rank >= 1 &&
        input.rank <= input.maxLeg
      ) {
        assignedLeg = input.rank;
      } else {
        // Match leg number in notes unless preceded by 元/旧 (e.g. "3区", "当日変更 / 3区").
        const legMatch = notes.match(/(?<![元旧\d])(\d{1,2})\s*区/u);
        if (legMatch) {
          const parsed = Number.parseInt(legMatch[1]!, 10);
          if (parsed >= 1 && parsed <= input.maxLeg) {
            assignedLeg = parsed;
          }
        }
      }
    }
  }

  const isReserve = assignedLeg === null;
  const isRaceDayChange =
    !isReplacedOut &&
    !isReserve &&
    (Boolean(input.isRaceDayChange) || RACE_DAY_CHANGE_IN_PATTERN.test(notes));

  return {
    assignedLeg,
    isReserve,
    isRaceDayChange,
    isReplacedOut,
    replacedFromLeg,
    replacedRunnerNote,
  };
}
