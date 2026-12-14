import { prisma } from "@/lib/prisma";
import { getCachedValue } from "@/lib/server-cache";
import { getTasukiTheme } from "@/lib/tasuki-colors";

const GRID_POOL_CACHE_TTL_MS = 1000 * 60 * 30;

export type GridCriterionKind = "university" | "high_school" | "corporate" | "milestone";

export type GridCriterion = {
  id: string;
  kind: GridCriterionKind;
  orgSlug?: string;
  labelJa: string;
  labelZh: string;
  labelZhHant: string;
  labelKo: string;
  labelEn: string;
  sublabelJa?: string;
  color: string;
};

export type GridAthleteRecord = {
  id: string;
  slug: string;
  displayNameJa: string;
  displayNameKana: string | null;
  displayNameRoman: string | null;
  orgSlugs: Set<string>;
  primaryOrgNameJa: string | null;
  primaryOrgType: string | null;
  pb5000Millis: number | null;
  pb10000Millis: number | null;
  pb10000Mark: string | null;
  pbHalfMillis: number | null;
  ranHakoneOutward: boolean;
  ranHakoneReturn: boolean;
  inHakone103Entry: boolean;
  starScore: number;
};

const COLUMN_UNIVERSITIES: Array<{
  slug: string;
  ja: string;
  zh: string;
  zhHant: string;
  ko: string;
  en: string;
}> = [
  { slug: "aoyama-gakuin-university", ja: "青山学院大学", zh: "青山学院大学", zhHant: "青山學院大學", ko: "아오야마가쿠인대", en: "Aoyama Gakuin" },
  { slug: "komazawa-university", ja: "駒澤大学", zh: "驹泽大学", zhHant: "駒澤大學", ko: "고마자와대", en: "Komazawa" },
  { slug: "chuo-university", ja: "中央大学", zh: "中央大学", zhHant: "中央大學", ko: "주오대", en: "Chuo Univ." },
  { slug: "waseda-university", ja: "早稲田大学", zh: "早稻田大学", zhHant: "早稻田大學", ko: "와세다대", en: "Waseda" },
  { slug: "kokugakuin-university", ja: "國學院大學", zh: "国学院大学", zhHant: "國學院大學", ko: "고쿠가쿠인대", en: "Kokugakuin" },
  { slug: "toyo-university", ja: "東洋大学", zh: "东洋大学", zhHant: "東洋大學", ko: "도요대", en: "Toyo Univ." },
  { slug: "juntendo-university", ja: "順天堂大学", zh: "顺天堂大学", zhHant: "順天堂大學", ko: "준텐도대", en: "Juntendo" },
  { slug: "hosei-university", ja: "法政大学", zh: "法政大学", zhHant: "法政大學", ko: "호세대", en: "Hosei Univ." },
  { slug: "tokai-university", ja: "東海大学", zh: "东海大学", zhHant: "東海大學", ko: "도카이대", en: "Tokai Univ." },
  { slug: "nippon-sport-science-university", ja: "日本体育大学", zh: "日本体育大学", zhHant: "日本體育大學", ko: "일본체육대", en: "Nittaidai" },
  { slug: "soka-university", ja: "創価大学", zh: "创价大学", zhHant: "創價大學", ko: "소카대", en: "Soka Univ." },
  { slug: "teikyo-university", ja: "帝京大学", zh: "帝京大学", zhHant: "帝京大學", ko: "데이쿄대", en: "Teikyo Univ." },
  { slug: "josai-university", ja: "城西大学", zh: "城西大学", zhHant: "城西大學", ko: "조사이다이", en: "Josai Univ." },
  { slug: "nihon-university", ja: "日本大学", zh: "日本大学", zhHant: "日本大學", ko: "니혼대", en: "Nihon Univ." },
  { slug: "meiji-university", ja: "明治大学", zh: "明治大学", zhHant: "明治大學", ko: "메이지대", en: "Meiji Univ." },
];

