"use client";

import { localizeOrganizationName, localizePersonName } from "@/lib/entity-localization";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "@/components/app-link";
import { Activity, ChevronDown, ChevronUp, ClipboardList, GraduationCap, Search, Users } from "lucide-react";
import { EkidenLegLineupPanel } from "@/components/ekiden-leg-lineup-panel";
import { Hakone103PowerDiagnostics } from "@/components/hakone-103-power-diagnostics";
import { HorizontalScrollRegion } from "@/components/horizontal-scroll-region";
import { getDictionary, type Locale } from "@/lib/i18n";
import type { EkidenLegLineupData } from "@/lib/hub-live-status";
import { localizeJapanPrefecture } from "@/lib/japan-prefectures";
import type { Hakone103HighSchoolPipeline, Hakone103TeamEntry } from "@/lib/seo-hubs";
import type { TeamSeasonRecord } from "@/lib/hakone-103-diagnostics";
import { matchesMultilingualQueryClient } from "@/lib/multilingual-search-client";
import { getTasukiTheme } from "@/lib/tasuki-colors";

type Props = {
  locale: Locale;
  totalRunners: number;
  totalTeams: number;
  totalHighSchools: number;
  teams: Hakone103TeamEntry[];
  highSchoolPipelines: Hakone103HighSchoolPipeline[];
  seasonContext?: Record<string, Partial<TeamSeasonRecord>>;
  legLineup?: EkidenLegLineupData;
  hasLiveResults?: boolean;
};

const COPY: Record<
  Locale,
  {
    badge: string;
    title: string;
    subtitle: (teams: number, runners: number, schools: number) => string;
    tabLineup: string;
    tabPipeline: string;
    tabRoster: string;
    tabDiagnostics: string;
    pipelineTitle: string;
    pipelineNote: string;
    runnersUnit: (n: number) => string;
    gradeLabel: (g: number) => string;
    searchPlaceholder: string;
    colAthlete: string;
    colGrade: string;
    colHighSchool: string;
    col10000: string;
    col5000: string;
    colHalf: string;
    captain: string;
    showRunners: string;
    hideRunners: string;
  }
