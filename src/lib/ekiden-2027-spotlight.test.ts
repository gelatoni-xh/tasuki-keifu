import assert from "node:assert/strict";
import test from "node:test";
import { buildEkiden2027SpotlightIndex } from "@/lib/ekiden-2027-spotlight-builder";
import type { EkidenLegLineupData } from "@/lib/hub-live-status";
import type { NewYear71TeamEntry } from "@/lib/new-year-71-diagnostics";
import type { Hakone103TeamEntry } from "@/lib/seo-hubs";

const HAKONE_TEAMS: Hakone103TeamEntry[] = [
  {
    slug: "aoyama-gakuin-university",
    nameJa: "青山学院大学",
    nameKana: "あおやまがくいんだいがく",
    nameRoman: "Aoyama Gakuin",
    nameZh: "青山学院大学",
    nameEn: "Aoyama Gakuin University",
    type: "university",
    orderIndex: 0,
    hasOrgPage: true,
    runners: [
      {
        personId: "p-matsuda",
        slug: "matsuda-yuma",
        nameJa: "松田祐真",
        nameZh: null,
        nameEn: "MATSUDA Yuma",
        displayNameKana: "マツダ ユウマ",
        grade: 2,
        isCaptain: false,
        teamSlug: "aoyama-gakuin-university",
        teamNameJa: "青山学院大学",
        teamNameKana: null,
        teamNameRoman: null,
        teamNameZh: null,
        teamNameEn: null,
        realUniversity: null,
        highSchool: {
          slug: "omuta-high-school",
          nameJa: "大牟田高校",
          nameKana: null,
          nameRoman: null,
          nameZh: null,
          nameEn: "Omuta High School",
          prefecture: "福岡県",
        },
        pb5000: "13:50.00",
        pb10000: "28:34.56",
        pbHalf: "1:02:10",
      },
      {
        personId: "p-hiramatsu",
        slug: "kyosuke-hiramatsu",
        nameJa: "平松享祐",
        nameZh: null,
        nameEn: "HIRAMATSU Kyosuke",
        displayNameKana: "ヒラマツ キョウスケ",
        grade: 4,
        isCaptain: false,
        teamSlug: "aoyama-gakuin-university",
        teamNameJa: "青山学院大学",
        teamNameKana: null,
        teamNameRoman: null,
        teamNameZh: null,
        teamNameEn: null,
        realUniversity: null,
        highSchool: {
          slug: "omuta-high-school",
          nameJa: "大牟田高校",
          nameKana: null,
          nameRoman: null,
          nameZh: null,
          nameEn: "Omuta High School",
          prefecture: "福岡県",
        },
        pb5000: null,
        pb10000: "28:21.65",
        pbHalf: "1:02:04",
      },
    ],
  },
];

const HAKONE_LINEUP: EkidenLegLineupData = {
  totalLegs: 10,
  hasData: true,
  starterCount: 1,
  reserveCount: 1,
  raceDayChangeCount: 0,
  hasActualLiveOverrides: false,
  teams: [
    {
      team: {
        slug: "aoyama-gakuin-university",
        nameJa: "青山学院大学",
        type: "university",
        hasOrgPage: true,
      },
      orderIndex: 0,
      legs: [
        {
          leg: 5,
          runner: {
            personId: "p-matsuda",
            slug: "matsuda-yuma",
            nameJa: "松田祐真",
            nameZh: null,
            nameEn: "MATSUDA Yuma",
            displayNameKana: "マツダ ユウマ",
            grade: 2,
            isCaptain: false,
            isRookie: false,
            pb5000: "13:50.00",
            pb10000: "28:34.56",
            pbHalf: "1:02:10",
          },
          isRaceDayChange: false,
          replacedRunnerName: null,
          isActualLiveRun: false,
          liveMark: null,
          liveRank: null,
          notes: null,
        },
      ],
      reserves: [
        {
          personId: "p-hiramatsu",
          slug: "kyosuke-hiramatsu",
          nameJa: "平松享祐",
          nameZh: null,
          nameEn: "HIRAMATSU Kyosuke",
          displayNameKana: "ヒラマツ キョウスケ",
          grade: 4,
          isCaptain: false,
          isRookie: false,
          pb5000: null,
          pb10000: "28:21.65",
          pbHalf: "1:02:04",
          isReplacedOut: false,
          replacedFromLeg: null,
          notes: null,
        },
      ],
      raceDayChangeCount: 0,
    },
  ],
};

