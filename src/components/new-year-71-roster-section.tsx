"use client";

import { localizeOrganizationName, localizePersonName } from "@/lib/entity-localization";
import { formatCorporateJoinYearTooltip, formatCorporateTenureLabel } from "@/lib/format";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "@/components/app-link";
import { Activity, ChevronDown, ChevronUp, ClipboardList, GraduationCap, Search, Users } from "lucide-react";
import { EkidenLegLineupPanel } from "@/components/ekiden-leg-lineup-panel";
import { HorizontalScrollRegion } from "@/components/horizontal-scroll-region";
import { RankBadge } from "@/components/rank-badge";
import { getDictionary, type Locale } from "@/lib/i18n";
import type { EkidenLegLineupData } from "@/lib/hub-live-status";
import {
  buildNewYear71Comparison,
  formatDeltaSeconds,
  formatMillisToMark,
  NEW_YEAR_REGION_ORDER,
  type DiagnosticMetric,
  type NewYear71TeamEntry,
  type NewYear71UniversityPipeline,
  type NewYearRegionKey,
} from "@/lib/new-year-71-diagnostics";
import { getTasukiTheme } from "@/lib/tasuki-colors";
import { matchesMultilingualQueryClient } from "@/lib/multilingual-search-client";

type Props = {
  locale: Locale;
  totalRunners: number;
  totalTeams: number;
  totalUniversities: number;
  teams: NewYear71TeamEntry[];
  universityPipelines: NewYear71UniversityPipeline[];
  legLineup?: EkidenLegLineupData;
  hasLiveResults?: boolean;
};

type SortMode = "lastYear" | DiagnosticMetric | "sub28";

const COPY: Record<
  Locale,
  {
    badge: string;
    title: string;
    subtitle: (teams: number, runners: number, univs: number) => string;
    tabLineup: string;
    tabRoster: string;
    tabPipeline: string;
    tabComparison: string;
    allRegions: string;
    regions: Record<NewYearRegionKey, string>;
    searchPlaceholder: string;
    colAthlete: string;
    colTenure: string;
    colUniversity: string;
    colHighSchool: string;
    col10000: string;
    col5000: string;
    colHalf: string;
    rookie: string;
    captain: string;
    runnersUnit: (n: number) => string;
    pipelineTitle: string;
    pipelineNote: string;
    showRunners: string;
    hideRunners: string;
    leader10k: string;
    leaderHalf: string;
    leaderSub28: string;
    leaderRookies: string;
    tableTitle: string;
    tableNote: string;
    sortLastYear: string;
    sortSub28: string;
    metricLabels: Record<DiagnosticMetric, string>;
    top7Avg: string;
    colRank: string;
    colTeam: string;
    colRegion: string;
    colLastYear: string;
    colAvg: string;
    colGap: string;
    colAce7th: string;
    colSub28: string;
    lastYearUnit: (n: number) => string;
  }
