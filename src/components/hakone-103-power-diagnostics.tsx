"use client";

import { localizeOrganizationName, localizePersonName } from "@/lib/entity-localization";

import { useMemo, useState } from "react";
import Link from "@/components/app-link";
import { HorizontalScrollRegion } from "@/components/horizontal-scroll-region";
import { Sparkles } from "lucide-react";
import { RankBadge } from "@/components/rank-badge";
import type { Locale } from "@/lib/i18n";
import type { Hakone103TeamEntry } from "@/lib/seo-hubs";
import {
  buildHakone103Comparison,
  formatDeltaSeconds,
  formatMillisToMark,
  type DiagnosticMetric,
  type TeamObjectiveProfile,
  type TeamSeasonRecord,
} from "@/lib/hakone-103-diagnostics";
import { getTasukiTheme } from "@/lib/tasuki-colors";

type Props = {
  locale: Locale;
  teams: Hakone103TeamEntry[];
  seasonContext?: Record<string, Partial<TeamSeasonRecord>>;
};

type SortMode = "official" | DiagnosticMetric | "underclass";

const COPY: Record<
  Locale,
  {
    leader10k: string;
    leaderHalf: string;
    leaderSub29: string;
    leaderUnderclass: string;
    tableTitle: string;
    tableNote: string;
    sortOfficial: string;
    sortUnderclass: string;
    metricLabels: Record<DiagnosticMetric, string>;
    top10Avg: string;
    izumoLabel: string;
    allJapanLabel: string;
    lastHakoneLabel: string;
    qualifierLabel: string;
    colOrder: string;
    colTeam: string;
    colSeason: string;
    colAvg: string;
    colGap: string;
    colAceTenth: string;
    colSub29: string;
    colGrades: string;
    gradeSnapshotTitle: string;
    gradeSnapshotSub: (n: number) => string;
    gradeName: (g: number) => string;
    runnersUnit: (n: number) => string;
  }
