"use client";

import { useMemo, useState } from "react";
import Link from "@/components/app-link";
import { HorizontalScrollRegion } from "@/components/horizontal-scroll-region";
import { ArrowUpDown, Flame, RefreshCw, Search, ShieldAlert, Users } from "lucide-react";
import { localizeOrganizationName, localizePersonName } from "@/lib/entity-localization";
import { formatCorporateJoinYearTooltip, formatCorporateTenureLabel } from "@/lib/format";
import { parseMarkToMillis } from "@/lib/hakone-103-diagnostics";
import type { Locale } from "@/lib/i18n";
import {
  HAKONE_LEG_DISTANCES_KM,
  type EkidenLegLineupData,
  type EkidenLineupRunner,
} from "@/lib/hub-live-status";
import { matchesMultilingualQueryClient } from "@/lib/multilingual-search-client";
import { getTasukiTheme } from "@/lib/tasuki-colors";

type Props = {
  locale: Locale;
  variant: "hakone" | "new-year";
  lineup: EkidenLegLineupData;
  initialTeamSlug?: string;
  initialLeg?: number | "reserves" | "all";
  initialOnlyChanges?: boolean;
};

const RACE_DAY_JUMP_LABEL: Record<Locale, (count: number) => string> = {
  ja: (n) => `当日変更 ${n}件 →`,
  zh: (n) => `当日换人 ${n}件 →`,
  "zh-Hant": (n) => `當日換人 ${n}件 →`,
  ko: (n) => `당일 교체 ${n}건 →`,
  en: (n) => `${n} Race-Day Subs →`,
};

export function RaceDayChangeJumpPill({
  locale,
  slug,
  targetId,
  count,
}: {
  locale: Locale;
  slug: "hakone-2027" | "new-year-ekiden-2027";
  targetId: string;
  count: number;
}) {
  if (count <= 0) return null;
  const href = `/${locale}/hubs/${slug}?tab=lineup&onlyChanges=1#${targetId}`;
  return (
    <a
      href={href}
      onClick={(e) => {
        if (typeof window === "undefined") return;
        e.preventDefault();
        window.history.replaceState(null, "", href);
        window.dispatchEvent(new Event("tasuki:hub-query-change"));
      }}
      className="inline-flex items-center gap-1 rounded-full border border-sky-300 bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-900 transition hover:border-sky-500 hover:bg-sky-100"
    >
      <RefreshCw className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{RACE_DAY_JUMP_LABEL[locale](count)}</span>
    </a>
  );
}

type ViewMode = "by-team" | "by-leg";
type LegSortMode = "order" | "pb10000" | "pbHalf";

type Copy = {
  viewByTeam: string;
  viewByTeamShort: string;
  viewByLeg: string;
  viewByLegShort: string;
  ouroTitle: string;
  fukuroTitle: string;
  startersTitle: string;
  reservesTitle: (count: number) => string;
  reservesTab: string;
  allLegsTab: string;
  reservesHint: string;
  raceDayChangeTag: string;
  replacedFromTag: (name: string) => string;
  replacedOutTag: (leg: number | null) => string;
  liveRanTag: string;
  sub28ReserveTag: string;
  captainTag: string;
  rookieTag: string;
  gradeLabel: (g: number) => string;
  legLabel: (n: number) => string;
  unassigned: string;
  searchPlaceholder: string;
  onlyChanges: string;
  sortOrder: string;
  sort10k: string;
  sortHalf: string;
  colTeam: string;
  colAthlete: string;
  colSecondary: string;
  col10k: string;
  colHalf: string;
  colStatus: string;
  summaryStarters: (n: number) => string;
  summaryReserves: (n: number) => string;
  summaryChanges: (n: number) => string;
};

