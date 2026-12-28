import assert from "node:assert/strict";
import test from "node:test";
import {
  inferCurrentSchoolGrade,
  inferSchoolGraduationYear,
} from "./membership";
import {
  buildCurrentMemberGroups,
  buildFormerMemberGroups,
  type RosterMemberEntry,
} from "./organization-roster";

function makeEntry(
  id: string,
  name: string,
  opts: {
    startDate?: string | null;
    endDate?: string | null;
    startYear?: number | null;
    endYear?: number | null;
    endState?: "ongoing" | "ended" | "unknown";
    role?: "athlete" | "coach" | "staff";
    roleLabel?: string;
  } = {},
): RosterMemberEntry {
  return {
    item: {
      id,
      slug: id,
      name,
      searchText: name.toLowerCase(),
      roleLabel: opts.roleLabel ?? (opts.role === "coach" ? "監督" : "選手"),
      period: `${opts.startDate ?? opts.startYear ?? "-"} - ${opts.endDate ?? opts.endYear ?? "現在"}`,
      linkType: "organization_current_player",
    },
    membership: {
      startDate: opts.startDate ? new Date(`${opts.startDate}T00:00:00Z`) : null,
      endDate: opts.endDate ? new Date(`${opts.endDate}T00:00:00Z`) : null,
      startYear: opts.startYear ?? null,
      endYear: opts.endYear ?? null,
      endState: opts.endState ?? "unknown",
      role: opts.role ?? "athlete",
    },
  };
}

test("inferCurrentSchoolGrade handles academic year boundaries across university, high school, and junior high", () => {
  const dec2026 = new Date("2026-12-20T00:00:00Z");
  const jan2027 = new Date("2027-01-02T00:00:00Z"); // Hakone day — still 2026 academic year

  assert.equal(
    inferCurrentSchoolGrade(
      { startDate: new Date("2023-04-01T00:00:00Z"), endDate: new Date("2027-03-31T00:00:00Z"), endState: "unknown", role: "athlete" },
      "university",
      dec2026,
    ),
    4,
  );
  assert.equal(
    inferCurrentSchoolGrade(
      { startDate: new Date("2023-04-01T00:00:00Z"), endDate: new Date("2027-03-31T00:00:00Z"), endState: "unknown", role: "athlete" },
      "university",
      jan2027,
    ),
    4,
  );
  assert.equal(
    inferCurrentSchoolGrade(
      { startDate: new Date("2024-04-01T00:00:00Z"), endDate: new Date("2027-03-31T00:00:00Z"), endState: "unknown", role: "athlete" },
      "high_school",
      dec2026,
    ),
    3,
  );
  assert.equal(
    inferCurrentSchoolGrade(
      { startDate: new Date("2026-04-01T00:00:00Z"), endDate: new Date("2029-03-31T00:00:00Z"), endState: "unknown", role: "athlete" },
      "junior_high_school",
      dec2026,
    ),
    1,
  );
  // Coaches should not receive a student grade
  assert.equal(
    inferCurrentSchoolGrade(
      { startDate: new Date("2023-04-01T00:00:00Z"), endDate: null, endState: "ongoing", role: "coach" },
      "university",
      dec2026,
    ),
    null,
  );
});

test("buildCurrentMemberGroups orders university grades high-to-low (4 -> 1) and separates coaches", () => {
  const now = new Date("2026-12-20T00:00:00Z");
  const entries = [
    makeEntry("y1", "一年太郎", { startDate: "2026-04-01", endDate: "2030-03-31" }),
    makeEntry("y4", "四年次郎", { startDate: "2023-04-01", endDate: "2027-03-31" }),
    makeEntry("y2", "二年三郎", { startDate: "2025-04-01", endDate: "2029-03-31" }),
    makeEntry("y3", "三年四郎", { startDate: "2024-04-01", endDate: "2028-03-31" }),
    makeEntry("coach", "原晋", { startDate: "2004-04-01", endState: "ongoing", role: "coach", roleLabel: "監督" }),
  ];

  const groups = buildCurrentMemberGroups(entries, "university", "ja", now);
  assert.ok(groups);
  assert.deepEqual(
    groups.map((g) => ({ key: g.key, label: g.label, sublabel: g.sublabel, names: g.items.map((i) => i.name) })),
    [
      { key: "grade-4", label: "4年生", sublabel: "2023年度入学", names: ["四年次郎"] },
      { key: "grade-3", label: "3年生", sublabel: "2024年度入学", names: ["三年四郎"] },
      { key: "grade-2", label: "2年生", sublabel: "2025年度入学", names: ["二年三郎"] },
      { key: "grade-1", label: "1年生", sublabel: "2026年度入学", names: ["一年太郎"] },
      { key: "staff", label: "指導者・スタッフ", sublabel: undefined, names: ["原晋"] },
    ],
  );
  assert.equal(groups[4].items[0].badge, "監督");
});

