import assert from "node:assert/strict";
import test from "node:test";
import { markToMilliseconds } from "../../prisma/seed-helpers";
import {
  buildPlayerRelationScopeHash,
  isPlayerRelationCacheFresh,
} from "./player-relations/relation-cache-freshness";
import {
  isPublicOrganizationType,
  isVisibleInOrganizationsDirectory,
  publicOrganizationTypes,
} from "./public-organizations";
import { shouldIndexOrganizationPage } from "./seo";

test("publicOrganizationTypes excludes retired organization types and blocks indexing", () => {
  assert.deepEqual(publicOrganizationTypes, [
    "junior_high_school",
    "high_school",
    "university",
    "prefecture_representative",
    "corporate_team",
  ]);

  assert.equal(isPublicOrganizationType("university"), true);
  assert.equal(isPublicOrganizationType("corporate_team"), true);
  assert.equal(isPublicOrganizationType("club"), false);
  assert.equal(isPublicOrganizationType("student_union_select"), false);
  assert.equal(isPublicOrganizationType("company"), false);
  assert.equal(isPublicOrganizationType("unknown"), false);
  assert.equal(isPublicOrganizationType("organizer"), false);
  assert.equal(isPublicOrganizationType(null), false);

  assert.equal(
    shouldIndexOrganizationPage({
      slug: "aoyama-gakuin-university",
      type: "university",
      memberships: 20,
      raceResults: 40,
      teamResults: 5,
    }),
    true,
  );
  assert.equal(
    shouldIndexOrganizationPage({
      slug: "legacy-club",
      type: "club",
      memberships: 20,
      raceResults: 40,
      teamResults: 5,
    }),
    false,
  );
  assert.equal(
    shouldIndexOrganizationPage({
      slug: "legacy-unknown",
      type: "unknown",
      memberships: 5,
      raceResults: 10,
      teamResults: 1,
    }),
    false,
  );
});

test("isVisibleInOrganizationsDirectory hides zero-member non-prefecture organizations", () => {
  assert.equal(
    isVisibleInOrganizationsDirectory({ type: "prefecture_representative", _count: { memberships: 0 } }),
    true,
  );
  assert.equal(
    isVisibleInOrganizationsDirectory({ type: "corporate_team", _count: { memberships: 0 } }),
    false,
  );
  assert.equal(
    isVisibleInOrganizationsDirectory({ type: "university", _count: { memberships: 0 } }),
    false,
  );
  assert.equal(
    isVisibleInOrganizationsDirectory({ type: "high_school", _count: { memberships: 0 } }),
    false,
  );
  assert.equal(
    isVisibleInOrganizationsDirectory({ type: "corporate_team", _count: { memberships: 1 } }),
    true,
  );
  assert.equal(
    isVisibleInOrganizationsDirectory({ type: "club", _count: { memberships: 5 } }),
    false,
  );
});

test("PlayerRelationCache freshness invalidates immediately when player-detail scope or cache version advances", () => {
  const now = Date.parse("2026-12-14T10:10:00.000Z");
  const scopeV1 = "2026-12-14T10:00:00.000Z";
  const scopeV2 = "2026-12-14T10:05:00.000Z";

  assert.equal(buildPlayerRelationScopeHash("0"), "v2:scope:0");
  assert.equal(buildPlayerRelationScopeHash(scopeV1), `v2:scope:${scopeV1}`);

  // Fresh when sourceHash matches current version+scope and within TTL
  assert.equal(
    isPlayerRelationCacheFresh(
      {
        generatedAt: new Date("2026-12-14T10:01:00.000Z"),
        sourceHash: `v2:scope:${scopeV1}`,
      },
      scopeV1,
      now,
    ),
    true,
  );

  // Immediately stale when scope version advances even though TTL has not expired
  assert.equal(
    isPlayerRelationCacheFresh(
      {
        generatedAt: new Date("2026-12-14T10:01:00.000Z"),
        sourceHash: `v2:scope:${scopeV1}`,
      },
      scopeV2,
      now,
    ),
    false,
  );

  // Pre-v2 rows (legacy unversioned scope hash or null sourceHash) are invalidated immediately
  assert.equal(
    isPlayerRelationCacheFresh(
      {
        generatedAt: new Date("2026-12-14T10:09:00.000Z"),
        sourceHash: `scope:${scopeV1}`,
      },
      scopeV1,
      now,
    ),
    false,
  );
  assert.equal(
    isPlayerRelationCacheFresh(
      {
        generatedAt: new Date("2026-12-14T10:09:00.000Z"),
        sourceHash: null,
      },
      scopeV2,
      now,
    ),
    false,
  );

  // Expired by 30m TTL even when version+scope matches
  assert.equal(
    isPlayerRelationCacheFresh(
      {
        generatedAt: new Date("2026-12-14T09:30:00.000Z"),
        sourceHash: `v2:scope:${scopeV1}`,
      },
      scopeV1,
      now,
    ),
    false,
  );
});

test("extracted seed markToMilliseconds helper preserves parsing behavior", () => {
  assert.equal(markToMilliseconds("28:30.12"), (28 * 60 + 30) * 1000 + 120);
  assert.equal(markToMilliseconds("1:02:03"), (3600 + 120 + 3) * 1000);
  assert.equal(markToMilliseconds(""), null);
});
