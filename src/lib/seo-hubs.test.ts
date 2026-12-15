import assert from "node:assert/strict";
import test from "node:test";
import {
  FEATURED_COMPARE_PAIRS,
  isSeoHubSlug,
  isSeoRankingSlug,
  parseComparePair,
  parseHakoneLegSlug,
  parsePbRankingSlug,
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
  assert.equal(parsePbRankingSlug("pb-400m"), null);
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
