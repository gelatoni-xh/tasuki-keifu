import type { Locale } from "@/lib/i18n";
import { localizeOrganizationName } from "@/lib/entity-localization";
import type { SeoHubSlug } from "@/lib/seo-hubs";

export type HubLivePhase = "pre" | "live" | "final";

export type HubLocalizedOrg = {
  slug: string;
  nameJa: string;
  nameKana?: string | null;
  nameRoman?: string | null;
  nameZh?: string | null;
  nameEn?: string | null;
  type?: string;
  hasOrgPage?: boolean;
};

export type HubLocalizedPerson = {
  personId: string;
  slug: string;
  nameJa: string;
  nameZh?: string | null;
  nameEn?: string | null;
  displayNameKana?: string | null;
};

export type HubLiveStandingRow = {
  key: string;
  rank: number | null;
  rankDelta?: number | null;
  cumulativeMark: string | null;
  gapFromLeader: string | null;
  notes: string | null;
  organization: HubLocalizedOrg | null;
  teamNameSnapshot: string | null;
  isFinalRank: boolean;
};

export type HubLiveLegRunnerRow = {
  id: string;
  rank: number | null;
  mark: string | null;
  markMillis: number | null;
  notes: string | null;
  isRaceDayChange: boolean;
  grade?: number | null;
  isRookie?: boolean;
  secondarySchool?: HubLocalizedOrg | null;
  person: HubLocalizedPerson;
  organization: HubLocalizedOrg | null;
  organizationNameSnapshot: string | null;
};

export type HubLiveLegSummary = {
  leg: number;
  raceSlug: string;
  raceName: string;
  distanceMeters: number | null;
  runnerCount: number;
  winner: HubLiveLegRunnerRow | null;
  results: HubLiveLegRunnerRow[];
};

export type HubLiveData = {
  editionSlug: string;
  totalLegs: number;
  isEditionListed: boolean;
  phase: HubLivePhase;
  hasLiveResults: boolean;
  hasLegEntry: boolean;
  legEntryCount: number;
  raceDayChangeCount: number;
  totalLegResults: number;
  completedLegs: number[];
  latestLeg: number | null;
  latestSnapshotLeg: number | null;
  hasOuroComplete: boolean;
  hasFukuroComplete: boolean;
  latestUpdatedAt: string | null;
  standings: HubLiveStandingRow[];
  standingsByLeg?: Record<number, HubLiveStandingRow[]>;
  legs: HubLiveLegSummary[];
};

export type HubMetaPayload = {
  title: string;
  description: string;
  h1: string;
  badge: string;
  keywords: string[];
};

export type EkidenLineupRunner = {
  personId: string;
  slug: string;
  nameJa: string;
  nameZh: string | null;
  nameEn: string | null;
  displayNameKana: string | null;
  grade: number | null;
  teamTenureYear?: number | null;
  teamJoinedYear?: number | null;
  isCaptain: boolean;
  isRookie: boolean;
  pb5000: string | null;
  pb10000: string | null;
  pbHalf: string | null;
  secondarySchoolLabel?: HubLocalizedOrg | null;
  realUniversity?: HubLocalizedOrg | null;
};

export type EkidenLegSlot = {
  leg: number;
  runner: EkidenLineupRunner | null;
  isRaceDayChange: boolean;
  replacedRunnerName: string | null;
  isActualLiveRun: boolean;
  liveMark: string | null;
  liveRank: number | null;
  notes: string | null;
};

export type EkidenReserveEntry = EkidenLineupRunner & {
  isReplacedOut: boolean;
  replacedFromLeg: number | null;
  notes: string | null;
};

export type EkidenTeamLineup = {
  team: HubLocalizedOrg;
  orderIndex: number;
  lastYearRank?: number | null;
  region?: string | null;
  legs: EkidenLegSlot[];
  reserves: EkidenReserveEntry[];
  raceDayChangeCount: number;
};

export type EkidenLegLineupData = {
  totalLegs: number;
  hasData: boolean;
  starterCount: number;
  reserveCount: number;
  raceDayChangeCount: number;
  hasActualLiveOverrides: boolean;
  teams: EkidenTeamLineup[];
};

export const HAKONE_LEG_DISTANCES_KM: Readonly<Record<number, string>> = {
  1: "21.3km",
  2: "23.1km",
  3: "21.4km",
  4: "20.9km",
  5: "20.8km",
  6: "20.8km",
  7: "21.3km",
  8: "21.4km",
  9: "23.1km",
  10: "23.0km",
};

/**
 * Strictly data-driven phase detection. Never flips on calendar date.
 */
export function determineHubLivePhase(input: {
  totalLegs: number;
  completedLegs: number[];
  hasFinalChampion: boolean;
}): HubLivePhase {
  if (input.completedLegs.length === 0) {
    return "pre";
  }
  if (input.completedLegs.length >= input.totalLegs && input.hasFinalChampion) {
    return "final";
  }
  return "live";
}

function formatStandingLeaderName(row: HubLiveStandingRow | undefined, locale: Locale): string | null {
  if (!row) return null;
  if (row.organization) {
    return localizeOrganizationName(row.organization, locale);
  }
  return row.teamNameSnapshot ? localizeOrganizationName({ nameJa: row.teamNameSnapshot }, locale) : null;
}

/**
 * Computes compact rank change relative to the previous leg.
 * Positive = moved up (e.g., 12th -> 2nd returns +10 -> ↑10).
 * Negative = moved down (e.g., 3rd -> 5th returns -2 -> ↓2).
 * Returns null if either rank is unavailable or unchanged (0).
 */
export function computeStandingRankDelta(
  currentRank: number | null | undefined,
  previousRank: number | null | undefined,
): number | null {
  if (
    typeof currentRank !== "number" ||
    typeof previousRank !== "number" ||
    currentRank <= 0 ||
    previousRank <= 0
  ) {
    return null;
  }
  const delta = previousRank - currentRank;
  return delta === 0 ? null : delta;
}

/**
 * Parses an ekiden cumulative mark string ("H:MM:SS", "MM:SS", or with ".ss") into milliseconds.
 */
