import assert from "node:assert/strict";
import test from "node:test";
import {
  shouldIndexCompetitionPage,
  shouldIndexCompetitionRacePage,
  shouldIndexOrganizationPage,
  shouldIndexPlayerPage,
} from "./seo";

test("shouldIndexPlayerPage rejects opaque person-* slugs regardless of tier", () => {
  assert.equal(
    shouldIndexPlayerPage({
      slug: "person-nittaidai331-eac8fce86799a8db358e",
      memberships: 5,
      personalBests: 5,
      results: 20,
    }),
    false,
  );
  assert.equal(
    shouldIndexPlayerPage({
      slug: "person-b4c4cd209289dc64",
      memberships: 1,
      personalBests: 0,
      results: 2,
    }),
    false,
  );
});

test("shouldIndexPlayerPage indexes readable slugs with meaningful data", () => {
  assert.equal(
    shouldIndexPlayerPage({
      slug: "kuroda-asahi",
      memberships: 2,
      personalBests: 3,
      results: 10,
    }),
    true,
  );
  assert.equal(
    shouldIndexPlayerPage({
      slug: "empty-player",
      memberships: 0,
      personalBests: 0,
      results: 0,
    }),
    false,
  );
  assert.equal(
    shouldIndexPlayerPage({
      slug: "single-result-stub",
      memberships: 1,
      personalBests: 0,
      results: 1,
    }),
    false,
  );
  assert.equal(
    shouldIndexPlayerPage({
      slug: "mid-tier-player",
      memberships: 2,
      personalBests: 1,
      results: 6,
    }),
    false,
  );
  assert.equal(
    shouldIndexPlayerPage({
      slug: "elite-high-schooler",
      memberships: 1,
      personalBests: 2,
      results: 10,
    }),
    true,
  );
  assert.equal(
    shouldIndexPlayerPage({
      slug: "veteran-runner",
      memberships: 2,
      personalBests: 0,
      results: 15,
    }),
    true,
  );
});

test("shouldIndexOrganizationPage rejects fallback slugs and thin stubs", () => {
  assert.equal(
    shouldIndexOrganizationPage({
      slug: "org-hokuren2025fukagawa-41c18971",
      type: "corporate_team",
      memberships: 20,
      raceResults: 50,
      teamResults: 5,
    }),
    false,
  );
  assert.equal(
    shouldIndexOrganizationPage({
      slug: "hs-sample-school",
      type: "high_school",
      memberships: 20,
      raceResults: 50,
      teamResults: 5,
    }),
    false,
  );
  assert.equal(
    shouldIndexOrganizationPage({
      slug: "tiny-stub-school",
      type: "high_school",
      memberships: 1,
      raceResults: 1,
      teamResults: 0,
    }),
    false,
  );
  assert.equal(
    shouldIndexOrganizationPage({
      slug: "aoyama-gakuin-university",
      type: "university",
      memberships: 3,
      raceResults: 5,
      teamResults: 1,
    }),
    true,
  );
});

test("shouldIndexCompetitionPage rejects 1-result stub editions", () => {
  assert.equal(
    shouldIndexCompetitionPage({ raceCount: 1, resultCount: 1, teamResultCount: 0 }),
    false,
  );
  assert.equal(
    shouldIndexCompetitionPage({ raceCount: 10, resultCount: 200, teamResultCount: 21 }),
    true,
  );
  assert.equal(
    shouldIndexCompetitionPage({ raceCount: 2, resultCount: 12, teamResultCount: 0 }),
    true,
  );
});

test("shouldIndexCompetitionRacePage indexes ekiden legs only and excludes track heats", () => {
  assert.equal(
    shouldIndexCompetitionRacePage({ competitionType: "university_ekiden", finisherCount: 20 }),
    true,
  );
  assert.equal(
    shouldIndexCompetitionRacePage({ competitionType: "high_school_ekiden", finisherCount: 47 }),
    true,
  );
  assert.equal(
    shouldIndexCompetitionRacePage({ competitionType: "corporate_ekiden", finisherCount: 37 }),
    true,
  );
  assert.equal(
    shouldIndexCompetitionRacePage({ competitionType: "university_ekiden", finisherCount: 2 }),
    false,
  );
  assert.equal(
    shouldIndexCompetitionRacePage({ competitionType: "track_meet", finisherCount: 35 }),
    false,
  );
  assert.equal(
    shouldIndexCompetitionRacePage({ competitionType: "road_race", finisherCount: 100 }),
    false,
  );
  assert.equal(
    shouldIndexCompetitionRacePage({ competitionType: "marathon", finisherCount: 50 }),
    false,
  );
});