> = {
  ja: {
    leader10k: "10000m 上位10人平均 1位",
    leaderHalf: "ハーフ 上位10人平均 1位",
    leaderSub29: "10000m 28分台以下 最多",
    leaderUnderclass: "1〜2年生（下級生）最多",
    tableTitle: "全21校 客観データ比較（今季実績・持ちタイム・学年構成）",
    tableNote: "※上位10人平均はエントリー選手のうち記録判明者の上位10名平均。持ちタイムは出場記録会の条件にも左右されるため、今季三大駅伝の実績とあわせてご覧ください。",
    sortOfficial: "公式順（前回・予選会）",
    sortUnderclass: "下級生（1〜2年）順",
    metricLabels: { m10000: "10000m", half: "ハーフ", m5000: "5000m" },
    top10Avg: "上位10人平均",
    izumoLabel: "出雲",
    allJapanLabel: "全日本",
    lastHakoneLabel: "前回",
    qualifierLabel: "予選",
    colOrder: "#",
    colTeam: "大学",
    colSeason: "今季実績（出雲 / 全日本 / 前回）",
    colAvg: "上位10人平均",
    colGap: "1位差",
    colAceTenth: "1位 / 10位",
    colSub29: "28分台以下",
    colGrades: "学年 (4/3/2/1)",
    gradeSnapshotTitle: "学年別 10000m 最速ランナー TOP3",
    gradeSnapshotSub: (n) => `第103回エントリー全${n}名を学年別に集計。`,
    gradeName: (g) => `${g}年生`,
    runnersUnit: (n) => `${n}名`,
  },
  zh: {
    leader10k: "10000m 前10人平均 第1",
    leaderHalf: "半马 前10人平均 第1",
    leaderSub29: "10000m 29分以内 最多",
    leaderUnderclass: "大1–大2 低年级 最多",
    tableTitle: "全21校 客观数据对比（本季战绩・前10人平均 PB・年级结构）",
    tableNote: "※ 前10人平均按报名选手中有记录者的最快10人计算。PB 受参加刷成绩纪录会频率影响，建议结合本季出云・全日本・上届箱根实战名次一并参考。",
    sortOfficial: "官方序（种子/预选）",
    sortUnderclass: "按低年级人数",
    metricLabels: { m10000: "10000m", half: "半马", m5000: "5000m" },
    top10Avg: "前10人平均",
    izumoLabel: "出云",
    allJapanLabel: "全日本",
    lastHakoneLabel: "上届",
    qualifierLabel: "预选",
    colOrder: "#",
    colTeam: "大学",
    colSeason: "本季战绩（出云 / 全日本 / 上届）",
    colAvg: "前10人平均",
    colGap: "距第1差",
    colAceTenth: "第1 / 第10",
    colSub29: "29分以内",
    colGrades: "年级 (4/3/2/1)",
    gradeSnapshotTitle: "各年级 10000m 最快选手 TOP 3",
    gradeSnapshotSub: (n) => `按大学 4 / 3 / 2 / 1 年级统计第 103 届全部 ${n} 名选手。`,
    gradeName: (g) => `大${g}`,
    runnersUnit: (n) => `${n}人`,
  },
  "zh-Hant": {
    leader10k: "10000m 前10人平均 第1",
    leaderHalf: "半馬 前10人平均 第1",
    leaderSub29: "10000m 29分以內 最多",
    leaderUnderclass: "大1–大2 低年級 最多",
    tableTitle: "全21校 客觀資料對比（本季戰績・前10人平均 PB・年級結構）",
    tableNote: "※ 前10人平均依報名選手中有紀錄者最快10人計算。PB 受紀錄會出賽頻率影響，建議搭配本季出雲・全日本・上屆箱根實戰名次參考。",
    sortOfficial: "官方序（種子/預選）",
    sortUnderclass: "依低年級人數",
    metricLabels: { m10000: "10000m", half: "半馬", m5000: "5000m" },
    top10Avg: "前10人平均",
    izumoLabel: "出雲",
    allJapanLabel: "全日本",
    lastHakoneLabel: "上屆",
    qualifierLabel: "預選",
    colOrder: "#",
    colTeam: "大學",
    colSeason: "本季戰績（出雲 / 全日本 / 上屆）",
    colAvg: "前10人平均",
    colGap: "距第1差",
    colAceTenth: "第1 / 第10",
    colSub29: "29分以內",
    colGrades: "年級 (4/3/2/1)",
    gradeSnapshotTitle: "各年級 10000m 最快選手 TOP 3",
    gradeSnapshotSub: (n) => `依大學 4 / 3 / 2 / 1 年級統計第 103 屆全部 ${n} 名選手。`,
    gradeName: (g) => `大${g}`,
    runnersUnit: (n) => `${n}人`,
  },
  ko: {
    leader10k: "10000m 상위 10명 평균 1위",
    leaderHalf: "하프 상위 10명 평균 1위",
    leaderSub29: "10000m 28분대 이하 최다",
    leaderUnderclass: "1~2학년 최다",
    tableTitle: "21개교 객관 데이터 비교 (시즌 성적 · 상위 10명 평균 · 학년 구성)",
    tableNote: "※ 상위 10명 평균은 기록 보유자 중 상위 10명 기준입니다. 기록회 출전 빈도에 따라 PB가 달라질 수 있으므로 시즌 역전 성적과 함께 확인하세요.",
    sortOfficial: "공식 순 (시드/예선)",
    sortUnderclass: "저학년(1~2학년) 순",
    metricLabels: { m10000: "10000m", half: "하프", m5000: "5000m" },
    top10Avg: "상위 10명 평균",
    izumoLabel: "이즈모",
    allJapanLabel: "전일본",
    lastHakoneLabel: "직전",
    qualifierLabel: "예선",
    colOrder: "#",
    colTeam: "대학",
    colSeason: "시즌 성적 (이즈모 / 전일본 / 직전)",
    colAvg: "상위 10명 평균",
    colGap: "1위 차",
    colAceTenth: "1위 / 10위",
    colSub29: "28분대 이하",
    colGrades: "학년 (4/3/2/1)",
    gradeSnapshotTitle: "학년별 10000m 최강 러너 TOP 3",
    gradeSnapshotSub: (n) => `제103회 엔트리 ${n}명을 학년별로 집계했습니다.`,
    gradeName: (g) => `${g}학년`,
    runnersUnit: (n) => `${n}명`,
  },
  en: {
    leader10k: "#1 Fastest 10000m Top-10 Avg",
    leaderHalf: "#1 Fastest Half Top-10 Avg",
    leaderSub29: "Most Sub-29:00 10000m Runners",
    leaderUnderclass: "Most Underclassmen (Yr 1–2)",
    tableTitle: "21-Team Objective Data Comparison (Season Results, Top-10 Avg PB & Class Split)",
    tableNote: "Top-10 averages use the 10 fastest runners with verified PBs on each roster. Because track PBs depend on time-trial frequency, compare alongside actual Izumo, All-Japan, and Hakone results.",
    sortOfficial: "Official Seed Order",
    sortUnderclass: "Underclassmen (Yr 1–2)",
    metricLabels: { m10000: "10000m", half: "Half", m5000: "5000m" },
    top10Avg: "Top-10 Avg",
    izumoLabel: "Izumo",
    allJapanLabel: "All-Japan",
    lastHakoneLabel: "Prev",
    qualifierLabel: "Qual",
    colOrder: "#",
    colTeam: "University",
    colSeason: "Season Results (Izumo / All-Japan / Prev)",
    colAvg: "Top-10 Avg",
    colGap: "Gap",
    colAceTenth: "#1 / #10",
    colSub29: "Sub-29",
    colGrades: "Class (4/3/2/1)",
    gradeSnapshotTitle: "Fastest 10000m Runners by Class Year (TOP 3)",
    gradeSnapshotSub: (n) => `Across all ${n} entered athletes for the 103rd Hakone Ekiden.`,
    gradeName: (g) => `Year ${g}`,
    runnersUnit: (n) => `${n}`,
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

function SeasonRankChip({ label, rank }: { label: string; rank: number | null }) {
  if (!rank) return <span className="text-slate-300">—</span>;
  if (rank === 1) {
    return (
      <span className="inline-flex rounded-full bg-amber-400/20 px-2 py-0.5 font-mono text-[11px] font-extrabold text-amber-900 ring-1 ring-amber-500/40">
        {label}1
      </span>
    );
  }
  return (
    <span className="font-mono text-xs font-semibold text-slate-700">
      {label}{rank}
    </span>
  );
}

function GradeStackedBar({ counts }: { counts: TeamObjectiveProfile["gradeCounts"] }) {
  const total = counts.g4 + counts.g3 + counts.g2 + counts.g1;
  if (total === 0) return <span className="text-xs text-slate-300">—</span>;
  const segs = [
    { key: "g4", val: counts.g4, cls: "bg-[#0c1117]" },
    { key: "g3", val: counts.g3, cls: "bg-slate-500" },
    { key: "g2", val: counts.g2, cls: "bg-sky-500" },
    { key: "g1", val: counts.g1, cls: "bg-emerald-500" },
  ];
  return (
    <div className="space-y-1">
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
        {segs.map((s) =>
          s.val > 0 ? <div key={s.key} className={s.cls} style={{ width: `${(s.val / total) * 100}%` }} /> : null,
        )}
      </div>
      <div className="stat-num font-mono text-[10px] text-slate-500">
        {counts.g4}/{counts.g3}/{counts.g2}/{counts.g1}
      </div>
    </div>
  );
}

export function Hakone103PowerDiagnostics({ locale, teams, seasonContext }: Props) {
  const t = COPY[locale];
  const [sortMode, setSortMode] = useState<SortMode>("official");

  const summary = useMemo(() => buildHakone103Comparison(teams, seasonContext), [teams, seasonContext]);

  const sortedTeams = useMemo(() => {
    const list = [...summary.teams];
    if (sortMode === "official") {
      return list.sort((a, b) => a.orderIndex - b.orderIndex);
    }
    if (sortMode === "underclass") {
      return list.sort((a, b) => b.underclassCount - a.underclassCount || b.gradeCounts.g1 - a.gradeCounts.g1);
    }
    return list.sort(
      (a, b) => (a.metrics[sortMode].top10AvgMs ?? Infinity) - (b.metrics[sortMode].top10AvgMs ?? Infinity),
    );
  }, [summary.teams, sortMode]);

  const activeMetric: DiagnosticMetric =
    sortMode === "official" || sortMode === "underclass" ? "m10000" : sortMode;

  const leaderAvgMs = useMemo(() => {
    const valid = summary.teams
      .map((x) => x.metrics[activeMetric].top10AvgMs)
      .filter((v): v is number => v !== null);
    return valid.length ? Math.min(...valid) : null;
  }, [summary.teams, activeMetric]);

  const leaderCards = [
    {
      label: t.leader10k,
      team: summary.leaders.fastest10k,
      value: summary.leaders.fastest10k ? formatMillisToMark(summary.leaders.fastest10k.metrics.m10000.top10AvgMs, "m10000") : "-",
    },
    {
      label: t.leaderHalf,
      team: summary.leaders.fastestHalf,
      value: summary.leaders.fastestHalf ? formatMillisToMark(summary.leaders.fastestHalf.metrics.half.top10AvgMs, "half") : "-",
    },
    {
      label: t.leaderSub29,
      team: summary.leaders.mostSub29,
      value: summary.leaders.mostSub29 ? t.runnersUnit(summary.leaders.mostSub29.sub29Count) : "-",
    },
    {
      label: t.leaderUnderclass,
      team: summary.leaders.mostUnderclass,
      value: summary.leaders.mostUnderclass ? t.runnersUnit(summary.leaders.mostUnderclass.underclassCount) : "-",
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Top 4 Objective Fact Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {leaderCards.map((card) => {
          const accent = card.team ? getTasukiTheme(card.team.nameJa, "university").primary : "#0c1117";
          return (
            <div
              key={card.label}
              className="relative overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/60 p-4"
            >
              <div className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: accent }} aria-hidden="true" />
              <div className="pl-2">
                <p className="text-[11px] font-bold text-slate-500">{card.label}</p>
                <p className="stat-num mt-1.5 font-mono text-xl font-extrabold text-[#0c1117]">{card.value}</p>
                {card.team ? (
                  card.team.slug === "kanto-student-union" || card.team.slug.startsWith("snapshot-") ? (
                    <span className="mt-1 block truncate text-xs font-bold text-slate-700">
                      {localizeOrganizationName(card.team, locale)}
                    </span>
                  ) : (
                    <Link
                      href={`/${locale}/organizations/${card.team.slug}`}
                      className="mt-1 block truncate text-xs font-bold text-slate-700 hover:text-[#0c1117] hover:underline"
                    >
                      {localizeOrganizationName(card.team, locale)}
                    </Link>
                  )
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* 2. Objective 21-Team Comparison Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-extrabold text-[#0c1117]">{t.tableTitle}</h3>
          <div className="flex flex-wrap gap-1.5">
            {(["official", "m10000", "half", "m5000", "underclass"] as const).map((mode) => (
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
                {mode === "official"
                  ? t.sortOfficial
                  : mode === "underclass"
                    ? t.sortUnderclass
                    : `${t.metricLabels[mode]} ${t.top10Avg}`}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-slate-500">{t.tableNote}</p>

        <HorizontalScrollRegion locale={locale} className="mt-4">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="whitespace-nowrap py-2.5 pr-3">{t.colOrder}</th>
                <th className="sticky-table-col whitespace-nowrap bg-white py-2.5 pr-3">{t.colTeam}</th>
                <th className="whitespace-nowrap py-2.5 pr-3">{t.colSeason}</th>
                <th className="whitespace-nowrap py-2.5 pr-3 text-right">
                  {t.metricLabels[activeMetric]} {t.colAvg}
                </th>
                <th className="whitespace-nowrap py-2.5 pr-3 text-right">{t.colGap}</th>
                <th className="whitespace-nowrap py-2.5 pr-3 text-right">{t.colAceTenth}</th>
                <th className="whitespace-nowrap py-2.5 pr-3 text-right">{t.colSub29}</th>
                <th className="w-28 whitespace-nowrap py-2.5">{t.colGrades}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedTeams.map((team, idx) => {
                const stat = team.metrics[activeMetric];
                const deltaMs =
                  stat.top10AvgMs !== null && leaderAvgMs !== null ? stat.top10AvgMs - leaderAvgMs : null;
                const accent = getTasukiTheme(team.nameJa, "university").primary;

                return (
                  <tr key={team.slug} className="group transition hover:bg-slate-50/70">
                    <td className="whitespace-nowrap py-2.5 pr-3">
                      {sortMode === "official" ? (
                        <span className="stat-num font-mono text-xs font-bold text-slate-400">{idx + 1}</span>
                      ) : (
                        <RankBadge rank={idx + 1} variant="circle" />
                      )}
                    </td>
                    <td className="sticky-table-col whitespace-nowrap bg-white py-2.5 pr-3 transition group-hover:bg-slate-50">
                      {team.slug === "kanto-student-union" || team.slug.startsWith("snapshot-") ? (
                        <span className="inline-flex items-center gap-2 font-bold text-[#0c1117]">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: accent }} />
                          <span>{localizeOrganizationName(team, locale)}</span>
                        </span>
                      ) : (
                        <Link
                          href={`/${locale}/organizations/${team.slug}`}
                          className="inline-flex items-center gap-2 font-bold text-[#0c1117] hover:underline"
                        >
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: accent }} />
                          <span>{localizeOrganizationName(team, locale)}</span>
                        </Link>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-1.5">
                        <SeasonRankChip label={t.izumoLabel} rank={team.seasonRecord.izumoRank} />
                        <span className="text-slate-300">/</span>
                        <SeasonRankChip label={t.allJapanLabel} rank={team.seasonRecord.allJapanRank} />
                        <span className="text-slate-300">/</span>
                        {team.seasonRecord.lastHakoneRank ? (
                          <SeasonRankChip label={t.lastHakoneLabel} rank={team.seasonRecord.lastHakoneRank} />
                        ) : (
                          <SeasonRankChip label={t.qualifierLabel} rank={team.seasonRecord.qualifierRank} />
                        )}
                      </div>
                    </td>
                    <td className="stat-num py-2.5 pr-3 text-right font-mono font-extrabold text-[#0c1117]">
                      {formatMillisToMark(stat.top10AvgMs, activeMetric)}
                    </td>
                    <td className="stat-num py-2.5 pr-3 text-right font-mono text-xs text-slate-500">
                      {formatDeltaSeconds(deltaMs, locale)}
                    </td>
                    <td className="stat-num py-2.5 pr-3 text-right font-mono text-xs text-slate-600">
                      {formatMillisToMark(stat.top1Ms, activeMetric)} / {formatMillisToMark(stat.top10thMs, activeMetric)}
                    </td>
                    <td className="stat-num py-2.5 pr-3 text-right font-mono text-xs font-semibold text-[#0c1117]">
                      {team.sub29Count}
                      {team.sub28Count > 0 ? (
                        <span className="ml-1 text-[10px] text-amber-700">({team.sub28Count})</span>
                      ) : null}
                    </td>
                    <td className="py-2.5">
                      <GradeStackedBar counts={team.gradeCounts} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </HorizontalScrollRegion>
      </div>

      {/* 3. Grade-by-Grade Fastest 10000m Snapshot */}
      <div className="space-y-3">
        <div>
          <h3 className="flex items-center gap-2 text-base font-extrabold text-[#0c1117]">
            <Sparkles className="h-4 w-4 text-slate-600" aria-hidden="true" />
            {t.gradeSnapshotTitle}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {t.gradeSnapshotSub(teams.reduce((sum, team) => sum + team.runners.length, 0))}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {summary.gradeGroups.map((group) => (
            <div key={group.grade} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="text-sm font-extrabold text-[#0c1117]">{t.gradeName(group.grade)}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold tabular-nums text-slate-600">
                  {t.runnersUnit(group.runnerCount)}
                </span>
              </div>
              <ol className="mt-3 space-y-2.5">
                {group.top10000.map((runner, idx) => {
                  const accent = getTasukiTheme(runner.teamNameJa, "university").primary;
                  return (
                    <li key={runner.personSlug} className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <RankBadge rank={idx + 1} variant="circle" />
                        <div className="min-w-0">
                          <Link
                            href={`/${locale}/players/${runner.personSlug}`}
                            className="block truncate font-bold text-[#0c1117] hover:underline"
                          >
                            {localizeRunnerName(runner, locale)}
                          </Link>
                          <div className="flex items-center gap-1 text-[11px] text-slate-500">
                            <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: accent }} />
                            <span className="truncate">
                              {localizeOrganizationName(
                                {
                                  nameJa: runner.teamNameJa,
                                  nameZh: runner.teamNameZh,
                                  nameEn: runner.teamNameEn,
                                },
                                locale,
                              )}
                            </span>
                          </div>
                        </div>
                      </div>
                      <span className="stat-num shrink-0 font-mono font-bold text-[#0c1117]">{runner.pb10000}</span>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
