"use client";

import { useMemo, useState } from "react";
import Link from "@/components/app-link";
import { Award, ChevronDown, ExternalLink, Medal, TrendingUp } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { RankBadge } from "@/components/rank-badge";
import type { Locale } from "@/lib/i18n";
import type { AnalyticsLegResult, EkidenTrendChartData } from "@/lib/organization-analytics";

export type EkidenHistoryRow = {
  id: string;
  competitionEditionId: string;
  editionSlug: string;
  competitionName: string;
  squadLabel: string;
  editionLabel: string;
  finalRank: number | null;
  rankLabel: string;
  finalMark: string;
};

type OrganizationEkidenHistoryPanelProps = {
  locale: Locale;
  title: string;
  emptyText: string;
  headers: {
    competition: string;
    edition: string;
    finalRank: string;
    finalMark: string;
  };
  rows: EkidenHistoryRow[];
  legsByEditionId: Record<string, AnalyticsLegResult[]>;
  trendData: EkidenTrendChartData | null;
};

type EkidenPanelCopy = {
  trendTitle: string;
  trendSubtitle: string;
  expandHint: string;
  seedLineLabel: string;
  absentYearLabel: string;
  rankLabel: (rank: number) => string;
  legHeader: string;
  runnerHeader: string;
  legRankHeader: string;
  legMarkHeader: string;
  passRankHeader: string;
  legLabel: (leg: number) => string;
  gradeLabel: (grade: number) => string;
  legWinnerTag: string;
  legRecordTag: string;
  viewCompetition: string;
};

function getEkidenPanelCopy(locale: Locale): EkidenPanelCopy {
  switch (locale) {
    case "zh":
      return {
        trendTitle: "主要驿传顺位推移",
        trendSubtitle: "第 1 名在最上方 · 虚线表示缺席或无记录年份",
        expandHint: "点击有区间记录的届次可原地展开出走阵容",
        seedLineLabel: "第10名 种子线",
        absentYearLabel: "缺席 / 无记录",
        rankLabel: (rank) => `第${rank}名`,
        legHeader: "区间",
        runnerHeader: "出赛选手",
        legRankHeader: "区间顺位",
        legMarkHeader: "区间用时",
        passRankHeader: "通过顺位",
        legLabel: (leg) => `${leg}区`,
        gradeLabel: (grade) => `${grade}年`,
        legWinnerTag: "区间赏",
        legRecordTag: "区间新",
        viewCompetition: "查看完整赛事页",
      };
    case "zh-Hant":
      return {
        trendTitle: "主要驛傳順位推移",
        trendSubtitle: "第 1 名在最上方 · 虛線表示缺席或無紀錄年份",
        expandHint: "點擊有區間紀錄的屆次可原地展開出走陣容",
        seedLineLabel: "第10名 種子線",
        absentYearLabel: "缺席 / 無紀錄",
        rankLabel: (rank) => `第${rank}名`,
        legHeader: "區間",
        runnerHeader: "出賽選手",
        legRankHeader: "區間順位",
        legMarkHeader: "區間用時",
        passRankHeader: "通過順位",
        legLabel: (leg) => `${leg}區`,
        gradeLabel: (grade) => `${grade}年`,
        legWinnerTag: "區間賞",
        legRecordTag: "區間新",
        viewCompetition: "查看完整賽事頁",
      };
    case "en":
      return {
        trendTitle: "Recorded Ekiden Rank Trend",
        trendSubtitle: "1st place at top · dashed lines indicate absent or unrecorded years",
        expandHint: "Click any edition row with leg data to inspect the lineup",
        seedLineLabel: "Top 10 Seed Line",
        absentYearLabel: "Absent / No record",
        rankLabel: (rank) => `#${rank}`,
        legHeader: "Leg",
        runnerHeader: "Runner",
        legRankHeader: "Leg Rank",
        legMarkHeader: "Split",
        passRankHeader: "Team Pos",
        legLabel: (leg) => `Leg ${leg}`,
        gradeLabel: (grade) => `Y${grade}`,
        legWinnerTag: "Stage Win",
        legRecordTag: "Record",
        viewCompetition: "Full race page",
      };
    case "ko":
      return {
        trendTitle: "주요 역전 순위 추이",
        trendSubtitle: "1위가 최상단 · 점선은 불참 또는 기록 없는 구간",
        expandHint: "구간 기록이 있는 대회를 클릭하면 출전 라인업을 바로 볼 수 있습니다",
        seedLineLabel: "10위 시드권",
        absentYearLabel: "불참 / 기록 없음",
        rankLabel: (rank) => `${rank}위`,
        legHeader: "구간",
        runnerHeader: "출전 선수",
        legRankHeader: "구간 순위",
        legMarkHeader: "구간 기록",
        passRankHeader: "통과 순위",
        legLabel: (leg) => `${leg}구간`,
        gradeLabel: (grade) => `${grade}년`,
        legWinnerTag: "구간상",
        legRecordTag: "구간 신기록",
        viewCompetition: "대회 상세 보기",
      };
    case "ja":
    default:
      return {
        trendTitle: "主要駅伝 総合順位の推移",
        trendSubtitle: "1位が最上部・点線は欠場または未収録の年を示します",
        expandHint: "区間記録がある大会はクリックで出走オーダーを展開できます",
        seedLineLabel: "10位 シード権ライン",
        absentYearLabel: "欠場・記録なし",
        rankLabel: (rank) => `${rank}位`,
        legHeader: "区間",
        runnerHeader: "出走選手",
        legRankHeader: "区間順位",
        legMarkHeader: "区間タイム",
        passRankHeader: "通過順位",
        legLabel: (leg) => `${leg}区`,
        gradeLabel: (grade) => `${grade}年`,
        legWinnerTag: "区間賞",
        legRecordTag: "区間新",
        viewCompetition: "大会詳細を見る",
      };
  }
}

