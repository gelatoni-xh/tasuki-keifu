"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "@/components/app-link";
import { ArrowRight, Award, ChevronDown, ChevronUp, Clock, Flame, Radio, RefreshCw, Trophy } from "lucide-react";
import { localizeOrganizationName, localizePersonName } from "@/lib/entity-localization";
import { formatRaceMark, formatRaceResultNotes, formatRankWithNotes } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { HAKONE_LEG_DISTANCES_KM, type HubLiveData, type HubLocalizedOrg } from "@/lib/hub-live-status";
import { getTasukiTheme } from "@/lib/tasuki-colors";

type Props = {
  locale: Locale;
  slug: "hakone-2027" | "new-year-ekiden-2027";
  live: HubLiveData;
};

type Copy = {
  liveBadge: string;
  finalBadge: string;
  updatedLabel: string;
  fullResultsCta: string;
  legDetailCta: string;
  progressLabel: string;
  ouroLabel: string;
  fukuroLabel: string;
  standingsTitleFinal: string;
  standingsTitleLive: (leg: number) => string;
  standingsFallbackTitle: (leg: number) => string;
  seedLineHakone: string;
  seedLineNewYear: string;
  prizeLineNewYear: string;
  colRank: string;
  colTeam: string;
  colTime: string;
  colGap: string;
  colAthlete: string;
  legRankingTitle: (leg: number) => string;
  legWinnerLabel: string;
  legRecordBadge: string;
  raceDayChangeBadge: string;
  firstYearBadge: string;
  rookieBadge: string;
  allLegWinnersTitle: string;
  showAll: (count: number) => string;
  showTop10: string;
  legLabel: (leg: number) => string;
  pendingLeg: string;
};

