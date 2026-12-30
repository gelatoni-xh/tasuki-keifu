import test from "node:test";
import assert from "node:assert/strict";
import {
  COMPETITION_CATEGORY_KEYS,
  getCompetitionCategory,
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

test("category groupings cover all publicCompetitionTypes", () => {
  const seen = new Set<string>();
  for (const key of COMPETITION_CATEGORY_KEYS) {
    for (const type of getCompetitionTypesForCategory(key)) {
      seen.add(type);
    }
  }
  assert.equal(seen.size, publicCompetitionTypes.length);
});

test("track_meet competitions split into international, championship, invitational, and time trial", () => {
  assert.equal(getCompetitionCategory({ type: "track_meet", slug: "olympic-games" }), "international");
  assert.equal(getCompetitionCategory({ type: "track_meet", slug: "world-athletics-championships" }), "international");
  assert.equal(getCompetitionCategory({ type: "track_meet", slug: "asian-games" }), "international");
  assert.equal(getCompetitionCategory({ type: "track_meet", slug: "asian-athletics-championships" }), "international");

  assert.equal(
    getCompetitionCategory({ type: "track_meet", slug: "japanese-championships-5000m" }),
    "track_championship",
  );
  assert.equal(
    getCompetitionCategory({ type: "track_meet", slug: "kanto-intercollegiate-championships" }),
    "track_championship",
  );

  assert.equal(
    getCompetitionCategory({ type: "track_meet", slug: "seiko-golden-grand-prix" }),
    "track_invitational",
  );
  assert.equal(
    getCompetitionCategory({ type: "track_meet", slug: "athletics-challenge-cup" }),
    "track_invitational",
  );

  assert.equal(
    getCompetitionCategory({ type: "track_meet", slug: "nittaidai-long-distance-meet" }),
    "track_time_trial",
  );
  assert.equal(
    getCompetitionCategory({ type: "track_meet", slug: "hokuren-distance-challenge" }),
    "track_time_trial",
  );
  assert.equal(
    getCompetitionCategory({ type: "track_meet", slug: "march-taiko" }),
    "track_time_trial",
  );
});

test("matchesCompetitionCategory handles empty category, road/marathon split, and cross-category checks", () => {
  assert.equal(matchesCompetitionCategory({ type: "university_ekiden", slug: "hakone-ekiden" }, null), true);
  assert.equal(matchesCompetitionCategory({ type: "high_school_ekiden", slug: "national-high-school-ekiden" }, "school_mixed_ekiden"), true);
  assert.equal(matchesCompetitionCategory({ type: "mixed_ekiden", slug: "national-prefectural-ekiden-men" }, "school_mixed_ekiden"), true);
  assert.equal(matchesCompetitionCategory({ type: "road_race", slug: "hakone-qualifier" }, "road_race"), true);
  assert.equal(matchesCompetitionCategory({ type: "road_race", slug: "hakone-qualifier" }, "marathon"), false);
  assert.equal(matchesCompetitionCategory({ type: "marathon", slug: "tokyo-marathon" }, "marathon"), true);
  assert.equal(matchesCompetitionCategory({ type: "marathon", slug: "tokyo-marathon" }, "road_race"), false);
  assert.equal(matchesCompetitionCategory({ type: "track_meet", slug: "olympic-games" }, "international"), true);
  assert.equal(matchesCompetitionCategory({ type: "track_meet", slug: "olympic-games" }, "track_championship"), false);
  assert.equal(isCompetitionCategoryKey("invalid"), false);
});
