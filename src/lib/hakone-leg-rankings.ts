import type { Prisma } from "@prisma/client";

/**
 * Official KGRR (hakone-ekiden.jp) starting edition numbers for each leg's
 * current course distance. Earlier editions ran different distances/routes
 * and are treated as reference records rather than official current-course
 * all-time leg records:
 * - Leg 4 (20.9 km) & Leg 5 (20.8 km): relocated Odawara Relay Station from 93rd (2017)
 *   (82nd-92nd Leg 4 was 18.5 km; Leg 5 was 23.2/23.4 km).
 * - Leg 6 (20.8 km): Kanrei Domon bypass detour from 91st (2015).
 * - Leg 10 (23.0 km): Nihombashi course change from 75th (1999).
 * - Leg 2 & Leg 9 (23.1 km): current course from 59th (1983).
 * - Leg 1 (21.3 km), Leg 3 (21.4 km), Leg 7 (21.3 km), Leg 8 (21.4 km): from 55th (1979).
 */
export const HAKONE_CURRENT_COURSE_MIN_EDITION_BY_LEG: Readonly<Record<number, number>> = {
  1: 55,
  2: 59,
  3: 55,
  4: 93,
  5: 93,
  6: 91,
  7: 55,
  8: 55,
  9: 59,
  10: 75,
};

/**
 * Open-entry (OP) composite teams whose runs are recorded as unofficial
 * reference marks under KGRR rules and excluded from official leg records.
 */
export const HAKONE_OPEN_ENTRY_TEAM_NAMES = ["関東学生連合", "関東学連選抜"] as const;

export function getHakoneLegMinOfficialEdition(leg: number): number | null {
  return HAKONE_CURRENT_COURSE_MIN_EDITION_BY_LEG[leg] ?? null;
}

export function isHakoneLegEditionEligible(leg: number, editionNumber: number | null | undefined): boolean {
  const minEdition = getHakoneLegMinOfficialEdition(leg);
  if (minEdition === null) return false;
  if (typeof editionNumber !== "number") return false;
  return editionNumber >= minEdition;
}

export function isHakoneOpenEntryResult(input: {
  notes?: string | null;
  organizationNameSnapshot?: string | null;
  organizationNameJa?: string | null;
}): boolean {
  const normalizedNotes = input.notes?.trim() ?? "";
  if (normalizedNotes === "OP" || normalizedNotes.includes("参考")) {
    return true;
  }
  const teamNames: readonly string[] = HAKONE_OPEN_ENTRY_TEAM_NAMES;
  if (input.organizationNameSnapshot && teamNames.includes(input.organizationNameSnapshot.trim())) {
    return true;
  }
  if (input.organizationNameJa && teamNames.includes(input.organizationNameJa.trim())) {
    return true;
  }
  return false;
}

export function buildHakoneLegRankingWhere(
  leg: number,
  options?: { personWhere?: Prisma.PersonWhereInput },
): Prisma.RaceResultWhereInput {
  const minEdition = getHakoneLegMinOfficialEdition(leg);
  const openEntryNames = [...HAKONE_OPEN_ENTRY_TEAM_NAMES];

  return {
    markMillis: { gt: 0 },
    mark: { not: null },
    ...(options?.personWhere ? { person: options.personWhere } : {}),
    AND: [
      {
        OR: [
          { notes: null },
          {
            AND: [{ notes: { not: "OP" } }, { NOT: { notes: { contains: "参考" } } }],
          },
        ],
      },
      {
        OR: [
          { organizationNameSnapshot: null },
          { organizationNameSnapshot: { notIn: openEntryNames } },
        ],
      },
      {
        OR: [
          { organizationId: null },
          { organization: { is: { nameJa: { notIn: openEntryNames } } } },
        ],
      },
    ],
    race: {
      leg,
      competitionEdition: {
        slug: { startsWith: "hakone-ekiden-" },
        ...(minEdition !== null ? { editionNumber: { gte: minEdition } } : {}),
      },
    },
  };
}