const COPY: Record<Locale, Copy> = {
  ja: {
    viewByTeam: "チーム別（1区〜・補欠）",
    viewByTeamShort: "チーム別",
    viewByLeg: "区間別対決（全チーム比較）",
    viewByLegShort: "区間別対決",
    ouroTitle: "往路（1区〜5区）",
    fukuroTitle: "復路（6区〜10区）",
    startersTitle: "区間オーダー（1区〜7区）",
    reservesTitle: (n) => `補欠登録（${n}名）`,
    reservesTab: "補欠一覧",
    allLegsTab: "全区間（変更一覧）",
    reservesHint: "※当日変更で投入される可能性がある補欠選手。10000m 27分台（箱根）/ 注目選手を強調表示しています。",
    raceDayChangeTag: "当日変更",
    replacedFromTag: (name) => `← ${name}`,
    replacedOutTag: (leg) => (leg ? `変更OUT (元${leg}区)` : "変更OUT"),
    liveRanTag: "実走確定",
    sub28ReserveTag: "27分台温存",
    captainTag: "主将",
    rookieTag: "新人",
    gradeLabel: (g) => `${g}年`,
    legLabel: (n) => `${n}区`,
    unassigned: "未登録",
    searchPlaceholder: "選手・チーム・出身校で検索...",
    onlyChanges: "当日変更のみ",
    sortOrder: "チーム順",
    sort10k: "10000m PB順",
    sortHalf: "ハーフ PB順",
    colTeam: "チーム",
    colAthlete: "選手",
    colSecondary: "出身校",
    col10k: "10000m PB",
    colHalf: "ハーフ PB",
    colStatus: "状況・実走",
    summaryStarters: (n) => `区間登録 ${n}名`,
    summaryReserves: (n) => `補欠 ${n}名`,
    summaryChanges: (n) => `当日変更 ${n}件`,
  },
  zh: {
    viewByTeam: "按队伍查看（各区 + 替补）",
    viewByTeamShort: "按队伍查看",
    viewByLeg: "按区间对比（全队同区对决）",
    viewByLegShort: "按区间对比",
    ouroTitle: "往路（1区–5区）",
    fukuroTitle: "复路（6区–10区）",
    startersTitle: "区间棒次（1区–7区）",
    reservesTitle: (n) => `替补 / 补缺名单（${n}人）`,
    reservesTab: "全队替补总览",
    allLegsTab: "全区间（换人总览）",
    reservesHint: "※ 比赛当天可触发「当日変更」顶替出场；高亮显示万米 27 分台王牌替补。",
    raceDayChangeTag: "当日変更",
    replacedFromTag: (name) => `顶替 ${name}`,
    replacedOutTag: (leg) => (leg ? `被换下 (原${leg}区)` : "被换下"),
    liveRanTag: "已完赛",
    sub28ReserveTag: "27分台王牌替补",
    captainTag: "主将",
    rookieTag: "新人",
    gradeLabel: (g) => `大${g}`,
    legLabel: (n) => `第${n}区`,
    unassigned: "待定",
    searchPlaceholder: "按选手、队伍或出身校筛选...",
    onlyChanges: "仅看当日换人",
    sortOrder: "按队伍顺序",
    sort10k: "按万米 PB",
    sortHalf: "按半马 PB",
    colTeam: "队伍",
    colAthlete: "选手",
    colSecondary: "出身校",
    col10k: "10000m PB",
    colHalf: "半马 PB",
    colStatus: "状态 / 实跑",
    summaryStarters: (n) => `区间正选 ${n}人`,
    summaryReserves: (n) => `替补 ${n}人`,
    summaryChanges: (n) => `当日换人 ${n}人次`,
  },
  "zh-Hant": {
    viewByTeam: "依隊伍查看（各區 + 候補）",
    viewByTeamShort: "依隊伍查看",
    viewByLeg: "依區間對比（全隊同區對決）",
    viewByLegShort: "依區間對比",
    ouroTitle: "往路（1區–5區）",
    fukuroTitle: "復路（6區–10區）",
    startersTitle: "區間棒次（1區–7區）",
    reservesTitle: (n) => `候補 / 補缺名單（${n}人）`,
    reservesTab: "全隊候補總覽",
    allLegsTab: "全區間（換人總覽）",
    reservesHint: "※ 比賽當日可進行「當日換人」替補出賽；特別標示萬米 27 分台王牌候補。",
    raceDayChangeTag: "當日換人",
    replacedFromTag: (name) => `頂替 ${name}`,
    replacedOutTag: (leg) => (leg ? `被換下 (原${leg}區)` : "被換下"),
    liveRanTag: "已完賽",
    sub28ReserveTag: "27分台王牌候補",
    captainTag: "主將",
    rookieTag: "新人",
    gradeLabel: (g) => `大${g}`,
    legLabel: (n) => `第${n}區`,
    unassigned: "待定",
    searchPlaceholder: "依選手、隊伍或出身校篩選...",
    onlyChanges: "僅看當日換人",
    sortOrder: "依隊伍順序",
    sort10k: "依萬米 PB",
    sortHalf: "依半馬 PB",
    colTeam: "隊伍",
    colAthlete: "選手",
    colSecondary: "出身校",
    col10k: "10000m PB",
    colHalf: "半馬 PB",
    colStatus: "狀態 / 實跑",
    summaryStarters: (n) => `區間正選 ${n}人`,
    summaryReserves: (n) => `候補 ${n}人`,
    summaryChanges: (n) => `當日換人 ${n}人次`,
  },
  ko: {
    viewByTeam: "팀별 보기 (구간 + 후보)",
    viewByTeamShort: "팀별 보기",
    viewByLeg: "구간별 대결 (전체 팀 비교)",
    viewByLegShort: "구간별 대결",
    ouroTitle: "왕로 (1구–5구)",
    fukuroTitle: "복로 (6구–10구)",
    startersTitle: "구간 오더 (1구–7구)",
    reservesTitle: (n) => `후보(보결) 명단 (${n}명)`,
    reservesTab: "전체 후보 보기",
    allLegsTab: "전 구간 (교체 목록)",
    reservesHint: "※ 경기 당일 선수 교체로 투입될 수 있는 후보 명단입니다. 10000m 27분대 에이스 후보를 강조 표시합니다.",
    raceDayChangeTag: "당일 교체",
    replacedFromTag: (name) => `← ${name}`,
    replacedOutTag: (leg) => (leg ? `교체 OUT (원 ${leg}구)` : "교체 OUT"),
    liveRanTag: "출주 확정",
    sub28ReserveTag: "27분대 후보",
    captainTag: "주장",
    rookieTag: "신인",
    gradeLabel: (g) => `${g}학년`,
    legLabel: (n) => `${n}구`,
    unassigned: "미정",
    searchPlaceholder: "선수, 팀, 출신교 검색...",
    onlyChanges: "당일 교체만",
    sortOrder: "팀 순",
    sort10k: "10000m PB 순",
    sortHalf: "하프 PB 순",
    colTeam: "팀",
    colAthlete: "선수",
    colSecondary: "출신교",
    col10k: "10000m PB",
    colHalf: "하프 PB",
    colStatus: "상태 / 기록",
    summaryStarters: (n) => `구간 등록 ${n}명`,
    summaryReserves: (n) => `후보 ${n}명`,
    summaryChanges: (n) => `당일 교체 ${n}건`,
  },
  en: {
    viewByTeam: "By Team (Legs & Reserves)",
    viewByTeamShort: "By Team",
    viewByLeg: "By Leg (Head-to-Head)",
    viewByLegShort: "By Leg",
    ouroTitle: "Outbound (Legs 1–5)",
    fukuroTitle: "Return (Legs 6–10)",
    startersTitle: "Leg Order (Legs 1–7)",
    reservesTitle: (n) => `Reserves (${n})`,
    reservesTab: "All Reserves",
    allLegsTab: "All Legs (Subs)",
    reservesHint: "Reserves eligible for race-day substitutions. Sub-28:00 10,000m runners held in reserve are highlighted.",
    raceDayChangeTag: "Race-Day Sub",
    replacedFromTag: (name) => `in for ${name}`,
    replacedOutTag: (leg) => (leg ? `Subbed Out (Leg ${leg})` : "Subbed Out"),
    liveRanTag: "Ran",
    sub28ReserveTag: "Sub-28 Reserve",
    captainTag: "CPT",
    rookieTag: "Rookie",
    gradeLabel: (g) => `Yr ${g}`,
    legLabel: (n) => `Leg ${n}`,
    unassigned: "TBD",
    searchPlaceholder: "Filter by runner, team, or school...",
    onlyChanges: "Subs only",
    sortOrder: "Team order",
    sort10k: "10000m PB",
    sortHalf: "Half PB",
    colTeam: "Team",
    colAthlete: "Runner",
    colSecondary: "School",
    col10k: "10000m PB",
    colHalf: "Half PB",
    colStatus: "Status / Split",
    summaryStarters: (n) => `${n} Assigned`,
    summaryReserves: (n) => `${n} Reserves`,
    summaryChanges: (n) => `${n} Race-Day Subs`,
  },
};