export function OrganizationEkidenHistoryPanel({
  locale,
  title,
  emptyText,
  headers,
  rows,
  legsByEditionId,
  trendData,
}: OrganizationEkidenHistoryPanelProps) {
  const copy = getEkidenPanelCopy(locale);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(() =>
    trendData ? trendData.series.map((s) => s.slug) : [],
  );

  const activeSeries = useMemo(() => {
    if (!trendData) return [];
    const set = new Set(selectedSlugs);
    const filtered = trendData.series.filter((s) => set.has(s.slug));
    return filtered.length > 0 ? filtered : trendData.series.slice(0, 1);
  }, [trendData, selectedSlugs]);

  const showHakoneSeedLine = activeSeries.some((s) => s.seedLineRank === 10);

  const chartData = useMemo(() => {
    if (!trendData) return [];
    return trendData.years.map((year) => {
      const pointRow: Record<string, number | string | null> = { year: String(year) };
      for (const s of activeSeries) {
        const pt = s.points.find((p) => p.year === year);
        const rankValue = pt ? pt.rank : null;
        pointRow[s.slug] = rankValue;
        pointRow[`${s.slug}__bridge`] = rankValue;
      }
      return pointRow;
    });
  }, [trendData, activeSeries]);

  const seriesSpanLookup = useMemo(() => {
    const map = new Map<string, { minYear: number; maxYear: number }>();
    if (!trendData) return map;
    for (const s of trendData.series) {
      if (s.points.length === 0) continue;
      map.set(s.slug, {
        minYear: s.points[0].year,
        maxYear: s.points[s.points.length - 1].year,
      });
    }
    return map;
  }, [trendData]);

  const pointMetaLookup = useMemo(() => {
    const map = new Map<string, { mark: string | null; editionNumber: number | null }>();
    if (!trendData) return map;
    for (const s of trendData.series) {
      for (const pt of s.points) {
        map.set(`${s.slug}:${pt.year}`, { mark: pt.mark, editionNumber: pt.editionNumber });
      }
    }
    return map;
  }, [trendData]);

  const hasAnyExpandable = useMemo(
    () => rows.some((r) => (legsByEditionId[r.competitionEditionId]?.length ?? 0) > 0),
    [rows, legsByEditionId],
  );

  function toggleSeries(slug: string) {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) {
        if (prev.length <= 1) return prev;
        return prev.filter((item) => item !== slug);
      }
      return [...prev, slug];
    });
  }

  return (
    <section className="panel">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/8 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Medal className="h-4 w-4 text-[#0c1117]" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#0c1117]">{title}</h2>
          </div>
          {hasAnyExpandable ? (
            <p className="mt-0.5 text-xs text-slate-500">{copy.expandHint}</p>
          ) : null}
        </div>
      </div>

      {/* Conditional Rank Progression Trend Chart */}
      {trendData && trendData.series.length > 0 ? (
        <div className="mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/55 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <TrendingUp className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                <h3 className="text-sm font-extrabold text-[#0c1117]">{copy.trendTitle}</h3>
              </div>
              <p className="mt-0.5 text-[0.72rem] text-slate-500">{copy.trendSubtitle}</p>
            </div>
            {trendData.series.length > 1 ? (
              <div className="flex flex-wrap gap-1.5">
                {trendData.series.map((s) => {
                  const isSelected = activeSeries.some((a) => a.slug === s.slug);
                  return (
                    <button
                      key={s.slug}
                      type="button"
                      onClick={() => toggleSeries(s.slug)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                        isSelected
                          ? "border-slate-300 bg-white text-[#0c1117] shadow-2xs"
                          : "border-transparent bg-slate-200/60 text-slate-500 hover:bg-slate-200"
                      }`}
                    >
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: isSelected ? s.color : "#94a3b8" }}
                        aria-hidden="true"
                      />
                      <span>{s.name}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="mt-3 h-[230px] w-full rounded-xl border border-slate-200/70 bg-white p-2 sm:h-[260px] sm:p-3">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 16, left: -6, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="year"
                  tick={{ fontSize: 11, fill: "#475569", fontWeight: 600 }}
                  axisLine={{ stroke: "#cbd5e1" }}
                  tickLine={false}
                />
                <YAxis
                  reversed
                  domain={[1, trendData.maxRank]}
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                  width={34}
                />
                {showHakoneSeedLine && trendData.maxRank >= 10 ? (
                  <ReferenceLine
                    y={10}
                    stroke="#94a3b8"
                    strokeDasharray="4 4"
                    label={{
                      value: copy.seedLineLabel,
                      position: "insideTopRight",
                      fill: "#64748b",
                      fontSize: 10,
                    }}
                  />
                ) : null}
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !label) return null;
                    const yearNum = Number(label);
                    const rankedBySlug = new Map<string, number>();
                    for (const entry of payload ?? []) {
                      const key = String(entry.dataKey);
                      if (key.endsWith("__bridge")) continue;
                      if (typeof entry.value === "number") {
                        rankedBySlug.set(key, entry.value);
                      }
                    }

                    const tooltipItems = activeSeries
                      .map((s) => {
                        const rank = rankedBySlug.get(s.slug) ?? null;
                        const span = seriesSpanLookup.get(s.slug);
                        const isAbsentGap =
                          rank === null &&
                          span != null &&
                          yearNum > span.minYear &&
                          yearNum < span.maxYear;
                        if (rank === null && !isAbsentGap) return null;
                        return {
                          slug: s.slug,
                          name: s.name,
                          color: s.color,
                          rank,
                          meta: pointMetaLookup.get(`${s.slug}:${label}`),
                        };
                      })
                      .filter((item): item is NonNullable<typeof item> => item !== null);

                    if (tooltipItems.length === 0) return null;

                    return (
                      <div className="rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur">
                        <p className="mb-1.5 font-mono font-bold text-[#0c1117]">{label}</p>
                        <div className="space-y-1">
                          {tooltipItems.map((item) => (
                            <div key={item.slug} className="flex items-center justify-between gap-4">
                              <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                                <span
                                  className="inline-block h-2 w-2 rounded-full"
                                  style={{ backgroundColor: item.color }}
                                />
                                <span>{item.name}</span>
                              </span>
                              {item.rank !== null ? (
                                <span className="stat-num font-mono font-bold text-[#0c1117]">
                                  {copy.rankLabel(item.rank)}
                                  {item.meta?.mark ? (
                                    <span className="ml-1.5 font-normal text-slate-500">
                                      {item.meta.mark}
                                    </span>
                                  ) : null}
                                </span>
                              ) : (
                                <span className="text-[0.7rem] text-slate-400">
                                  {copy.absentYearLabel}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }}
                />
                {activeSeries.map((s) => (
                  <Line
                    key={`${s.slug}__bridge`}
                    type="linear"
                    dataKey={`${s.slug}__bridge`}
                    name={s.name}
                    stroke={s.color}
                    strokeWidth={1.8}
                    strokeOpacity={0.55}
                    strokeDasharray="5 5"
                    dot={false}
                    activeDot={false}
                    connectNulls
                    isAnimationActive={false}
                  />
                ))}
                {activeSeries.map((s) => (
                  <Line
                    key={s.slug}
                    type="linear"
                    dataKey={s.slug}
                    name={s.name}
                    stroke={s.color}
                    strokeWidth={2.5}
                    dot={{ r: 3.5, strokeWidth: 1.5, fill: "#ffffff" }}
                    activeDot={{ r: 5.5 }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : null}

      {/* Ekiden Results Table with Inline Accordion Lineup */}
      {rows.length > 0 ? (
        <div className="mt-4 overflow-x-auto">
          <div className="min-w-[640px]">
            <div className="grid grid-cols-[1.6fr_0.9fr_110px_130px_36px] rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-slate-500">
              <span>{headers.competition}</span>
              <span>{headers.edition}</span>
              <span>{headers.finalRank}</span>
              <span>{headers.finalMark}</span>
              <span aria-hidden="true" />
            </div>
            <div className="divide-y divide-black/6">
              {rows.map((row) => {
                const legs = legsByEditionId[row.competitionEditionId] ?? [];
                const canExpand = legs.length > 0;
                const isExpanded = expandedRowId === row.id;
                const hasPassRank = legs.some((l) => l.cumulativeRank != null);

                return (
                  <div key={row.id}>
                    {canExpand ? (
                      <div
                        className={`grid grid-cols-[1.6fr_0.9fr_110px_130px_36px] items-center px-3.5 py-3 text-sm transition ${
                          isExpanded ? "bg-slate-50/90" : "hover:bg-slate-50/70"
                        }`}
                      >
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => setExpandedRowId(isExpanded ? null : row.id)}
                          className="col-span-4 grid cursor-pointer grid-cols-[1.6fr_0.9fr_110px_130px] items-center text-left"
                        >
                          <span className="flex items-center gap-1.5 pr-2 font-bold text-[#0c1117]">
                            <ChevronDown
                              className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${
                                isExpanded ? "rotate-180 text-[#0c1117]" : ""
                              }`}
                              aria-hidden="true"
                            />
                            <span className="truncate">{row.competitionName}</span>
                            {row.squadLabel ? (
                              <span className="inline-flex shrink-0 items-center rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.7rem] font-bold text-slate-600">
                                {row.squadLabel}
                              </span>
                            ) : null}
                          </span>
                          <span className="stat-num font-mono text-xs font-semibold text-slate-600">
                            {row.editionLabel}
                          </span>
                          <span>
                            <RankBadge rank={row.finalRank} label={row.rankLabel} />
                          </span>
                          <span className="stat-num font-mono text-xs font-semibold text-[#0c1117]">
                            {row.finalMark}
                          </span>
                        </button>
                        <div className="flex justify-end">
                          <Link
                            href={`/${locale}/competitions/${row.editionSlug}`}
                            title={copy.viewCompetition}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200/60 hover:text-[#0c1117]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    ) : (
                      <Link
                        className="grid grid-cols-[1.6fr_0.9fr_110px_130px_36px] items-center px-3.5 py-3 text-sm transition hover:bg-slate-50/70"
                        href={`/${locale}/competitions/${row.editionSlug}`}
                      >
                        <span className="font-bold text-[#0c1117]">
                          {row.competitionName}
                          {row.squadLabel ? (
                            <span className="ml-1.5 inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.7rem] font-bold text-slate-600">
                              {row.squadLabel}
                            </span>
                          ) : null}
                        </span>
                        <span className="stat-num font-mono text-xs font-semibold text-slate-600">
                          {row.editionLabel}
                        </span>
                        <span>
                          <RankBadge rank={row.finalRank} label={row.rankLabel} />
                        </span>
                        <span className="stat-num font-mono text-xs font-semibold text-[#0c1117]">
                          {row.finalMark}
                        </span>
                        <span className="flex justify-end text-slate-400">
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      </Link>
                    )}

                    {canExpand && isExpanded ? (
                      <div className="border-t border-slate-200/70 bg-slate-50/60 px-4 py-3.5">
                        <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
                          <div
                            className={`grid ${
                              hasPassRank
                                ? "grid-cols-[64px_1.5fr_110px_100px_90px]"
                                : "grid-cols-[64px_1.5fr_110px_100px]"
                            } bg-slate-50 px-3 py-2 text-[0.68rem] font-bold uppercase tracking-[0.06em] text-slate-500`}
                          >
                            <span>{copy.legHeader}</span>
                            <span>{copy.runnerHeader}</span>
                            <span>{copy.legRankHeader}</span>
                            <span>{copy.legMarkHeader}</span>
                            {hasPassRank ? <span>{copy.passRankHeader}</span> : null}
                          </div>
                          <div className="divide-y divide-slate-100">
                            {legs.map((leg) => (
                              <div
                                key={leg.id}
                                className={`grid ${
                                  hasPassRank
                                    ? "grid-cols-[64px_1.5fr_110px_100px_90px]"
                                    : "grid-cols-[64px_1.5fr_110px_100px]"
                                } items-center px-3 py-2 text-xs`}
                              >
                                <span className="font-mono font-bold text-slate-600">
                                  {copy.legLabel(leg.leg)}
                                </span>
                                <span className="flex min-w-0 items-center gap-1.5 pr-2">
                                  <Link
                                    href={`/${locale}/players/${leg.personSlug}`}
                                    data-analytics-event="player_profile_view"
                                    data-analytics-link-type="organization_ekiden_leg_player"
                                    className="truncate font-bold text-[#0c1117] hover:underline"
                                  >
                                    {leg.personName}
                                  </Link>
                                  {leg.gradeAtRace ? (
                                    <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[0.64rem] font-semibold text-slate-500">
                                      {copy.gradeLabel(leg.gradeAtRace)}
                                    </span>
                                  ) : null}
                                  {leg.isLegRecord ? (
                                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-rose-100 px-1.5 py-0.5 text-[0.62rem] font-bold text-rose-800">
                                      <Award className="h-2.5 w-2.5" aria-hidden="true" />
                                      {copy.legRecordTag}
                                    </span>
                                  ) : leg.isLegWinner ? (
                                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[0.62rem] font-bold text-amber-800">
                                      <Award className="h-2.5 w-2.5" aria-hidden="true" />
                                      {copy.legWinnerTag}
                                    </span>
                                  ) : null}
                                </span>
                                <span>
                                  {leg.rank ? (
                                    <RankBadge rank={leg.rank} label={copy.rankLabel(leg.rank)} />
                                  ) : (
                                    <span className="text-slate-400">-</span>
                                  )}
                                </span>
                                <span className="stat-num font-mono font-semibold text-[#0c1117]">
                                  {leg.mark ?? "-"}
                                </span>
                                {hasPassRank ? (
                                  <span className="stat-num font-mono text-slate-600">
                                    {leg.cumulativeRank ? copy.rankLabel(leg.cumulativeRank) : "-"}
                                  </span>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="mt-2.5 flex justify-end">
                          <Link
                            href={`/${locale}/competitions/${row.editionSlug}`}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#0c1117] hover:underline"
                          >
                            <span>{copy.viewCompetition}</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-600">{emptyText}</p>
      )}
    </section>
  );
}