const ROW_HIGH_SCHOOLS: Array<{
  slug: string;
  ja: string;
  zh: string;
  zhHant: string;
  ko: string;
  en: string;
}> = [
  { slug: "gakuho-ishikawa-high-school", ja: "学法石川高校", zh: "学法石川高中", zhHant: "學法石川高中", ko: "가쿠호이시카와고", en: "Gakuho Ishikawa HS" },
  { slug: "saku-chosei-high-school", ja: "佐久長聖高校", zh: "佐久长圣高中", zhHant: "佐久長聖高中", ko: "사쿠초세이고", en: "Saku Chosei HS" },
  { slug: "sendai-ikuei-high-school", ja: "仙台育英高校", zh: "仙台育英高中", zhHant: "仙台育英高中", ko: "센다이이쿠에이고", en: "Sendai Ikuei HS" },
  { slug: "saitama-sakae-high-school", ja: "埼玉栄高校", zh: "埼玉荣高中", zhHant: "埼玉榮高中", ko: "사이타마사카에고", en: "Saitama Sakae HS" },
  { slug: "suijo-high-school", ja: "水城高校", zh: "水城高中", zhHant: "水城高中", ko: "스이조고", en: "Suijo HS" },
  { slug: "sapporo-yamanote-high-school", ja: "札幌山の手高校", zh: "札幌山之手高中", zhHant: "札幌山之手高中", ko: "삿포로야마노테고", en: "Sapporo Yamanote HS" },
  { slug: "tokyo-nodai-daini-high-school", ja: "東農大二高校", zh: "东农大二高", zhHant: "東農大二高", ko: "도노다이니고", en: "Tokyo Nodai Daini HS" },
  { slug: "rakunan-high-school", ja: "洛南高校", zh: "洛南高中", zhHant: "洛南高中", ko: "라쿠난고", en: "Rakunan HS" },
  { slug: "kyushu-gakuin-high-school", ja: "九州学院高校", zh: "九州学院高中", zhHant: "九州學院高中", ko: "규슈가쿠인고", en: "Kyushu Gakuin HS" },
  { slug: "tosu-technical-high-school", ja: "鳥栖工業高校", zh: "鸟栖工业高中", zhHant: "鳥栖工業高中", ko: "도스공고", en: "Tosu Tech HS" },
];

const ROW_CORPORATES: Array<{
  slug: string;
  ja: string;
  zh: string;
  zhHant: string;
  ko: string;
  en: string;
}> = [
  { slug: "toyota-motor", ja: "トヨタ自動車", zh: "丰田汽车", zhHant: "豐田汽車", ko: "도요타자동차", en: "Toyota Motor" },
  { slug: "asahi-kasei", ja: "旭化成", zh: "旭化成", zhHant: "旭化成", ko: "아사히카세이", en: "Asahi Kasei" },
  { slug: "gmo-internet-group", ja: "GMOインターネット", zh: "GMO", zhHant: "GMO", ko: "GMO 인터넷", en: "GMO Internet" },
  { slug: "sg-holdings", ja: "SGホールディングス", zh: "SG Holdings", zhHant: "SG Holdings", ko: "SG홀딩스", en: "SG Holdings" },
  { slug: "commodi-iida", ja: "コモディイイダ", zh: "Comodi-Iida", zhHant: "Comodi-Iida", ko: "코모디이다", en: "Comodi-Iida" },
  { slug: "sunbellex", ja: "サンベルクス", zh: "Sunbellex", zhHant: "Sunbellex", ko: "선벨렉스", en: "Sunbellex" },
  { slug: "subaru", ja: "SUBARU", zh: "SUBARU", zhHant: "SUBARU", ko: "스바루", en: "SUBARU" },
  { slug: "konica-minolta", ja: "コニカミノルタ", zh: "柯尼卡美能达", zhHant: "柯尼卡美能達", ko: "코니카미놀타", en: "Konica Minolta" },
];