const COPY: Record<Locale, Copy> = {
  ja: {
    liveBadge: "LIVE 速報更新中",
    finalBadge: "全区間確定",
    updatedLabel: "最終更新 (JST)",
    fullResultsCta: "大会詳細ページ（全推移・全記録）へ",
    legDetailCta: "この区間の詳細ページ",
    progressLabel: "区間進捗",
    ouroLabel: "往路",
    fukuroLabel: "復路",
    standingsTitleFinal: "総合順位（確定）",
    standingsTitleLive: (leg) => `${leg}区通過 総合順位`,
    standingsFallbackTitle: (leg) => `${leg}区 チーム速報順位`,
    seedLineHakone: "▲ 上位10校 シード権圏内（第104回大会）",
    seedLineNewYear: "▲ 上位10チーム 次大会シード権（新設）",
    prizeLineNewYear: "▲ 上位8チーム 入賞ライン",
    colRank: "順位",
    colTeam: "チーム",
    colTime: "記録",
    colGap: "首位差",
    colAthlete: "選手",
    legRankingTitle: (leg) => `${leg}区 区間順位・速報`,
    legWinnerLabel: "区間賞",
    legRecordBadge: "区間新",
    raceDayChangeBadge: "当日変更",
    firstYearBadge: "1年",
    rookieBadge: "新人",
    allLegWinnersTitle: "各区間 区間賞一覧",
    showAll: (n) => `全${n}件を表示`,
    showTop10: "上位10件に折りたたむ",
    legLabel: (n) => `${n}区`,
    pendingLeg: "未確定",
  },
  zh: {
    liveBadge: "LIVE 实时速报中",
    finalBadge: "全区完赛确定",
    updatedLabel: "最近更新 (JST)",
    fullResultsCta: "查看完整赛事页（含区间推移图）",
    legDetailCta: "查看本区完整成绩页",
    progressLabel: "区间进度",
    ouroLabel: "往路",
    fukuroLabel: "复路",
    standingsTitleFinal: "综合顺位（最终）",
    standingsTitleLive: (leg) => `第${leg}区通过 综合顺位`,
    standingsFallbackTitle: (leg) => `第${leg}区 队伍速报顺位`,
    seedLineHakone: "▲ 前10名 种子权线（直通下届正赛）",
    seedLineNewYear: "▲ 前10名 下届种子权线（本届新规）",
    prizeLineNewYear: "▲ 前8名 入赏线",
    colRank: "名次",
    colTeam: "队伍",
    colTime: "用时",
    colGap: "首位差",
    colAthlete: "选手",
    legRankingTitle: (leg) => `第${leg}区 区间顺位与速报`,
    legWinnerLabel: "区间赏",
    legRecordBadge: "区间新",
    raceDayChangeBadge: "当日変更",
    firstYearBadge: "大1",
    rookieBadge: "新人",
    allLegWinnersTitle: "各区间 区间赏汇总",
    showAll: (n) => `展开全部 ${n} 条`,
    showTop10: "收起至前10",
    legLabel: (n) => `第${n}区`,
    pendingLeg: "待完赛",
  },
  "zh-Hant": {
    liveBadge: "LIVE 即時速報中",
    finalBadge: "全區完賽確定",
    updatedLabel: "最近更新 (JST)",
    fullResultsCta: "查看完整賽事頁（含區間推移圖）",
    legDetailCta: "查看本區完整成績頁",
    progressLabel: "區間進度",
    ouroLabel: "往路",
    fukuroLabel: "復路",
    standingsTitleFinal: "綜合順位（最終）",
    standingsTitleLive: (leg) => `第${leg}區通過 綜合順位`,
    standingsFallbackTitle: (leg) => `第${leg}區 隊伍速報順位`,
    seedLineHakone: "▲ 前10名 種子權線（直通下屆正賽）",
    seedLineNewYear: "▲ 前10名 下屆種子權線（本屆新規）",
    prizeLineNewYear: "▲ 前8名 入賞線",
    colRank: "名次",
    colTeam: "隊伍",
    colTime: "時間",
    colGap: "首位差",
    colAthlete: "選手",
    legRankingTitle: (leg) => `第${leg}區 區間順位與速報`,
    legWinnerLabel: "區間賞",
    legRecordBadge: "區間新",
    raceDayChangeBadge: "當日換人",
    firstYearBadge: "大1",
    rookieBadge: "新人",
    allLegWinnersTitle: "各區間 區間賞彙整",
    showAll: (n) => `展開全部 ${n} 筆`,
    showTop10: "收起至前10",
    legLabel: (n) => `第${n}區`,
    pendingLeg: "待完賽",
  },
  ko: {
    liveBadge: "LIVE 속보 업데이트 중",
    finalBadge: "전 구간 확정",
    updatedLabel: "최근 업데이트 (JST)",
    fullResultsCta: "대회 상세 페이지(구간 추이) 보기",
    legDetailCta: "이 구간 상세 기록",
    progressLabel: "구간 진행",
    ouroLabel: "왕로",
    fukuroLabel: "복로",
    standingsTitleFinal: "종합 순위 (확정)",
    standingsTitleLive: (leg) => `${leg}구간 통과 종합 순위`,
    standingsFallbackTitle: (leg) => `${leg}구간 팀 속보 순위`,
    seedLineHakone: "▲ 상위 10개 대학 시드권 (차기 본선 직행)",
    seedLineNewYear: "▲ 상위 10개 팀 차기 시드권 (신규)",
    prizeLineNewYear: "▲ 상위 8개 팀 입상권",
    colRank: "순위",
    colTeam: "팀",
    colTime: "기록",
    colGap: "선두 차",
    colAthlete: "선수",
    legRankingTitle: (leg) => `${leg}구간 순위・속보`,
    legWinnerLabel: "구간상",
    legRecordBadge: "구간 신기록",
    raceDayChangeBadge: "당일 교체",
    firstYearBadge: "1학년",
    rookieBadge: "신인",
    allLegWinnersTitle: "구간별 구간상 요약",
    showAll: (n) => `전체 ${n}건 보기`,
    showTop10: "상위 10건만 보기",
    legLabel: (n) => `${n}구`,
    pendingLeg: "미확정",
  },
  en: {
    liveBadge: "LIVE UPDATES",
    finalBadge: "FINAL RESULTS",
    updatedLabel: "Updated (JST)",
    fullResultsCta: "Full Race Detail & Progression",
    legDetailCta: "Full Leg Results",
    progressLabel: "Leg Progress",
    ouroLabel: "Outbound",
    fukuroLabel: "Return",
    standingsTitleFinal: "Overall Standings (Final)",
    standingsTitleLive: (leg) => `Standings After Leg ${leg}`,
    standingsFallbackTitle: (leg) => `Leg ${leg} Team Standings`,
    seedLineHakone: "▲ Top 10 Automatic Seed Cut (104th Hakone)",
    seedLineNewYear: "▲ Top 10 Automatic Seed Cut (New for 2027)",
    prizeLineNewYear: "▲ Top 8 Podium / Prize Cut",
    colRank: "Pos",
    colTeam: "Team",
    colTime: "Time",
    colGap: "Gap",
    colAthlete: "Runner",
    legRankingTitle: (leg) => `Leg ${leg} Splits & Rankings`,
    legWinnerLabel: "Leg Winner",
    legRecordBadge: "Leg Record",
    raceDayChangeBadge: "Race-Day Sub",
    firstYearBadge: "Yr 1",
    rookieBadge: "Rookie",
    allLegWinnersTitle: "Stage Winners Summary",
    showAll: (n) => `Show all ${n}`,
    showTop10: "Show top 10",
    legLabel: (n) => `Leg ${n}`,
    pendingLeg: "Pending",
  },
};

