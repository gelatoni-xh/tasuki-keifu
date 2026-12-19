import { prisma } from "@/lib/prisma";
import { getUniversityMembership, inferCurrentUniversityGrade } from "@/lib/membership";
import { getCachedValue } from "@/lib/server-cache";
import { getTasukiTheme } from "@/lib/tasuki-colors";

const GRID_POOL_CACHE_TTL_MS = 1000 * 60 * 15;

export type GridCriterionKind = "university" | "grade" | "region" | "milestone";

export type GridCriterion = {
  id: string;
  kind: GridCriterionKind;
  orgSlug?: string;
  labelJa: string;
  labelZh: string;
  labelZhHant: string;
  labelKo: string;
  labelEn: string;
  color: string;
};

export type GridAthleteRecord = {
  id: string;
  slug: string;
  displayNameJa: string;
  displayNameKana: string | null;
  displayNameRoman: string | null;
  teamSlug: string;
  teamNameJa: string;
  teamType: string;
  grade: number | null;
  highSchoolPrefecture: string | null;
  pb5000Millis: number | null;
  pb10000Millis: number | null;
  pb10000Mark: string | null;
  pbHalfMillis: number | null;
  ranHakonePrev: boolean;
  ranHakone102: boolean;
  starScore: number;
};

const HAKONE_103_UNIVERSITIES: Array<{
  slug: string;
  ja: string;
  zh: string;
  zhHant: string;
  ko: string;
  en: string;
}> = [
  { slug: "aoyama-gakuin-university", ja: "青山学院大学", zh: "青山学院大学", zhHant: "青山學院大學", ko: "아오야마가쿠인대", en: "Aoyama Gakuin" },
  { slug: "kokugakuin-university", ja: "國學院大學", zh: "国学院大学", zhHant: "國學院大學", ko: "고쿠가쿠인대", en: "Kokugakuin" },
  { slug: "juntendo-university", ja: "順天堂大学", zh: "顺天堂大学", zhHant: "順天堂大學", ko: "준텐도대", en: "Juntendo" },
  { slug: "waseda-university", ja: "早稲田大学", zh: "早稻田大学", zhHant: "早稻田大學", ko: "와세다대", en: "Waseda" },
  { slug: "chuo-university", ja: "中央大学", zh: "中央大学", zhHant: "中央大學", ko: "주오대", en: "Chuo Univ." },
  { slug: "komazawa-university", ja: "駒澤大学", zh: "驹泽大学", zhHant: "駒澤大學", ko: "고마자와대", en: "Komazawa" },
  { slug: "josai-university", ja: "城西大学", zh: "城西大学", zhHant: "城西大學", ko: "조사이대", en: "Josai Univ." },
  { slug: "soka-university", ja: "創価大学", zh: "创价大学", zhHant: "創價大學", ko: "소카대", en: "Soka Univ." },
  { slug: "teikyo-university", ja: "帝京大学", zh: "帝京大学", zhHant: "帝京大學", ko: "데이쿄대", en: "Teikyo Univ." },
  { slug: "nihon-university", ja: "日本大学", zh: "日本大学", zhHant: "日本大學", ko: "니혼대", en: "Nihon Univ." },
  { slug: "toyo-university", ja: "東洋大学", zh: "东洋大学", zhHant: "東洋大學", ko: "도요대", en: "Toyo Univ." },
  { slug: "chuo-gakuin-university", ja: "中央学院大学", zh: "中央学院大学", zhHant: "中央學院大學", ko: "주오가쿠인대", en: "Chuo Gakuin" },
  { slug: "tokai-university", ja: "東海大学", zh: "东海大学", zhHant: "東海大學", ko: "도카이대", en: "Tokai Univ." },
  { slug: "senshu-university", ja: "専修大学", zh: "专修大学", zhHant: "專修大學", ko: "센슈대", en: "Senshu Univ." },
  { slug: "tokyo-university-of-agriculture", ja: "東京農業大学", zh: "东京农业大学", zhHant: "東京農業大學", ko: "도쿄농업대", en: "Tokyo Nodai" },
  { slug: "yamanashi-gakuin-university", ja: "山梨学院大学", zh: "山梨学院大学", zhHant: "山梨學院大學", ko: "야마나시가쿠인대", en: "Yamanashi Gakuin" },
  { slug: "daito-bunka-university", ja: "大東文化大学", zh: "大东文化大学", zhHant: "大東文化大學", ko: "다이토분카대", en: "Daito Bunka" },
  { slug: "kanagawa-university", ja: "神奈川大学", zh: "神奈川大学", zhHant: "神奈川大學", ko: "가나가와대", en: "Kanagawa Univ." },
  { slug: "nippon-sport-science-university", ja: "日本体育大学", zh: "日本体育大学", zhHant: "日本體育大學", ko: "일본체육대", en: "Nittaidai" },
  { slug: "hosei-university", ja: "法政大学", zh: "法政大学", zhHant: "法政大學", ko: "호세대", en: "Hosei Univ." },
];

