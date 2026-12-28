import type { EventDiscipline, MembershipRole, OrganizationType } from "@prisma/client";
import type { Locale } from "@/lib/i18n";
import { formatRank } from "@/lib/format";
import { inferCurrentSchoolGrade, isSchoolOrganizationType } from "@/lib/membership";

export type OrganizationHeroKpi = {
  key: string;
  label: string;
  value: string;
  sublabel?: string;
  highlight?: boolean;
};

export type PersonPbSummary = {
  m3000?: { mark: string; markMillis: number } | null;
  m5000?: { mark: string; markMillis: number } | null;
  m10000?: { mark: string; markMillis: number } | null;
  half_marathon?: { mark: string; markMillis: number } | null;
  marathon?: { mark: string; markMillis: number } | null;
};

export type AnalyticsMemberSnapshot = {
  personId: string;
  role: MembershipRole;
  isCurrent: boolean;
  startDate: Date | null;
  endDate: Date | null;
  startYear: number | null;
  endYear: number | null;
  endState: string;
  pbs: PersonPbSummary;
};

export type AnalyticsTeamResult = {
  id: string;
  competitionEditionId: string;
  competitionSlug: string;
  competitionName: string;
  editionYear: number;
  editionNumber: number | null;
  finalRank: number | null;
  finalMark: string | null;
  notes: string | null;
  squadLabel: string;
};

export type AnalyticsLegResult = {
  id: string;
  competitionEditionId: string;
  leg: number;
  raceName: string;
  personId: string;
  personSlug: string;
  personName: string;
  gradeAtRace: number | null;
  rank: number | null;
  mark: string | null;
  markMillis: number | null;
  notes: string | null;
  isStarter: boolean;
  isLegWinner: boolean;
  isLegRecord: boolean;
  cumulativeRank?: number | null;
  cumulativeMark?: string | null;
};

export type PipelineAthleteItem = {
  id: string;
  slug: string;
  name: string;
  isActiveAtTarget: boolean;
  periodAtTarget: string;
  pbLabel?: string;
  directoryScore: number;
};

export type PipelineTargetItem = {
  orgId: string;
  slug: string;
  name: string;
  type: OrganizationType;
  color: string;
  count: number;
  activeAtTargetCount: number;
  relationsLabHref: string;
  athletes: PipelineAthleteItem[];
};

export type PipelineGroupData = {
  type: OrganizationType;
  direction: "upstream" | "downstream";
  title: string;
  items: PipelineTargetItem[];
};

export type EkidenTrendSeries = {
  slug: string;
  name: string;
  color: string;
  seedLineRank: number | null;
  points: Array<{
    year: number;
    editionNumber: number | null;
    rank: number;
    mark: string | null;
  }>;
};

export type EkidenTrendChartData = {
  series: EkidenTrendSeries[];
  years: number[];
  maxRank: number;
};

const MAJOR_EKIDEN_PRIORITY: ReadonlyArray<string> = [
  "hakone-ekiden",
  "all-japan-university-ekiden",
  "izumo-ekiden",
  "new-year-ekiden",
  "national-high-school-ekiden",
  "national-prefectural-ekiden-men",
  "east-japan-corporate-ekiden",
  "kyushu-corporate-ekiden",
  "kansai-corporate-ekiden",
  "chugoku-corporate-ekiden",
  "chubu-corporate-ekiden",
  "hokuriku-corporate-ekiden",
  "tango-university-ekiden",
  "shimabara-student-ekiden",
  "national-junior-high-school-ekiden",
];

const SERIES_COLOR_BY_SLUG: Readonly<Record<string, string>> = {
  "hakone-ekiden": "#0f766e",
  "all-japan-university-ekiden": "#2563eb",
  "izumo-ekiden": "#d97706",
  "new-year-ekiden": "#dc2626",
  "national-high-school-ekiden": "#0f766e",
  "national-prefectural-ekiden-men": "#2563eb",
};

const SERIES_FALLBACK_COLORS = ["#0f766e", "#2563eb", "#d97706", "#7c3aed"];

export function isOpenEntryNote(notes: string | null | undefined): boolean {
  if (!notes) return false;
  const trimmed = notes.trim();
  return trimmed === "OP" || trimmed.includes("OP") || trimmed.includes("参考");
}

