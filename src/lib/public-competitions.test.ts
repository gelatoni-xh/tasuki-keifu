import test from "node:test";
import assert from "node:assert/strict";
import {
  COMPETITION_CATEGORY_KEYS,
  getCompetitionCategoryForType,
  getCompetitionTypesForCategory,
  isCompetitionCategoryKey,
  matchesCompetitionCategory,
  publicCompetitionTypes,
} from "./public-competitions";

test("every publicCompetitionType maps to a valid CompetitionCategoryKey", () => {
  for (const type of publicCompetitionTypes) {
    const category = getCompetitionCategoryForType(type);
    assert.ok(category, `missing category for ${type}`);
    assert.ok(isCompetitionCategoryKey(category));
    assert.ok(getCompetitionTypesForCategory(category).includes(type));
    assert.equal(matchesCompetitionCategory(type, category), true);
  }
});

test("category groupings partition publicCompetitionTypes without overlap", () => {
  const seen = new Set<string>();
  for (const key of COMPETITION_CATEGORY_KEYS) {
    for (const type of getCompetitionTypesForCategory(key)) {
      assert.equal(seen.has(type), false, `duplicate type ${type}`);
      seen.add(type);
    }
  }
  assert.equal(seen.size, publicCompetitionTypes.length);
});

test("matchesCompetitionCategory handles empty category and cross-category checks", () => {
  assert.equal(matchesCompetitionCategory("university_ekiden", null), true);
  assert.equal(matchesCompetitionCategory("high_school_ekiden", "school_mixed_ekiden"), true);
  assert.equal(matchesCompetitionCategory("mixed_ekiden", "school_mixed_ekiden"), true);
  assert.equal(matchesCompetitionCategory("road_race", "road_marathon"), true);
  assert.equal(matchesCompetitionCategory("marathon", "road_marathon"), true);
  assert.equal(matchesCompetitionCategory("track_meet", "university_ekiden"), false);
  assert.equal(isCompetitionCategoryKey("invalid"), false);
});