const REGION_PREFS: Record<string, Set<string>> = {
  kanto: new Set(["茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県"]),
  tohoku_hokkaido: new Set(["北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県"]),
  chubu: new Set(["新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県", "静岡県", "愛知県"]),
  west: new Set(["三重県", "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県", "鳥取県", "島根県", "岡山県", "広島県", "山口県", "徳島県", "香川県", "愛媛県", "高知県"]),
  kyushu: new Set(["福岡県", "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県"]),
};

const ROW_CRITERIA: GridCriterion[] = [
  // Grades
  { id: "grade:4", kind: "grade", labelJa: "4年生", labelZh: "大四选手", labelZhHant: "大四選手", labelKo: "4학년", labelEn: "4th Year (Senior)", color: "#0f766e" },
  { id: "grade:3", kind: "grade", labelJa: "3年生", labelZh: "大三选手", labelZhHant: "大三選手", labelKo: "3학년", labelEn: "3rd Year (Junior)", color: "#0f766e" },
  { id: "grade:2", kind: "grade", labelJa: "2年生", labelZh: "大二选手", labelZhHant: "大二選手", labelKo: "2학년", labelEn: "2nd Year (Sophomore)", color: "#0f766e" },
  { id: "grade:1", kind: "grade", labelJa: "1年生", labelZh: "大一新生", labelZhHant: "大一新生", labelKo: "1학년", labelEn: "1st Year (Freshman)", color: "#0f766e" },

  // Official PB Milestones (100% verified from 103rd Hakone PDF)
  { id: "ms:sub1345-5000m", kind: "milestone", labelJa: "5000m 13分45秒切り", labelZh: "5000m 破13分45秒", labelZhHant: "5000m 破13分45秒", labelKo: "5000m 13분45초 미만", labelEn: "Sub-13:45 5000m", color: "#0c1117" },
  { id: "ms:sub2830-10000m", kind: "milestone", labelJa: "10000m 28分30秒切り", labelZh: "10000m 破28分30秒", labelZhHant: "10000m 破28分30秒", labelKo: "10000m 28분30초 미만", labelEn: "Sub-28:30 10000m", color: "#0c1117" },
  { id: "ms:sub2815-10000m", kind: "milestone", labelJa: "10000m 28分15秒切り", labelZh: "10000m 破28分15秒", labelZhHant: "10000m 破28分15秒", labelKo: "10000m 28분15초 미만", labelEn: "Sub-28:15 10000m", color: "#0c1117" },
  { id: "ms:sub6230-half", kind: "milestone", labelJa: "ハーフ 62分30秒切り", labelZh: "半马 破62分30秒", labelZhHant: "半馬 破62分30秒", labelKo: "하프 62분30초 미만", labelEn: "Sub-62:30 Half", color: "#0c1117" },
  { id: "ms:sub6300-half", kind: "milestone", labelJa: "ハーフ 63分切り", labelZh: "半马 破63分", labelZhHant: "半馬 破63分", labelKo: "하프 63분 미만", labelEn: "Sub-63:00 Half", color: "#0c1117" },

  // Hakone Experience
  { id: "ms:ran-hakone-prev", kind: "milestone", labelJa: "箱根駅伝 出走経験あり", labelZh: "有箱根正赛出赛经验", labelZhHant: "有箱根正賽出賽經驗", labelKo: "하코네 본선 출전 경험", labelEn: "Past Hakone Runner", color: "#1d4ed8" },
  { id: "ms:ran-hakone-102", kind: "milestone", labelJa: "前回(第102回)箱根 出走", labelZh: "上届(第102届)箱根出赛", labelZhHant: "上屆(第102屆)箱根出賽", labelKo: "지난 제102회 하코네 출전", labelEn: "Ran 102nd Hakone (2026)", color: "#1d4ed8" },

  // High School Regions
  { id: "region:kanto", kind: "region", labelJa: "関東の出身高校", labelZh: "关东地区出身高中", labelZhHant: "關東地區出身高中", labelKo: "간토 출신 고교", labelEn: "Kanto High School", color: "#4338ca" },
  { id: "region:kyushu", kind: "region", labelJa: "九州・沖縄の出身高校", labelZh: "九州/冲绳出身高中", labelZhHant: "九州/沖繩出身高中", labelKo: "규슈·오키나와 출신 고교", labelEn: "Kyushu High School", color: "#4338ca" },
  { id: "region:tohoku_hokkaido", kind: "region", labelJa: "北海道・東北の出身高校", labelZh: "北海道/东北出身高中", labelZhHant: "北海道/東北出身高中", labelKo: "홋카이도·도호쿠 출신 고교", labelEn: "Tohoku/Hokkaido HS", color: "#4338ca" },
  { id: "region:chubu", kind: "region", labelJa: "中部・北陸の出身高校", labelZh: "中部/北陆出身高中", labelZhHant: "中部/北陸出身高中", labelKo: "주부·호쿠리쿠 출신 고교", labelEn: "Chubu High School", color: "#4338ca" },
  { id: "region:west", kind: "region", labelJa: "関西・中国・四国の出身高校", labelZh: "关西/中国/四国出身高中", labelZhHant: "關西/中國/四國出身高中", labelKo: "간사이·주고쿠·시코쿠 고교", labelEn: "Kansai/West Japan HS", color: "#4338ca" },
];