test("buildCurrentMemberGroups localizes high school and junior high school grades cleanly", () => {
  const now = new Date("2026-12-20T00:00:00Z");
  const hsEntries = [
    makeEntry("h1", "A", { startDate: "2026-04-01", endDate: "2029-03-31" }),
    makeEntry("h3", "B", { startDate: "2024-04-01", endDate: "2027-03-31" }),
  ];
  const hsZh = buildCurrentMemberGroups(hsEntries, "high_school", "zh", now);
  assert.deepEqual(hsZh?.map((g) => g.label), ["高三", "高一"]);

  const jhZhHant = buildCurrentMemberGroups(hsEntries, "junior_high_school", "zh-Hant", now);
  assert.deepEqual(jhZhHant?.map((g) => g.label), ["國三", "國一"]);
});

test("buildFormerMemberGroups groups school alumni by graduation year descending", () => {
  const entries = [
    makeEntry("ob24", "卒業24", { startDate: "2020-04-01", endDate: "2024-03-31", endState: "ended" }),
    makeEntry("ob26", "卒業26", { startDate: "2022-04-01", endDate: "2026-03-31", endState: "ended" }),
    makeEntry("ob-unk", "不明OB", { startYear: 2018, endState: "ended" }),
    makeEntry("ob-coach", "元監督", { startDate: "2010-04-01", endDate: "2020-03-31", endState: "ended", role: "coach" }),
  ];

  assert.equal(inferSchoolGraduationYear(entries[1].membership, "university"), 2026);
  const groups = buildFormerMemberGroups(entries, "university", "ja", new Date("2026-12-20T00:00:00Z"));
  assert.ok(groups);
  assert.deepEqual(
    groups.map((g) => ({ key: g.key, label: g.label })),
    [
      { key: "cohort-2026", label: "2026年卒" },
      { key: "cohort-2024", label: "2024年卒" },
      { key: "cohort-unknown", label: "卒業年不明" },
      { key: "staff", label: "指導者・スタッフ" },
    ],
  );
});

test("buildFormerMemberGroups routes future graduation years to unknown instead of fabricating future cohorts", () => {
  const entries = [
    makeEntry("ob26", "卒業26", { startDate: "2022-04-01", endDate: "2026-03-31", endState: "ended" }),
    makeEntry("dropout28", "途中退学28", { startDate: "2024-04-01", endDate: "2028-03-31", endState: "ended" }),
    makeEntry("future30", "未来30", { startDate: "2026-04-01", endDate: "2030-03-31", endState: "ended" }),
    makeEntry("future27", "翌春27", { startDate: "2023-04-01", endDate: "2027-03-31", endState: "ended" }),
  ];

  const dec2026Groups = buildFormerMemberGroups(entries, "university", "ja", new Date("2026-12-28T00:00:00Z"));
  assert.ok(dec2026Groups);
  assert.deepEqual(
    dec2026Groups.map((g) => ({ key: g.key, names: g.items.map((i) => i.name) })),
    [
      { key: "cohort-2026", names: ["卒業26"] },
      { key: "cohort-unknown", names: ["途中退学28", "未来30", "翌春27"] },
    ],
  );

  // Once the 2027 academic year starts (April 1, 2027), 2027年卒 becomes a completed cohort
  const apr2027Groups = buildFormerMemberGroups(entries, "university", "ja", new Date("2027-04-01T00:00:00Z"));
  assert.ok(apr2027Groups);
  assert.deepEqual(
    apr2027Groups.map((g) => ({ key: g.key, names: g.items.map((i) => i.name) })),
    [
      { key: "cohort-2027", names: ["翌春27"] },
      { key: "cohort-2026", names: ["卒業26"] },
      { key: "cohort-unknown", names: ["途中退学28", "未来30"] },
    ],
  );
});

test("corporate teams keep flat layout when athletes-only and skip graduation grouping for former", () => {
  const now = new Date("2026-12-20T00:00:00Z");
  const athletesOnly = [makeEntry("c1", "実業団選手", { startDate: "2024-04-01", endState: "ongoing" })];
  assert.equal(buildCurrentMemberGroups(athletesOnly, "corporate_team", "ja", now), undefined);
  assert.equal(buildFormerMemberGroups(athletesOnly, "corporate_team", "ja"), undefined);
});