const ROW_MILESTONES: GridCriterion[] = [
  {
    id: "ms:sub28-10000m",
    kind: "milestone",
    labelJa: "10000m 28分切り",
    labelZh: "10000m 破28分",
    labelZhHant: "10000m 破28分",
    labelKo: "10000m 27분대",
    labelEn: "Sub-28:00 10000m",
    sublabelJa: "PB 27分台以下",
    color: "#0c1117",
  },
  {
    id: "ms:sub1340-5000m",
    kind: "milestone",
    labelJa: "5000m 13分40秒切り",
    labelZh: "5000m 破13分40秒",
    labelZhHant: "5000m 破13分40秒",
    labelKo: "5000m 13분40초 미만",
    labelEn: "Sub-13:40 5000m",
    sublabelJa: "PB 13:39.99以下",
    color: "#0c1117",
  },
  {
    id: "ms:sub62-half",
    kind: "milestone",
    labelJa: "ハーフ 62分切り",
    labelZh: "半马 破62分",
    labelZhHant: "半馬 破62分",
    labelKo: "하프 62분 미만",
    labelEn: "Sub-62:00 Half",
    sublabelJa: "PB 1:01:59以下",
    color: "#0c1117",
  },
  {
    id: "ms:hakone-outward",
    kind: "milestone",
    labelJa: "箱根駅伝 往路(1〜5区)",
    labelZh: "箱根驿传 往路(1–5区)",
    labelZhHant: "箱根驛傳 往路(1–5區)",
    labelKo: "하코네 왕로(1–5구)",
    labelEn: "Hakone Outward (1–5)",
    sublabelJa: "往路出走経験",
    color: "#0c1117",
  },
  {
    id: "ms:hakone-return",
    kind: "milestone",
    labelJa: "箱根駅伝 復路(6〜10区)",
    labelZh: "箱根驿传 复路(6–10区)",
    labelZhHant: "箱根驛傳 復路(6–10區)",
    labelKo: "하코네 복로(6–10구)",
    labelEn: "Hakone Return (6–10)",
    sublabelJa: "復路出走経験",
    color: "#0c1117",
  },
  {
    id: "ms:hakone-103-entry",
    kind: "milestone",
    labelJa: "第103回箱根 エントリー",
    labelZh: "第103回箱根 名单入围",
    labelZhHant: "第103回箱根 名單入圍",
    labelKo: "제103회 하코네 엔트리",
    labelEn: "103rd Hakone Entry",
    sublabelJa: "2027年チーム登録",
    color: "#0c1117",
  },
];

function buildAllCriteria(): { cols: GridCriterion[]; rows: GridCriterion[] } {
  const cols: GridCriterion[] = COLUMN_UNIVERSITIES.map((u) => ({
    id: `org:${u.slug}`,
    kind: "university",
    orgSlug: u.slug,
    labelJa: u.ja,
    labelZh: u.zh,
    labelZhHant: u.zhHant,
    labelKo: u.ko,
    labelEn: u.en,
    color: getTasukiTheme(u.ja, "university").primary,
  }));

  const hsCriteria: GridCriterion[] = ROW_HIGH_SCHOOLS.map((h) => ({
    id: `org:${h.slug}`,
    kind: "high_school",
    orgSlug: h.slug,
    labelJa: h.ja,
    labelZh: h.zh,
    labelZhHant: h.zhHant,
    labelKo: h.ko,
    labelEn: h.en,
    sublabelJa: "出身高校",
    color: getTasukiTheme(h.ja, "high_school").primary,
  }));

  const corpCriteria: GridCriterion[] = ROW_CORPORATES.map((c) => ({
    id: `org:${c.slug}`,
    kind: "corporate",
    orgSlug: c.slug,
    labelJa: c.ja,
    labelZh: c.zh,
    labelZhHant: c.zhHant,
    labelKo: c.ko,
    labelEn: c.en,
    sublabelJa: "実業団",
    color: getTasukiTheme(c.ja, "corporate_team").primary,
  }));

  return {
    cols,
    rows: [...hsCriteria, ...corpCriteria, ...ROW_MILESTONES],
  };
}