function localizeRunner(runner: EkidenLineupRunner, locale: Locale): string {
  return localizePersonName(
    {
      displayNameJa: runner.nameJa,
      displayNameKana: runner.displayNameKana,
      displayNameZh: runner.nameZh,
      displayNameRoman: runner.nameEn,
    },
    locale,
  );
}

function isSub28(pb10000: string | null): boolean {
  const ms = parseMarkToMillis(pb10000);
  return ms !== null && ms > 0 && ms < 28 * 60 * 1000;
}

export function EkidenLegLineupPanel({
  locale,
  variant,
  lineup,
  initialTeamSlug,
  initialLeg,
  initialOnlyChanges = false,
}: Props) {
  const c = COPY[locale];
  const [viewMode, setViewMode] = useState<ViewMode>(
    initialLeg !== undefined || initialOnlyChanges ? "by-leg" : "by-team",
  );
  const [selectedTeamSlug, setSelectedTeamSlug] = useState<string>(
    initialTeamSlug && lineup.teams.some((t) => t.team.slug === initialTeamSlug)
      ? initialTeamSlug
      : (lineup.teams[0]?.team.slug ?? ""),
  );
  const [selectedLeg, setSelectedLeg] = useState<number | "reserves" | "all">(
    initialLeg ?? (initialOnlyChanges ? "all" : 1),
  );
  const [sortMode, setSortMode] = useState<LegSortMode>("order");
  const [onlyChanges, setOnlyChanges] = useState(initialOnlyChanges);
  const [query, setQuery] = useState("");

  const selectedTeam = useMemo(
    () => lineup.teams.find((t) => t.team.slug === selectedTeamSlug) ?? lineup.teams[0] ?? null,
    [lineup.teams, selectedTeamSlug],
  );

  const legNumbers = useMemo(
    () => Array.from({ length: lineup.totalLegs }, (_, idx) => idx + 1),
    [lineup.totalLegs],
  );

  const byLegRows = useMemo(() => {
    const q = query.trim();
    if (selectedLeg === "all") {
      const items = lineup.teams.flatMap((teamEntry) =>
        teamEntry.legs
          .filter((slot) => Boolean(slot.runner) && (!onlyChanges || slot.isRaceDayChange))
          .map((slot) => ({
            key: `${teamEntry.team.slug}-leg-${slot.leg}-${slot.runner!.personId}`,
            leg: slot.leg as number | null,
            teamEntry,
            runner: slot.runner!,
            isRaceDayChange: slot.isRaceDayChange,
            isReplacedOut: false,
            replacedFromLeg: null as number | null,
            replacedRunnerName: slot.replacedRunnerName,
            isActualLiveRun: slot.isActualLiveRun,
            liveMark: slot.liveMark,
            liveRank: slot.liveRank,
          })),
      );

      const filtered = items.filter((item) => {
        if (!q) return true;
        return matchesMultilingualQueryClient(
          [
            item.runner.nameJa,
            item.runner.nameZh,
            item.runner.nameEn,
            item.runner.displayNameKana,
            item.teamEntry.team.nameJa,
            item.teamEntry.team.nameZh,
            item.teamEntry.team.nameEn,
            item.runner.secondarySchoolLabel?.nameJa,
            item.runner.secondarySchoolLabel?.nameZh,
            item.runner.secondarySchoolLabel?.nameEn,
          ],
          q,
        );
      });

      return filtered.sort((a, b) => {
        if (sortMode === "pb10000") {
          return (
            (parseMarkToMillis(a.runner.pb10000) ?? Number.MAX_SAFE_INTEGER) -
            (parseMarkToMillis(b.runner.pb10000) ?? Number.MAX_SAFE_INTEGER)
          );
        }
        if (sortMode === "pbHalf") {
          return (
            (parseMarkToMillis(a.runner.pbHalf) ?? Number.MAX_SAFE_INTEGER) -
            (parseMarkToMillis(b.runner.pbHalf) ?? Number.MAX_SAFE_INTEGER)
          );
        }
        return (
          (a.leg ?? 99) - (b.leg ?? 99) ||
          a.teamEntry.orderIndex - b.teamEntry.orderIndex
        );
      });
    }

    if (selectedLeg === "reserves") {
      const items = lineup.teams.flatMap((teamEntry) =>
        teamEntry.reserves.map((reserve) => ({
          key: `${teamEntry.team.slug}-${reserve.personId}`,
          leg: null as number | null,
          teamEntry,
          runner: reserve,
          isRaceDayChange: reserve.isReplacedOut,
          isReplacedOut: reserve.isReplacedOut,
          replacedFromLeg: reserve.replacedFromLeg,
          replacedRunnerName: null as string | null,
          isActualLiveRun: false,
          liveMark: null as string | null,
          liveRank: null as number | null,
        })),
      );

      const filtered = items.filter((item) => {
        if (onlyChanges && !item.isReplacedOut) return false;
        if (!q) return true;
        return matchesMultilingualQueryClient(
          [
            item.runner.nameJa,
            item.runner.nameZh,
            item.runner.nameEn,
            item.runner.displayNameKana,
            item.teamEntry.team.nameJa,
            item.teamEntry.team.nameZh,
            item.teamEntry.team.nameEn,
            item.runner.secondarySchoolLabel?.nameJa,
            item.runner.secondarySchoolLabel?.nameZh,
            item.runner.secondarySchoolLabel?.nameEn,
          ],
          q,
        );
      });

      return filtered.sort((a, b) => {
        if (sortMode === "pb10000") {
          return (
            (parseMarkToMillis(a.runner.pb10000) ?? Number.MAX_SAFE_INTEGER) -
            (parseMarkToMillis(b.runner.pb10000) ?? Number.MAX_SAFE_INTEGER)
          );
        }
        if (sortMode === "pbHalf") {
          return (
            (parseMarkToMillis(a.runner.pbHalf) ?? Number.MAX_SAFE_INTEGER) -
            (parseMarkToMillis(b.runner.pbHalf) ?? Number.MAX_SAFE_INTEGER)
          );
        }
        return (
          a.teamEntry.orderIndex - b.teamEntry.orderIndex ||
          (parseMarkToMillis(a.runner.pb10000) ?? Number.MAX_SAFE_INTEGER) -
            (parseMarkToMillis(b.runner.pb10000) ?? Number.MAX_SAFE_INTEGER)
        );
      });
    }

    const items = lineup.teams
      .map((teamEntry) => {
        const slot = teamEntry.legs.find((l) => l.leg === selectedLeg);
        if (!slot?.runner) return null;
        return {
          key: `${teamEntry.team.slug}-leg-${selectedLeg}-${slot.runner.personId}`,
          leg: selectedLeg as number | null,
          teamEntry,
          runner: slot.runner,
          isRaceDayChange: slot.isRaceDayChange,
          isReplacedOut: false,
          replacedFromLeg: null as number | null,
          replacedRunnerName: slot.replacedRunnerName,
          isActualLiveRun: slot.isActualLiveRun,
          liveMark: slot.liveMark,
          liveRank: slot.liveRank,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const filtered = items.filter((item) => {
      if (onlyChanges && !item.isRaceDayChange) return false;
      if (!q) return true;
      return matchesMultilingualQueryClient(
        [
          item.runner.nameJa,
          item.runner.nameZh,
          item.runner.nameEn,
          item.runner.displayNameKana,
          item.teamEntry.team.nameJa,
          item.teamEntry.team.nameZh,
          item.teamEntry.team.nameEn,
          item.runner.secondarySchoolLabel?.nameJa,
          item.runner.secondarySchoolLabel?.nameZh,
          item.runner.secondarySchoolLabel?.nameEn,
        ],
        q,
      );
    });

    return filtered.sort((a, b) => {
      if (sortMode === "pb10000") {
        return (
          (parseMarkToMillis(a.runner.pb10000) ?? Number.MAX_SAFE_INTEGER) -
          (parseMarkToMillis(b.runner.pb10000) ?? Number.MAX_SAFE_INTEGER)
        );
      }
      if (sortMode === "pbHalf") {
        return (
          (parseMarkToMillis(a.runner.pbHalf) ?? Number.MAX_SAFE_INTEGER) -
          (parseMarkToMillis(b.runner.pbHalf) ?? Number.MAX_SAFE_INTEGER)
        );
      }
      return a.teamEntry.orderIndex - b.teamEntry.orderIndex;
    });
  }, [lineup.teams, selectedLeg, sortMode, onlyChanges, query]);

  if (!lineup.hasData) return null;

  const selectedTheme = selectedTeam
    ? getTasukiTheme(selectedTeam.team.nameJa, selectedTeam.team.type ?? "university")
    : null;

  const renderSlotCard = (slot: NonNullable<typeof selectedTeam>["legs"][number]) => {
    const distance = variant === "hakone" ? HAKONE_LEG_DISTANCES_KM[slot.leg] : null;
    return (
      <div
        key={slot.leg}
        className={`flex flex-col justify-between gap-1.5 rounded-xl border p-3 transition ${
          slot.isRaceDayChange
            ? "border-sky-300 bg-sky-50/60"
            : "border-slate-200/90 bg-white hover:border-slate-300"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-5 min-w-10 items-center justify-center rounded-md bg-[#0c1117] px-1.5 font-mono text-[11px] font-extrabold text-white">
              {c.legLabel(slot.leg)}
            </span>
            {distance ? (
              <span className="font-mono text-[11px] text-slate-400">{distance}</span>
            ) : null}
          </div>
          <div className="flex items-center gap-1">
            {slot.isRaceDayChange ? (
              <span className="inline-flex items-center gap-0.5 rounded bg-sky-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                <RefreshCw className="h-2.5 w-2.5" aria-hidden="true" />
                {c.raceDayChangeTag}
              </span>
            ) : null}
            {slot.isActualLiveRun && slot.liveMark ? (
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-extrabold tabular-nums text-emerald-800">
                {slot.liveRank ? `#${slot.liveRank} ` : ""}
                {slot.liveMark}
              </span>
            ) : null}
          </div>
        </div>

        {slot.runner ? (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/${locale}/players/${slot.runner.slug}`}
                className="text-sm font-extrabold text-[#0c1117] hover:underline"
              >
                {localizeRunner(slot.runner, locale)}
              </Link>
              {slot.runner.grade ? (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                  {c.gradeLabel(slot.runner.grade)}
                </span>
              ) : null}
              {slot.runner.teamTenureYear ? (
                <span
                  title={
                    slot.runner.teamJoinedYear
                      ? formatCorporateJoinYearTooltip(slot.runner.teamJoinedYear, locale)
                      : undefined
                  }
                  className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600"
                >
                  {formatCorporateTenureLabel(slot.runner.teamTenureYear, locale)}
                </span>
              ) : null}
              {slot.runner.isCaptain ? (
                <span className="rounded bg-[#0c1117] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {c.captainTag}
                </span>
              ) : null}
              {slot.runner.isRookie ? (
                <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                  {c.rookieTag}
                </span>
              ) : null}
            </div>

            {slot.replacedRunnerName ? (
              <p className="text-[11px] font-semibold text-sky-700">
                {c.replacedFromTag(slot.replacedRunnerName)}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="truncate">
                {slot.runner.realUniversity
                  ? localizeOrganizationName(slot.runner.realUniversity, locale)
                  : slot.runner.secondarySchoolLabel
                    ? localizeOrganizationName(slot.runner.secondarySchoolLabel, locale)
                    : "—"}
              </span>
              <span className="shrink-0 font-mono font-semibold tabular-nums text-slate-700">
                {slot.runner.pb10000
                  ? `10k ${slot.runner.pb10000}`
                  : slot.runner.pbHalf
                    ? `HM ${slot.runner.pbHalf}`
                    : ""}
              </span>
            </div>
          </>
        ) : (
          <p className="text-xs text-slate-400">{c.unassigned}</p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header Summary + View Mode Switcher */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
            {c.summaryStarters(lineup.starterCount)}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
            {c.summaryReserves(lineup.reserveCount)}
          </span>
          {lineup.raceDayChangeCount > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-1 text-sky-900">
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              {c.summaryChanges(lineup.raceDayChangeCount)}
            </span>
          ) : null}
        </div>

        <div className="grid w-full grid-cols-2 rounded-full border border-slate-200 bg-slate-100/90 p-1 sm:inline-flex sm:w-auto">
          <button
            type="button"
            onClick={() => setViewMode("by-team")}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition ${
              viewMode === "by-team"
                ? "bg-[#0c1117] text-white shadow-xs"
                : "text-slate-600 hover:text-[#0c1117]"
            }`}
          >
            <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">{c.viewByTeamShort}</span>
            <span className="hidden sm:inline">{c.viewByTeam}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("by-leg")}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition ${
              viewMode === "by-leg"
                ? "bg-[#0c1117] text-white shadow-xs"
                : "text-slate-600 hover:text-[#0c1117]"
            }`}
          >
            <ArrowUpDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">{c.viewByLegShort}</span>
            <span className="hidden sm:inline">{c.viewByLeg}</span>
          </button>
        </div>
      </div>

      {viewMode === "by-team" ? (
        <div className="space-y-5">
          {/* Team Pills */}
          <div className="pill-rail">
            {lineup.teams.map((entry) => {
              const active = entry.team.slug === selectedTeam?.team.slug;
              const tTheme = getTasukiTheme(entry.team.nameJa, entry.team.type ?? "university");
              return (
                <button
                  key={entry.team.slug}
                  type="button"
                  onClick={() => setSelectedTeamSlug(entry.team.slug)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[#0c1117] text-white shadow-xs"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400 hover:bg-white"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/10"
                    style={{ backgroundColor: tTheme.primary }}
                    aria-hidden="true"
                  />
                  <span>{localizeOrganizationName(entry.team, locale)}</span>
                  {entry.raceDayChangeCount > 0 ? (
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none ${
                        active ? "bg-sky-400 text-[#0c1117]" : "bg-sky-100 text-sky-800"
                      }`}
                    >
                      +{entry.raceDayChangeCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {selectedTeam ? (
            <div className="space-y-5 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:p-5">
              {/* Team Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2.5">
                  {selectedTheme ? (
                    <span
                      className="h-5 w-1.5 rounded-full"
                      style={{ backgroundColor: selectedTheme.primary }}
                      aria-hidden="true"
                    />
                  ) : null}
                  {selectedTeam.team.hasOrgPage === false ? (
                    <span className="text-base font-extrabold text-[#0c1117]">
                      {localizeOrganizationName(selectedTeam.team, locale)}
                    </span>
                  ) : (
                    <Link
                      href={`/${locale}/organizations/${selectedTeam.team.slug}`}
                      className="text-base font-extrabold text-[#0c1117] hover:underline"
                    >
                      {localizeOrganizationName(selectedTeam.team, locale)}
                    </Link>
                  )}
                </div>
                {selectedTeam.raceDayChangeCount > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-sky-900">
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    {c.summaryChanges(selectedTeam.raceDayChangeCount)}
                  </span>
                ) : null}
              </div>

              {/* Legs Grid */}
              {variant === "hakone" ? (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      {c.ouroTitle}
                    </h3>
                    <div className="mt-2 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                      {selectedTeam.legs.slice(0, 5).map(renderSlotCard)}
                    </div>
                  </div>
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      {c.fukuroTitle}
                    </h3>
                    <div className="mt-2 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                      {selectedTeam.legs.slice(5, 10).map(renderSlotCard)}
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    {c.startersTitle}
                  </h3>
                  <div className="mt-2 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {selectedTeam.legs.map(renderSlotCard)}
                  </div>
                </div>
              )}

              {/* Reserves Section */}
              {selectedTeam.reserves.length > 0 ? (
                <div className="border-t border-slate-200 pt-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-600">
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                      {c.reservesTitle(selectedTeam.reserves.length)}
                    </h3>
                    <p className="text-[11px] text-slate-500">{c.reservesHint}</p>
                  </div>

                  <div className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {selectedTeam.reserves.map((r) => {
                      const fastReserve = isSub28(r.pb10000);
                      return (
                        <div
                          key={r.personId}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                            r.isReplacedOut
                              ? "border-slate-200 bg-slate-100/80 opacity-80"
                              : fastReserve
                                ? "border-amber-300 bg-amber-50/70"
                                : "border-slate-200/80 bg-white"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Link
                                href={`/${locale}/players/${r.slug}`}
                                className="truncate text-xs font-bold text-[#0c1117] hover:underline sm:text-sm"
                              >
                                {localizeRunner(r, locale)}
                              </Link>
                              {r.grade ? (
                                <span className="text-[11px] text-slate-500">{c.gradeLabel(r.grade)}</span>
                              ) : null}
                              {r.teamTenureYear ? (
                                <span
                                  title={
                                    r.teamJoinedYear
                                      ? formatCorporateJoinYearTooltip(r.teamJoinedYear, locale)
                                      : undefined
                                  }
                                  className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600"
                                >
                                  {formatCorporateTenureLabel(r.teamTenureYear, locale)}
                                </span>
                              ) : null}
                              {r.isRookie ? (
                                <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                  {c.rookieTag}
                                </span>
                              ) : null}
                              {r.isReplacedOut ? (
                                <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                                  {c.replacedOutTag(r.replacedFromLeg)}
                                </span>
                              ) : fastReserve ? (
                                <span className="inline-flex items-center gap-0.5 rounded bg-amber-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                  <Flame className="h-2.5 w-2.5" aria-hidden="true" />
                                  {c.sub28ReserveTag}
                                </span>
                              ) : null}
                            </div>
                            {r.secondarySchoolLabel ? (
                              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                {localizeOrganizationName(r.secondarySchoolLabel, locale)}
                              </p>
                            ) : null}
                          </div>
                          <div className="shrink-0 text-right font-mono text-[11px] tabular-nums">
                            {r.pb10000 ? (
                              <div className="font-bold text-[#0c1117]">{r.pb10000}</div>
                            ) : null}
                            {r.pbHalf ? (
                              <div className="text-slate-500">{r.pbHalf}</div>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
        /* By-Leg Head-to-Head View */
        <div className="space-y-4">
          <div className="pill-rail">
            {lineup.raceDayChangeCount > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedLeg("all");
                  setOnlyChanges(true);
                }}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  selectedLeg === "all"
                    ? "bg-sky-600 text-white shadow-xs"
                    : "border border-sky-200 bg-sky-50 text-sky-900 hover:border-sky-400"
                }`}
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                {c.allLegsTab}
              </button>
            ) : null}
            {legNumbers.map((legNum) => {
              const active = selectedLeg === legNum;
              return (
                <button
                  key={legNum}
                  type="button"
                  onClick={() => setSelectedLeg(legNum)}
                  className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? "bg-[#0c1117] text-white shadow-xs"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400 hover:bg-white"
                  }`}
                >
                  {c.legLabel(legNum)}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setSelectedLeg("reserves")}
              className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-bold transition ${
                selectedLeg === "reserves"
                  ? "bg-amber-600 text-white shadow-xs"
                  : "border border-amber-200 bg-amber-50 text-amber-900 hover:border-amber-400"
              }`}
            >
              {c.reservesTab}
            </button>
          </div>

          {/* Filters & Sort Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(["order", "pb10000", "pbHalf"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSortMode(mode)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                    sortMode === mode
                      ? "bg-[#0c1117] text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-slate-400"
                  }`}
                >
                  {mode === "order" ? c.sortOrder : mode === "pb10000" ? c.sort10k : c.sortHalf}
                </button>
              ))}
              {lineup.raceDayChangeCount > 0 ? (
                <button
                  type="button"
                  onClick={() => setOnlyChanges((v) => !v)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    onlyChanges
                      ? "bg-sky-600 text-white"
                      : "border border-sky-200 bg-sky-50 text-sky-900 hover:border-sky-400"
                  }`}
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  {c.onlyChanges}
                </button>
              ) : null}
            </div>

            <div className="flex w-full items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 sm:w-64">
              <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={c.searchPlaceholder}
                className="min-w-0 flex-1 bg-transparent text-xs text-[#0c1117] outline-none placeholder:text-slate-400"
              />
            </div>
          </div>

          <HorizontalScrollRegion
            locale={locale}
            frameClassName="overflow-hidden rounded-xl border border-slate-200"
          >
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="sticky-table-col whitespace-nowrap bg-slate-50 py-2.5 pl-4 pr-3">{c.colTeam}</th>
                  <th className="whitespace-nowrap py-2.5 pr-3">{c.colAthlete}</th>
                  <th className="whitespace-nowrap py-2.5 pr-3">{c.colSecondary}</th>
                  <th className="whitespace-nowrap py-2.5 pr-3 text-right">{c.col10k}</th>
                  <th className="whitespace-nowrap py-2.5 pr-3 text-right">{c.colHalf}</th>
                  <th className="whitespace-nowrap py-2.5 pr-4 text-right">{c.colStatus}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {byLegRows.map((item) => {
                  const tTheme = getTasukiTheme(
                    item.teamEntry.team.nameJa,
                    item.teamEntry.team.type ?? "university",
                  );
                  const isHighlighted = item.isRaceDayChange && !item.isReplacedOut;
                  return (
                    <tr
                      key={item.key}
                      className={`group transition hover:bg-slate-50/70 ${
                        isHighlighted ? "bg-sky-50/40" : ""
                      }`}
                    >
                      <td
                        className={`sticky-table-col whitespace-nowrap py-2.5 pl-4 pr-3 text-xs font-bold text-[#0c1117] transition group-hover:bg-slate-50 ${
                          isHighlighted ? "bg-[#f5faff]" : "bg-white"
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          {selectedLeg === "all" && item.leg ? (
                            <span className="rounded bg-[#0c1117] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white">
                              {c.legLabel(item.leg)}
                            </span>
                          ) : null}
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/10"
                            style={{ backgroundColor: tTheme.primary }}
                            aria-hidden="true"
                          />
                          {item.teamEntry.team.hasOrgPage === false ? (
                            <span>{localizeOrganizationName(item.teamEntry.team, locale)}</span>
                          ) : (
                            <Link
                              href={`/${locale}/organizations/${item.teamEntry.team.slug}`}
                              className="hover:underline"
                            >
                              {localizeOrganizationName(item.teamEntry.team, locale)}
                            </Link>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`/${locale}/players/${item.runner.slug}`}
                            className="font-bold text-[#0c1117] hover:underline"
                          >
                            {localizeRunner(item.runner, locale)}
                          </Link>
                          {item.runner.grade ? (
                            <span className="text-xs text-slate-400">{c.gradeLabel(item.runner.grade)}</span>
                          ) : null}
                          {item.runner.teamTenureYear ? (
                            <span
                              title={
                                item.runner.teamJoinedYear
                                  ? formatCorporateJoinYearTooltip(item.runner.teamJoinedYear, locale)
                                  : undefined
                              }
                              className="text-xs text-slate-400"
                            >
                              {formatCorporateTenureLabel(item.runner.teamTenureYear, locale)}
                            </span>
                          ) : null}
                          {item.runner.isRookie ? (
                            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                              {c.rookieTag}
                            </span>
                          ) : null}
                          {item.runner.isCaptain ? (
                            <span className="rounded bg-[#0c1117] px-1.5 py-0.5 text-[10px] font-bold text-white">
                              {c.captainTag}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-slate-600">
                        {item.runner.realUniversity
                          ? localizeOrganizationName(item.runner.realUniversity, locale)
                          : item.runner.secondarySchoolLabel
                            ? localizeOrganizationName(item.runner.secondarySchoolLabel, locale)
                            : "—"}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono text-xs font-semibold tabular-nums text-[#0c1117]">
                        {item.runner.pb10000 ?? <span className="text-slate-300">—</span>}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono text-xs tabular-nums text-slate-600">
                        {item.runner.pbHalf ?? <span className="text-slate-300">—</span>}
                      </td>
                      <td className="py-2.5 pr-4 text-right text-xs">
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          {item.isReplacedOut ? (
                            <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                              {c.replacedOutTag(item.replacedFromLeg)}
                            </span>
                          ) : item.isRaceDayChange ? (
                            <span className="inline-flex items-center gap-0.5 rounded bg-sky-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                              <RefreshCw className="h-2.5 w-2.5" aria-hidden="true" />
                              {c.raceDayChangeTag}
                              {item.replacedRunnerName ? ` (${item.replacedRunnerName})` : ""}
                            </span>
                          ) : selectedLeg === "reserves" && isSub28(item.runner.pb10000) ? (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              {c.sub28ReserveTag}
                            </span>
                          ) : null}
                          {item.isActualLiveRun && item.liveMark ? (
                            <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-extrabold tabular-nums text-emerald-800">
                              {item.liveRank ? `#${item.liveRank} ` : ""}
                              {item.liveMark}
                            </span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </HorizontalScrollRegion>
        </div>
      )}
    </div>
  );
}