export function parseTimeMarkToMillis(mark: string | null | undefined): number | null {
  if (!mark) return null;
  const trimmed = mark.trim();
  if (!trimmed) return null;
  const parts = trimmed.split(":");
  if (parts.length < 2 || parts.length > 3) return null;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isFinite(n) || n < 0)) return null;
  const seconds =
    parts.length === 3
      ? nums[0]! * 3600 + nums[1]! * 60 + nums[2]!
      : nums[0]! * 60 + nums[1]!;
  return Math.round(seconds * 1000);
}

/**
 * Formats cumulative time gap behind the 1st-place team (e.g. "+3:34", "+1:02:05").
 * Returns null for the leader (delta <= 0) or when either mark is missing.
 */
export function formatGapFromLeader(
  markMillis: number | null | undefined,
  leaderMarkMillis: number | null | undefined,
): string | null {
  if (
    typeof markMillis !== "number" ||
    typeof leaderMarkMillis !== "number" ||
    !Number.isFinite(markMillis) ||
    !Number.isFinite(leaderMarkMillis)
  ) {
    return null;
  }
  const diffSec = Math.round((markMillis - leaderMarkMillis) / 1000);
  if (diffSec <= 0) return null;
  const hours = Math.floor(diffSec / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  if (hours > 0) {
    return `+${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `+${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function formatLiveProgressNote(
  slug: SeoHubSlug,
  locale: Locale,
  phase: HubLivePhase,
  latestLeg: number | null,
  hasOuroComplete: boolean,
  leaderName: string | null,
): string {
  const totalLegs = slug === "hakone-2027" ? 10 : 7;
  const legNum = latestLeg ?? 1;

  if (phase === "final") {
    switch (locale) {
      case "zh":
        return leaderName
          ? `全${totalLegs}区完赛成绩已确定，综合冠军 ${leaderName}。`
          : `全${totalLegs}区完赛成绩已确定。`;
      case "zh-Hant":
        return leaderName
          ? `全${totalLegs}區完賽成績已確定，綜合冠軍 ${leaderName}。`
          : `全${totalLegs}區完賽成績已確定。`;
      case "ko":
        return leaderName
          ? `전 ${totalLegs}구간 경기 확정, 종합 우승 ${leaderName}.`
          : `전 ${totalLegs}구간 경기 결과가 확정되었습니다.`;
      case "en":
        return leaderName
          ? `Final results across all ${totalLegs} legs are in — overall winner: ${leaderName}.`
          : `Final results across all ${totalLegs} legs are now complete.`;
      default:
        return leaderName
          ? `全${totalLegs}区間確定・総合優勝は${leaderName}。`
          : `全${totalLegs}区間の結果が確定しました。`;
    }
  }

  const hakoneStageJa =
    slug === "hakone-2027"
      ? hasOuroComplete && legNum === 5
        ? "往路（1区〜5区）終了"
        : legNum > 5
          ? `復路 ${legNum}区まで速報更新中`
          : `往路 ${legNum}区まで速報更新中`
      : `1区〜${legNum}区 速報更新中`;

  const hakoneStageZh =
    slug === "hakone-2027"
      ? hasOuroComplete && legNum === 5
        ? "往路（1–5区）已完赛"
        : legNum > 5
          ? `复路已更新至第${legNum}区`
          : `往路已更新至第${legNum}区`
      : `已实时更新至第${legNum}区`;

  const hakoneStageZhHant =
    slug === "hakone-2027"
      ? hasOuroComplete && legNum === 5
        ? "往路（1–5區）已完賽"
        : legNum > 5
          ? `復路已更新至第${legNum}區`
          : `往路已更新至第${legNum}區`
      : `已即時更新至第${legNum}區`;

  const hakoneStageKo =
    slug === "hakone-2027"
      ? hasOuroComplete && legNum === 5
        ? "왕로(1–5구) 종료"
        : legNum > 5
          ? `복로 ${legNum}구까지 속보 업데이트 중`
          : `왕로 ${legNum}구까지 속보 업데이트 중`
      : `1구–${legNum}구 속보 업데이트 중`;

  const hakoneStageEn =
    slug === "hakone-2027"
      ? hasOuroComplete && legNum === 5
        ? "Outbound (Legs 1–5) complete"
        : legNum > 5
          ? `Return leg updates through Leg ${legNum}`
          : `Outbound updates through Leg ${legNum}`
      : `Live updates through Leg ${legNum}`;

  switch (locale) {
    case "zh":
      return leaderName ? `${hakoneStageZh}，当前领跑：${leaderName}。` : `${hakoneStageZh}。`;
    case "zh-Hant":
      return leaderName ? `${hakoneStageZhHant}，目前領跑：${leaderName}。` : `${hakoneStageZhHant}。`;
    case "ko":
      return leaderName ? `${hakoneStageKo} (현재 선두: ${leaderName}).` : `${hakoneStageKo}.`;
    case "en":
      return leaderName ? `${hakoneStageEn}; current leader: ${leaderName}.` : `${hakoneStageEn}.`;
    default:
      return leaderName ? `${hakoneStageJa}（現在首位：${leaderName}）。` : `${hakoneStageJa}。`;
  }
}

export function buildHubMeta(
  slug: SeoHubSlug,
  locale: Locale,
  live?: Pick<
    HubLiveData,
    "phase" | "hasLiveResults" | "hasLegEntry" | "latestLeg" | "hasOuroComplete" | "standings"
  > | null,
): HubMetaPayload {
  const hasLiveResults = Boolean(live?.hasLiveResults);
  const hasLegEntry = Boolean(live?.hasLegEntry);
  const phase: HubLivePhase = hasLiveResults ? (live?.phase ?? "live") : "pre";
  const leaderName = formatStandingLeaderName(live?.standings?.[0], locale);

  if (slug === "hakone-2027") {
    if (hasLiveResults) {
      const progress = formatLiveProgressNote(
        slug,
        locale,
        phase,
        live?.latestLeg ?? null,
        Boolean(live?.hasOuroComplete),
        leaderName,
      );
      const isFinal = phase === "final";
      const map: Record<Locale, HubMetaPayload> = {
        ja: {
          title: isFinal
            ? "箱根駅伝2027（第103回）結果・速報 | 総合順位・区間順位・区間賞・シード権"
            : "箱根駅伝2027（第103回）速報・結果 | 総合順位・区間順位・区間賞・往路・復路",
          description: `2027年1月2日・3日開催の第103回箱根駅伝（箱根駅伝2027）リアルタイム速報・公式結果ページ。${progress}総合順位、1区〜10区の区間順位・区間賞・区間新、当日変更と全21校エントリー・出身高校系譜をまとめて確認できます。`,
          h1: isFinal
            ? "第103回箱根駅伝 2027 結果・総合順位・区間記録"
            : "第103回箱根駅伝 2027 速報・結果データハブ",
          badge: isFinal
            ? "2027年1月2日・3日 全10区間確定"
            : `LIVE 速報更新中 · 第${live?.latestLeg ?? 1}区まで`,
          keywords: [
            "箱根駅伝2027 速報",
            "箱根駅伝2027 結果",
            "第103回箱根駅伝 結果",
            "箱根駅伝 総合順位",
            "箱根駅伝 区間順位",
            "箱根駅伝 区間賞",
            "箱根駅伝 往路 結果",
            "箱根駅伝 復路 結果",
            "箱根駅伝 当日変更",
            "箱根駅伝 シード権",
          ],
        },
        zh: {
          title: isFinal
            ? "箱根驿传2027（第103届）最终结果・综合顺位・区间顺位・区间赏"
            : "箱根驿传2027（第103届）实时速报・结果 | 综合顺位・区间顺位・区间赏",
          description: `2027年1月2-3日第103届箱根驿传（箱根驿传2027）实时速报与完整赛果专题。${progress}同步汇总综合顺位、1–10区区间顺位、区间赏与区间新纪录、当日换人（当日変更）及21校完整名单与高中系谱。`,
          h1: isFinal
            ? "第103届箱根驿传 2027 最终赛果与区间榜单"
            : "第103届箱根驿传 2027 实时速报与赛果枢纽",
          badge: isFinal
            ? "2027年1月2日–3日 全10区完赛"
            : `LIVE 实时速报 · 已更新至第${live?.latestLeg ?? 1}区`,
          keywords: [
            "箱根驿传2027 速报",
            "箱根驿传2027 结果",
            "第103届箱根驿传 成绩",
            "箱根驿传 综合顺位",
            "箱根驿传 区间顺位",
            "箱根驿传 区间赏",
            "箱根驿传 往路",
            "箱根驿传 复路",
            "箱根驿传 当日换人",
          ],
        },
        "zh-Hant": {
          title: isFinal
            ? "箱根驛傳2027（第103屆）最終結果・綜合順位・區間順位・區間賞"
            : "箱根驛傳2027（第103屆）即時速報・結果 | 綜合順位・區間順位・區間賞",
          description: `2027年1月2-3日第103屆箱根驛傳（箱根驛傳2027）即時速報與完整賽果專題。${progress}同步彙整綜合順位、1–10區區間順位、區間賞與區間新紀錄、當日換人及21校完整名單。`,
          h1: isFinal
            ? "第103屆箱根驛傳 2027 最終賽果與區間榜單"
            : "第103屆箱根驛傳 2027 即時速報與賽果樞紐",
          badge: isFinal
            ? "2027年1月2日–3日 全10區完賽"
            : `LIVE 即時速報 · 已更新至第${live?.latestLeg ?? 1}區`,
          keywords: [
            "箱根驛傳2027 速報",
            "箱根驛傳2027 結果",
            "第103屆箱根驛傳 成績",
            "箱根驛傳 綜合順位",
            "箱根驛傳 區間順位",
            "箱根驛傳 區間賞",
          ],
        },
        ko: {
          title: isFinal
            ? "제103회 하코네 역전 2027 최종 결과 | 종합 순위・구간 순위・구간상"
            : "제103회 하코네 역전 2027 실시간 속보・결과 | 종합 순위・구간 순위・구간상",
          description: `2027년 1월 2-3일 제103회 하코네 역전 실시간 속보 및 결과 허브. ${progress} 종합 순위, 1~10구간 순위·구간상·당일 선수 교체 및 21개 대학 전체 데이터를 확인하세요.`,
          h1: isFinal
            ? "제103회 하코네 역전 2027 결과・종합 및 구간 순위"
            : "제103회 하코네 역전 2027 실시간 속보・결과 허브",
          badge: isFinal
            ? "2027년 1월 2–3일 전 10구간 확정"
            : `LIVE 속보 업데이트 · ${live?.latestLeg ?? 1}구 완료`,
          keywords: [
            "제103회 하코네 역전 결과",
            "하코네 역전 2027 속보",
            "하코네 역전 종합 순위",
            "하코네 역전 구간 순위",
            "하코네 역전 구간상",
          ],
        },
        en: {
          title: isFinal
            ? "103rd Hakone Ekiden 2027 Results | Overall Standings, Leg Splits & Stage Winners"
            : "103rd Hakone Ekiden 2027 Live Results | Standings, Leg Splits & Stage Winners",
          description: `Live results and full data hub for the 103rd Hakone Ekiden (Jan 2–3, 2027). ${progress} Track overall standings, Leg 1–10 splits, stage winners, race-day substitutions, and complete 21-team rosters.`,
          h1: isFinal
            ? "103rd Hakone Ekiden 2027 Results & Leg Splits"
            : "103rd Hakone Ekiden 2027 Live Results Hub",
          badge: isFinal
            ? "Jan 2–3, 2027 · Final Official Results"
            : `LIVE Updates · Through Leg ${live?.latestLeg ?? 1}`,
          keywords: [
            "103rd Hakone Ekiden results",
            "Hakone Ekiden 2027 live",
            "Hakone Ekiden 2027 standings",
            "Hakone Ekiden leg winners",
            "Hakone Ekiden splits",
          ],
        },
      };
      return map[locale];
    }

    // Pre-race Hakone 2027 (0 completed leg results)
    const preMap: Record<Locale, HubMetaPayload> = {
      ja: {
        title: hasLegEntry
          ? "箱根駅伝2027（第103回）特集 | 出場校・区間エントリー・補欠・予想・歴代区間記録"
          : "箱根駅伝2027（第103回）特集 | 出場校・エントリー・予想・歴代区間記録",
        description: hasLegEntry
          ? "2027年1月2日・3日開催の箱根駅伝2027（第103回東京箱根間往復大学駅伝競走）総合データハブ。全21チームの1区〜10区区間エントリー＆補欠一覧、当日変更注目選手、シード10校、第103回予選会通過校、1区〜10区歴代記録を一覧で確認できます。"
          : "2027年1月2日・3日開催の箱根駅伝2027（第103回東京箱根間往復大学駅伝競走）総合データハブ。出場校21チームのエントリー、シード10校、第103回予選会通過校、出雲・全日本最新成績、1区〜10区歴代記録を一覧で確認できます。",
        h1: "第103回箱根駅伝 2027 総合データハブ",
        badge: hasLegEntry ? "2027年1月2日・3日 · 区間エントリー公開" : "2027年1月2日・3日 開催特集",
        keywords: [
          "箱根駅伝2027",
          "第103回箱根駅伝",
          "箱根駅伝2027 出場校",
          "箱根駅伝2027 予想",
          "箱根駅伝 エントリー",
          "箱根駅伝 区間エントリー",
          "箱根駅伝 補欠",
          "箱根駅伝 シード校",
          "箱根駅伝 予選会",
          "箱根駅伝 コース",
        ],
      },
      zh: {
        title: hasLegEntry
          ? "箱根驿传2027（第103届）专题 | 21校区间名单・替补（补缺）・种子校・历届纪录"
          : "箱根驿传2027（第103届）专题 | 21校名单・种子校・预选赛出线校・历届纪录",
        description: hasLegEntry
          ? "2027年1月2-3日举办的第103届箱根驿传（箱根驿传2027）完整数据专题：实时收录21支大学1–10区区间正选与补缺（替补）名单、当日换人焦点、种子校、预选赛晋级校及1-10区历代榜单。"
          : "2027年1月2-3日举办的第103届箱根驿传（箱根驿传2027）完整数据专题：汇总21支参赛大学名单、青山学院与驹泽等种子校、第103届预选赛晋级校、2026出云与全日本大学驿传战绩及1-10区历代榜单，亦适合从《强风吹拂》《我们的箱根驿传》入坑查阅真实箱根驿传资料。",
        h1: "第103届箱根驿传 2027 综合数据枢纽",
        badge: hasLegEntry ? "2027年1月2日–3日 · 区间与替补名单已更新" : "2027年1月2日–3日 年度专题",
        keywords: [
          "箱根驿传",
          "箱根驿传2027",
          "第103届箱根驿传",
          "箱根驿传区间名单",
          "箱根驿传替补",
          "青山学院大学",
          "驹泽大学",
          "箱根驿传种子校",
          "箱根驿传名单",
          "强风吹拂",
          "我们的箱根驿传",
        ],
      },
      "zh-Hant": {
        title: hasLegEntry
          ? "箱根驛傳2027（第103屆）專題 | 21校區間名單・候補（補缺）・種子校・歷屆紀錄"
          : "箱根驛傳2027（第103屆）專題 | 21校名單・種子校・預選賽晉級校・歷屆紀錄",
        description: hasLegEntry
          ? "2027年1月2-3日舉辦的第103屆箱根驛傳（箱根驛傳2027）完整資料專題：收錄21支大學1–10區區間正選與候補名單、種子校、第103屆預選賽晉級校與1-10區歷代榜單。"
          : "2027年1月2-3日舉辦的第103屆箱根驛傳（箱根驛傳2027）完整資料專題：彙整21支參賽大學名單、種子校、第103屆預選賽晉級校、2026出雲與全日本大學驛傳最新戰績與1-10區歷代榜單，亦適合從《強風吹拂》《我們的箱根驛傳》入坑查閱真實箱根驛傳資料。",
        h1: "第103屆箱根驛傳 2027 綜合資料樞紐",
        badge: hasLegEntry ? "2027年1月2日–3日 · 區間與候補名單已更新" : "2027年1月2日–3日 年度專題",
        keywords: [
          "箱根驛傳",
          "箱根驛傳2027",
          "第103屆箱根驛傳",
          "箱根驛傳區間名單",
          "箱根驛傳種子校",
          "箱根驛傳成績",
          "強風吹拂",
          "我們的箱根驛傳",
        ],
      },
      ko: {
        title: hasLegEntry
          ? "제103회 하코네 역전 2027 특집 | 구간 엔트리・후보 선수・시드교・예선전 통과교"
          : "제103회 하코네 역전 2027 특집 데이터 허브 | 시드교・예선전 통과교・역대 우승",
        description: hasLegEntry
          ? "2027년 1월 2-3일 열리는 제103회 하코네 역전 종합 데이터. 21개 대학 1~10구간 엔트리 및 후보(보결) 명단, 시드교, 예선전 통과교 및 역대 구간 기록을 확인하세요."
          : "2027년 1월 2-3일 열리는 제103회 하코네 역전 종합 데이터. 시드 10개 대학, 제103회 예선전 통과 대학, 이즈모・전일본 대학 역전 최신 성적 및 구간별 역대 기록을 한눈에 확인하세요.",
        h1: "제103회 하코네 역전 2027 종합 데이터 허브",
        badge: hasLegEntry ? "2027년 1월 2–3일 · 구간 엔트리 공개" : "2027년 1월 2일–3일 특집",
        keywords: [
          "제103회 하코네 역전",
          "하코네 역전 2027",
          "하코네 역전 구간 엔트리",
          "하코네 에키덴",
          "하코네 역전 시드",
        ],
      },
      en: {
        title: hasLegEntry
          ? "103rd Hakone Ekiden 2027 Hub | Leg Lineups, Reserves, Seeded Teams & Preview"
          : "103rd Hakone Ekiden 2027 Hub | Seeded Teams, Qualifiers & Historical Data",
        description: hasLegEntry
          ? "Complete data hub for the 103rd Hakone Ekiden (Jan 2–3, 2027): official Leg 1–10 assignments and reserves for all 21 teams, top 10 seeded universities, qualifiers, and all-time leg rankings."
          : "Complete data hub for the 103rd Hakone Ekiden (Jan 2–3, 2027): top 10 seeded universities, 103rd Qualifier advancers, recent Izumo & All-Japan University standings, and all-time leg rankings.",
        h1: "103rd Hakone Ekiden 2027 Data Hub",
        badge: hasLegEntry ? "Jan 2–3, 2027 · Leg Lineups Announced" : "January 2–3, 2027 Special",
        keywords: [
          "103rd Hakone Ekiden",
          "Hakone Ekiden 2027",
          "Hakone Ekiden leg entries",
          "Hakone Ekiden teams",
          "Hakone Ekiden results",
        ],
      },
    };
    return preMap[locale];
  }

  // new-year-ekiden-2027
  if (hasLiveResults) {
    const progress = formatLiveProgressNote(
      slug,
      locale,
      phase,
      live?.latestLeg ?? null,
      false,
      leaderName,
    );
    const isFinal = phase === "final";
    const map: Record<Locale, HubMetaPayload> = {
      ja: {
        title: isFinal
          ? "ニューイヤー駅伝2027（第71回）結果・速報 | 総合順位・区間順位・区間賞・シード権"
          : "ニューイヤー駅伝2027（第71回）速報・結果 | 総合順位・区間順位・区間賞・区間新",
        description: `2027年1月1日開催の第71回全日本実業団対抗駅伝（ニューイヤー駅伝2027）リアルタイム速報・公式結果ページ。${progress}全37チームの総合順位、1区〜7区の区間順位・区間賞、新設シード権（上位10チーム）と出身大学別データを一覧で確認できます。`,
        h1: isFinal
          ? "第71回ニューイヤー駅伝 2027 結果・総合順位・区間記録"
          : "第71回ニューイヤー駅伝 2027 速報・結果データハブ",
        badge: isFinal
          ? "2027年1月1日（元日）全7区間確定"
          : `LIVE 速報更新中 · 第${live?.latestLeg ?? 1}区まで`,
        keywords: [
          "ニューイヤー駅伝2027 速報",
          "ニューイヤー駅伝2027 結果",
          "第71回ニューイヤー駅伝 結果",
          "ニューイヤー駅伝 総合順位",
          "ニューイヤー駅伝 区間順位",
          "ニューイヤー駅伝 区間賞",
          "実業団駅伝 結果",
          "ニューイヤー駅伝 シード権",
        ],
      },
      zh: {
        title: isFinal
          ? "新年驿传2027（第71届实业团驿传）最终结果・综合顺位・区间顺位・区间赏"
          : "新年驿传2027（第71届实业团驿传）实时速报・结果 | 综合顺位・区间顺位・区间赏",
        description: `2027年1月1日第71届全日本实业团对抗驿传（新年驿传2027）实时速报与赛果专题。${progress}汇总37支实业团综合顺位、1–7区区间顺位与区间赏、前10名新规种子权归属及出身大学数据。`,
        h1: isFinal
          ? "第71届新年驿传 2027 最终赛果与区间榜单"
          : "第71届新年驿传 2027 实时速报与赛果枢纽",
        badge: isFinal
          ? "2027年1月1日（元旦）全7区完赛"
          : `LIVE 实时速报 · 已更新至第${live?.latestLeg ?? 1}区`,
        keywords: [
          "新年驿传2027 速报",
          "新年驿传2027 结果",
          "第71届新年驿传 成绩",
          "日本实业团驿传 综合顺位",
          "新年驿传 区间顺位",
          "新年驿传 区间赏",
        ],
      },
      "zh-Hant": {
        title: isFinal
          ? "第71屆新年驛傳 2027 最終結果・綜合順位・區間順位・區間賞"
          : "第71屆新年驛傳 2027 即時速報・結果 | 綜合順位・區間順位・區間賞",
        description: `2027年1月1日第71屆全日本實業團對抗驛傳（新年驛傳2027）即時速報與賽果專題。${progress}彙整37隊綜合順位、1–7區區間順位與區間賞、前10名種子權歸屬及出身大學資料。`,
        h1: isFinal
          ? "第71屆新年驛傳 2027 最終賽果與區間榜單"
          : "第71屆新年驛傳 2027 即時速報與賽果樞紐",
        badge: isFinal
          ? "2027年1月1日（元旦）全7區完賽"
          : `LIVE 即時速報 · 已更新至第${live?.latestLeg ?? 1}區`,
        keywords: [
          "第71屆新年驛傳 結果",
          "新年驛傳2027 速報",
          "實業團驛傳 綜合順位",
          "新年驛傳 區間賞",
        ],
      },
      ko: {
        title: isFinal
          ? "제71회 뉴이어 역전 2027 최종 결과 | 종합 순위・구간 순위・구간상"
          : "제71회 뉴이어 역전 2027 실시간 속보・결과 | 종합 순위・구간 순위・구간상",
        description: `2027년 1월 1일 제71회 전일본 실업단 대항 역전(뉴이어 역전 2027) 실시간 속보 및 결과 허브. ${progress} 37개 팀 종합 순위, 1~7구간 순위·구간상 및 상위 10개 팀 시드권 현황을 확인하세요.`,
        h1: isFinal
          ? "제71회 뉴이어 역전 2027 결과・종합 및 구간 순위"
          : "제71회 뉴이어 역전 2027 실시간 속보・결과 허브",
        badge: isFinal
          ? "2027년 1월 1일 전 7구간 확정"
          : `LIVE 속보 업데이트 · ${live?.latestLeg ?? 1}구 완료`,
        keywords: [
          "뉴이어 역전 2027 결과",
          "제71회 뉴이어 역전 속보",
          "일본 실업단 역전 종합 순위",
          "뉴이어 역전 구간상",
        ],
      },
      en: {
        title: isFinal
          ? "71st New Year Ekiden 2027 Results | Overall Standings, Leg Splits & Stage Winners"
          : "71st New Year Ekiden 2027 Live Results | Standings, Leg Splits & Stage Winners",
        description: `Live results and full data hub for the 71st New Year Ekiden (Jan 1, 2027). ${progress} Follow all 37 corporate teams across 7 legs, stage winners, top-10 seeding cut, and university pipelines.`,
        h1: isFinal
          ? "71st New Year Ekiden 2027 Results & Leg Splits"
          : "71st New Year Ekiden 2027 Live Results Hub",
        badge: isFinal
          ? "Jan 1, 2027 · Final Official Results"
          : `LIVE Updates · Through Leg ${live?.latestLeg ?? 1}`,
        keywords: [
          "New Year Ekiden 2027 results",
          "71st New Year Ekiden live",
          "All-Japan Corporate Ekiden standings",
          "New Year Ekiden leg winners",
        ],
      },
    };
    return map[locale];
  }

  // Pre-race New Year Ekiden 2027 (0 completed leg results)
  const nyPreMap: Record<Locale, HubMetaPayload> = {
    ja: {
      title: hasLegEntry
        ? "ニューイヤー駅伝2027（第71回実業団駅伝）特集 | 全37チーム区間オーダー・補欠・出身大学・PB"
        : "ニューイヤー駅伝2027（第71回実業団駅伝）特集 | 全37チームエントリー・出身大学・PB",
      description: hasLegEntry
        ? "2027年1月1日開催のニューイヤー駅伝2027（第71回全日本実業団対抗駅伝）総合データハブ。全国6地区37チームの1区〜7区区間オーダー＆補欠一覧、出身大学別ランキング、上位7人平均PB比較と歴代優勝チームを一覧で確認できます。"
        : "2027年1月1日開催のニューイヤー駅伝2027（第71回全日本実業団対抗駅伝）総合データハブ。全国6地区37チーム・440名の公式エントリー、出身大学別ランキング、上位7人平均PB比較と歴代優勝チームを一覧で確認できます。",
      h1: "第71回ニューイヤー駅伝 2027 総合データハブ",
      badge: hasLegEntry
        ? "2027年1月1日（元日）· 区間オーダー公開"
        : "2027年1月1日（元日）9:15 スタート",
      keywords: [
        "ニューイヤー駅伝2027",
        "第71回ニューイヤー駅伝",
        "実業団駅伝",
        "全日本実業団対抗駅伝",
        "ニューイヤー駅伝2027 エントリー",
        "ニューイヤー駅伝2027 区間オーダー",
        "ニューイヤー駅伝2027 コース",
        "出身大学",
      ],
    },
    zh: {
      title: hasLegEntry
        ? "新年驿传2027（第71届实业团驿传）专题 | 全37队区间棒次・替补名单・出身大学・平均PB"
        : "新年驿传2027（第71届实业团驿传）专题 | 全37队官方名单・出身大学输送榜・平均PB",
      description: hasLegEntry
        ? "2027年1月1日举办的第71届全日本实业团对抗驿传（新年驿传2027）综合数据枢纽：收录37支实业团1–7区区间棒次与替补名单、出身大学输送榜、前7人平均PB对比与历届冠军。"
        : "2027年1月1日举办的第71届全日本实业团对抗驿传（新年驿传2027）综合数据枢纽：汇总全国6大地区37支实业团440人官方名单、出身大学输送榜、前7人平均PB对比与历届冠军。",
      h1: "第71届新年驿传 2027 综合数据枢纽",
      badge: hasLegEntry
        ? "2027年1月1日（元旦）· 区间棒次已更新"
        : "2027年1月1日（元旦）9:15 开跑",
      keywords: [
        "新年驿传2027",
        "第71届新年驿传",
        "新年驿传区间棒次",
        "日本实业团驿传",
        "新年驿传名单",
      ],
    },
    "zh-Hant": {
      title: hasLegEntry
        ? "第71屆新年驛傳 2027 專題 | 全37隊區間棒次・候補名單・出身大學・前7人平均PB"
        : "第71屆新年驛傳 2027 專題 | 全37隊官方名單・出身大學輸送榜・前7人平均PB",
      description: hasLegEntry
        ? "2027年1月1日舉辦的第71屆全日本實業團對抗驛傳（新年驛傳2027）綜合資料樞紐：收錄37隊1–7區區間棒次與候補名單、出身大學輸送榜、前7人平均PB對比與歷屆冠軍。"
        : "2027年1月1日舉辦的第71屆全日本實業團對抗驛傳（新年驛傳2027）綜合資料樞紐：彙整37隊440人官方名單、出身大學輸送榜、前7人平均PB對比與歷屆冠軍。",
      h1: "第71屆新年驛傳 2027 綜合資料樞紐",
      badge: hasLegEntry
        ? "2027年1月1日（元旦）· 區間棒次已更新"
        : "2027年1月1日（元旦）9:15 開跑",
      keywords: ["第71屆新年驛傳", "新年驛傳2027", "實業團驛傳", "新年驛傳區間名單"],
    },
    ko: {
      title: hasLegEntry
        ? "제71회 뉴이어 역전 2027 특집 | 37개 실업팀 구간 오더・후보・출신 대학 랭킹"
        : "제71회 뉴이어 역전 2027 특집 | 37개 실업팀 엔트리・출신 대학 랭킹・상위 7명 평균 PB",
      description: hasLegEntry
        ? "2027년 1월 1일 열리는 제71회 전일본 실업단 대항 역전(뉴이어 역전 2027) 종합 데이터 허브. 37개 팀 1~7구간 오더 및 후보 명단, 출신 대학 랭킹, 상위 7명 평균 PB를 확인하세요."
        : "2027년 1월 1일 열리는 제71회 전일본 실업단 대항 역전(뉴이어 역전 2027) 종합 데이터 허브. 전국 6개 지역 37개 팀 440명 엔트리, 출신 대학 랭킹, 상위 7명 평균 PB를 한눈에 확인하세요.",
      h1: "제71회 뉴이어 역전 2027 종합 데이터 허브",
      badge: hasLegEntry
        ? "2027년 1월 1일 · 구간 오더 공개"
        : "2027년 1월 1일 9:15 스타트",
      keywords: ["뉴이어 역전 2027", "제71회 뉴이어 역전", "뉴이어 역전 구간 오더", "일본 실업단 역전"],
    },
    en: {
      title: hasLegEntry
        ? "71st New Year Ekiden 2027 Hub | 37 Teams Leg Order, Reserves & University Pipeline"
        : "71st New Year Ekiden 2027 Hub | 37 Corporate Teams, University Pipeline & Top-7 Avg PB",
      description: hasLegEntry
        ? "Complete data hub for the 71st All-Japan Corporate Ekiden (New Year Ekiden 2027, Jan 1): official Leg 1–7 orders and reserves for all 37 teams, feeder university rankings, and Top-7 average PBs."
        : "Complete data hub for the 71st All-Japan Corporate Ekiden (New Year Ekiden 2027, Jan 1): 37 teams, 440 entered runners, feeder university rankings, Top-7 average PBs, and 2020–2026 champions.",
      h1: "71st New Year Ekiden 2027 Data Hub",
      badge: hasLegEntry
        ? "Jan 1, 2027 · Leg Order Announced"
        : "January 1, 2027 · Gunma 7 Legs 100km",
      keywords: [
        "New Year Ekiden 2027",
        "71st New Year Ekiden",
        "New Year Ekiden leg order",
        "All-Japan Corporate Ekiden",
      ],
    },
  };
  return nyPreMap[locale];
}

export type RawLegEntryAssignment = {
  teamSlug: string;
  team: HubLocalizedOrg;
  runner: EkidenLineupRunner;
  assignedLeg: number | null;
  isRaceDayChange: boolean;
  isReplacedOut: boolean;
  replacedFromLeg: number | null;
  replacedRunnerNote: string | null;
  notes: string | null;
};

export type RawLiveLegRun = {
  teamSlug: string;
  team: HubLocalizedOrg;
  leg: number;
  runner: EkidenLineupRunner;
  mark: string | null;
  rank: number | null;
  isRaceDayChange: boolean;
  notes: string | null;
};

/**
 * Reconciles pre-race team roster, leg-entry assignments (1..N + reserves), and
 * actual completed leg runs into a unified per-team lineup. Automatically fills
 * unrecorded reserves from the team entry pool and detects race-day
 * substitutions if an actual starter differs from the pre-race leg assignment.
 */
export function reconcileLegLineup(input: {
  totalLegs: number;
  baseTeams: Array<{
    team: HubLocalizedOrg;
    orderIndex: number;
    lastYearRank?: number | null;
    region?: string | null;
    runners: EkidenLineupRunner[];
  }>;
  legEntryAssignments: RawLegEntryAssignment[];
  liveLegRuns: RawLiveLegRun[];
}): EkidenLegLineupData {
  const hasAnyEntryOrLive =
    input.legEntryAssignments.length > 0 || input.liveLegRuns.length > 0;
  if (!hasAnyEntryOrLive) {
    return {
      totalLegs: input.totalLegs,
      hasData: false,
      starterCount: 0,
      reserveCount: 0,
      raceDayChangeCount: 0,
      hasActualLiveOverrides: false,
      teams: [],
    };
  }

  type TeamState = {
    team: HubLocalizedOrg;
    orderIndex: number;
    lastYearRank?: number | null;
    region?: string | null;
    rosterByPersonId: Map<string, EkidenLineupRunner>;
    entryStartersByLeg: Map<number, RawLegEntryAssignment>;
    explicitReserves: Map<string, RawLegEntryAssignment>;
    liveRunsByLeg: Map<number, RawLiveLegRun>;
  };

  const teamMap = new Map<string, TeamState>();
  const ensureTeam = (
    teamSlug: string,
    team: HubLocalizedOrg,
    orderIndex = 999,
    lastYearRank?: number | null,
    region?: string | null,
  ): TeamState => {
    let state = teamMap.get(teamSlug);
    if (!state) {
      state = {
        team,
        orderIndex,
        lastYearRank: lastYearRank ?? null,
        region: region ?? null,
        rosterByPersonId: new Map(),
        entryStartersByLeg: new Map(),
        explicitReserves: new Map(),
        liveRunsByLeg: new Map(),
      };
      teamMap.set(teamSlug, state);
    }
    return state;
  };

  for (const bt of input.baseTeams) {
    const state = ensureTeam(
      bt.team.slug,
      bt.team,
      bt.orderIndex,
      bt.lastYearRank,
      bt.region,
    );
    for (const runner of bt.runners) {
      state.rosterByPersonId.set(runner.personId, runner);
    }
  }

  for (const row of input.legEntryAssignments) {
    const state = ensureTeam(row.teamSlug, row.team);
    const enrichedRunner = state.rosterByPersonId.get(row.runner.personId) ?? row.runner;
    const normalizedRow: RawLegEntryAssignment = { ...row, runner: enrichedRunner };
    if (
      normalizedRow.assignedLeg !== null &&
      normalizedRow.assignedLeg >= 1 &&
      normalizedRow.assignedLeg <= input.totalLegs
    ) {
      const existing = state.entryStartersByLeg.get(normalizedRow.assignedLeg);
      // Prefer a race-day-change incoming starter if both pre-change and post-change rows exist for the same leg.
      if (!existing || (normalizedRow.isRaceDayChange && !existing.isRaceDayChange)) {
        if (existing && normalizedRow.isRaceDayChange && existing.runner.personId !== normalizedRow.runner.personId) {
          state.explicitReserves.set(existing.runner.personId, {
            ...existing,
            assignedLeg: null,
            isReplacedOut: true,
            replacedFromLeg: normalizedRow.assignedLeg,
          });
          state.entryStartersByLeg.set(normalizedRow.assignedLeg, {
            ...normalizedRow,
            replacedRunnerNote: normalizedRow.replacedRunnerNote ?? existing.runner.nameJa,
          });
        } else {
          state.entryStartersByLeg.set(normalizedRow.assignedLeg, normalizedRow);
        }
      }
    } else {
      state.explicitReserves.set(normalizedRow.runner.personId, normalizedRow);
    }
  }

  for (const run of input.liveLegRuns) {
    if (run.leg < 1 || run.leg > input.totalLegs) continue;
    const state = ensureTeam(run.teamSlug, run.team);
    const enrichedRunner = state.rosterByPersonId.get(run.runner.personId) ?? run.runner;
    state.liveRunsByLeg.set(run.leg, { ...run, runner: enrichedRunner });
  }

  let totalStarters = 0;
  let totalReserves = 0;
  let totalRaceDayChanges = 0;
  let hasActualLiveOverrides = false;

  const teams: EkidenTeamLineup[] = [];

  for (const state of teamMap.values()) {
    const hasTeamLineup =
      state.entryStartersByLeg.size > 0 ||
      state.explicitReserves.size > 0 ||
      state.liveRunsByLeg.size > 0;
    if (!hasTeamLineup) continue;

    const assignedPersonIds = new Set<string>();
    const liveReplacedOutByPersonId = new Map<
      string,
      { runner: EkidenLineupRunner; fromLeg: number; notes: string | null }
    >();
    const legs: EkidenLegSlot[] = [];
    let teamRaceDayChanges = 0;

    for (let leg = 1; leg <= input.totalLegs; leg++) {
      const entryStarter = state.entryStartersByLeg.get(leg) ?? null;
      const liveRun = state.liveRunsByLeg.get(leg) ?? null;

      if (liveRun) {
        const replacedPreStarter =
          entryStarter && entryStarter.runner.personId !== liveRun.runner.personId
            ? entryStarter
            : null;
        if (replacedPreStarter) {
          hasActualLiveOverrides = true;
          liveReplacedOutByPersonId.set(replacedPreStarter.runner.personId, {
            runner: replacedPreStarter.runner,
            fromLeg: leg,
            notes: replacedPreStarter.notes,
          });
        }
        const isRaceDayChange = Boolean(
          liveRun.isRaceDayChange ||
            replacedPreStarter ||
            (entryStarter &&
              entryStarter.runner.personId === liveRun.runner.personId &&
              entryStarter.isRaceDayChange),
        );
        if (isRaceDayChange) teamRaceDayChanges += 1;
        assignedPersonIds.add(liveRun.runner.personId);
        totalStarters += 1;

        legs.push({
          leg,
          runner: liveRun.runner,
          isRaceDayChange,
          replacedRunnerName:
            replacedPreStarter?.runner.nameJa ??
            (entryStarter?.runner.personId === liveRun.runner.personId
              ? entryStarter.replacedRunnerNote
              : null),
          isActualLiveRun: true,
          liveMark: liveRun.mark,
          liveRank: liveRun.rank,
          notes: liveRun.notes ?? entryStarter?.notes ?? null,
        });
      } else if (entryStarter) {
        if (entryStarter.isRaceDayChange) teamRaceDayChanges += 1;
        assignedPersonIds.add(entryStarter.runner.personId);
        totalStarters += 1;

        legs.push({
          leg,
          runner: entryStarter.runner,
          isRaceDayChange: entryStarter.isRaceDayChange,
          replacedRunnerName: entryStarter.replacedRunnerNote,
          isActualLiveRun: false,
          liveMark: null,
          liveRank: null,
          notes: entryStarter.notes,
        });
      } else {
        legs.push({
          leg,
          runner: null,
          isRaceDayChange: false,
          replacedRunnerName: null,
          isActualLiveRun: false,
          liveMark: null,
          liveRank: null,
          notes: null,
        });
      }
    }

    const reservesMap = new Map<string, EkidenReserveEntry>();

    // 1. Live-replaced-out original starters
    for (const [personId, info] of liveReplacedOutByPersonId.entries()) {
      if (assignedPersonIds.has(personId)) continue;
      reservesMap.set(personId, {
        ...info.runner,
        isReplacedOut: true,
        replacedFromLeg: info.fromLeg,
        notes: info.notes,
      });
    }

    // 2. Explicit reserves from leg-entry / reserve-entry race
    for (const [personId, row] of state.explicitReserves.entries()) {
      if (assignedPersonIds.has(personId) || reservesMap.has(personId)) continue;
      reservesMap.set(personId, {
        ...row.runner,
        isReplacedOut: row.isReplacedOut,
        replacedFromLeg: row.replacedFromLeg,
        notes: row.notes,
      });
    }

    // 3. Auto-fill remaining runners from base team-entry pool when not explicitly listed
    for (const [personId, runner] of state.rosterByPersonId.entries()) {
      if (assignedPersonIds.has(personId) || reservesMap.has(personId)) continue;
      reservesMap.set(personId, {
        ...runner,
        isReplacedOut: false,
        replacedFromLeg: null,
        notes: null,
      });
    }

    const reserves = Array.from(reservesMap.values()).sort(
      (a, b) =>
        Number(b.isReplacedOut) - Number(a.isReplacedOut) ||
        (b.grade ?? 0) - (a.grade ?? 0) ||
        (a.displayNameKana ?? a.nameJa).localeCompare(b.displayNameKana ?? b.nameJa, "ja"),
    );

    totalReserves += reserves.length;
    totalRaceDayChanges += teamRaceDayChanges;

    teams.push({
      team: state.team,
      orderIndex: state.orderIndex,
      lastYearRank: state.lastYearRank,
      region: state.region,
      legs,
      reserves,
      raceDayChangeCount: teamRaceDayChanges,
    });
  }

  teams.sort(
    (a, b) =>
      a.orderIndex - b.orderIndex ||
      (a.lastYearRank ?? 999) - (b.lastYearRank ?? 999) ||
      a.team.nameJa.localeCompare(b.team.nameJa, "ja"),
  );

  return {
    totalLegs: input.totalLegs,
    hasData: teams.length > 0 && (totalStarters > 0 || totalReserves > 0),
    starterCount: totalStarters,
    reserveCount: totalReserves,
    raceDayChangeCount: totalRaceDayChanges,
    hasActualLiveOverrides,
    teams,
  };
}