> = {
  ja: {
    badge: "第71回ニューイヤー駅伝 2027 · エントリー＆出身大学系譜",
    title: "第71回ニューイヤー駅伝 全37チームエントリー＆出身大学ランキング",
    subtitle: (t, r, u) => `公式チームエントリー全${t}チーム・${r}名（出身大学${u}校）の大学→実業団系譜を収録。`,
    tabLineup: "区間オーダー＆補欠",
    tabRoster: "全37チーム一覧",
    tabPipeline: "出身大学ランキング",
    tabComparison: "37チームデータ比較",
    allRegions: "全地区",
    regions: { east: "東日本", chubu: "中部", hokuriku: "北陸", kansai: "関西", chugoku: "中国", kyushu: "九州" },
    searchPlaceholder: "選手名・出身大学・高校で絞り込み...",
    colAthlete: "選手",
    colTenure: "在籍",
    colUniversity: "出身大学",
    colHighSchool: "出身高校",
    col10000: "10000m PB",
    col5000: "5000m PB",
    colHalf: "ハーフ PB",
    rookie: "新人",
    captain: "主将",
    runnersUnit: (n) => `${n}名`,
    pipelineTitle: "ニューイヤー駅伝2027 出身大学別エントリー人数 TOP20",
    pipelineNote: "大学をクリックすると、今年どの実業団チームから出場するか一覧で確認できます。",
    showRunners: "内訳を見る",
    hideRunners: "閉じる",
    leader10k: "10000m 上位7人平均 1位",
    leaderHalf: "ハーフ 上位7人平均 1位",
    leaderSub28: "10000m 27分台 最多",
    leaderRookies: "2026入社ルーキー 最多",
    tableTitle: "全37チーム 客観データ比較（前回順位・上位7人平均 PB）",
    tableNote: "※全7区間制に合わせ、エントリー選手のうち記録判明者の上位7名平均を集計しています。",
    sortLastYear: "前回順位順",
    sortSub28: "27分台人数順",
    metricLabels: { m10000: "10000m", half: "ハーフ", m5000: "5000m" },
    top7Avg: "上位7人平均",
    colRank: "#",
    colTeam: "チーム",
    colRegion: "地区",
    colLastYear: "前回",
    colAvg: "上位7人平均",
    colGap: "1位差",
    colAce7th: "1位 / 7位",
    colSub28: "27分台 (28分内)",
    lastYearUnit: (n) => `${n}位`,
  },
  zh: {
    badge: "第71届新年驿传 2027 · 报名名单与大学输送",
    title: "第71届新年驿传 全37队官方名单 ＆ 出身大学输送榜",
    subtitle: (t, r, u) => `收录官方团队报名 ${t} 支实业团・${r} 名选手（来自 ${u} 所大学）的“大学 → 实业团”完整系谱。`,
    tabLineup: "区间棒次与替补",
    tabRoster: "全37队报名名单",
    tabPipeline: "出身大学输送榜",
    tabComparison: "37队数据对比",
    allRegions: "全部地区",
    regions: { east: "东日本", chubu: "中部", hokuriku: "北陆", kansai: "关西", chugoku: "中国", kyushu: "九州" },
    searchPlaceholder: "按选手名、出身大学或高中筛选...",
    colAthlete: "选手",
    colTenure: "在队",
    colUniversity: "出身大学",
    colHighSchool: "出身高中",
    col10000: "10000m PB",
    col5000: "5000m PB",
    colHalf: "半马 PB",
    rookie: "新人",
    captain: "主将",
    runnersUnit: (n) => `${n}人`,
    pipelineTitle: "新年驿传 2027 出身大学输送人数 TOP 20",
    pipelineNote: "点击任意箱根名校，即可展开查看本届所有出战新年驿传的毕业生与所属实业团。",
    showRunners: "展开名单",
    hideRunners: "收起",
    leader10k: "10000m 前7人平均 第1",
    leaderHalf: "半马 前7人平均 第1",
    leaderSub28: "10000m 27分台 最多",
    leaderRookies: "2026 入社新人 最多",
    tableTitle: "全37队 客观数据对比（上届名次・前7人平均 PB）",
    tableNote: "※ 对应新年驿传 7 区间赛制，前 7 人平均按报名选手中有记录者的最快 7 人计算。",
    sortLastYear: "按上届名次",
    sortSub28: "按27分台人数",
    metricLabels: { m10000: "10000m", half: "半马", m5000: "5000m" },
    top7Avg: "前7人平均",
    colRank: "#",
    colTeam: "实业团",
    colRegion: "地区",
    colLastYear: "上届",
    colAvg: "前7人平均",
    colGap: "距第1差",
    colAce7th: "第1 / 第7",
    colSub28: "27分台 (28分内)",
    lastYearUnit: (n) => `第${n}`,
  },
  "zh-Hant": {
    badge: "第71屆新年驛傳 2027 · 報名名單與大學輸送",
    title: "第71屆新年驛傳 全37隊官方名單 ＆ 出身大學輸送榜",
    subtitle: (t, r, u) => `收錄官方團隊報名 ${t} 支實業團・${r} 名選手（來自 ${u} 所大學）的「大學 → 實業團」完整系譜。`,
    tabLineup: "區間棒次與候補",
    tabRoster: "全37隊報名名單",
    tabPipeline: "出身大學輸送榜",
    tabComparison: "37隊資料對比",
    allRegions: "全部地區",
    regions: { east: "東日本", chubu: "中部", hokuriku: "北陸", kansai: "關西", chugoku: "中國", kyushu: "九州" },
    searchPlaceholder: "依選手名、出身大學或高中篩選...",
    colAthlete: "選手",
    colTenure: "在隊",
    colUniversity: "出身大學",
    colHighSchool: "出身高中",
    col10000: "10000m PB",
    col5000: "5000m PB",
    colHalf: "半馬 PB",
    rookie: "新人",
    captain: "主將",
    runnersUnit: (n) => `${n}人`,
    pipelineTitle: "新年驛傳 2027 出身大學輸送人數 TOP 20",
    pipelineNote: "點擊任意大學，即可展開查看本屆所有出戰新年驛傳的畢業生與所屬實業團。",
    showRunners: "展開名單",
    hideRunners: "收起",
    leader10k: "10000m 前7人平均 第1",
    leaderHalf: "半馬 前7人平均 第1",
    leaderSub28: "10000m 27分台 最多",
    leaderRookies: "2026 入社新人 最多",
    tableTitle: "全37隊 客觀資料對比（上屆名次・前7人平均 PB）",
    tableNote: "※ 對應新年驛傳 7 區間賽制，前 7 人平均依報名選手中有紀錄者最快 7 人計算。",
    sortLastYear: "依上屆名次",
    sortSub28: "依27分台人數",
    metricLabels: { m10000: "10000m", half: "半馬", m5000: "5000m" },
    top7Avg: "前7人平均",
    colRank: "#",
    colTeam: "實業團",
    colRegion: "地區",
    colLastYear: "上屆",
    colAvg: "前7人平均",
    colGap: "距第1差",
    colAce7th: "第1 / 第7",
    colSub28: "27分台 (28分內)",
    lastYearUnit: (n) => `第${n}`,
  },
  ko: {
    badge: "제71회 뉴이어 역전 2027 · 엔트리 & 출신 대학 계보",
    title: "제71회 뉴이어 역전 37개 팀 공식 엔트리 & 출신 대학 랭킹",
    subtitle: (t, r, u) => `공식 엔트리 ${t}개 실업팀 ${r}명(${u}개 출신 대학)의 대학→실업단 계보를 확인하세요.`,
    tabLineup: "구간 오더・후보",
    tabRoster: "37개 팀 엔트리",
    tabPipeline: "출신 대학 랭킹",
    tabComparison: "37개 팀 데이터 비교",
    allRegions: "전 지역",
    regions: { east: "동일본", chubu: "주부", hokuriku: "호쿠리쿠", kansai: "간사이", chugoku: "주고쿠", kyushu: "규슈" },
    searchPlaceholder: "선수명, 출신 대학 또는 고교 검색...",
    colAthlete: "선수",
    colTenure: "연차",
    colUniversity: "출신 대학",
    colHighSchool: "출신 고교",
    col10000: "10000m PB",
    col5000: "5000m PB",
    colHalf: "하프 PB",
    rookie: "신인",
    captain: "주장",
    runnersUnit: (n) => `${n}명`,
    pipelineTitle: "뉴이어 역전 2027 출신 대학별 배출 인원 TOP 20",
    pipelineNote: "대학을 클릭하면 올해 어떤 실업팀으로 출전하는지 확인할 수 있습니다.",
    showRunners: "선수 보기",
    hideRunners: "접기",
    leader10k: "10000m 상위 7명 평균 1위",
    leaderHalf: "하프 상위 7명 평균 1위",
    leaderSub28: "10000m 27분대 최다",
    leaderRookies: "2026 입사 신인 최다",
    tableTitle: "37개 팀 객관 데이터 비교 (직전 순위 · 상위 7명 평균 PB)",
    tableNote: "※ 7구간 규정에 맞춰 기록 보유자 상위 7명 평균을 집계했습니다.",
    sortLastYear: "직전 순위순",
    sortSub28: "27분대 인원순",
    metricLabels: { m10000: "10000m", half: "하프", m5000: "5000m" },
    top7Avg: "상위 7명 평균",
    colRank: "#",
    colTeam: "실업팀",
    colRegion: "지역",
    colLastYear: "직전",
    colAvg: "상위 7명 평균",
    colGap: "1위 차",
    colAce7th: "1위 / 7위",
    colSub28: "27분대 (28분대)",
    lastYearUnit: (n) => `${n}위`,
  },
  en: {
    badge: "71ST NEW YEAR EKIDEN 2027 · ENTRY & UNIVERSITY PIPELINE",
    title: "71st New Year Ekiden: 37-Team Official Roster & University Pipeline",
    subtitle: (t, r, u) => `Full University → Corporate team genealogy across ${t} corporate teams, ${r} entered runners, and ${u} alma mater universities.`,
    tabLineup: "Leg Order & Reserves",
    tabRoster: "37-Team Rosters",
    tabPipeline: "University Pipeline",
    tabComparison: "37-Team Data",
    allRegions: "All Regions",
    regions: { east: "East Japan", chubu: "Chubu", hokuriku: "Hokuriku", kansai: "Kansai", chugoku: "Chugoku", kyushu: "Kyushu" },
    searchPlaceholder: "Filter by runner, university, or high school...",
    colAthlete: "Runner",
    colTenure: "Tenure",
    colUniversity: "University",
    colHighSchool: "High School",
    col10000: "10000m PB",
    col5000: "5000m PB",
    colHalf: "Half PB",
    rookie: "Rookie",
    captain: "CPT",
    runnersUnit: (n) => `${n}`,
    pipelineTitle: "Top 20 Feeder Universities — New Year Ekiden 2027",
    pipelineNote: "Click any university to inspect all entered alumni and their corporate teams.",
    showRunners: "Runners",
    hideRunners: "Hide",
    leader10k: "#1 Fastest 10000m Top-7 Avg",
    leaderHalf: "#1 Fastest Half Top-7 Avg",
    leaderSub28: "Most Sub-28:00 10000m Runners",
    leaderRookies: "Most 2026 Rookies",
    tableTitle: "37-Team Objective Comparison (Previous Rank & Top-7 Avg PB)",
    tableNote: "Top-7 averages match the 7-leg New Year Ekiden format using the 7 fastest verified PBs per team.",
    sortLastYear: "Prev Rank",
    sortSub28: "Sub-28 Count",
    metricLabels: { m10000: "10000m", half: "Half", m5000: "5000m" },
    top7Avg: "Top-7 Avg",
    colRank: "#",
    colTeam: "Team",
    colRegion: "Region",
    colLastYear: "Prev",
    colAvg: "Top-7 Avg",
    colGap: "Gap",
    colAce7th: "#1 / #7",
    colSub28: "Sub-28 (Sub-29)",
    lastYearUnit: (n) => `#${n}`,
  },
};

