import assert from "node:assert/strict";
import test from "node:test";
import {
  compareOrganizationsForDirectory,
  isInactiveCorporateTeam,
  type SortableDirectoryOrganization,
} from "./public-organizations";

function makeOrganization(
  overrides: Partial<SortableDirectoryOrganization> & {
    nameJa: string;
    memberships?: number;
    teamCompetitionResults?: number;
    raceResults?: number;
  },
): SortableDirectoryOrganization {
  return {
    nameJa: overrides.nameJa,
    status: overrides.status ?? "pending",
    updatedAt: overrides.updatedAt ?? new Date("2026-12-20T00:00:00Z"),
    _count: overrides._count ?? {
      memberships: overrides.memberships ?? 0,
      teamCompetitionResults: overrides.teamCompetitionResults ?? 0,
      raceResults: overrides.raceResults ?? 0,
    },
  };
}

test("compareOrganizationsForDirectory does not pin a low-member verified school above high-member pending organizations", () => {
  const verifiedJhs = makeOrganization({
    nameJa: "池田町立池田中学校",
    status: "verified",
    memberships: 1,
    updatedAt: new Date("2026-12-25T02:43:10Z"),
  });
  const nittaidai = makeOrganization({
    nameJa: "日本体育大学",
    status: "pending",
    memberships: 226,
    teamCompetitionResults: 42,
    raceResults: 1357,
  });
  const tokai = makeOrganization({
    nameJa: "東海大学",
    status: "pending",
    memberships: 197,
    teamCompetitionResults: 45,
    raceResults: 1124,
  });

  const sorted = [verifiedJhs, tokai, nittaidai].sort(compareOrganizationsForDirectory);
  assert.deepEqual(
    sorted.map((org) => org.nameJa),
    ["日本体育大学", "東海大学", "池田町立池田中学校"],
  );
});

test("compareOrganizationsForDirectory uses verified status only as a tie-breaker when counts match", () => {
  const verifiedJhs = makeOrganization({
    nameJa: "池田町立池田中学校",
    status: "verified",
    memberships: 1,
    updatedAt: new Date("2026-12-20T00:00:00Z"),
  });
  const pendingJhs = makeOrganization({
    nameJa: "青葉中学校",
    status: "pending",
    memberships: 1,
    updatedAt: new Date("2026-12-25T00:00:00Z"),
  });

  const sorted = [pendingJhs, verifiedJhs].sort(compareOrganizationsForDirectory);
  assert.deepEqual(
    sorted.map((org) => org.nameJa),
    ["池田町立池田中学校", "青葉中学校"],
  );
});

test("compareOrganizationsForDirectory still demotes conflicting and missing organizations below normal ones", () => {
  const conflicting = makeOrganization({
    nameJa: "重複疑い大学",
    status: "conflicting",
    memberships: 100,
  });
  const missing = makeOrganization({
    nameJa: "欠損大学",
    status: "missing",
    memberships: 200,
  });
  const pending = makeOrganization({
    nameJa: "通常中学校",
    status: "pending",
    memberships: 1,
  });

  const sorted = [missing, conflicting, pending].sort(compareOrganizationsForDirectory);
  assert.deepEqual(
    sorted.map((org) => org.nameJa),
    ["通常中学校", "重複疑い大学", "欠損大学"],
  );
});

test("isInactiveCorporateTeam returns true only for inactive corporate teams", () => {
  assert.equal(isInactiveCorporateTeam({ type: "corporate_team", isActive: false }), true);
  assert.equal(isInactiveCorporateTeam({ type: "corporate_team", isActive: true }), false);
  assert.equal(isInactiveCorporateTeam({ type: "university", isActive: false }), false);
  assert.equal(isInactiveCorporateTeam({ type: "high_school", isActive: false }), false);
  assert.equal(isInactiveCorporateTeam(null), false);
});