export function matchesCriterion(athlete: GridAthleteRecord, criterion: GridCriterion): boolean {
  if (criterion.orgSlug) {
    return athlete.orgSlugs.has(criterion.orgSlug);
  }
  switch (criterion.id) {
    case "ms:sub28-10000m":
      return athlete.pb10000Millis !== null && athlete.pb10000Millis > 0 && athlete.pb10000Millis < 28 * 60 * 1000;
    case "ms:sub1340-5000m":
      return athlete.pb5000Millis !== null && athlete.pb5000Millis > 0 && athlete.pb5000Millis < (13 * 60 + 40) * 1000;
    case "ms:sub62-half":
      return athlete.pbHalfMillis !== null && athlete.pbHalfMillis > 0 && athlete.pbHalfMillis < 62 * 60 * 1000;
    case "ms:hakone-outward":
      return athlete.ranHakoneOutward;
    case "ms:hakone-return":
      return athlete.ranHakoneReturn;
    case "ms:hakone-103-entry":
      return athlete.inHakone103Entry;
    default:
      return false;
  }
}

export async function getTasukiGridPool(): Promise<GridAthleteRecord[]> {
  return getCachedValue("tasuki-grid:athlete-pool:v1", GRID_POOL_CACHE_TTL_MS, async () => {
    const targetUniSlugs = COLUMN_UNIVERSITIES.map((u) => u.slug);
    const people = await prisma.person.findMany({
      where: {
        memberships: {
          some: {
            organization: {
              slug: { in: targetUniSlugs },
            },
          },
        },
      },
      select: {
        id: true,
        slug: true,
        displayNameJa: true,
        displayNameKana: true,
        displayNameRoman: true,
        memberships: {
          select: {
            endDate: true,
            endYear: true,
            organization: {
              select: { slug: true, nameJa: true, type: true },
            },
          },
        },
        personalBests: {
          where: { discipline: { in: ["m5000", "m10000", "half_marathon"] } },
          select: { discipline: true, mark: true, markMillis: true },
        },
        raceResults: {
          where: {
            race: {
              competitionEdition: {
                slug: { startsWith: "hakone-ekiden-" },
              },
            },
          },
          select: {
            markMillis: true,
            race: {
              select: { slug: true, leg: true },
            },
          },
        },
      },
    });

    return people.map((p) => {
      const orgSlugs = new Set<string>();
      let primaryOrgNameJa: string | null = null;
      let primaryOrgType: string | null = null;
      for (const m of p.memberships) {
        orgSlugs.add(m.organization.slug);
        const isActive = m.endDate === null && m.endYear === null;
        if (isActive || (!primaryOrgNameJa && m.organization.type === "university")) {
          primaryOrgNameJa = m.organization.nameJa;
          primaryOrgType = m.organization.type;
        }
      }

      let pb5000Millis: number | null = null;
      let pb10000Millis: number | null = null;
      let pb10000Mark: string | null = null;
      let pbHalfMillis: number | null = null;

      for (const pb of p.personalBests) {
        if (!pb.markMillis || pb.markMillis <= 0) continue;
        if (pb.discipline === "m5000" && (pb5000Millis === null || pb.markMillis < pb5000Millis)) {
          pb5000Millis = pb.markMillis;
        }
        if (pb.discipline === "m10000" && (pb10000Millis === null || pb.markMillis < pb10000Millis)) {
          pb10000Millis = pb.markMillis;
          pb10000Mark = pb.mark;
        }
        if (pb.discipline === "half_marathon" && (pbHalfMillis === null || pb.markMillis < pbHalfMillis)) {
          pbHalfMillis = pb.markMillis;
        }
      }

      let ranHakoneOutward = false;
      let ranHakoneReturn = false;
      let inHakone103Entry = false;
      for (const rr of p.raceResults) {
        if (rr.race.slug === "hakone-ekiden-103-team-entry") {
          inHakone103Entry = true;
        } else if (rr.markMillis && rr.markMillis > 0 && rr.race.leg !== null) {
          if (rr.race.leg >= 1 && rr.race.leg <= 5) ranHakoneOutward = true;
          if (rr.race.leg >= 6 && rr.race.leg <= 10) ranHakoneReturn = true;
        }
      }

      // Higher starScore = more recognizable athlete (for post-game answer showcase)
      let starScore = 0;
      if (ranHakoneOutward || ranHakoneReturn) starScore += 40;
      if (inHakone103Entry) starScore += 25;
      if (pb10000Millis && pb10000Millis < 28 * 60 * 1000) starScore += 30;
      if (pb5000Millis && pb5000Millis < (13 * 60 + 40) * 1000) starScore += 20;
      if (pbHalfMillis && pbHalfMillis < 62 * 60 * 1000) starScore += 20;
      starScore += Math.min(20, p.raceResults.length * 4);

      return {
        id: p.id,
        slug: p.slug,
        displayNameJa: p.displayNameJa,
        displayNameKana: p.displayNameKana,
        displayNameRoman: p.displayNameRoman,
        orgSlugs,
        primaryOrgNameJa,
        primaryOrgType,
        pb5000Millis,
        pb10000Millis,
        pb10000Mark,
        pbHalfMillis,
        ranHakoneOutward,
        ranHakoneReturn,
        inHakone103Entry,
        starScore,
      };
    });
  });
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getJstDateString(now = new Date()): string {
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const y = jst.getUTCFullYear();
  const m = String(jst.getUTCMonth() + 1).padStart(2, "0");
  const d = String(jst.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getDailyPuzzleNumber(dateStr: string): number {
  const launch = Date.UTC(2026, 11, 14); // 2026-12-14 = #1
  const [y, m, d] = dateStr.split("-").map(Number);
  const cur = Date.UTC(y, m - 1, d);
  const diffDays = Math.floor((cur - launch) / (24 * 60 * 60 * 1000));
  return Math.max(1, diffDays + 1);
}

export type TasukiGridPuzzle = {
  seedKey: string;
  puzzleNumber: number | null;
  dateLabel: string;
  isDaily: boolean;
  cols: GridCriterion[];
  rows: GridCriterion[];
  cellCounts: number[][];
  totalPoolSize: number;
};

export async function getTasukiGridPuzzle(seedKey?: string): Promise<TasukiGridPuzzle> {
  const todayJst = getJstDateString();
  const effectiveSeed = seedKey && seedKey.trim() ? seedKey.trim() : `daily:${todayJst}`;
  const isDaily = effectiveSeed.startsWith("daily:");
  const datePart = isDaily ? effectiveSeed.slice(6) : todayJst;
  const puzzleNumber = isDaily ? getDailyPuzzleNumber(datePart) : null;

  const pool = await getTasukiGridPool();
  const { cols: allCols, rows: allRows } = buildAllCriteria();

  // Precompute valid athlete sets per criterion
  const colSets = new Map<string, Set<string>>();
  for (const col of allCols) {
    colSets.set(col.id, new Set(pool.filter((a) => matchesCriterion(a, col)).map((a) => a.id)));
  }
  const rowSets = new Map<string, Set<string>>();
  for (const row of allRows) {
    rowSets.set(row.id, new Set(pool.filter((a) => matchesCriterion(a, row)).map((a) => a.id)));
  }

  function intersectCount(rowId: string, colId: string): number {
    const rSet = rowSets.get(rowId);
    const cSet = colSets.get(colId);
    if (!rSet || !cSet) return 0;
    let count = 0;
    for (const id of rSet) {
      if (cSet.has(id)) count += 1;
    }
    return count;
  }

  const rng = mulberry32(hashSeed(effectiveSeed));
  const hsRows = allRows.filter((r) => r.kind === "high_school");
  const corpRows = allRows.filter((r) => r.kind === "corporate");
  const msRows = allRows.filter((r) => r.kind === "milestone");

  let chosenCols: GridCriterion[] | null = null;
  let chosenRows: GridCriterion[] | null = null;
  let chosenCounts: number[][] | null = null;

  // Try up to 160 randomized combos aiming for a fun mix (1 HS + 1 Corp/MS + 1 MS) where all 9 cells have >= 2 valid answers
  for (let attempt = 0; attempt < 160; attempt++) {
    const candidateCols = shuffleWithRng(allCols, rng).slice(0, 3);
    const minReq = attempt < 100 ? 2 : 1;

    const validHs = shuffleWithRng(hsRows, rng).filter((r) =>
      candidateCols.every((c) => intersectCount(r.id, c.id) >= minReq),
    );
    const validCorp = shuffleWithRng(corpRows, rng).filter((r) =>
      candidateCols.every((c) => intersectCount(r.id, c.id) >= minReq),
    );
    const validMs = shuffleWithRng(msRows, rng).filter((r) =>
      candidateCols.every((c) => intersectCount(r.id, c.id) >= minReq),
    );

    const picks: GridCriterion[] = [];
    if (validHs.length > 0) picks.push(validHs[0]);
    if (validCorp.length > 0) picks.push(validCorp[0]);
    for (const ms of validMs) {
      if (picks.length < 3 && !picks.some((p) => p.id === ms.id)) {
        picks.push(ms);
      }
    }
    for (const hs of validHs.slice(1)) {
      if (picks.length < 3) picks.push(hs);
    }

    if (picks.length === 3) {
      chosenCols = candidateCols;
      chosenRows = picks;
      chosenCounts = picks.map((r) => candidateCols.map((c) => intersectCount(r.id, c.id)));
      break;
    }
  }

  // Rock-solid fallback (Top 3 universities x 3 milestones)
  if (!chosenCols || !chosenRows || !chosenCounts) {
    chosenCols = allCols.slice(0, 3);
    chosenRows = msRows.slice(0, 3);
    chosenCounts = chosenRows.map((r) => chosenCols!.map((c) => intersectCount(r.id, c.id)));
  }

  return {
    seedKey: effectiveSeed,
    puzzleNumber,
    dateLabel: datePart.replace(/-/g, "/"),
    isDaily,
    cols: chosenCols,
    rows: chosenRows,
    cellCounts: chosenCounts,
    totalPoolSize: pool.length,
  };
}

export async function validateTasukiGridGuess(
  seedKey: string,
  rowIndex: number,
  colIndex: number,
  personId: string,
) {
  const puzzle = await getTasukiGridPuzzle(seedKey);
  if (rowIndex < 0 || rowIndex > 2 || colIndex < 0 || colIndex > 2) {
    return null;
  }
  const pool = await getTasukiGridPool();
  const athlete = pool.find((a) => a.id === personId);

  const rowCrit = puzzle.rows[rowIndex];
  const colCrit = puzzle.cols[colIndex];

  if (!athlete) {
    // Athlete exists in DB but not in target universities -> definitely wrong
    const dbPerson = await prisma.person.findUnique({
      where: { id: personId },
      select: { id: true, slug: true, displayNameJa: true, displayNameRoman: true },
    });
    if (!dbPerson) return null;
    return {
      correct: false,
      person: {
        id: dbPerson.id,
        slug: dbPerson.slug,
        displayNameJa: dbPerson.displayNameJa,
        displayNameRoman: dbPerson.displayNameRoman,
        primaryColor: "#64748b",
        primaryOrgNameJa: null,
        pb10000Mark: null,
      },
      validCount: puzzle.cellCounts[rowIndex][colIndex],
    };
  }

  const correct = matchesCriterion(athlete, rowCrit) && matchesCriterion(athlete, colCrit);
  const theme = getTasukiTheme(athlete.primaryOrgNameJa, athlete.primaryOrgType);

  return {
    correct,
    person: {
      id: athlete.id,
      slug: athlete.slug,
      displayNameJa: athlete.displayNameJa,
      displayNameRoman: athlete.displayNameRoman,
      primaryColor: theme.primary,
      primaryOrgNameJa: athlete.primaryOrgNameJa,
      pb10000Mark: athlete.pb10000Mark,
    },
    validCount: puzzle.cellCounts[rowIndex][colIndex],
  };
}

export async function getTasukiGridAnswers(seedKey: string) {
  const puzzle = await getTasukiGridPuzzle(seedKey);
  const pool = await getTasukiGridPool();

  return puzzle.rows.map((rowCrit) =>
    puzzle.cols.map((colCrit) =>
      pool
        .filter((a) => matchesCriterion(a, rowCrit) && matchesCriterion(a, colCrit))
        .sort((a, b) => b.starScore - a.starScore || a.displayNameJa.localeCompare(b.displayNameJa, "ja"))
        .slice(0, 6)
        .map((a) => ({
          id: a.id,
          slug: a.slug,
          displayNameJa: a.displayNameJa,
          displayNameRoman: a.displayNameRoman,
          pb10000Mark: a.pb10000Mark,
        })),
    ),
  );
}
