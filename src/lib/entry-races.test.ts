import assert from "node:assert/strict";
import test from "node:test";
import {
  NON_ENTRY_RACE_WHERE,
  extractLegNumberFromEntryRaceSlug,
  isEntryOnlyRaceSlug,
  isLegEntryRaceSlug,
  parseLegEntryRow,
} from "./entry-races";

test("NON_ENTRY_RACE_WHERE excludes both suffix and per-leg infix entry slugs", () => {
  const notClauses = Array.isArray(NON_ENTRY_RACE_WHERE.NOT) ? NON_ENTRY_RACE_WHERE.NOT : [];
  assert.equal(
    notClauses.some((clause) => (clause.slug as { endsWith?: string } | undefined)?.endsWith === "-team-entry"),
    true,
  );
  assert.equal(
    notClauses.some((clause) => (clause.slug as { endsWith?: string } | undefined)?.endsWith === "-leg-entry"),
    true,
  );
  assert.equal(
    notClauses.some((clause) => (clause.slug as { contains?: string } | undefined)?.contains === "-leg-entry-"),
    true,
  );
});

test("isEntryOnlyRaceSlug detects entry-only races and preserves official legs", () => {
  assert.equal(isEntryOnlyRaceSlug("hakone-ekiden-103-team-entry"), true);
  assert.equal(isEntryOnlyRaceSlug("hakone-ekiden-103-leg-entry"), true);
  assert.equal(isEntryOnlyRaceSlug("hakone-ekiden-103-reserve-entry"), true);
  assert.equal(isEntryOnlyRaceSlug("hakone-ekiden-103-leg-2-entry"), true);
  assert.equal(isEntryOnlyRaceSlug("new-year-ekiden-71-leg-entry-4"), true);

  assert.equal(isEntryOnlyRaceSlug("hakone-ekiden-103-leg-1"), false);
  assert.equal(isEntryOnlyRaceSlug("hakone-ekiden-103-leg-10"), false);
  assert.equal(isEntryOnlyRaceSlug("new-year-ekiden-71-leg-4"), false);
  assert.equal(isEntryOnlyRaceSlug("kanto-ic-2026-m10000-final"), false);
});

test("isLegEntryRaceSlug and extractLegNumberFromEntryRaceSlug match both single and per-leg conventions", () => {
  assert.equal(isLegEntryRaceSlug("hakone-ekiden-103", "hakone-ekiden-103-leg-entry"), true);
  assert.equal(isLegEntryRaceSlug("hakone-ekiden-103", "hakone-ekiden-103-reserve-entry"), true);
  assert.equal(isLegEntryRaceSlug("hakone-ekiden-103", "hakone-ekiden-103-leg-5-entry"), true);
  assert.equal(isLegEntryRaceSlug("hakone-ekiden-103", "hakone-ekiden-103-leg-entry-5"), true);
  assert.equal(isLegEntryRaceSlug("hakone-ekiden-103", "hakone-ekiden-103-team-entry"), false);
  assert.equal(isLegEntryRaceSlug("hakone-ekiden-103", "hakone-ekiden-103-leg-5"), false);
  assert.equal(isLegEntryRaceSlug("hakone-ekiden-103", "new-year-ekiden-71-leg-entry"), false);

  assert.equal(extractLegNumberFromEntryRaceSlug("hakone-ekiden-103", "hakone-ekiden-103-leg-2-entry", 10), 2);
  assert.equal(extractLegNumberFromEntryRaceSlug("hakone-ekiden-103", "hakone-ekiden-103-leg-entry-10", 10), 10);
  assert.equal(extractLegNumberFromEntryRaceSlug("hakone-ekiden-103", "hakone-ekiden-103-leg-11-entry", 10), null);
});

test("parseLegEntryRow resolves Governance v2 single-race starters, reserves, and race-day changes", () => {
  // Single-race Governance v2 starter (rank = leg number, isStarter = false because mark is null)
  const starter = parseLegEntryRow({
    editionSlug: "hakone-ekiden-103",
    raceSlug: "hakone-ekiden-103-leg-entry",
    raceLeg: null,
    rank: 2,
    isRaceDayChange: false,
    notes: "区間エントリー",
    maxLeg: 10,
  });
  assert.equal(starter.assignedLeg, 2);
  assert.equal(starter.isReserve, false);
  assert.equal(starter.isRaceDayChange, false);

  // Explicit reserve
  const reserve = parseLegEntryRow({
    editionSlug: "hakone-ekiden-103",
    raceSlug: "hakone-ekiden-103-leg-entry",
    raceLeg: null,
    rank: null,
    isRaceDayChange: false,
    notes: "補欠",
    maxLeg: 10,
  });
  assert.equal(reserve.assignedLeg, null);
  assert.equal(reserve.isReserve, true);
  assert.equal(reserve.isRaceDayChange, false);

  // Race-day change IN via notes with replaced runner
  const changeIn = parseLegEntryRow({
    editionSlug: "hakone-ekiden-103",
    raceSlug: "hakone-ekiden-103-leg-entry",
    raceLeg: null,
    rank: 3,
    isRaceDayChange: false,
    notes: "当日変更 / 元: 山田太郎",
    maxLeg: 10,
  });
  assert.equal(changeIn.assignedLeg, 3);
  assert.equal(changeIn.isRaceDayChange, true);
  assert.equal(changeIn.replacedRunnerNote, "山田太郎");

  // Race-day change OUT
  const changeOut = parseLegEntryRow({
    editionSlug: "hakone-ekiden-103",
    raceSlug: "hakone-ekiden-103-leg-entry",
    raceLeg: null,
    rank: null,
    isRaceDayChange: true,
    notes: "補欠 / 当日変更OUT (元3区)",
    maxLeg: 10,
  });
  assert.equal(changeOut.assignedLeg, null);
  assert.equal(changeOut.isReserve, true);
  assert.equal(changeOut.isReplacedOut, true);
  assert.equal(changeOut.replacedFromLeg, 3);
  assert.equal(changeOut.isRaceDayChange, false);
});