function formatJstTimestamp(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function renderOrgLinkOrText(
  org: HubLocalizedOrg | null,
  snapshot: string | null,
  locale: Locale,
  className = "font-semibold text-[#0c1117] hover:underline",
) {
  if (org) {
    const label = localizeOrganizationName(org, locale);
    if (org.hasOrgPage === false) {
      return <span className="font-semibold text-[#0c1117]">{label}</span>;
    }
    return (
      <Link href={`/${locale}/organizations/${org.slug}`} className={className}>
        {label}
      </Link>
    );
  }
  if (snapshot) {
    return (
      <span className="font-semibold text-[#0c1117]">
        {localizeOrganizationName({ nameJa: snapshot }, locale)}
      </span>
    );
  }
  return <span className="text-slate-400">—</span>;
}

export function HubLiveResultsSection({ locale, slug, live }: Props) {
  const c = COPY[locale];
  const [selectedLeg, setSelectedLeg] = useState<number>(live.latestLeg ?? live.completedLegs[0] ?? 1);
  const [showAllStandings, setShowAllStandings] = useState(false);
  const [showAllLegRunners, setShowAllLegRunners] = useState(false);

  const legByNumber = useMemo(
    () => new Map(live.legs.map((l) => [l.leg, l])),
    [live.legs],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncLegFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const legParam = params.get("leg");
      if (!legParam) return;
      const parsed = Number(legParam);
      if (Number.isInteger(parsed) && parsed >= 1 && parsed <= live.totalLegs && legByNumber.has(parsed)) {
        setSelectedLeg(parsed);
        setShowAllLegRunners(false);
      }
    };
    const rafId = requestAnimationFrame(syncLegFromUrl);
    window.addEventListener("popstate", syncLegFromUrl);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("popstate", syncLegFromUrl);
    };
  }, [legByNumber, live.totalLegs]);

  if (!live.hasLiveResults) return null;

  const activeLeg = legByNumber.get(selectedLeg) ?? live.legs[live.legs.length - 1] ?? null;
  const selectedLegStandings =
    activeLeg && live.standingsByLeg?.[activeLeg.leg]?.length
      ? live.standingsByLeg[activeLeg.leg]!
      : null;
  const activeStandings = selectedLegStandings ?? live.standings;
  const hasGapCol = activeStandings.some((s) => Boolean(s.gapFromLeader));
  const isFinal = live.phase === "final";
  const isHakone = slug === "hakone-2027";
  const updatedJst = formatJstTimestamp(live.latestUpdatedAt);
  const allLegNumbers = Array.from({ length: live.totalLegs }, (_, idx) => idx + 1);

  const visibleStandings = showAllStandings ? activeStandings : activeStandings.slice(0, 10);
  const activeLegResults = activeLeg
    ? showAllLegRunners
      ? activeLeg.results
      : activeLeg.results.slice(0, 10)
    : [];

  const standingsHeading =
    selectedLegStandings && activeLeg
      ? isFinal && activeLeg.leg === live.totalLegs
        ? c.standingsTitleFinal
        : c.standingsTitleLive(activeLeg.leg)
      : isFinal
        ? c.standingsTitleFinal
        : live.latestSnapshotLeg
          ? c.standingsTitleLive(live.latestSnapshotLeg)
          : c.standingsFallbackTitle(live.latestLeg ?? 1);

  return (
    <section className="rounded-2xl border-2 border-[#0c1117] bg-white p-5 shadow-sm sm:p-7">
      {/* Top Status Bar */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2.5">
          {isFinal ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0c1117] px-3 py-1 text-xs font-extrabold tracking-wide text-white">
              <Trophy className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              {c.finalBadge}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-extrabold tracking-wide text-white">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-200 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
              </span>
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              {c.liveBadge}
            </span>
          )}
          <span className="font-mono text-xs font-bold tabular-nums text-slate-600">
            {live.completedLegs.length}/{live.totalLegs} {c.progressLabel}
          </span>
          {updatedJst ? (
            <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-400">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {c.updatedLabel}: {updatedJst}
            </span>
          ) : null}
        </div>

        {live.isEditionListed ? (
          <Link
            href={`/${locale}/competitions/${live.editionSlug}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#0c1117] bg-[#0c1117] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-slate-800"
          >
            <span>{c.fullResultsCta}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ) : null}
      </div>

      {/* Leg Selector / Progress Pills */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {allLegNumbers.map((legNum) => {
          const legData = legByNumber.get(legNum);
          const isCompleted = Boolean(legData);
          const isSelected = activeLeg?.leg === legNum;
          const showOuroDivider = isHakone && legNum === 6;
          return (
            <div key={legNum} className="inline-flex items-center gap-1.5">
              {showOuroDivider ? (
                <span className="mx-1 hidden h-4 w-px bg-slate-200 sm:inline-block" aria-hidden="true" />
              ) : null}
              <button
                type="button"
                disabled={!isCompleted}
                onClick={() => {
                  setSelectedLeg(legNum);
                  setShowAllLegRunners(false);
                }}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  isSelected
                    ? "bg-[#0c1117] text-white shadow-xs"
                    : isCompleted
                      ? "cursor-pointer border border-emerald-200 bg-emerald-50 text-emerald-900 hover:border-[#0c1117] hover:bg-white"
                      : "cursor-not-allowed border border-slate-100 bg-slate-50 text-slate-300"
                }`}
              >
                <span>{c.legLabel(legNum)}</span>
                {isHakone && (legNum === 1 || legNum === 6) ? (
                  <span className={`text-[10px] font-semibold ${isSelected ? "text-slate-300" : "opacity-70"}`}>
                    {legNum === 1 ? c.ouroLabel : c.fukuroLabel}
                  </span>
                ) : null}
              </button>
            </div>
          );
        })}
      </div>

      {/* Main Grid: Overall Standings + Active Leg Results */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left: Overall / Cumulative Standings */}
        {activeStandings.length > 0 ? (
          <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/40 p-3.5 sm:p-4 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-base font-extrabold text-[#0c1117]">
                <Trophy className="h-4 w-4 text-amber-500" aria-hidden="true" />
                {standingsHeading}
              </h2>
              <span className="font-mono text-xs font-semibold tabular-nums text-slate-400">
                {activeStandings.length}
              </span>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="whitespace-nowrap py-2 pr-1.5 sm:pr-2">{c.colRank}</th>
                    <th className="whitespace-nowrap py-2 pr-1.5 sm:pr-2">{c.colTeam}</th>
                    <th className="whitespace-nowrap py-2 pr-1.5 text-right sm:pr-2">{c.colTime}</th>
                    {hasGapCol ? (
                      <th className="whitespace-nowrap py-2 text-right">{c.colGap}</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleStandings.map((row, idx) => {
                    const theme = row.organization
                      ? getTasukiTheme(row.organization.nameJa, row.organization.type ?? "university")
                      : null;
                    const showHakoneSeedDivider = isHakone && idx === 9 && visibleStandings.length > 10;
                    const showNyPrizeDivider = !isHakone && idx === 7 && visibleStandings.length > 8;
                    const showNySeedDivider = !isHakone && idx === 9 && visibleStandings.length > 10;
                    return (
                      <tr key={row.key} className="group">
                        <td className="whitespace-nowrap py-2 pr-1.5 font-mono text-xs font-extrabold tabular-nums text-[#0c1117] sm:pr-2">
                          <span>{formatRankWithNotes(row.rank, row.notes, locale) || "—"}</span>
                          {typeof row.rankDelta === "number" && row.rankDelta !== 0 ? (
                            <span
                              className={`ml-1 font-mono text-[10px] font-bold tabular-nums ${
                                row.rankDelta > 0 ? "text-emerald-600" : "text-rose-500"
                              }`}
                            >
                              {row.rankDelta > 0 ? `↑${row.rankDelta}` : `↓${Math.abs(row.rankDelta)}`}
                            </span>
                          ) : null}
                        </td>
                        <td className="py-2 pr-1.5 sm:pr-2">
                          <div className="flex items-center gap-1.5">
                            {theme ? (
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/10"
                                style={{ backgroundColor: theme.primary }}
                                aria-hidden="true"
                              />
                            ) : null}
                            <span className="max-w-[88px] truncate text-xs sm:max-w-none sm:text-sm">
                              {renderOrgLinkOrText(row.organization, row.teamNameSnapshot, locale)}
                            </span>
                          </div>
                          {showHakoneSeedDivider ? (
                            <p className="mt-1.5 border-t border-dashed border-emerald-400 pt-1 text-[10px] font-bold text-emerald-700">
                              {c.seedLineHakone}
                            </p>
                          ) : null}
                          {showNyPrizeDivider ? (
                            <p className="mt-1.5 border-t border-dashed border-amber-400 pt-1 text-[10px] font-bold text-amber-700">
                              {c.prizeLineNewYear}
                            </p>
                          ) : null}
                          {showNySeedDivider ? (
                            <p className="mt-1.5 border-t border-dashed border-emerald-400 pt-1 text-[10px] font-bold text-emerald-700">
                              {c.seedLineNewYear}
                            </p>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap py-2 pr-1.5 text-right font-mono text-xs font-bold tabular-nums text-[#0c1117] sm:pr-2">
                          {row.cumulativeMark ? formatRaceMark(row.cumulativeMark, locale) : "—"}
                        </td>
                        {hasGapCol ? (
                          <td className="whitespace-nowrap py-2 text-right font-mono text-[11px] tabular-nums text-slate-500">
                            {row.gapFromLeader ?? "—"}
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {activeStandings.length > 10 ? (
              <button
                type="button"
                onClick={() => setShowAllStandings((v) => !v)}
                className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-[#0c1117] hover:text-[#0c1117]"
              >
                {showAllStandings ? (
                  <>
                    {c.showTop10}
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    {c.showAll(activeStandings.length)}
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                )}
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Right: Active Leg Split Table */}
        {activeLeg ? (
          <div
            className={`min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 ${
              activeStandings.length > 0 ? "lg:col-span-7" : "lg:col-span-12"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-[#0c1117]">
                  {c.legRankingTitle(activeLeg.leg)}
                </h2>
                {isHakone && HAKONE_LEG_DISTANCES_KM[activeLeg.leg] ? (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-500">
                    {HAKONE_LEG_DISTANCES_KM[activeLeg.leg]}
                  </span>
                ) : null}
              </div>
              {live.isEditionListed ? (
                <Link
                  href={`/${locale}/competitions/${live.editionSlug}/races/${activeLeg.raceSlug}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-[#0c1117] hover:underline"
                >
                  {c.legDetailCta}
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              ) : null}
            </div>

            {/* Active Leg Winner Highlight Card */}
            {activeLeg.winner ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <Award className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                  <span className="shrink-0 rounded bg-amber-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                    {c.legWinnerLabel}
                  </span>
                  <Link
                    href={`/${locale}/players/${activeLeg.winner.person.slug}`}
                    className="whitespace-nowrap text-sm font-extrabold text-[#0c1117] hover:underline"
                  >
                    {localizePersonName(
                      {
                        displayNameJa: activeLeg.winner.person.nameJa,
                        displayNameKana: activeLeg.winner.person.displayNameKana,
                        displayNameZh: activeLeg.winner.person.nameZh,
                        displayNameRoman: activeLeg.winner.person.nameEn,
                      },
                      locale,
                    )}
                  </Link>
                  <span className="text-xs text-slate-600">
                    ({renderOrgLinkOrText(activeLeg.winner.organization, activeLeg.winner.organizationNameSnapshot, locale, "font-semibold text-slate-700 hover:underline")})
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {activeLeg.winner.notes?.includes("区間新") ? (
                    <span className="inline-flex items-center gap-0.5 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                      <Flame className="h-3 w-3" aria-hidden="true" />
                      {c.legRecordBadge}
                    </span>
                  ) : null}
                  <span className="font-mono text-sm font-extrabold tabular-nums text-[#0c1117]">
                    {activeLeg.winner.mark ? formatRaceMark(activeLeg.winner.mark, locale) : "—"}
                  </span>
                </div>
              </div>
            ) : null}

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-2">{c.colRank}</th>
                    <th className="py-2 pr-2">{c.colAthlete}</th>
                    <th className="py-2 pr-2">{c.colTeam}</th>
                    <th className="py-2 text-right">{c.colTime}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeLegResults.map((row) => {
                    const isLegRecord = Boolean(row.notes?.includes("区間新"));
                    const formattedNotes = formatRaceResultNotes(row.notes, locale, {
                      suppressRepresentativeNotes: true,
                    });
                    return (
                      <tr key={row.id} className="transition hover:bg-slate-50/70">
                        <td className="py-2 pr-2 font-mono text-xs font-bold tabular-nums text-[#0c1117]">
                          {formatRankWithNotes(row.rank, row.notes, locale) || "—"}
                        </td>
                        <td className="py-2 pr-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                              href={`/${locale}/players/${row.person.slug}`}
                              className="whitespace-nowrap text-xs font-bold text-[#0c1117] hover:underline sm:text-sm"
                            >
                              {localizePersonName(
                                {
                                  displayNameJa: row.person.nameJa,
                                  displayNameKana: row.person.displayNameKana,
                                  displayNameZh: row.person.nameZh,
                                  displayNameRoman: row.person.nameEn,
                                },
                                locale,
                              )}
                            </Link>
                            {isHakone && row.grade === 1 ? (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                {c.firstYearBadge}
                              </span>
                            ) : null}
                            {!isHakone && row.isRookie ? (
                              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                {c.rookieBadge}
                              </span>
                            ) : null}
                            {row.isRaceDayChange ? (
                              <span className="inline-flex items-center gap-0.5 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">
                                <RefreshCw className="h-2.5 w-2.5" aria-hidden="true" />
                                {c.raceDayChangeBadge}
                              </span>
                            ) : null}
                            {isLegRecord ? (
                              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                                {c.legRecordBadge}
                              </span>
                            ) : null}
                          </div>
                          {row.secondarySchool ? (
                            <p className="mt-0.5 truncate text-[11px] text-slate-400">
                              {localizeOrganizationName(row.secondarySchool, locale)}
                            </p>
                          ) : null}
                          {formattedNotes && !isLegRecord && formattedNotes !== "区間賞" ? (
                            <p className="text-[11px] text-slate-400">{formattedNotes}</p>
                          ) : null}
                        </td>
                        <td className="py-2 pr-2 text-xs text-slate-600">
                          {renderOrgLinkOrText(row.organization, row.organizationNameSnapshot, locale, "font-medium text-slate-700 hover:text-[#0c1117] hover:underline")}
                        </td>
                        <td className="whitespace-nowrap py-2 text-right font-mono text-xs font-bold tabular-nums text-[#0c1117]">
                          {row.mark ? formatRaceMark(row.mark, locale) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {activeLeg.results.length > 10 ? (
              <button
                type="button"
                onClick={() => setShowAllLegRunners((v) => !v)}
                className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-[#0c1117] hover:bg-white hover:text-[#0c1117]"
              >
                {showAllLegRunners ? (
                  <>
                    {c.showTop10}
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    {c.showAll(activeLeg.results.length)}
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                )}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Stage Winners Strip */}
      {live.legs.length > 1 ? (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Award className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
            {c.allLegWinnersTitle}
          </h3>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {live.legs.map((leg) => {
              if (!leg.winner) return null;
              const isSelected = activeLeg?.leg === leg.leg;
              return (
                <button
                  key={leg.leg}
                  type="button"
                  onClick={() => {
                    setSelectedLeg(leg.leg);
                    setShowAllLegRunners(false);
                  }}
                  className={`flex cursor-pointer flex-col gap-0.5 rounded-xl border px-3 py-2 text-left transition ${
                    isSelected
                      ? "border-[#0c1117] bg-slate-50"
                      : "border-slate-200/80 bg-white hover:border-slate-400"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-slate-500">{c.legLabel(leg.leg)}</span>
                    <span className="font-mono text-[11px] font-bold tabular-nums text-[#0c1117]">
                      {leg.winner.mark ? formatRaceMark(leg.winner.mark, locale) : "—"}
                    </span>
                  </div>
                  <p className="truncate text-xs font-bold text-[#0c1117]">
                    {localizePersonName(
                      {
                        displayNameJa: leg.winner.person.nameJa,
                        displayNameKana: leg.winner.person.displayNameKana,
                        displayNameZh: leg.winner.person.nameZh,
                        displayNameRoman: leg.winner.person.nameEn,
                      },
                      locale,
                    )}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {leg.winner.organization
                      ? localizeOrganizationName(leg.winner.organization, locale)
                      : leg.winner.organizationNameSnapshot ?? "—"}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </section>
  );
}
