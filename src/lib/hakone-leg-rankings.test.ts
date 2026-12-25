import test from "node:test";
import assert from "node:assert/strict";
import {
  buildHakoneLegRankingWhere,
  getHakoneLegMinOfficialEdition,
  HAKONE_CURRENT_COURSE_MIN_EDITION_BY_LEG,
  HAKONE_OPEN_ENTRY_TEAM_NAMES,
  isHakoneLegEditionEligible,
  isHakoneOpenEntryResult,
} from "./hakone-leg-rankings";

test("all 10 Hakone legs define a valid minimum official edition", () => {
  for (let leg = 1; leg <= 10; leg += 1) {
    const minEd = getHakoneLegMinOfficialEdition(leg);
    assert.equal(typeof minEd, "number", `missing min edition for leg ${leg}`);
    assert.ok((minEd ?? 0) >= 55 && (minEd ?? 0) <= 93);
  }
  assert.equal(Object.keys(HAKONE_CURRENT_COURSE_MIN_EDITION_BY_LEG).length, 10);
  assert.equal(getHakoneLegMinOfficialEdition(0), null);
  assert.equal(getHakoneLegMinOfficialEdition(11), null);
});

test("Leg 4 and Leg 5 exclude pre-93rd (old distance) editions while keeping 93rd+", () => {
  assert.equal(isHakoneLegEditionEligible(4, 91), false);
  assert.equal(isHakoneLegEditionEligible(4, 92), false);
  assert.equal(isHakoneLegEditionEligible(4, 93), true);
  assert.equal(isHakoneLegEditionEligible(4, 99), true);

  assert.equal(isHakoneLegEditionEligible(5, 91), false);
  assert.equal(isHakoneLegEditionEligible(5, 92), false);
  assert.equal(isHakoneLegEditionEligible(5, 93), true);
});

test("Leg 6, 8, 9, 10 preserve KGRR official historical records and enforce course cutoffs", () => {
  // Leg 6 Kanrei Domon bypass from 91st
  assert.equal(isHakoneLegEditionEligible(6, 90), false);
  assert.equal(isHakoneLegEditionEligible(6, 91), true);

  // Leg 8 preserves 73rd (1997 Furuta) and 88th (2012 Otsu)
  assert.equal(isHakoneLegEditionEligible(8, 73), true);
  assert.equal(isHakoneLegEditionEligible(8, 88), true);

  // Leg 9 preserves 84th (2008 Shinoto)
  assert.equal(isHakoneLegEditionEligible(9, 84), true);

  // Leg 10 Nihombashi course from 75th
  assert.equal(isHakoneLegEditionEligible(10, 74), false);
  assert.equal(isHakoneLegEditionEligible(10, 75), true);

  assert.equal(isHakoneLegEditionEligible(4, null), false);
  assert.equal(isHakoneLegEditionEligible(4, undefined), false);
});

test("open-entry detection catches OP notes and union teams without rejecting normal/null rows", () => {
  assert.equal(isHakoneOpenEntryResult({ notes: "OP", organizationNameSnapshot: "関東学生連合" }), true);
  assert.equal(isHakoneOpenEntryResult({ notes: "OP" }), true);
  assert.equal(isHakoneOpenEntryResult({ notes: "参考記録" }), true);
  assert.equal(isHakoneOpenEntryResult({ organizationNameSnapshot: "関東学生連合" }), true);
  assert.equal(isHakoneOpenEntryResult({ organizationNameJa: "関東学連選抜" }), true);

  assert.equal(isHakoneOpenEntryResult({ notes: null, organizationNameSnapshot: null, organizationNameJa: "青山学院大学" }), false);
  assert.equal(isHakoneOpenEntryResult({ notes: "区間賞 / 区間新", organizationNameJa: "東京国際大学" }), false);
});

test("buildHakoneLegRankingWhere enforces editionNumber >= 93 for leg 4 and preserves NULL notes/snapshots", () => {
  const where = buildHakoneLegRankingWhere(4, {
    personWhere: { OR: [{ nationality: null }, { nationality: "JPN" }] },
  });

  assert.deepEqual(where.race, {
    leg: 4,
    competitionEdition: {
      slug: { startsWith: "hakone-ekiden-" },
      editionNumber: { gte: 93 },
    },
  });
  assert.deepEqual(where.person, { OR: [{ nationality: null }, { nationality: "JPN" }] });
  assert.ok(Array.isArray(where.AND));
  assert.equal(where.AND.length, 3);

  // Explicitly ensure nullable columns include an OR: [{ col: null }, ...] branch
  // so SQL three-valued logic does not drop normal rows with NULL notes/snapshots.
  const [notesClause, snapshotClause, orgClause] = where.AND;
  assert.deepEqual(notesClause, {
    OR: [
      { notes: null },
      {
        AND: [{ notes: { not: "OP" } }, { NOT: { notes: { contains: "参考" } } }],
      },
    ],
  });
  assert.deepEqual(snapshotClause, {
    OR: [
      { organizationNameSnapshot: null },
      { organizationNameSnapshot: { notIn: [...HAKONE_OPEN_ENTRY_TEAM_NAMES] } },
    ],
  });
  assert.deepEqual(orgClause, {
    OR: [
      { organizationId: null },
      { organization: { is: { nameJa: { notIn: [...HAKONE_OPEN_ENTRY_TEAM_NAMES] } } } },
    ],
  });
});