const NEW_YEAR_TEAMS: NewYear71TeamEntry[] = [
  {
    slug: "gmo-internet-group",
    nameJa: "GMOインターネットグループ",
    nameKana: null,
    nameRoman: "GMO Internet Group",
    nameZh: null,
    nameEn: "GMO Internet Group",
    type: "corporate_team",
    region: "east",
    lastYearRank: 1,
    runners: [
      {
        personId: "p-kuroda",
        slug: "asahi-kuroda",
        nameJa: "黒田朝日",
        nameZh: null,
        nameEn: "KURODA Asahi",
        displayNameKana: null,
        isRookie: true,
        isCaptain: false,
        teamTenureYear: 1,
        teamJoinedYear: 2026,
        teamSlug: "gmo-internet-group",
        teamNameJa: "GMOインターネットグループ",
        teamNameKana: null,
        teamNameRoman: null,
        teamNameZh: null,
        teamNameEn: null,
        university: {
          slug: "aoyama-gakuin-university",
          nameJa: "青山学院大学",
          nameKana: null,
          nameRoman: null,
          nameZh: null,
          nameEn: "Aoyama Gakuin University",
        },
        highSchool: {
          slug: "tamano-konan-high-school",
          nameJa: "玉野光南高校",
          nameKana: null,
          nameRoman: null,
          nameZh: null,
          nameEn: "Tamano Konan High School",
        },
        pb5000: "13:29.56",
        pb10000: "27:37.62",
        pbHalf: "1:01:39",
      },
    ],
  },
];

const NEW_YEAR_LINEUP: EkidenLegLineupData = {
  totalLegs: 7,
  hasData: true,
  starterCount: 1,
  reserveCount: 0,
  raceDayChangeCount: 0,
  hasActualLiveOverrides: false,
  teams: [
    {
      team: {
        slug: "gmo-internet-group",
        nameJa: "GMOインターネットグループ",
        type: "corporate_team",
        hasOrgPage: true,
      },
      orderIndex: 0,
      legs: [
        {
          leg: 5,
          runner: {
            personId: "p-kuroda",
            slug: "asahi-kuroda",
            nameJa: "黒田朝日",
            nameZh: null,
            nameEn: "KURODA Asahi",
            displayNameKana: null,
            grade: null,
            isCaptain: false,
            isRookie: true,
            pb5000: "13:29.56",
            pb10000: "27:37.62",
            pbHalf: "1:01:39",
          },
          isRaceDayChange: false,
          replacedRunnerName: null,
          isActualLiveRun: false,
          liveMark: null,
          liveRank: null,
          notes: null,
        },
      ],
      reserves: [],
      raceDayChangeCount: 0,
    },
  ],
};

test("buildEkiden2027SpotlightIndex maps high school alumni, university own+OB, corporate team, and players", () => {
  const index = buildEkiden2027SpotlightIndex({
    hakoneTeams: HAKONE_TEAMS,
    hakoneLineup: HAKONE_LINEUP,
    newYearTeams: NEW_YEAR_TEAMS,
    newYearLineup: NEW_YEAR_LINEUP,
  });

  // High school spotlight shows both starter (leg 5) and reserve cleanly sorted starter-first
  const omuta = index.byOrgSlug.get("omuta-high-school");
  assert.ok(omuta);
  assert.equal(omuta.sections.length, 1);
  assert.equal(omuta.sections[0].edition, "hakone-2027");
  assert.equal(omuta.sections[0].relation, "alumni");
  assert.equal(omuta.sections[0].starterCount, 1);
  assert.equal(omuta.sections[0].reserveCount, 1);
  assert.equal(omuta.sections[0].runners[0].slug, "matsuda-yuma");
  assert.equal(omuta.sections[0].runners[0].role, "starter");
  assert.equal(omuta.sections[0].runners[0].leg, 5);
  assert.equal(omuta.sections[0].runners[1].slug, "kyosuke-hiramatsu");
  assert.equal(omuta.sections[0].runners[1].role, "reserve");
  assert.equal(omuta.sections[0].hubDeepLinkQuery, "tab=pipeline&school=omuta-high-school");

  // University spotlight has BOTH own Hakone 103 team AND New Year 71 alumni OB
  const aogaku = index.byOrgSlug.get("aoyama-gakuin-university");
  assert.ok(aogaku);
  assert.equal(aogaku.sections.length, 2);
  assert.equal(aogaku.sections[0].edition, "hakone-2027");
  assert.equal(aogaku.sections[0].relation, "own-team");
  assert.equal(aogaku.sections[1].edition, "new-year-ekiden-2027");
  assert.equal(aogaku.sections[1].relation, "alumni");
  assert.equal(aogaku.sections[1].runners[0].slug, "asahi-kuroda");
  assert.equal(aogaku.sections[1].runners[0].leg, 5);
  assert.equal(aogaku.sections[1].runners[0].teamTenureYear, 1);
  assert.equal(aogaku.sections[1].runners[0].teamJoinedYear, 2026);

  // Player badges map starters & reserves cleanly
  const matsudaBadges = index.byPersonId.get("p-matsuda");
  assert.ok(matsudaBadges && matsudaBadges.length === 1);
  assert.equal(matsudaBadges[0].edition, "hakone-2027");
  assert.equal(matsudaBadges[0].leg, 5);

  const kurodaBadges = index.byPersonId.get("p-kuroda");
  assert.ok(kurodaBadges && kurodaBadges.length === 1);
  assert.equal(kurodaBadges[0].edition, "new-year-ekiden-2027");
  assert.equal(kurodaBadges[0].leg, 5);
});