function localizeRunnerName(
  runner: { nameJa: string; nameZh?: string | null; nameEn?: string | null; displayNameKana?: string | null },
  locale: Locale,
) {
  return localizePersonName({
    displayNameJa: runner.nameJa,
    displayNameKana: runner.displayNameKana,
    displayNameZh: runner.nameZh,
    displayNameRoman: runner.nameEn,
  }, locale);
}

export function NewYear71RosterSection({
  locale,
  totalRunners,
  totalTeams,
  totalUniversities,
  teams,
  universityPipelines,
  legLineup,
  hasLiveResults = false,
}: Props) {
  const c = COPY[locale];
  const hasLineup = Boolean(legLineup?.hasData);
  const sectionRef = useRef<HTMLElement | null>(null);
  const [activeTab, setActiveTab] = useState<"lineup" | "roster" | "pipeline" | "comparison">(
    hasLiveResults ? "pipeline" : hasLineup ? "lineup" : "roster",
  );
  const [regionFilter, setRegionFilter] = useState<"all" | NewYearRegionKey>("all");
  const [selectedTeamSlug, setSelectedTeamSlug] = useState<string>(teams[0]?.slug ?? "");
  const [deepLinkTeamSlug, setDeepLinkTeamSlug] = useState<string | undefined>(undefined);
  const [deepLinkLeg, setDeepLinkLeg] = useState<number | "reserves" | "all" | undefined>(undefined);
  const [deepLinkOnlyChanges, setDeepLinkOnlyChanges] = useState<boolean>(false);
  const [expandedUnivSlug, setExpandedUnivSlug] = useState<string | null>(universityPipelines[0]?.slug ?? null);
  const [query, setQuery] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("lastYear");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab");
      const team = params.get("team");
      const school = params.get("school") ?? params.get("univ");
      const legParam = params.get("leg");
      const onlyChangesParam = params.get("onlyChanges");
      const wantOnlyChanges = onlyChangesParam === "1" || onlyChangesParam === "true";
      if (!tab && !team && !school && !legParam && !wantOnlyChanges) return;

      let matched = false;

      if (tab === "pipeline") {
        setActiveTab("pipeline");
        matched = true;
      } else if (tab === "comparison" || tab === "diagnostics") {
        setActiveTab("comparison");
        matched = true;
      } else if (tab === "roster") {
        setActiveTab("roster");
        matched = true;
      } else if (tab === "lineup" && hasLineup) {
        setActiveTab("lineup");
        matched = true;
      }

      if (school && universityPipelines.some((u) => u.slug === school)) {
        setExpandedUnivSlug(school);
        if (!tab) setActiveTab("pipeline");
        matched = true;
      }

      if (team && teams.some((t) => t.slug === team)) {
        setRegionFilter("all");
        setSelectedTeamSlug(team);
        setDeepLinkTeamSlug(team);
        matched = true;
      }

      if (wantOnlyChanges && hasLineup) {
        setDeepLinkOnlyChanges(true);
        if (!tab) setActiveTab("lineup");
        matched = true;
      }

      if (legParam === "reserves") {
        setDeepLinkLeg("reserves");
        if (hasLineup && !tab) setActiveTab("lineup");
        matched = true;
      } else if (legParam && (!hasLiveResults || tab === "lineup")) {
        const n = Number(legParam);
        if (Number.isInteger(n) && n >= 1 && n <= 7) {
          setDeepLinkLeg(n);
          if (hasLineup && !tab) setActiveTab("lineup");
          matched = true;
        }
      }

      if (matched) {
        sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };

    const rafId = requestAnimationFrame(syncFromUrl);
    window.addEventListener("tasuki:hub-query-change", syncFromUrl);
    window.addEventListener("popstate", syncFromUrl);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("tasuki:hub-query-change", syncFromUrl);
      window.removeEventListener("popstate", syncFromUrl);
    };
  }, [hasLineup, hasLiveResults, universityPipelines, teams]);

  const filteredRegionTeams = useMemo(
    () => (regionFilter === "all" ? teams : teams.filter((t) => t.region === regionFilter)),
    [teams, regionFilter],
  );

  const selectedTeam = useMemo(
    () => filteredRegionTeams.find((t) => t.slug === selectedTeamSlug) ?? filteredRegionTeams[0] ?? null,
    [filteredRegionTeams, selectedTeamSlug],
  );

  const filteredRunners = useMemo(() => {
    if (!selectedTeam) return [];
    const q = query.trim();
    if (!q) return selectedTeam.runners;
    return selectedTeam.runners.filter((r) =>
      matchesMultilingualQueryClient(
        [
          r.nameJa,
          r.nameZh,
          r.nameEn,
          r.displayNameKana,
          r.university?.nameJa,
          r.university?.nameZh,
          r.university?.nameEn,
          r.highSchool?.nameJa,
          r.highSchool?.nameZh,
          r.highSchool?.nameEn,
        ],
        q,
      ),
    );
  }, [selectedTeam, query]);

  const comparison = useMemo(() => buildNewYear71Comparison(teams), [teams]);

  const sortedComparisonTeams = useMemo(() => {
    const base =
      regionFilter === "all" ? [...comparison.teams] : comparison.teams.filter((t) => t.region === regionFilter);
    if (sortMode === "lastYear") {
      return base.sort((a, b) => (a.lastYearRank ?? 999) - (b.lastYearRank ?? 999) || a.nameJa.localeCompare(b.nameJa, "ja"));
    }
    if (sortMode === "sub28") {
      return base.sort((a, b) => b.sub28Count - a.sub28Count || b.sub29Count - a.sub29Count);
    }
    return base.sort((a, b) => (a.metrics[sortMode].top7AvgMs ?? Infinity) - (b.metrics[sortMode].top7AvgMs ?? Infinity));
  }, [comparison.teams, regionFilter, sortMode]);

  const activeMetric: DiagnosticMetric = sortMode === "lastYear" || sortMode === "sub28" ? "m10000" : sortMode;
  const leaderAvgMs = useMemo(() => {
    const valid = comparison.teams.map((x) => x.metrics[activeMetric].top7AvgMs).filter((v): v is number => v !== null);
    return valid.length ? Math.min(...valid) : null;
  }, [comparison.teams, activeMetric]);

  if (teams.length === 0) return null;

  const maxPipelineCount = universityPipelines[0]?.runnerCount ?? 1;
  const selectedTheme = selectedTeam ? getTasukiTheme(selectedTeam.nameJa, "corporate_team") : null;

  return (
    <section ref={sectionRef} id="new-year-71-roster" className="panel scroll-mt-20">
      <div className="flex flex-col gap-4 border-b border-slate-100 pb-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">{c.badge}</p>
          <h2 className="mt-1.5 text-xl font-extrabold tracking-tight text-[#0c1117] sm:text-2xl">{c.title}</h2>
          <p className="mt-1.5 text-sm text-slate-600">{c.subtitle(totalTeams, totalRunners, totalUniversities)}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200 bg-slate-100/90 p-1 sm:inline-flex sm:w-fit sm:rounded-full">
          {hasLineup ? (
            <button
              type="button"
              onClick={() => setActiveTab("lineup")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                activeTab === "lineup"
                  ? "bg-[#0c1117] text-white shadow-xs"
                  : "border border-sky-200 bg-sky-50/90 text-sky-900 hover:border-sky-300 hover:bg-sky-100/80"
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{c.tabLineup}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none tabular-nums ${
                  activeTab === "lineup" ? "bg-sky-400 text-[#0c1117]" : "bg-sky-600 text-white"
                }`}
              >
                {legLineup && legLineup.raceDayChangeCount > 0
                  ? `${legLineup.raceDayChangeCount}`
                  : "1-7"}
              </span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setActiveTab("roster")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
              activeTab === "roster" ? "bg-[#0c1117] text-white shadow-xs" : "text-slate-700 hover:bg-white/80 hover:text-[#0c1117]"
            }`}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {c.tabRoster}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("pipeline")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
              activeTab === "pipeline"
                ? "bg-[#0c1117] text-white shadow-xs"
                : "border border-emerald-200 bg-emerald-50/90 text-emerald-900 hover:border-emerald-300 hover:bg-emerald-100/80"
            }`}
          >
            <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{c.tabPipeline}</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none tabular-nums ${
                activeTab === "pipeline" ? "bg-emerald-400 text-[#0c1117]" : "bg-emerald-600 text-white"
              }`}
            >
              {getDictionary(locale).common.topCount.replace("{count}", "20")}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("comparison")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
              activeTab === "comparison"
                ? "bg-[#0c1117] text-white shadow-xs"
                : "border border-amber-200 bg-amber-50/90 text-amber-900 hover:border-amber-300 hover:bg-amber-100/80"
            }`}
          >
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{c.tabComparison}</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${
                activeTab === "comparison" ? "bg-amber-400 text-[#0c1117]" : "bg-amber-600 text-white"
              }`}
            >
              {locale === "ja" ? "データ" : locale === "zh" ? "数据" : locale === "zh-Hant" ? "資料" : locale === "ko" ? "데이터" : "DATA"}
            </span>
          </button>
        </div>
      </div>

      {/* Region filter bar for Roster & Comparison tabs */}
      {activeTab !== "pipeline" && activeTab !== "lineup" ? (
        <div className="pill-rail mt-5">
          <button
            type="button"
            onClick={() => setRegionFilter("all")}
            className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
              regionFilter === "all"
                ? "bg-[#0c1117] text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:border-[#0c1117]"
            }`}
          >
            {c.allRegions} ({teams.length})
          </button>
          {NEW_YEAR_REGION_ORDER.map((rk) => {
            const cnt = teams.filter((t) => t.region === rk).length;
            if (cnt === 0) return null;
            return (
              <button
                key={rk}
                type="button"
                onClick={() => setRegionFilter(rk)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  regionFilter === rk
                    ? "bg-[#0c1117] text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-[#0c1117]"
                }`}
              >
                {c.regions[rk]} ({cnt})
              </button>
            );
          })}
        </div>
      ) : null}

      {activeTab === "lineup" && legLineup?.hasData ? (
        <div className="mt-6">
          <EkidenLegLineupPanel
            key={`${deepLinkTeamSlug ?? ""}-${deepLinkLeg ?? ""}-${deepLinkOnlyChanges ? "1" : "0"}`}
            locale={locale}
            variant="new-year"
            lineup={legLineup}
            initialTeamSlug={deepLinkTeamSlug}
            initialLeg={deepLinkLeg}
            initialOnlyChanges={deepLinkOnlyChanges}
          />
        </div>
      ) : activeTab === "pipeline" ? (
        <div className="mt-6 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-bold text-[#0c1117]">{c.pipelineTitle}</h3>
            <p className="text-xs text-slate-500">{c.pipelineNote}</p>
          </div>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80">
            {universityPipelines.map((u, idx) => {
              const isOpen = expandedUnivSlug === u.slug;
              const uTheme = getTasukiTheme(u.nameJa, "university");
              const pct = Math.max(10, Math.round((u.runnerCount / maxPipelineCount) * 100));

              return (
                <div key={u.slug} className="bg-white first:rounded-t-xl last:rounded-b-xl">
                  <div className="flex flex-col gap-3 px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
                    <div className="flex min-w-0 items-center gap-3 lg:w-[34%] lg:shrink-0">
                      <RankBadge rank={idx + 1} variant="circle" />
                      <div className="min-w-0 flex-1">
                        <Link href={`/${locale}/organizations/${u.slug}`} className="block truncate text-sm font-bold text-[#0c1117] hover:underline">
                          {localizeOrganizationName(u, locale)}
                        </Link>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="h-1.5 min-w-0 flex-1 max-w-[160px] overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: uTheme.primary }} />
                          </div>
                          <span className="stat-num shrink-0 whitespace-nowrap font-mono text-xs font-extrabold text-[#0c1117]">{c.runnersUnit(u.runnerCount)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 lg:justify-end">
                      {u.destinations.slice(0, 4).map((d) => (
                        <span key={d.teamSlug} className="max-w-full truncate rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                          {localizeOrganizationName({ nameJa: d.teamNameJa, nameKana: d.teamNameKana, nameRoman: d.teamNameRoman, nameZh: d.teamNameZh, nameEn: d.teamNameEn }, locale)} ×{d.count}
                        </span>
                      ))}
                      {u.destinations.length > 4 ? (
                        <span className="shrink-0 text-[11px] font-medium text-slate-400">
                          +{u.destinations.length - 4}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setExpandedUnivSlug(isOpen ? null : u.slug)}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 transition hover:border-[#0c1117] hover:text-[#0c1117]"
                      >
                        {isOpen ? c.hideRunners : c.showRunners}
                        {isOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>
                    </div>
                  </div>

                  {isOpen ? (
                    <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3">
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {u.runners.map((r) => (
                          <Link
                            key={r.personSlug}
                            href={`/${locale}/players/${r.personSlug}`}
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-xs transition hover:border-[#0c1117]"
                          >
                            <div className="min-w-0">
                              <span className="font-bold text-[#0c1117]">{localizeRunnerName(r, locale)}</span>
                              {r.teamTenureYear ? (
                                <span
                                  title={
                                    r.teamJoinedYear
                                      ? formatCorporateJoinYearTooltip(r.teamJoinedYear, locale)
                                      : undefined
                                  }
                                  className="ml-1.5 text-[11px] font-normal text-slate-400"
                                >
                                  {formatCorporateTenureLabel(r.teamTenureYear, locale)}
                                </span>
                              ) : null}
                              {r.isRookie ? (
                                <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                  {c.rookie}
                                </span>
                              ) : null}
                              <p className="truncate text-[11px] text-slate-500">
                                {localizeOrganizationName({ nameJa: r.teamNameJa, nameKana: r.teamNameKana, nameRoman: r.teamNameRoman, nameZh: r.teamNameZh, nameEn: r.teamNameEn }, locale)}
                              </p>
                            </div>
                            <span className="stat-num shrink-0 font-mono font-bold text-slate-700">{r.pb10000 ?? "-"}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : activeTab === "comparison" ? (
        <div className="mt-6 space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: c.leader10k,
                team: comparison.leaders.fastest10k,
                value: comparison.leaders.fastest10k ? formatMillisToMark(comparison.leaders.fastest10k.metrics.m10000.top7AvgMs, "m10000") : "-",
              },
              {
                label: c.leaderHalf,
                team: comparison.leaders.fastestHalf,
                value: comparison.leaders.fastestHalf ? formatMillisToMark(comparison.leaders.fastestHalf.metrics.half.top7AvgMs, "half") : "-",
              },
              {
                label: c.leaderSub28,
                team: comparison.leaders.mostSub28,
                value: comparison.leaders.mostSub28 ? c.runnersUnit(comparison.leaders.mostSub28.sub28Count) : "-",
              },
              {
                label: c.leaderRookies,
                team: comparison.leaders.mostRookies,
                value: comparison.leaders.mostRookies ? c.runnersUnit(comparison.leaders.mostRookies.rookieCount) : "-",
              },
            ].map((card) => {
              const accent = card.team ? getTasukiTheme(card.team.nameJa, "corporate_team").primary : "#0c1117";
              return (
                <div key={card.label} className="relative overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/60 p-4">
                  <div className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: accent }} aria-hidden="true" />
                  <div className="pl-2">
                    <p className="text-[11px] font-bold text-slate-500">{card.label}</p>
                    <p className="stat-num mt-1.5 font-mono text-xl font-extrabold text-[#0c1117]">{card.value}</p>
                    {card.team ? (
                      <Link href={`/${locale}/organizations/${card.team.slug}`} className="mt-1 block truncate text-xs font-bold text-slate-700 hover:underline">
                        {localizeOrganizationName(card.team, locale)}
                      </Link>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-extrabold text-[#0c1117]">{c.tableTitle}</h3>
              <div className="flex flex-wrap gap-1.5">
                {(["lastYear", "m10000", "half", "m5000", "sub28"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setSortMode(mode)}
                    className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                      sortMode === mode
                        ? "bg-[#0c1117] text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-[#0c1117] hover:text-[#0c1117]"
                    }`}
                  >
                    {mode === "lastYear" ? c.sortLastYear : mode === "sub28" ? c.sortSub28 : `${c.metricLabels[mode]} ${c.top7Avg}`}
                  </button>
                ))}
              </div>
            </div>
            <p className="mt-2 text-xs text-slate-500">{c.tableNote}</p>

            <HorizontalScrollRegion locale={locale} className="mt-4">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="whitespace-nowrap py-2.5 pr-3">{c.colRank}</th>
                    <th className="sticky-table-col whitespace-nowrap bg-white py-2.5 pr-3">{c.colTeam}</th>
                    <th className="whitespace-nowrap py-2.5 pr-3">{c.colRegion}</th>
                    <th className="whitespace-nowrap py-2.5 pr-3 text-right">{c.colLastYear}</th>
                    <th className="whitespace-nowrap py-2.5 pr-3 text-right">{c.metricLabels[activeMetric]} {c.colAvg}</th>
                    <th className="whitespace-nowrap py-2.5 pr-3 text-right">{c.colGap}</th>
                    <th className="whitespace-nowrap py-2.5 pr-3 text-right">{c.colAce7th}</th>
                    <th className="whitespace-nowrap py-2.5 text-right">{c.colSub28}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedComparisonTeams.map((team, idx) => {
                    const stat = team.metrics[activeMetric];
                    const deltaMs = stat.top7AvgMs !== null && leaderAvgMs !== null ? stat.top7AvgMs - leaderAvgMs : null;
                    const accent = getTasukiTheme(team.nameJa, "corporate_team").primary;

                    return (
                      <tr key={team.slug} className="group transition hover:bg-slate-50/70">
                        <td className="whitespace-nowrap py-2.5 pr-3">
                          {sortMode === "lastYear" ? (
                            <span className="stat-num font-mono text-xs font-bold text-slate-400">{idx + 1}</span>
                          ) : (
                            <RankBadge rank={idx + 1} variant="circle" />
                          )}
                        </td>
                        <td className="sticky-table-col whitespace-nowrap bg-white py-2.5 pr-3 transition group-hover:bg-slate-50">
                          <Link href={`/${locale}/organizations/${team.slug}`} className="inline-flex items-center gap-2 font-bold text-[#0c1117] hover:underline">
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: accent }} />
                            <span>{localizeOrganizationName(team, locale)}</span>
                          </Link>
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-slate-500">{c.regions[team.region]}</td>
                        <td className="stat-num py-2.5 pr-3 text-right font-mono text-xs font-bold text-slate-700">
                          {team.lastYearRank ? c.lastYearUnit(team.lastYearRank) : "—"}
                        </td>
                        <td className="stat-num py-2.5 pr-3 text-right font-mono font-extrabold text-[#0c1117]">
                          {formatMillisToMark(stat.top7AvgMs, activeMetric)}
                        </td>
                        <td className="stat-num py-2.5 pr-3 text-right font-mono text-xs text-slate-500">
                          {formatDeltaSeconds(deltaMs, locale)}
                        </td>
                        <td className="stat-num py-2.5 pr-3 text-right font-mono text-xs text-slate-600">
                          {formatMillisToMark(stat.top1Ms, activeMetric)} / {formatMillisToMark(stat.top7thMs, activeMetric)}
                        </td>
                        <td className="stat-num whitespace-nowrap py-2.5 text-right font-mono text-xs font-semibold text-[#0c1117]">
                          {team.sub28Count} <span className="text-slate-400">({team.sub29Count})</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </HorizontalScrollRegion>
          </div>
        </div>
      ) : (
        /* Tab 1: 37-Team Official Rosters */
        <div className="mt-5 space-y-5">
          <div className="pill-rail">
            {filteredRegionTeams.map((team) => {
              const active = selectedTeam?.slug === team.slug;
              const accent = getTasukiTheme(team.nameJa, "corporate_team").primary;
              return (
                <button
                  key={team.slug}
                  type="button"
                  onClick={() => {
                    setSelectedTeamSlug(team.slug);
                    setQuery("");
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? "bg-[#0c1117] text-white shadow-xs"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-[#0c1117]"
                  }`}
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: active ? "#ffffff" : accent }} />
                  <span>{localizeOrganizationName(team, locale)}</span>
                </button>
              );
            })}
          </div>

          {selectedTeam ? (
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
              <div
                className="tasuki-ribbon h-1.5 w-full"
                style={
                  {
                    "--tasuki-primary": selectedTheme?.primary ?? "#0c1117",
                    "--tasuki-secondary": selectedTheme?.secondary ?? "#475569",
                  } as React.CSSProperties
                }
              />
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5">
                <div className="flex items-center gap-2.5">
                  <Link href={`/${locale}/organizations/${selectedTeam.slug}`} className="text-base font-extrabold text-[#0c1117] hover:underline">
                    {localizeOrganizationName(selectedTeam, locale)}
                  </Link>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                    {c.regions[selectedTeam.region]}
                  </span>
                  <span className="text-xs font-bold tabular-nums text-slate-400">{c.runnersUnit(selectedTeam.runners.length)}</span>
                </div>
                <div className="flex w-full items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 sm:w-60">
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

              <HorizontalScrollRegion locale={locale} hintClassName="px-4 pt-2">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="sticky-table-col whitespace-nowrap bg-slate-50 py-2.5 pl-4 pr-3">{c.colAthlete}</th>
                      <th className="whitespace-nowrap py-2.5 pr-3">{c.colTenure}</th>
                      <th className="whitespace-nowrap py-2.5 pr-3">{c.colUniversity}</th>
                      <th className="whitespace-nowrap py-2.5 pr-3">{c.colHighSchool}</th>
                      <th className="whitespace-nowrap py-2.5 pr-3 text-right">{c.col10000}</th>
                      <th className="whitespace-nowrap py-2.5 pr-3 text-right">{c.col5000}</th>
                      <th className="whitespace-nowrap py-2.5 pr-4 text-right">{c.colHalf}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRunners.map((r) => (
                      <tr key={r.personId} className="group transition hover:bg-slate-50/70">
                        <td className="sticky-table-col whitespace-nowrap bg-white py-2.5 pl-4 pr-3 transition group-hover:bg-slate-50">
                          <Link href={`/${locale}/players/${r.slug}`} className="font-bold text-[#0c1117] hover:underline">
                            {localizeRunnerName(r, locale)}
                          </Link>
                          {r.isCaptain ? (
                            <span className="ml-1.5 rounded bg-[#0c1117] px-1.5 py-0.5 text-[10px] font-bold text-white">
                              {c.captain}
                            </span>
                          ) : null}
                          {r.isRookie ? (
                            <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                              {c.rookie}
                            </span>
                          ) : null}
                        </td>
                        <td
                          className="whitespace-nowrap py-2.5 pr-3 text-xs font-medium text-slate-600"
                          title={
                            r.teamJoinedYear
                              ? formatCorporateJoinYearTooltip(r.teamJoinedYear, locale)
                              : undefined
                          }
                        >
                          {r.teamTenureYear ? (
                            formatCorporateTenureLabel(r.teamTenureYear, locale)
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-slate-700">
                          {r.university ? (
                            <Link href={`/${locale}/organizations/${r.university.slug}`} className="hover:text-[#0c1117] hover:underline">
                              {localizeOrganizationName(r.university, locale)}
                            </Link>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-slate-500">
                          {r.highSchool ? (
                            <Link href={`/${locale}/organizations/${r.highSchool.slug}`} className="hover:text-[#0c1117] hover:underline">
                              {localizeOrganizationName(r.highSchool, locale)}
                            </Link>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="stat-num py-2.5 pr-3 text-right font-mono text-xs font-semibold text-[#0c1117]">
                          {r.pb10000 ?? <span className="text-slate-300">—</span>}
                        </td>
                        <td className="stat-num py-2.5 pr-3 text-right font-mono text-xs text-slate-600">
                          {r.pb5000 ?? <span className="text-slate-300">—</span>}
                        </td>
                        <td className="stat-num whitespace-nowrap py-2.5 pr-4 text-right font-mono text-xs text-slate-600">
                          {r.pbHalf ?? <span className="text-slate-300">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </HorizontalScrollRegion>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
