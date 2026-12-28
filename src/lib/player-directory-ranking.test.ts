import assert from "node:assert/strict";
import test from "node:test";
import {
  comparePlayerDirectoryCandidates,
  DEFAULT_PLAYER_DIRECTORY_SORT,
  getPersonalBestSortDiscipline,
  isNonDefaultPlayerSort,
  parsePlayerDirectorySort,
  scorePersonalBestQuality,
  scorePersonSearchRelevance,
  type PlayerSearchCandidate,
} from "./player-directory-ranking";

function makeCandidate(overrides: Partial<PlayerSearchCandidate> = {}): PlayerSearchCandidate {
  return {
    id: overrides.id ?? "p1",
    slug: overrides.slug ?? "kuroda-asahi",
    displayNameJa: overrides.displayNameJa ?? "黒田朝日",
    displayNameJaSearch: overrides.displayNameJaSearch ?? "黒田朝日",
    displayNameKana: overrides.displayNameKana ?? "くろだ あさひ",
    displayNameRoman: overrides.displayNameRoman ?? "Kuroda Asahi",
    displayNameZh: overrides.displayNameZh ?? null,
    displayNameEn: overrides.displayNameEn ?? null,
    directoryScore: overrides.directoryScore ?? 500,
    latestRaceAt: "latestRaceAt" in overrides ? (overrides.latestRaceAt ?? null) : new Date("2026-01-02T00:00:00Z"),
    nameVariants: overrides.nameVariants ?? [],
    bestSortPbMillis: "bestSortPbMillis" in overrides ? (overrides.bestSortPbMillis ?? null) : null,
  };
}

test("parsePlayerDirectorySort falls back to featured for unknown values", () => {
  assert.equal(parsePlayerDirectorySort(undefined), DEFAULT_PLAYER_DIRECTORY_SORT);
  assert.equal(parsePlayerDirectorySort(""), DEFAULT_PLAYER_DIRECTORY_SORT);
  assert.equal(parsePlayerDirectorySort("invalid"), DEFAULT_PLAYER_DIRECTORY_SORT);
  assert.equal(parsePlayerDirectorySort("recent"), "recent");
  assert.equal(parsePlayerDirectorySort("pb_10000m"), "pb_10000m");
  assert.equal(isNonDefaultPlayerSort("featured"), false);
  assert.equal(isNonDefaultPlayerSort("pb_5000m"), true);
  assert.equal(getPersonalBestSortDiscipline("pb_10000m"), "m10000");
  assert.equal(getPersonalBestSortDiscipline("pb_5000m"), "m5000");
  assert.equal(getPersonalBestSortDiscipline("pb_half"), "half_marathon");
  assert.equal(getPersonalBestSortDiscipline("featured"), null);
});

test("scorePersonalBestQuality rewards elite speed over raw PB count", () => {
  // 2-event specialist (5000m 13:09, 10000m 27:28)
  const specialistScore = scorePersonalBestQuality([
    { discipline: "m5000", markMillis: 789000 },
    { discipline: "m10000", markMillis: 1648000 },
  ]);

  // 6-event average runner (5000m 14:20, 10000m 29:45, half 65:00, marathon 2:15:00, 3000sc 8:55, 1500m 3:49)
  const manyPbsAverageScore = scorePersonalBestQuality([
    { discipline: "m5000", markMillis: 860000 },
    { discipline: "m10000", markMillis: 1785000 },
    { discipline: "half_marathon", markMillis: 3900000 },
    { discipline: "marathon", markMillis: 8100000 },
    { discipline: "m3000sc", markMillis: 535000 },
    { discipline: "m1500", markMillis: 229000 },
  ]);

  assert.ok(
    specialistScore > manyPbsAverageScore * 3,
    `Expected specialist (${specialistScore}) to far exceed multi-event average (${manyPbsAverageScore})`,
  );
});

test("scorePersonSearchRelevance ranks exact > prefix > substring across Simplified Chinese & Romaji", () => {
  const exactMatch = makeCandidate({
    id: "exact",
    displayNameJa: "黒田朝日",
    displayNameJaSearch: "黒田朝日",
    displayNameRoman: "Kuroda Asahi",
  });
  const prefixMatch = makeCandidate({
    id: "prefix",
    displayNameJa: "黒田然",
    displayNameJaSearch: "黒田然",
    displayNameRoman: "Kuroda Zen",
  });
  const substringMatch = makeCandidate({
    id: "sub",
    displayNameJa: "大黒田太郎",
    displayNameJaSearch: "大黒田太郎",
    displayNameRoman: "Okuroda Taro",
  });

  // Simplified Chinese exact query "黑田朝日" -> matches "黒田朝日"
  assert.equal(scorePersonSearchRelevance(exactMatch, "黑田朝日"), 4);
  // Prefix query "黑田" -> prefix beats substring
  assert.ok(scorePersonSearchRelevance(prefixMatch, "黑田") > scorePersonSearchRelevance(substringMatch, "黑田"));
  // Order-independent Romaji "Asahi Kuroda" -> matches "Kuroda Asahi"
  assert.equal(scorePersonSearchRelevance(exactMatch, "Asahi Kuroda"), 3);
});

test("comparePlayerDirectoryCandidates prioritizes relevance on featured search, and explicit sort otherwise", () => {
  const exactLowerScore = makeCandidate({
    id: "exact-low",
    displayNameJa: "佐藤",
    displayNameJaSearch: "佐藤",
    directoryScore: 100,
    latestRaceAt: new Date("2025-01-01T00:00:00Z"),
    bestSortPbMillis: 1750000,
  });
  const prefixHighScore = makeCandidate({
    id: "prefix-high",
    displayNameJa: "佐藤圭汰",
    displayNameJaSearch: "佐藤圭汰",
    directoryScore: 750,
    latestRaceAt: new Date("2026-09-25T00:00:00Z"),
    bestSortPbMillis: 1648000,
  });
  const missingPb = makeCandidate({
    id: "no-pb",
    displayNameJa: "佐藤太郎",
    displayNameJaSearch: "佐藤太郎",
    directoryScore: 900,
    latestRaceAt: null,
    bestSortPbMillis: null,
  });

  // Featured search: exact match beats higher-scored prefix match
  const featuredSearch = [prefixHighScore, exactLowerScore].sort((a, b) =>
    comparePlayerDirectoryCandidates(a, b, "featured", "佐藤"),
  );
  assert.deepEqual(
    featuredSearch.map((item) => item.id),
    ["exact-low", "prefix-high"],
  );

  // Recent sort: latestRaceAt desc, nulls last
  const recentSorted = [missingPb, exactLowerScore, prefixHighScore].sort((a, b) =>
    comparePlayerDirectoryCandidates(a, b, "recent", "佐藤"),
  );
  assert.deepEqual(
    recentSorted.map((item) => item.id),
    ["prefix-high", "exact-low", "no-pb"],
  );

  // PB sort: fastest markMillis asc, nulls last
  const pbSorted = [missingPb, exactLowerScore, prefixHighScore].sort((a, b) =>
    comparePlayerDirectoryCandidates(a, b, "pb_10000m", "佐藤"),
  );
  assert.deepEqual(
    pbSorted.map((item) => item.id),
    ["prefix-high", "exact-low", "no-pb"],
  );
});
