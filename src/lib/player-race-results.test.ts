import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPaginationItems,
  classifyRaceResultCategory,
  countRaceResultsByCategory,
  DESKTOP_RACE_RESULTS_PAGE_SIZE,
  getPaginationSliceBounds,
  MOBILE_RACE_RESULTS_PAGE_SIZE,
  shouldShowCategoryFilter,
} from "./player-race-results";

test("classifyRaceResultCategory maps all CompetitionType enum values accurately", () => {
  assert.equal(classifyRaceResultCategory("university_ekiden"), "ekiden");
  assert.equal(classifyRaceResultCategory("high_school_ekiden"), "ekiden");
  assert.equal(classifyRaceResultCategory("corporate_ekiden"), "ekiden");
  assert.equal(classifyRaceResultCategory("mixed_ekiden"), "ekiden");
  assert.equal(classifyRaceResultCategory("track_meet"), "track");
  assert.equal(classifyRaceResultCategory("road_race"), "road");
  assert.equal(classifyRaceResultCategory("marathon"), "road");
  assert.equal(classifyRaceResultCategory(null, "ekiden_leg"), "ekiden");
  assert.equal(classifyRaceResultCategory(null, "half_marathon"), "road");
  assert.equal(classifyRaceResultCategory(null, "m5000"), "track");
});

test("shouldShowCategoryFilter hides filter bar for <= 10 results or single-category athletes", () => {
  assert.equal(
    shouldShowCategoryFilter(["ekiden", "track", "road", "ekiden", "track", "road", "ekiden", "track", "road", "ekiden"]),
    false,
  );

  const fifteenTrack = Array.from({ length: 15 }, () => "track" as const);
  assert.equal(shouldShowCategoryFilter(fifteenTrack), false);

  const mixedEleven = [...Array.from({ length: 10 }, () => "track" as const), "ekiden" as const];
  assert.equal(shouldShowCategoryFilter(mixedEleven), true);
  assert.deepEqual(countRaceResultsByCategory(mixedEleven), {
    all: 11,
    ekiden: 1,
    track: 10,
    road: 0,
  });
});

test("getPaginationSliceBounds clamps out-of-range pages and computes display ranges", () => {
  assert.deepEqual(getPaginationSliceBounds(50, 1, DESKTOP_RACE_RESULTS_PAGE_SIZE), {
    currentPage: 1,
    totalPages: 3,
    startIndex: 0,
    endIndex: 20,
    displayStart: 1,
    displayEnd: 20,
  });

  assert.deepEqual(getPaginationSliceBounds(50, 3, DESKTOP_RACE_RESULTS_PAGE_SIZE), {
    currentPage: 3,
    totalPages: 3,
    startIndex: 40,
    endIndex: 50,
    displayStart: 41,
    displayEnd: 50,
  });

  assert.deepEqual(getPaginationSliceBounds(50, 99, MOBILE_RACE_RESULTS_PAGE_SIZE), {
    currentPage: 5,
    totalPages: 5,
    startIndex: 40,
    endIndex: 50,
    displayStart: 41,
    displayEnd: 50,
  });

  assert.deepEqual(getPaginationSliceBounds(0, 1, 20), {
    currentPage: 1,
    totalPages: 1,
    startIndex: 0,
    endIndex: 0,
    displayStart: 0,
    displayEnd: 0,
  });
});

test("buildPaginationItems renders full list for <= 7 pages and balanced ellipsis for > 7 pages", () => {
  assert.deepEqual(buildPaginationItems(1, 3), [1, 2, 3]);
  assert.deepEqual(buildPaginationItems(4, 7), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(buildPaginationItems(1, 12), [1, 2, 3, 4, "ellipsis", 12]);
  assert.deepEqual(buildPaginationItems(6, 12), [1, "ellipsis", 5, 6, 7, "ellipsis", 12]);
  assert.deepEqual(buildPaginationItems(11, 12), [1, "ellipsis", 9, 10, 11, 12]);
  // Never emit ellipsis for a single skipped number
  assert.deepEqual(buildPaginationItems(4, 8), [1, 2, 3, 4, 5, "ellipsis", 8]);
});