function buildAllCriteria(): { cols: GridCriterion[]; rows: GridCriterion[] } {
  const cols: GridCriterion[] = HAKONE_103_UNIVERSITIES.map((u) => ({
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

  return { cols, rows: ROW_CRITERIA };
}

export function matchesCriterion(athlete: GridAthleteRecord, criterion: GridCriterion): boolean {
  if (criterion.orgSlug) {
    return athlete.teamSlug === criterion.orgSlug;
  }
  switch (criterion.id) {
    case "grade:4":
      return athlete.grade === 4;
    case "grade:3":
      return athlete.grade === 3;
    case "grade:2":
      return athlete.grade === 2;
    case "grade:1":
      return athlete.grade === 1;
    case "ms:sub1345-5000m":
      return athlete.pb5000Millis !== null && athlete.pb5000Millis > 0 && athlete.pb5000Millis < (13 * 60 + 45) * 1000;
    case "ms:sub2830-10000m":
      return athlete.pb10000Millis !== null && athlete.pb10000Millis > 0 && athlete.pb10000Millis < (28 * 60 + 30) * 1000;
    case "ms:sub2815-10000m":
      return athlete.pb10000Millis !== null && athlete.pb10000Millis > 0 && athlete.pb10000Millis < (28 * 60 + 15) * 1000;
    case "ms:sub6230-half":
      return athlete.pbHalfMillis !== null && athlete.pbHalfMillis > 0 && athlete.pbHalfMillis < (62 * 60 + 30) * 1000;
    case "ms:sub6300-half":
      return athlete.pbHalfMillis !== null && athlete.pbHalfMillis > 0 && athlete.pbHalfMillis < 63 * 60 * 1000;
    case "ms:ran-hakone-prev":
      return athlete.ranHakonePrev;
    case "ms:ran-hakone-102":
      return athlete.ranHakone102;
    case "region:kanto":
      return Boolean(athlete.highSchoolPrefecture && REGION_PREFS.kanto.has(athlete.highSchoolPrefecture));
    case "region:kyushu":
      return Boolean(athlete.highSchoolPrefecture && REGION_PREFS.kyushu.has(athlete.highSchoolPrefecture));
    case "region:tohoku_hokkaido":
      return Boolean(athlete.highSchoolPrefecture && REGION_PREFS.tohoku_hokkaido.has(athlete.highSchoolPrefecture));
    case "region:chubu":
      return Boolean(athlete.highSchoolPrefecture && REGION_PREFS.chubu.has(athlete.highSchoolPrefecture));
    case "region:west":
      return Boolean(athlete.highSchoolPrefecture && REGION_PREFS.west.has(athlete.highSchoolPrefecture));
    default:
      return false;
  }
}

export async function getTasukiGridPool(): Promise<GridAthleteRecord[]> {
  return getCachedValue("tasuki-grid:hakone103-pool:v2", GRID_POOL_CACHE_TTL_MS, async () => {
    const entries = await prisma.raceResult.findMany({
      where: {
        race: { slug: "hakone-ekiden-103-team-entry" },
      },
      include: {
        organization: true,
        person: {
          include: {
            memberships: {
              include: { organization: true },
            },
            personalBests: {
              where: { discipline: { in: ["m5000", "m10000", "half_marathon"] } },
              select: { discipline: true, mark: true, markMillis: true },
            },
            raceResults: {
              where: {
                markMillis: { gt: 0 },
                race: {
                  competitionEdition: {
                    slug: { in: ["hakone-ekiden-100", "hakone-ekiden-101", "hakone-ekiden-102"] },
                  },
                },
              },
              select: {
                race: {
                  select: {
                    competitionEdition: { select: { slug: true } },
                  },
                },
              },
            },
          },
        },
      },
    });

    const seen = new Set<string>();
    const pool: GridAthleteRecord[] = [];

    for (const entry of entries) {
      const team = entry.organization;
      if (!team || seen.has(entry.personId)) continue;
      seen.add(entry.personId);

      const p = entry.person;
      const hsMembership = p.memberships.find((m) => m.organization.type === "high_school");
      const uniMembership = getUniversityMembership(p.memberships);
      const grade = uniMembership ? inferCurrentUniversityGrade(uniMembership) : null;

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

      const ranHakonePrev = p.raceResults.length > 0;
      const ranHakone102 = p.raceResults.some((rr) => rr.race.competitionEdition.slug === "hakone-ekiden-102");

      let starScore = 0;
      if (ranHakone102) starScore += 40;
      else if (ranHakonePrev) starScore += 25;
      if (pb10000Millis && pb10000Millis < 28 * 60 * 1000) starScore += 35;
      else if (pb10000Millis && pb10000Millis < (28 * 60 + 30) * 1000) starScore += 20;
      if (pbHalfMillis && pbHalfMillis < 62 * 60 * 1000) starScore += 20;
      if (entry.notes?.includes("主将")) starScore += 15;

      pool.push({
        id: p.id,
        slug: p.slug,
        displayNameJa: p.displayNameJa,
        displayNameKana: p.displayNameKana,
        displayNameRoman: p.displayNameRoman,
        teamSlug: team.slug,
        teamNameJa: team.nameJa,
        teamType: team.type,
        grade,
        highSchoolPrefecture: hsMembership?.organization.prefecture ?? null,
        pb5000Millis,
        pb10000Millis,
        pb10000Mark,
        pbHalfMillis,
        ranHakonePrev,
        ranHakone102,
        starScore,
      });
    }

    return pool;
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
  const launch = Date.UTC(2026, 11, 14);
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
  const effectiveSeed = seedKey && seedKey.trim() ? seedKey.trim() : `daily-h103:${todayJst}`;
  const isDaily = effectiveSeed.startsWith("daily-h103:");
  const datePart = isDaily ? effectiveSeed.slice("daily-h103:".length) : todayJst;
  const puzzleNumber = isDaily ? getDailyPuzzleNumber(datePart) : null;

  const pool = await getTasukiGridPool();
  const { cols: allCols, rows: allRows } = buildAllCriteria();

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
  const gradeRows = allRows.filter((r) => r.kind === "grade");
  const msRows = allRows.filter((r) => r.kind === "milestone");
  const regionRows = allRows.filter((r) => r.kind === "region");

  let chosenCols: GridCriterion[] | null = null;
  let chosenRows: GridCriterion[] | null = null;
  let chosenCounts: number[][] | null = null;

  // Prefer 1 PB/Experience milestone + 1 Grade + 1 Region (or 2nd milestone), every cell >= 2 valid Hakone 103 runners!
  for (let attempt = 0; attempt < 200; attempt++) {
    const candidateCols = shuffleWithRng(allCols, rng).slice(0, 3);
    const minReq = attempt < 140 ? 2 : 1;

    const validMs = shuffleWithRng(msRows, rng).filter((r) =>
      candidateCols.every((c) => intersectCount(r.id, c.id) >= minReq),
    );
    const validGrade = shuffleWithRng(gradeRows, rng).filter((r) =>
      candidateCols.every((c) => intersectCount(r.id, c.id) >= minReq),
    );
    const validRegion = shuffleWithRng(regionRows, rng).filter((r) =>
      candidateCols.every((c) => intersectCount(r.id, c.id) >= minReq),
    );

    const picks: GridCriterion[] = [];
    if (validMs.length > 0) picks.push(validMs[0]);
    if (validGrade.length > 0) picks.push(validGrade[0]);
    if (validRegion.length > 0) picks.push(validRegion[0]);
    for (const extra of [...validMs.slice(1), ...validGrade.slice(1), ...validRegion.slice(1)]) {
      if (picks.length < 3 && !picks.some((p) => p.id === extra.id)) {
        picks.push(extra);
      }
    }

    if (picks.length === 3) {
      chosenCols = candidateCols;
      chosenRows = picks;
      chosenCounts = picks.map((r) => candidateCols.map((c) => intersectCount(r.id, c.id)));
      break;
    }
  }

  if (!chosenCols || !chosenRows || !chosenCounts) {
    chosenCols = allCols.slice(0, 3);
    chosenRows = [msRows[0], gradeRows[0], msRows[1]];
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

function formatGridMillis(millis: number, isHalf: boolean): string {
  const totalHundredths = Math.round(millis / 10);
  const hundredths = totalHundredths % 100;
  const totalSeconds = Math.floor(totalHundredths / 100);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  if (isHalf || totalMinutes >= 60) {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${totalMinutes}:${String(seconds).padStart(2, "0")}.${String(hundredths).padStart(2, "0")}`;
}

function buildMatchedHighlight(athlete: GridAthleteRecord, rowCrit: GridCriterion): string | null {
  if (rowCrit.id.includes("half") && athlete.pbHalfMillis !== null) {
    return `Half ${formatGridMillis(athlete.pbHalfMillis, true)}`;
  }
  if (rowCrit.id.includes("5000") && athlete.pb5000Millis !== null) {
    return `5000m ${formatGridMillis(athlete.pb5000Millis, false)}`;
  }
  if (rowCrit.kind === "region" && athlete.highSchoolPrefecture) {
    return athlete.highSchoolPrefecture;
  }
  if (rowCrit.kind === "grade" && athlete.grade !== null) {
    return `${athlete.grade}年`;
  }
  if (athlete.pb10000Mark) {
    return `10000m ${athlete.pb10000Mark}`;
  }
  if (athlete.pb5000Millis !== null) {
    return `5000m ${formatGridMillis(athlete.pb5000Millis, false)}`;
  }
  return null;
}

export async function validateTasukiGridGuess(
  seedKey: string,
  rowIndex: number,
  colIndex: number,
  personId: string,
) {
  const puzzle = await getTasukiGridPuzzle(seedKey);
  if (rowIndex < 0 || rowIndex > 2 || colIndex < 0 || colIndex > 2) return null;
  const pool = await getTasukiGridPool();
  const athlete = pool.find((a) => a.id === personId);
  if (!athlete) return null;

  const rowCrit = puzzle.rows[rowIndex];
  const colCrit = puzzle.cols[colIndex];
  const rowMatched = matchesCriterion(athlete, rowCrit);
  const colMatched = matchesCriterion(athlete, colCrit);
  const correct = rowMatched && colMatched;
  const theme = getTasukiTheme(athlete.teamNameJa, athlete.teamType);

  return {
    correct,
    rowMatched,
    colMatched,
    matchedHighlight: correct ? buildMatchedHighlight(athlete, rowCrit) : null,
    person: {
      id: athlete.id,
      slug: athlete.slug,
      displayNameJa: athlete.displayNameJa,
      displayNameKana: athlete.displayNameKana,
      displayNameRoman: athlete.displayNameRoman,
      primaryColor: theme.primary,
      primaryOrgNameJa: athlete.teamNameJa,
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
          displayNameKana: a.displayNameKana,
          displayNameRoman: a.displayNameRoman,
          pb10000Mark: a.pb10000Mark,
        })),
    ),
  );
}