> = {
  ja: {
    badge: "第103回箱根駅伝 2027 · エントリー＆出身高校系譜",
    title: "第103回箱根駅伝 全21校エントリー＆出身高校ランキング",
    subtitle: (t, r, s) => `公式チームエントリー全${t}校・${r}名（出身高校${s}校）の高校→大学系譜を完全収録。`,
    tabLineup: "区間エントリー＆補欠",
    tabPipeline: "出身高校ランキング",
    tabRoster: "全21校エントリー一覧",
    tabDiagnostics: "21校データ比較",
    pipelineTitle: "箱根103回 出身高校別エントリー人数 TOP25",
    pipelineNote: "高校をクリックすると、どの大学にどの選手が進学したか一覧で確認できます。",
    runnersUnit: (n) => `${n}名`,
    gradeLabel: (g) => `${g}年`,
    searchPlaceholder: "選手名・高校名で絞り込み...",
    colAthlete: "選手",
    colGrade: "学年",
    colHighSchool: "出身高校",
    col10000: "10000m PB",
    col5000: "5000m PB",
    colHalf: "ハーフ PB",
    captain: "主将",
    showRunners: "内訳を見る",
    hideRunners: "閉じる",
  },
  zh: {
    badge: "第103届箱根驿传 2027 · 报名名单与高中输送",
    title: "第103届箱根驿传 全21校官方名单 ＆ 出身高中输送榜",
    subtitle: (t, r, s) => `收录官方团队报名 ${t} 校・${r} 名选手（来自 ${s} 所高中）的完整“高中 → 大学”系谱。`,
    tabLineup: "区间名单与替补",
    tabPipeline: "出身高中输送榜",
    tabRoster: "全21校报名名单",
    tabDiagnostics: "21校数据对比",
    pipelineTitle: "第103届箱根 出身高中输送人数前25",
    pipelineNote: "点击任意名门高中，即可展开查看本届所有入围箱根的毕业生及其所属大学。",
    runnersUnit: (n) => `${n}人`,
    gradeLabel: (g) => `大${g}`,
    searchPlaceholder: "按选手名或出身高中筛选...",
    colAthlete: "选手",
    colGrade: "年级",
    colHighSchool: "出身高中",
    col10000: "10000m PB",
    col5000: "5000m PB",
    colHalf: "半马 PB",
    captain: "主将",
    showRunners: "展开名单",
    hideRunners: "收起",
  },
  "zh-Hant": {
    badge: "第103屆箱根驛傳 2027 · 報名名單與高中輸送",
    title: "第103屆箱根驛傳 全21校官方名單 ＆ 出身高中輸送榜",
    subtitle: (t, r, s) => `收錄官方團隊報名 ${t} 校・${r} 名選手（來自 ${s} 所高中）的完整「高中 → 大學」系譜。`,
    tabLineup: "區間名單與候補",
    tabPipeline: "出身高中輸送榜",
    tabRoster: "全21校報名名單",
    tabDiagnostics: "21校資料對比",
    pipelineTitle: "第103屆箱根 出身高中輸送人數前25",
    pipelineNote: "點擊任意名門高中，即可展開查看本屆所有入圍箱根的畢業生與所屬大學。",
    runnersUnit: (n) => `${n}人`,
    gradeLabel: (g) => `大${g}`,
    searchPlaceholder: "依選手名或出身高中篩選...",
    colAthlete: "選手",
    colGrade: "年級",
    colHighSchool: "出身高中",
    col10000: "10000m PB",
    col5000: "5000m PB",
    colHalf: "半馬 PB",
    captain: "主將",
    showRunners: "展開名單",
    hideRunners: "收起",
  },
  ko: {
    badge: "제103회 하코네 역전 2027 · 엔트리 & 출신 고교 계보",
    title: "제103회 하코네 역전 21개교 공식 엔트리 & 출신 고교 랭킹",
    subtitle: (t, r, s) => `공식 엔트리 ${t}개 팀 ${r}명(${s}개 출신 고교)의 고교→대학 계보를 한눈에 확인하세요.`,
    tabLineup: "구간 엔트리・후보",
    tabPipeline: "출신 고교 랭킹",
    tabRoster: "21개교 엔트리",
    tabDiagnostics: "21개교 데이터 비교",
    pipelineTitle: "제103회 하코네 출신 고교별 배출 인원 TOP 25",
    pipelineNote: "고교를 클릭하면 해당 고교 출신 엔트리 선수와 진학 대학을 바로 확인할 수 있습니다.",
    runnersUnit: (n) => `${n}명`,
    gradeLabel: (g) => `${g}학년`,
    searchPlaceholder: "선수명 또는 고교명 검색...",
    colAthlete: "선수",
    colGrade: "학년",
    colHighSchool: "출신 고교",
    col10000: "10000m PB",
    col5000: "5000m PB",
    colHalf: "하프 PB",
    captain: "주장",
    showRunners: "선수 보기",
    hideRunners: "접기",
  },
  en: {
    badge: "103RD HAKONE EKIDEN 2027 · ENTRY & PIPELINE",
    title: "103rd Hakone Ekiden: 21-Team Official Roster & High School Pipeline",
    subtitle: (t, r, s) => `Full High School → University genealogy across ${t} teams, ${r} entered runners, and ${s} feeder high schools.`,
    tabLineup: "Leg Lineups & Reserves",
    tabPipeline: "High School Pipeline",
    tabRoster: "21-Team Rosters",
    tabDiagnostics: "21-Team Data",
    pipelineTitle: "Top 25 Feeder High Schools — 103rd Hakone Ekiden",
    pipelineNote: "Click any high school to expand all entered alumni and their destination universities.",
    runnersUnit: (n) => `${n}`,
    gradeLabel: (g) => `Yr ${g}`,
    searchPlaceholder: "Filter by runner or high school...",
    colAthlete: "Runner",
    colGrade: "Year",
    colHighSchool: "High School",
    col10000: "10000m PB",
    col5000: "5000m PB",
    colHalf: "Half PB",
    captain: "CPT",
    showRunners: "Runners",
    hideRunners: "Hide",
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

export function Hakone103RosterSection({
  locale,
  totalRunners,
  totalTeams,
  totalHighSchools,
  teams,
  highSchoolPipelines,
  seasonContext,
  legLineup,
  hasLiveResults = false,
}: Props) {
  const c = COPY[locale];
  const hasLineup = Boolean(legLineup?.hasData);
  const sectionRef = useRef<HTMLElement | null>(null);
  const [activeTab, setActiveTab] = useState<"lineup" | "roster" | "pipeline" | "diagnostics">(
    hasLiveResults ? "pipeline" : hasLineup ? "lineup" : "roster",
  );
  const [selectedTeamSlug, setSelectedTeamSlug] = useState<string>(teams[0]?.slug ?? "");
  const [deepLinkTeamSlug, setDeepLinkTeamSlug] = useState<string | undefined>(undefined);
  const [deepLinkLeg, setDeepLinkLeg] = useState<number | "reserves" | "all" | undefined>(undefined);
  const [deepLinkOnlyChanges, setDeepLinkOnlyChanges] = useState<boolean>(false);
  const [expandedHsSlug, setExpandedHsSlug] = useState<string | null>(highSchoolPipelines[0]?.slug ?? null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab");
      const team = params.get("team");
      const school = params.get("school");
      const legParam = params.get("leg");
      const onlyChangesParam = params.get("onlyChanges");
      const wantOnlyChanges = onlyChangesParam === "1" || onlyChangesParam === "true";
      if (!tab && !team && !school && !legParam && !wantOnlyChanges) return;

      let matched = false;

      if (tab === "pipeline") {
        setActiveTab("pipeline");
        matched = true;
      } else if (tab === "diagnostics") {
        setActiveTab("diagnostics");
        matched = true;
      } else if (tab === "roster") {
        setActiveTab("roster");
        matched = true;
      } else if (tab === "lineup" && hasLineup) {
        setActiveTab("lineup");
        matched = true;
      }

      if (school && highSchoolPipelines.some((h) => h.slug === school)) {
        setExpandedHsSlug(school);
        if (!tab) setActiveTab("pipeline");
        matched = true;
      }

      if (team && teams.some((t) => t.slug === team)) {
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
        if (Number.isInteger(n) && n >= 1 && n <= 10) {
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
  }, [hasLineup, hasLiveResults, highSchoolPipelines, teams]);

  const maxPipelineCount = highSchoolPipelines[0]?.runnerCount ?? 1;

  const selectedTeam = useMemo(
    () => teams.find((t) => t.slug === selectedTeamSlug) ?? teams[0] ?? null,
    [teams, selectedTeamSlug],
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
          r.slug,
          r.highSchool?.nameJa,
          r.highSchool?.nameZh,
          r.highSchool?.nameEn,
          r.realUniversity?.nameJa,
          r.realUniversity?.nameZh,
          r.realUniversity?.nameEn,
        ],
        q,
      ),
    );
  }, [selectedTeam, query]);

  if (teams.length === 0) return null;

  const selectedTheme = selectedTeam ? getTasukiTheme(selectedTeam.nameJa, selectedTeam.type) : null;

  return (
    <section ref={sectionRef} id="hakone-103-roster" className="scroll-mt-20 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-8">
      <div className="flex flex-col gap-4 border-b border-slate-100 pb-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">{c.badge}</p>
          <h2 className="mt-1.5 text-xl font-extrabold tracking-tight text-[#0c1117] sm:text-2xl">{c.title}</h2>
          <p className="mt-1.5 text-sm text-slate-600">{c.subtitle(totalTeams, totalRunners, totalHighSchools)}</p>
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
                  : "1-10"}
              </span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setActiveTab("roster")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
              activeTab === "roster"
                ? "bg-[#0c1117] text-white shadow-xs"
                : "text-slate-700 hover:bg-white/80 hover:text-[#0c1117]"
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
                activeTab === "pipeline"
                  ? "bg-emerald-400 text-[#0c1117]"
                  : "bg-emerald-600 text-white"
              }`}
            >
              {getDictionary(locale).common.topCount.replace("{count}", "25")}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("diagnostics")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
              activeTab === "diagnostics"
                ? "bg-[#0c1117] text-white shadow-xs"
                : "border border-amber-200 bg-amber-50/90 text-amber-900 hover:border-amber-300 hover:bg-amber-100/80"
            }`}
          >
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{c.tabDiagnostics}</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${
                activeTab === "diagnostics"
                  ? "bg-amber-400 text-[#0c1117]"
                  : "bg-amber-600 text-white"
              }`}
            >
              {locale === "ja" ? "データ" : locale === "zh" ? "数据" : locale === "zh-Hant" ? "資料" : locale === "ko" ? "데이터" : "DATA"}
            </span>
          </button>
        </div>
      </div>

      {activeTab === "lineup" && legLineup?.hasData ? (
        <div className="mt-6">
          <EkidenLegLineupPanel
            key={`${deepLinkTeamSlug ?? ""}-${deepLinkLeg ?? ""}-${deepLinkOnlyChanges ? "1" : "0"}`}
            locale={locale}
            variant="hakone"
            lineup={legLineup}
            initialTeamSlug={deepLinkTeamSlug}
            initialLeg={deepLinkLeg}
            initialOnlyChanges={deepLinkOnlyChanges}
          />
        </div>
      ) : activeTab === "diagnostics" ? (
        <div className="mt-6">
          <Hakone103PowerDiagnostics locale={locale} teams={teams} seasonContext={seasonContext} />
        </div>
      ) : activeTab === "pipeline" ? (
        <div className="mt-6 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-bold text-[#0c1117]">{c.pipelineTitle}</h3>
            <p className="text-xs text-slate-500">{c.pipelineNote}</p>
          </div>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80">
            {highSchoolPipelines.map((hs, idx) => {
              const isOpen = expandedHsSlug === hs.slug;
              const hsTheme = getTasukiTheme(hs.nameJa, "high_school");
              const pct = Math.max(10, Math.round((hs.runnerCount / maxPipelineCount) * 100));

              return (
                <div key={hs.slug} className="bg-white first:rounded-t-xl last:rounded-b-xl">
                  <div className="flex flex-col gap-3 px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
                    <div className="flex min-w-0 items-center gap-3 lg:w-[36%] lg:shrink-0">
                      <span
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold tabular-nums ${
                          idx === 0
                            ? "bg-[#0c1117] text-white"
                            : idx < 3
                              ? "bg-slate-200 text-[#0c1117]"
                              : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {idx + 1}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/${locale}/organizations/${hs.slug}`}
                            className="truncate font-bold text-[#0c1117] hover:underline"
                          >
                            {localizeOrganizationName(hs, locale)}
                          </Link>
                          {hs.prefecture ? (
                            <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500">
                              {localizeJapanPrefecture(hs.prefecture, locale)}
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-1.5 flex items-center gap-2.5">
                          <div className="h-2 min-w-0 flex-1 max-w-[180px] overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{ width: `${pct}%`, backgroundColor: hsTheme.primary }}
                            />
                          </div>
                          <span className="shrink-0 whitespace-nowrap font-mono text-xs font-extrabold tabular-nums text-[#0c1117]">
                            {c.runnersUnit(hs.runnerCount)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 lg:justify-end">
                      {hs.destinations.slice(0, 4).map((d) => {
                        const tTheme = getTasukiTheme(d.teamNameJa, "university");
                        return (
                          <span
                            key={d.teamSlug}
                            className="inline-flex max-w-full items-center gap-1 truncate rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                          >
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: tTheme.primary }}
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {localizeOrganizationName({ nameJa: d.teamNameJa, nameKana: d.teamNameKana, nameRoman: d.teamNameRoman, nameZh: d.teamNameZh, nameEn: d.teamNameEn }, locale)}
                              {d.count > 1 ? ` ×${d.count}` : ""}
                            </span>
                          </span>
                        );
                      })}
                      {hs.destinations.length > 4 ? (
                        <span className="shrink-0 text-[11px] font-medium text-slate-400">
                          +{hs.destinations.length - 4}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setExpandedHsSlug(isOpen ? null : hs.slug)}
                        className="ml-1 inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-[#0c1117] hover:text-[#0c1117]"
                      >
                        {isOpen ? c.hideRunners : c.showRunners}
                        {isOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>
                    </div>
                  </div>

                  {isOpen ? (
                    <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3">
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {hs.runners.map((r) => {
                          const uTheme = getTasukiTheme(r.teamNameJa, "university");
                          return (
                            <Link
                              key={`${hs.slug}-${r.personSlug}`}
                              href={`/${locale}/players/${r.personSlug}`}
                              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-xs transition hover:border-[#0c1117]"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 font-bold text-[#0c1117]">
                                  <span
                                    className="h-2 w-2 shrink-0 rounded-full"
                                    style={{ backgroundColor: uTheme.primary }}
                                  />
                                  <span className="truncate">{localizeRunnerName(r, locale)}</span>
                                  {r.grade ? (
                                    <span className="shrink-0 font-normal text-slate-400">{c.gradeLabel(r.grade)}</span>
                                  ) : null}
                                </div>
                                <div className="mt-0.5 truncate text-[11px] text-slate-500">
                                  {localizeOrganizationName({ nameJa: r.teamNameJa, nameKana: r.teamNameKana, nameRoman: r.teamNameRoman, nameZh: r.teamNameZh, nameEn: r.teamNameEn }, locale)}
                                </div>
                              </div>
                              {r.pb10000 ? (
                                <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-slate-600">
                                  {r.pb10000}
                                </span>
                              ) : null}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          {/* 21-Team Selector Pills */}
          <div className="pill-rail">
            {teams.map((team) => {
              const active = team.slug === selectedTeam?.slug;
              const tTheme = getTasukiTheme(team.nameJa, team.type);
              return (
                <button
                  key={team.slug}
                  type="button"
                  onClick={() => {
                    setSelectedTeamSlug(team.slug);
                    setQuery("");
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[#0c1117] text-white shadow-xs"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-[#0c1117] hover:text-[#0c1117]"
                  }`}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: active ? "#ffffff" : tTheme.primary }}
                    aria-hidden="true"
                  />
                  <span>{localizeOrganizationName(team, locale)}</span>
                </button>
              );
            })}
          </div>

          {selectedTeam ? (
            <div className="overflow-hidden rounded-xl border border-slate-200/90">
              <div
                className="flex flex-col justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-4 py-3.5 sm:flex-row sm:items-center"
                style={{ borderLeft: `6px solid ${selectedTheme?.primary ?? "#0c1117"}` }}
              >
                <div className="flex items-center gap-2.5">
                  {selectedTeam.hasOrgPage === false ? (
                    <span className="text-base font-extrabold text-[#0c1117]">
                      {localizeOrganizationName(selectedTeam, locale)}
                    </span>
                  ) : (
                    <Link
                      href={`/${locale}/organizations/${selectedTeam.slug}`}
                      className="text-base font-extrabold text-[#0c1117] hover:underline"
                    >
                      {localizeOrganizationName(selectedTeam, locale)}
                    </Link>
                  )}
                  <span className="rounded-full bg-[#0c1117] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-white">
                    {c.runnersUnit(selectedTeam.runners.length)}
                  </span>
                </div>

                <div className="flex w-full items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 sm:w-60">
                  <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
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
                <table className="w-full min-w-[600px] text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-white text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="sticky-table-col whitespace-nowrap bg-white py-2.5 pl-4 pr-3">{c.colAthlete}</th>
                      <th className="whitespace-nowrap py-2.5 pr-3">{c.colGrade}</th>
                      <th className="whitespace-nowrap py-2.5 pr-3">{c.colHighSchool}</th>
                      <th className="whitespace-nowrap py-2.5 pr-3 text-right">{c.col10000}</th>
                      <th className="whitespace-nowrap py-2.5 pr-3 text-right">{c.col5000}</th>
                      <th className="whitespace-nowrap py-2.5 pr-4 text-right">{c.colHalf}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredRunners.map((r) => (
                      <tr key={r.personId} className="group transition hover:bg-slate-50/70">
                        <td className="sticky-table-col whitespace-nowrap bg-white py-2.5 pl-4 pr-3 transition group-hover:bg-slate-50">
                          <div className="flex items-center gap-1.5">
                            <Link
                              href={`/${locale}/players/${r.slug}`}
                              className="font-semibold text-[#0c1117] hover:underline"
                            >
                              {localizeRunnerName(r, locale)}
                            </Link>
                            {r.isCaptain ? (
                              <span className="rounded bg-[#0c1117] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                {c.captain}
                              </span>
                            ) : null}
                            {r.realUniversity ? (
                              <span className="text-xs text-slate-500">
                                ({localizeOrganizationName(r.realUniversity, locale)})
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3 text-xs font-medium text-slate-600">
                          {r.grade ? c.gradeLabel(r.grade) : "—"}
                        </td>
                        <td className="py-2.5 pr-3 text-xs">
                          {r.highSchool ? (
                            <Link
                              href={`/${locale}/organizations/${r.highSchool.slug}`}
                              className="text-slate-700 hover:text-[#0c1117] hover:underline"
                            >
                              {localizeOrganizationName(r.highSchool, locale)}
                            </Link>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3 text-right font-mono text-xs font-semibold tabular-nums text-[#0c1117]">
                          {r.pb10000 ?? <span className="text-slate-300">—</span>}
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3 text-right font-mono text-xs tabular-nums text-slate-600">
                          {r.pb5000 ?? <span className="text-slate-300">—</span>}
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-4 text-right font-mono text-xs tabular-nums text-slate-600">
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