export function classifyLegAward(input: {
  leg: number | null | undefined;
  rank: number | null | undefined;
  notes: string | null | undefined;
  isStarter: boolean;
}): { isLegWinner: boolean; isLegRecord: boolean } {
  if (!input.isStarter || input.leg == null || isOpenEntryNote(input.notes)) {
    return { isLegWinner: false, isLegRecord: false };
  }
  const notes = input.notes ?? "";
  const isLegRecord = notes.includes("区間新");
  const isLegWinner = isLegRecord || notes.includes("区間賞") || input.rank === 1;
  return { isLegWinner, isLegRecord };
}

export function formatMillisAsAverageMark(
  ms: number,
  discipline: "m3000" | "m5000" | "m10000" | "half_marathon" | "marathon",
): string {
  const totalSeconds = ms / 1000;
  if (discipline === "half_marathon" || discipline === "marathon") {
    const rounded = Math.round(totalSeconds);
    const hrs = Math.floor(rounded / 3600);
    const mins = Math.floor((rounded % 3600) / 60);
    const secs = rounded % 60;
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds - mins * 60;
  return `${mins}:${secs.toFixed(1).padStart(4, "0")}`;
}

export function buildPersonPbSummary(
  pbs: Array<{ discipline: EventDiscipline; mark: string; markMillis: number | null }>,
): PersonPbSummary {
  const summary: PersonPbSummary = {};
  for (const pb of pbs) {
    if (!pb.markMillis || pb.markMillis <= 0) continue;
    if (
      pb.discipline === "m3000" ||
      pb.discipline === "m5000" ||
      pb.discipline === "m10000" ||
      pb.discipline === "half_marathon" ||
      pb.discipline === "marathon"
    ) {
      const existing = summary[pb.discipline];
      if (!existing || pb.markMillis < existing.markMillis) {
        summary[pb.discipline] = { mark: pb.mark, markMillis: pb.markMillis };
      }
    }
  }
  return summary;
}

export function pickPrimaryPbDisplay(
  pbs: PersonPbSummary,
  orgType: OrganizationType,
): { discipline: EventDiscipline; shortLabel: string; mark: string; fullText: string } | null {
  const order: Array<{ key: keyof PersonPbSummary; discipline: EventDiscipline; shortLabel: string }> =
    orgType === "high_school"
      ? [
          { key: "m5000", discipline: "m5000", shortLabel: "5000m" },
          { key: "m10000", discipline: "m10000", shortLabel: "10000m" },
          { key: "m3000", discipline: "m3000", shortLabel: "3000m" },
        ]
      : orgType === "junior_high_school"
        ? [
            { key: "m3000", discipline: "m3000", shortLabel: "3000m" },
            { key: "m5000", discipline: "m5000", shortLabel: "5000m" },
            { key: "m10000", discipline: "m10000", shortLabel: "10000m" },
          ]
        : orgType === "corporate_team"
          ? [
              { key: "m10000", discipline: "m10000", shortLabel: "10000m" },
              { key: "half_marathon", discipline: "half_marathon", shortLabel: "Half" },
              { key: "marathon", discipline: "marathon", shortLabel: "M" },
              { key: "m5000", discipline: "m5000", shortLabel: "5000m" },
            ]
          : [
              { key: "m10000", discipline: "m10000", shortLabel: "10000m" },
              { key: "half_marathon", discipline: "half_marathon", shortLabel: "Half" },
              { key: "m5000", discipline: "m5000", shortLabel: "5000m" },
              { key: "marathon", discipline: "marathon", shortLabel: "M" },
            ];

  for (const item of order) {
    const pb = pbs[item.key];
    if (pb) {
      return {
        discipline: item.discipline,
        shortLabel: item.shortLabel,
        mark: pb.mark,
        fullText: `${item.shortLabel} ${pb.mark}`,
      };
    }
  }
  return null;
}

type KpiCopy = {
  totalMembers: string;
  currentMembers: string;
  peopleUnit: (n: number) => string;
  timesUnit: (n: number) => string;
  editionsUnit: (n: number) => string;
  championships: (n: number) => string;
  bestRankLabel: string;
  ekidenHistory: string;
  legAwards: string;
  legRecordsSub: (n: number) => string;
  topNAvg10k: (n: number) => string;
  topNAvg5k: (n: number) => string;
  topNAvgHalf: (n: number) => string;
  sub28Sub: (n: number) => string;
  sub29Sub: (n: number) => string;
  sub14Sub: (n: number) => string;
  sub1430Sub: (n: number) => string;
  sub62Sub: (n: number) => string;
  graduatingSeniorsSub: (total: number, inTop: number, topN: number) => string;
  seniorsCountSub: (n: number, grade: number) => string;
  totalRecordedSub: (n: number) => string;
  alumniPipelineLabel: string;
  corporatePipelineLabel: string;
  activeAlumniSub: (n: number) => string;
  prefectureStartersLabel: string;
  prefectureEditionsLabel: string;
  trackedRacesSub: (n: number) => string;
};

function getKpiCopy(locale: Locale): KpiCopy {
  switch (locale) {
    case "zh":
      return {
        totalMembers: "收录人物",
        currentMembers: "现役在籍",
        peopleUnit: (n) => `${n}人`,
        timesUnit: (n) => `${n}次`,
        editionsUnit: (n) => `${n}届`,
        championships: (n) => `夺冠 ${n}次`,
        bestRankLabel: "收录驿传最佳",
        ekidenHistory: "驿传出场",
        legAwards: "收录区间赏",
        legRecordsSub: (n) => `含区间新纪录 ${n}次`,
        topNAvg10k: (n) => `现役 10000m 前${n}均值`,
        topNAvg5k: (n) => `现役 5000m 前${n}均值`,
        topNAvgHalf: (n) => `现役半马前${n}均值`,
        sub28Sub: (n) => `破28分 ${n}人`,
        sub29Sub: (n) => `破29分 ${n}人`,
        sub14Sub: (n) => `破14分 ${n}人`,
        sub1430Sub: (n) => `破14分30秒 ${n}人`,
        sub62Sub: (n) => `破62分 ${n}人`,
        graduatingSeniorsSub: (total, inTop, topN) =>
          inTop > 0 ? `毕业年级 ${total}人 · 占前${topN}中 ${inTop}席` : `毕业年级 ${total}人`,
        seniorsCountSub: (n, grade) => `${grade}年级 ${n}人`,
        totalRecordedSub: (n) => `含OB共收录 ${n}人`,
        alumniPipelineLabel: "升学 / 职业输送",
        corporatePipelineLabel: "实业团输送",
        activeAlumniSub: (n) => `其中现役在籍 ${n}人`,
        prefectureStartersLabel: "收录出赛选手",
        prefectureEditionsLabel: "都道府县驿传",
        trackedRacesSub: (n) => `收录 ${n}届成绩`,
      };
    case "zh-Hant":
      return {
        totalMembers: "收錄人物",
        currentMembers: "現役在籍",
        peopleUnit: (n) => `${n}人`,
        timesUnit: (n) => `${n}次`,
        editionsUnit: (n) => `${n}屆`,
        championships: (n) => `奪冠 ${n}次`,
        bestRankLabel: "收錄驛傳最佳",
        ekidenHistory: "驛傳出場",
        legAwards: "收錄區間賞",
        legRecordsSub: (n) => `含區間新紀錄 ${n}次`,
        topNAvg10k: (n) => `現役 10000m 前${n}均值`,
        topNAvg5k: (n) => `現役 5000m 前${n}均值`,
        topNAvgHalf: (n) => `現役半馬前${n}均值`,
        sub28Sub: (n) => `破28分 ${n}人`,
        sub29Sub: (n) => `破29分 ${n}人`,
        sub14Sub: (n) => `破14分 ${n}人`,
        sub1430Sub: (n) => `破14分30秒 ${n}人`,
        sub62Sub: (n) => `破62分 ${n}人`,
        graduatingSeniorsSub: (total, inTop, topN) =>
          inTop > 0 ? `畢業年級 ${total}人 · 佔前${topN}中 ${inTop}席` : `畢業年級 ${total}人`,
        seniorsCountSub: (n, grade) => `${grade}年級 ${n}人`,
        totalRecordedSub: (n) => `含OB共收錄 ${n}人`,
        alumniPipelineLabel: "升學 / 職業輸送",
        corporatePipelineLabel: "實業團輸送",
        activeAlumniSub: (n) => `其中現役在籍 ${n}人`,
        prefectureStartersLabel: "收錄出賽選手",
        prefectureEditionsLabel: "都道府縣驛傳",
        trackedRacesSub: (n) => `收錄 ${n}屆成績`,
      };
    case "en":
      return {
        totalMembers: "Tracked Athletes",
        currentMembers: "Active Roster",
        peopleUnit: (n) => `${n}`,
        timesUnit: (n) => `${n}`,
        editionsUnit: (n) => `${n} eds`,
        championships: (n) => `${n} ${n === 1 ? "Title" : "Titles"}`,
        bestRankLabel: "Best Finish (Recorded)",
        ekidenHistory: "Ekiden Appearances",
        legAwards: "Stage Wins (Recorded)",
        legRecordsSub: (n) => `${n} stage ${n === 1 ? "record" : "records"}`,
        topNAvg10k: (n) => `Active 10000m Top-${n} Avg`,
        topNAvg5k: (n) => `Active 5000m Top-${n} Avg`,
        topNAvgHalf: (n) => `Active Half Top-${n} Avg`,
        sub28Sub: (n) => `${n} sub-28:00`,
        sub29Sub: (n) => `${n} sub-29:00`,
        sub14Sub: (n) => `${n} sub-14:00`,
        sub1430Sub: (n) => `${n} sub-14:30`,
        sub62Sub: (n) => `${n} sub-62:00`,
        graduatingSeniorsSub: (total, inTop, topN) =>
          inTop > 0 ? `${total} seniors · ${inTop} of top ${topN}` : `${total} seniors`,
        seniorsCountSub: (n, grade) => `${n} in Year ${grade}`,
        totalRecordedSub: (n) => `${n} total recorded`,
        alumniPipelineLabel: "Next-Stage Alumni",
        corporatePipelineLabel: "Corporate Alumni",
        activeAlumniSub: (n) => `${n} currently active`,
        prefectureStartersLabel: "Recorded Runners",
        prefectureEditionsLabel: "Ekiden Editions",
        trackedRacesSub: (n) => `${n} recorded editions`,
      };
    case "ko":
      return {
        totalMembers: "수록 인물",
        currentMembers: "현역 소속",
        peopleUnit: (n) => `${n}명`,
        timesUnit: (n) => `${n}회`,
        editionsUnit: (n) => `${n}회`,
        championships: (n) => `우승 ${n}회`,
        bestRankLabel: "수록 역전 최고 성적",
        ekidenHistory: "역전 출전",
        legAwards: "수록 구간상",
        legRecordsSub: (n) => `구간 신기록 ${n}회`,
        topNAvg10k: (n) => `현역 10000m 상위 ${n}명 평균`,
        topNAvg5k: (n) => `현역 5000m 상위 ${n}명 평균`,
        topNAvgHalf: (n) => `현역 하프 상위 ${n}명 평균`,
        sub28Sub: (n) => `27분대 ${n}명`,
        sub29Sub: (n) => `28분대 이하 ${n}명`,
        sub14Sub: (n) => `13분대 ${n}명`,
        sub1430Sub: (n) => `14분30초 미만 ${n}명`,
        sub62Sub: (n) => `62분 미만 ${n}명`,
        graduatingSeniorsSub: (total, inTop, topN) =>
          inTop > 0 ? `졸업 학년 ${total}명 · 상위 ${topN}명 중 ${inTop}명` : `졸업 학년 ${total}명`,
        seniorsCountSub: (n, grade) => `${grade}학년 ${n}명`,
        totalRecordedSub: (n) => `OB 포함 총 ${n}명`,
        alumniPipelineLabel: "진학・실업 배출",
        corporatePipelineLabel: "실업팀 배출",
        activeAlumniSub: (n) => `현역 활동 ${n}명`,
        prefectureStartersLabel: "수록 출전 선수",
        prefectureEditionsLabel: "도도부현 역전",
        trackedRacesSub: (n) => `수록 ${n}개 대회`,
      };
    case "ja":
    default:
      return {
        totalMembers: "収録人物",
        currentMembers: "現役在籍",
        peopleUnit: (n) => `${n}人`,
        timesUnit: (n) => `${n}回`,
        editionsUnit: (n) => `${n}大会`,
        championships: (n) => `優勝 ${n}回`,
        bestRankLabel: "収録駅伝 最高順位",
        ekidenHistory: "駅伝チーム成績",
        legAwards: "区間賞（収録）",
        legRecordsSub: (n) => `うち区間新 ${n}回`,
        topNAvg10k: (n) => `現役10000m 上位${n}名平均`,
        topNAvg5k: (n) => `現役5000m 上位${n}名平均`,
        topNAvgHalf: (n) => `現役ハーフ 上位${n}名平均`,
        sub28Sub: (n) => `27分台 ${n}人`,
        sub29Sub: (n) => `28分台以下 ${n}人`,
        sub14Sub: (n) => `13分台 ${n}人`,
        sub1430Sub: (n) => `14分30秒切り ${n}人`,
        sub62Sub: (n) => `62分切り ${n}人`,
        graduatingSeniorsSub: (total, inTop, topN) =>
          inTop > 0 ? `卒業学年 ${total}人 · 上位${topN}名中 ${inTop}人` : `卒業学年 ${total}人`,
        seniorsCountSub: (n, grade) => `${grade}年生 ${n}人`,
        totalRecordedSub: (n) => `OB含む計 ${n}人収録`,
        alumniPipelineLabel: "進学・実業団進路",
        corporatePipelineLabel: "実業団進路",
        activeAlumniSub: (n) => `うち現役在籍 ${n}人`,
        prefectureStartersLabel: "収録 出走選手",
        prefectureEditionsLabel: "駅伝出場大会",
        trackedRacesSub: (n) => `収録 ${n}大会`,
      };
  }
}

function computeTopAverage(
  members: AnalyticsMemberSnapshot[],
  discipline: "m5000" | "m10000" | "half_marathon",
  targetN: number,
  minRequired: number,
) {
  const valid = members
    .filter((m) => m.isCurrent && m.role === "athlete" && m.pbs[discipline]?.markMillis)
    .map((m) => ({
      member: m,
      ms: m.pbs[discipline]!.markMillis,
    }))
    .sort((a, b) => a.ms - b.ms);

  if (valid.length < minRequired) {
    return null;
  }

  const sliceCount = Math.min(targetN, valid.length);
  const topSlice = valid.slice(0, sliceCount);
  const avgMs = Math.round(topSlice.reduce((sum, x) => sum + x.ms, 0) / sliceCount);

  return {
    n: sliceCount,
    totalWithPb: valid.length,
    avgMs,
    avgMark: formatMillisAsAverageMark(avgMs, discipline),
    topMembers: topSlice.map((x) => x.member),
    allMs: valid.map((x) => x.ms),
  };
}

export function buildOrganizationHeroKpis(input: {
  organizationType: OrganizationType;
  locale: Locale;
  members: AnalyticsMemberSnapshot[];
  ekidenResults: AnalyticsTeamResult[];
  legAwardCount: number;
  legRecordCount: number;
  downstreamTotalCount: number;
  downstreamActiveCount: number;
  prefectureStarterCount?: number;
  now?: Date;
}): OrganizationHeroKpi[] {
  const {
    organizationType,
    locale,
    members,
    ekidenResults,
    legAwardCount,
    legRecordCount,
    downstreamTotalCount,
    downstreamActiveCount,
    prefectureStarterCount = 0,
    now = new Date(),
  } = input;
  const copy = getKpiCopy(locale);

  const distinctEditions = new Set(ekidenResults.map((r) => r.competitionEditionId)).size;
  const rankedResults = ekidenResults.filter((r) => r.finalRank != null && !isOpenEntryNote(r.notes));
  const championshipCount = rankedResults.filter((r) => r.finalRank === 1).length;
  const bestResult =
    [...rankedResults].sort((a, b) => (a.finalRank ?? 999) - (b.finalRank ?? 999) || b.editionYear - a.editionYear)[0] ??
    null;

  // Special case: prefecture_representative relies on RaceResult rather than Membership
  if (organizationType === "prefecture_representative") {
    return [
      {
        key: "pref-starters",
        label: copy.prefectureStartersLabel,
        value: copy.peopleUnit(prefectureStarterCount),
      },
      {
        key: "pref-editions",
        label: copy.prefectureEditionsLabel,
        value: copy.editionsUnit(distinctEditions),
      },
      {
        key: "pref-best",
        label: copy.bestRankLabel,
        value:
          championshipCount > 0
            ? copy.championships(championshipCount)
            : bestResult?.finalRank
              ? formatRank(bestResult.finalRank, locale)
              : "-",
        sublabel: bestResult ? `${bestResult.editionYear} · ${bestResult.competitionName}` : undefined,
        highlight: championshipCount > 0 || (bestResult?.finalRank != null && bestResult.finalRank <= 3),
      },
      {
        key: "pref-leg-awards",
        label: copy.legAwards,
        value: copy.timesUnit(legAwardCount),
        sublabel: legRecordCount > 0 ? copy.legRecordsSub(legRecordCount) : undefined,
      },
    ];
  }

  const totalMembers = members.length;
  const currentMembers = members.filter((m) => m.isCurrent);
  const currentAthletes = currentMembers.filter((m) => m.role === "athlete");

  const finalGrade = organizationType === "university" ? 4 : organizationType === "high_school" || organizationType === "junior_high_school" ? 3 : null;
  const seniorIds = new Set<string>();
  if (finalGrade !== null && isSchoolOrganizationType(organizationType)) {
    for (const m of currentAthletes) {
      const grade = inferCurrentSchoolGrade(m, organizationType, now);
      if (grade === finalGrade) {
        seniorIds.add(m.personId);
      }
    }
  }

  // 1) Primary Power KPI (Squad Strength)
  let powerKpi: OrganizationHeroKpi;
  let powerTopMemberIds = new Set<string>();
  let powerTopN = 0;

  if (organizationType === "university") {
    const top10k = computeTopAverage(members, "m10000", 10, 5);
    const top5k = top10k ? null : computeTopAverage(members, "m5000", 10, 5);
    if (top10k) {
      powerTopMemberIds = new Set(top10k.topMembers.map((m) => m.personId));
      powerTopN = top10k.n;
      const sub28 = top10k.allMs.filter((ms) => ms < 28 * 60 * 1000).length;
      const sub29 = top10k.allMs.filter((ms) => ms < 29 * 60 * 1000).length;
      const parts = [sub28 > 0 ? copy.sub28Sub(sub28) : null, sub29 > 0 ? copy.sub29Sub(sub29) : null].filter(Boolean);
      powerKpi = {
        key: "power-10k",
        label: copy.topNAvg10k(top10k.n),
        value: top10k.avgMark,
        sublabel: parts.join(" · ") || undefined,
        highlight: true,
      };
    } else if (top5k) {
      powerTopMemberIds = new Set(top5k.topMembers.map((m) => m.personId));
      powerTopN = top5k.n;
      const sub14 = top5k.allMs.filter((ms) => ms < 14 * 60 * 1000).length;
      powerKpi = {
        key: "power-5k",
        label: copy.topNAvg5k(top5k.n),
        value: top5k.avgMark,
        sublabel: sub14 > 0 ? copy.sub14Sub(sub14) : undefined,
        highlight: true,
      };
    } else {
      powerKpi = {
        key: "total-members",
        label: copy.totalMembers,
        value: copy.peopleUnit(totalMembers),
      };
    }
  } else if (organizationType === "high_school") {
    const top5k = computeTopAverage(members, "m5000", 7, 4);
    if (top5k) {
      powerTopMemberIds = new Set(top5k.topMembers.map((m) => m.personId));
      powerTopN = top5k.n;
      const sub14 = top5k.allMs.filter((ms) => ms < 14 * 60 * 1000).length;
      const sub1430 = top5k.allMs.filter((ms) => ms < (14 * 60 + 30) * 1000).length;
      const parts = [sub14 > 0 ? copy.sub14Sub(sub14) : null, sub1430 > 0 ? copy.sub1430Sub(sub1430) : null].filter(Boolean);
      powerKpi = {
        key: "power-5k",
        label: copy.topNAvg5k(top5k.n),
        value: top5k.avgMark,
        sublabel: parts.join(" · ") || undefined,
        highlight: true,
      };
    } else {
      powerKpi = {
        key: "total-members",
        label: copy.totalMembers,
        value: copy.peopleUnit(totalMembers),
      };
    }
  } else if (organizationType === "corporate_team") {
    const top10k = computeTopAverage(members, "m10000", 7, 4);
    const topHalf = top10k ? null : computeTopAverage(members, "half_marathon", 7, 4);
    if (top10k) {
      const sub28 = top10k.allMs.filter((ms) => ms < 28 * 60 * 1000).length;
      const sub29 = top10k.allMs.filter((ms) => ms < 29 * 60 * 1000).length;
      const parts = [sub28 > 0 ? copy.sub28Sub(sub28) : null, sub29 > 0 && sub28 === 0 ? copy.sub29Sub(sub29) : null].filter(Boolean);
      powerKpi = {
        key: "power-10k",
        label: copy.topNAvg10k(top10k.n),
        value: top10k.avgMark,
        sublabel: parts.join(" · ") || undefined,
        highlight: true,
      };
    } else if (topHalf) {
      const sub62 = topHalf.allMs.filter((ms) => ms < 62 * 60 * 1000).length;
      powerKpi = {
        key: "power-half",
        label: copy.topNAvgHalf(topHalf.n),
        value: topHalf.avgMark,
        sublabel: sub62 > 0 ? copy.sub62Sub(sub62) : undefined,
        highlight: true,
      };
    } else {
      powerKpi = {
        key: "total-members",
        label: copy.totalMembers,
        value: copy.peopleUnit(totalMembers),
      };
    }
  } else {
    powerKpi = {
      key: "total-members",
      label: copy.totalMembers,
      value: copy.peopleUnit(totalMembers),
    };
  }

  // 2) Active Roster KPI (with graduation impact when applicable)
  let seniorsInTop = 0;
  for (const id of seniorIds) {
    if (powerTopMemberIds.has(id)) seniorsInTop += 1;
  }
  const activeSublabel =
    seniorIds.size > 0 && powerTopN > 0
      ? copy.graduatingSeniorsSub(seniorIds.size, seniorsInTop, powerTopN)
      : seniorIds.size > 0 && finalGrade !== null
        ? copy.seniorsCountSub(seniorIds.size, finalGrade)
        : totalMembers > currentMembers.length
          ? copy.totalRecordedSub(totalMembers)
          : undefined;

  const rosterKpi: OrganizationHeroKpi = {
    key: "active-roster",
    label: copy.currentMembers,
    value: copy.peopleUnit(currentMembers.length),
    sublabel: activeSublabel,
  };

  // 3) Lineage or Ekiden Best Honor KPI
  const bestEkidenKpi: OrganizationHeroKpi = {
    key: "ekiden-best",
    label: bestResult ? copy.bestRankLabel : copy.ekidenHistory,
    value:
      championshipCount > 0
        ? copy.championships(championshipCount)
        : bestResult?.finalRank
          ? formatRank(bestResult.finalRank, locale)
          : copy.editionsUnit(distinctEditions),
    sublabel: bestResult
      ? `${bestResult.editionYear} · ${bestResult.competitionName}`
      : distinctEditions > 0
        ? copy.trackedRacesSub(distinctEditions)
        : undefined,
    highlight: championshipCount > 0,
  };

  const downstreamKpi: OrganizationHeroKpi = {
    key: "downstream-pipeline",
    label: organizationType === "university" ? copy.corporatePipelineLabel : copy.alumniPipelineLabel,
    value: copy.peopleUnit(downstreamTotalCount),
    sublabel: downstreamActiveCount > 0 ? copy.activeAlumniSub(downstreamActiveCount) : undefined,
  };

  const legAwardKpi: OrganizationHeroKpi = {
    key: "leg-awards",
    label: copy.legAwards,
    value: copy.timesUnit(legAwardCount),
    sublabel:
      legRecordCount > 0
        ? copy.legRecordsSub(legRecordCount)
        : distinctEditions > 0
          ? copy.trackedRacesSub(distinctEditions)
          : undefined,
  };

  // Pick slots 3 & 4 cleanly by org type & data availability
  if (organizationType === "high_school" || organizationType === "junior_high_school") {
    const slot3 = downstreamTotalCount > 0 ? downstreamKpi : bestEkidenKpi;
    const slot4 =
      downstreamTotalCount > 0
        ? bestResult
          ? bestEkidenKpi
          : legAwardCount > 0
            ? legAwardKpi
            : { key: "total-all", label: copy.totalMembers, value: copy.peopleUnit(totalMembers) }
        : legAwardCount > 0
          ? legAwardKpi
          : { key: "total-all", label: copy.totalMembers, value: copy.peopleUnit(totalMembers) };

    return [powerKpi, rosterKpi, slot3, slot4];
  }

  // University & Corporate Team
  const slot4 =
    legAwardCount > 0
      ? legAwardKpi
      : downstreamTotalCount > 0
        ? downstreamKpi
        : { key: "ekiden-count", label: copy.ekidenHistory, value: copy.editionsUnit(distinctEditions) };

  return [powerKpi, rosterKpi, bestEkidenKpi, slot4];
}

export function buildOrganizationEkidenTrends(
  ekidenResults: AnalyticsTeamResult[],
  maxSeries = 3,
): EkidenTrendChartData | null {
  // Group by competitionSlug -> year -> best rank
  const byComp = new Map<
    string,
    {
      slug: string;
      name: string;
      byYear: Map<number, { year: number; editionNumber: number | null; rank: number; mark: string | null }>;
    }
  >();

  for (const row of ekidenResults) {
    if (row.finalRank == null || row.finalRank <= 0 || isOpenEntryNote(row.notes)) {
      continue;
    }
    let comp = byComp.get(row.competitionSlug);
    if (!comp) {
      comp = { slug: row.competitionSlug, name: row.competitionName, byYear: new Map() };
      byComp.set(row.competitionSlug, comp);
    }
    const existing = comp.byYear.get(row.editionYear);
    if (!existing || row.finalRank < existing.rank) {
      comp.byYear.set(row.editionYear, {
        year: row.editionYear,
        editionNumber: row.editionNumber,
        rank: row.finalRank,
        mark: row.finalMark,
      });
    }
  }

  const eligible = [...byComp.values()]
    .filter((comp) => comp.byYear.size >= 3)
    .sort((a, b) => {
      const idxA = MAJOR_EKIDEN_PRIORITY.indexOf(a.slug);
      const idxB = MAJOR_EKIDEN_PRIORITY.indexOf(b.slug);
      const prioA = idxA === -1 ? 999 : idxA;
      const prioB = idxB === -1 ? 999 : idxB;
      if (prioA !== prioB) return prioA - prioB;
      return b.byYear.size - a.byYear.size;
    })
    .slice(0, maxSeries);

  if (eligible.length === 0) {
    return null;
  }

  const yearSet = new Set<number>();
  let maxRank = 10;

  const series: EkidenTrendSeries[] = eligible.map((comp, index) => {
    const points = [...comp.byYear.values()].sort((a, b) => a.year - b.year);
    for (const pt of points) {
      yearSet.add(pt.year);
      if (pt.rank > maxRank) maxRank = pt.rank;
    }
    return {
      slug: comp.slug,
      name: comp.name,
      color: SERIES_COLOR_BY_SLUG[comp.slug] ?? SERIES_FALLBACK_COLORS[index % SERIES_FALLBACK_COLORS.length],
      seedLineRank: comp.slug === "hakone-ekiden" ? 10 : null,
      points,
    };
  });

  const sortedActualYears = [...yearSet].sort((a, b) => a - b);
  const minYear = sortedActualYears[0];
  const maxYear = sortedActualYears[sortedActualYears.length - 1];
  const years: number[] =
    minYear != null && maxYear != null && maxYear - minYear <= 25
      ? Array.from({ length: maxYear - minYear + 1 }, (_, idx) => minYear + idx)
      : sortedActualYears;

  return {
    series,
    years,
    maxRank: Math.max(10, Math.min(maxRank + 2, 50)),
  };
}
