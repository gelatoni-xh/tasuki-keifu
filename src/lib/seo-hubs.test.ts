import assert from "node:assert/strict";
import test from "node:test";
import {
  FEATURED_COMPARE_PAIRS,
  isForeignNationality,
  isSeoHubSlug,
  isSeoRankingSlug,
  parseComparePair,
  parseHakoneLegSlug,
  parsePbRankingSlug,
  parseRankingScope,
  parseSeasonRankingSlug,
  SEO_HUB_SLUGS,
  SEO_RANKING_SLUGS,
} from "./seo-hubs";

test("SEO hub and ranking slug parsers validate canonical slugs", () => {
  for (const slug of SEO_HUB_SLUGS) {
    assert.equal(isSeoHubSlug(slug), true);
  }
  assert.equal(isSeoHubSlug("hakone-2027"), true);
  assert.equal(isSeoHubSlug("new-year-ekiden-2027"), true);
  assert.equal(isSeoHubSlug("high-school-ekiden-2026"), false);
  assert.equal(isSeoHubSlug("unknown-hub"), false);

  for (const slug of SEO_RANKING_SLUGS) {
    assert.equal(isSeoRankingSlug(slug), true);
  }
  assert.equal(parseHakoneLegSlug("hakone-leg-5"), 5);
  assert.equal(parseHakoneLegSlug("hakone-leg-11"), null);
  assert.equal(parsePbRankingSlug("pb-10000m")?.discipline, "m10000");
  assert.equal(parsePbRankingSlug("pb-marathon")?.discipline, "marathon");
  assert.equal(parsePbRankingSlug("pb-400m"), null);
  assert.deepEqual(parseSeasonRankingSlug("2026-5000m"), { year: 2026, discipline: "m5000", label: "5000m" });
  assert.deepEqual(parseSeasonRankingSlug("2026-10000m"), { year: 2026, discipline: "m10000", label: "10000m" });
  assert.deepEqual(parseSeasonRankingSlug("2026-half-marathon"), { year: 2026, discipline: "half_marathon", label: "Half Marathon" });
  assert.deepEqual(parseSeasonRankingSlug("2026-marathon"), { year: 2026, discipline: "marathon", label: "Marathon" });
  assert.equal(parseSeasonRankingSlug("2025-5000m"), null);
});

test("FEATURED_COMPARE_PAIRS all parse cleanly into distinct left/right slugs", () => {
  assert.ok(FEATURED_COMPARE_PAIRS.length >= 10);
  for (const pair of FEATURED_COMPARE_PAIRS) {
    const parsed = parseComparePair(pair);
    assert.ok(parsed, `Expected valid pair: ${pair}`);
    assert.notEqual(parsed.leftSlug, parsed.rightSlug);
  }
  assert.equal(parseComparePair("invalid-pair"), null);
});

test("ranking scope parser and sparse nationality helper behave as expected", () => {
  assert.equal(parseRankingScope(undefined, "jp"), "jp");
  assert.equal(parseRankingScope("all", "jp"), "all");
  assert.equal(parseRankingScope("jp", "all"), "jp");
  assert.equal(parseRankingScope(["all", "jp"], "jp"), "all");
  assert.equal(parseRankingScope("invalid", "all"), "all");

  assert.equal(isForeignNationality(null), false);
  assert.equal(isForeignNationality(undefined), false);
  assert.equal(isForeignNationality(""), false);
  assert.equal(isForeignNationality("JPN"), false);
  assert.equal(isForeignNationality("jpn"), false);
  assert.equal(isForeignNationality("KEN"), true);
  assert.equal(isForeignNationality("USA"), true);
});
