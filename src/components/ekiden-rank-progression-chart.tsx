"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Locale } from "@/lib/i18n";
import {
  getEkidenProgressionDisplayRank,
  sortEkidenProgressionTeams,
} from "@/lib/competition-team-results";

export type EkidenRankSeriesTeam = {
  id: string;
  name: string;
  squadLabel?: string;
  color: string;
  finalRank: number | null;
  snapshots: Array<{
    leg: number;
    rank: number | null;
    mark: string | null;
  }>;
};

type EkidenRankProgressionChartProps = {
  locale: Locale;
  maxLeg: number;
  teams: EkidenRankSeriesTeam[];
};

const CHART_COPY: Record<
  Locale,
  {
    title: string;
    subtitle: string;
    top6: string;
    top10: string;
    clear: string;
    legLabel: (leg: number) => string;
    legAxisLabel: (leg: number) => string;
    rankLabel: (rank: number) => string;
    selectHint: string;
  }
> = {
  ja: {
    title: "区間別 順位推移チャート",
    subtitle: "チームをクリックして複数校の順位変動を比較できます（1位が最上部）",
    top6: "上位6チーム",
    top10: "上位10チーム",
    clear: "選択解除",
    legLabel: (leg) => `${leg}区`,
    legAxisLabel: (leg) => `${leg}区`,
    rankLabel: (rank) => `${rank}位`,
    selectHint: "比較したいチームを1つ以上選択してください。",
  },
  zh: {
    title: "逐区间顺位推移图",
    subtitle: "点击下方队伍胶囊可自由切换对比（第 1 名在最上方）",
    top6: "前 6 名",
    top10: "前 10 名",
    clear: "清空选择",
    legLabel: (leg) => `第${leg}区`,
    legAxisLabel: (leg) => `${leg}区`,
    rankLabel: (rank) => `第${rank}名`,
    selectHint: "请至少选择 1 支队伍进行对比。",
  },
  "zh-Hant": {
    title: "逐區間順位推移圖",
    subtitle: "點擊下方隊伍膠囊可自由切換對比（第 1 名在最上方）",
    top6: "前 6 名",
    top10: "前 10 名",
    clear: "清空選擇",
    legLabel: (leg) => `第${leg}區`,
    legAxisLabel: (leg) => `${leg}區`,
    rankLabel: (rank) => `第${rank}名`,
    selectHint: "請至少選擇 1 支隊伍進行對比。",
  },
  ko: {
    title: "구간별 순위 추이 차트",
    subtitle: "팀을 클릭해 여러 팀의 순위 변동을 비교할 수 있습니다 (1위가 최상단)",
    top6: "상위 6팀",
    top10: "상위 10팀",
    clear: "선택 해제",
    legLabel: (leg) => `${leg}구간`,
    legAxisLabel: (leg) => `${leg}구`,
    rankLabel: (rank) => `${rank}위`,
    selectHint: "비교할 팀을 1개 이상 선택하세요.",
  },
  en: {
    title: "Leg-by-Leg Rank Progression",
    subtitle: "Toggle teams below to compare rank swings across legs (1st at top)",
    top6: "Top 6",
    top10: "Top 10",
    clear: "Clear",
    legLabel: (leg) => `Leg ${leg}`,
    legAxisLabel: (leg) => `L${leg}`,
    rankLabel: (rank) => `#${rank}`,
    selectHint: "Select at least one team to plot.",
  },
};

const FALLBACK_PALETTE = [
  "#2563eb", // blue
  "#dc2626", // red
  "#16a34a", // green
  "#d97706", // amber
  "#9333ea", // purple
  "#0891b2", // cyan
  "#e11d48", // rose
  "#4f46e5", // indigo
  "#059669", // emerald
  "#ea580c", // orange
  "#7c3aed", // violet
  "#0284c7", // sky
  "#be123c", // crimson
  "#65a30d", // lime
  "#c026d3", // fuchsia
  "#0d9488", // teal
];

const GENERIC_DEFAULT_COLORS = new Set([
  "#334155",
  "#1e293b",
  "#0f172a",
  "#0c1117",
  "#475569",
]);

function assignChartColors(teams: EkidenRankSeriesTeam[]): EkidenRankSeriesTeam[] {
  const used = new Set<string>();
  let paletteIdx = 0;

  return teams.map((team) => {
    const normalized = team.color.trim().toLowerCase();
    if (!GENERIC_DEFAULT_COLORS.has(normalized) && !used.has(normalized)) {
      used.add(normalized);
      return team;
    }

    let picked = FALLBACK_PALETTE[paletteIdx % FALLBACK_PALETTE.length];
    let tries = 0;
    while (used.has(picked) && tries < FALLBACK_PALETTE.length) {
      paletteIdx += 1;
      picked = FALLBACK_PALETTE[paletteIdx % FALLBACK_PALETTE.length];
      tries += 1;
    }
    paletteIdx += 1;
    used.add(picked);
    return { ...team, color: picked };
  });
}

export function EkidenRankProgressionChart({
  locale,
  maxLeg,
  teams,
}: EkidenRankProgressionChartProps) {
  const copy = CHART_COPY[locale] ?? CHART_COPY.ja;
  const sortedTeams = useMemo(
    () =>
      assignChartColors(
        sortEkidenProgressionTeams(
          teams.filter((team) => team.snapshots.some((s) => s.rank !== null)),
        ),
      ),
    [teams],
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    sortedTeams.slice(0, 6).map((team) => team.id),
  );

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedTeams = useMemo(
    () => sortedTeams.filter((team) => selectedSet.has(team.id)),
    [sortedTeams, selectedSet],
  );

  const maxRank = useMemo(() => {
    let highest = Math.max(10, sortedTeams.length);
    for (const team of sortedTeams) {
      for (const s of team.snapshots) {
        if (s.rank && s.rank > highest) highest = s.rank;
      }
    }
    return highest;
  }, [sortedTeams]);

  const markLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const team of sortedTeams) {
      for (const s of team.snapshots) {
        if (s.mark) {
          map.set(`${team.id}:${s.leg}`, s.mark);
        }
      }
    }
    return map;
  }, [sortedTeams]);

  const chartData = useMemo(() => {
    const rows: Array<Record<string, number | string | null>> = [];
    for (let leg = 1; leg <= maxLeg; leg += 1) {
      const row: Record<string, number | string | null> = {
        leg,
        legLabel: copy.legLabel(leg),
        legAxisLabel: copy.legAxisLabel(leg),
      };
      for (const team of selectedTeams) {
        const snap = team.snapshots.find((s) => s.leg === leg);
        row[team.id] = snap?.rank ?? null;
      }
      rows.push(row);
    }
    return rows;
  }, [maxLeg, selectedTeams, copy]);

  if (sortedTeams.length < 2 || maxLeg < 2) {
    return null;
  }

  function toggleTeam(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  return (
    <div className="mb-6 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-[#0c1117]">{copy.title}</h3>
          <p className="mt-1 text-xs text-slate-500">{copy.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setSelectedIds(sortedTeams.slice(0, 6).map((t) => t.id))}
            className="cursor-pointer rounded-full border border-slate-200 bg-white px-3 py-1 font-semibold text-slate-700 transition hover:border-[#0c1117] hover:text-[#0c1117]"
          >
            {copy.top6}
          </button>
          {sortedTeams.length > 6 ? (
            <button
              type="button"
              onClick={() => setSelectedIds(sortedTeams.slice(0, 10).map((t) => t.id))}
              className="cursor-pointer rounded-full border border-slate-200 bg-white px-3 py-1 font-semibold text-slate-700 transition hover:border-[#0c1117] hover:text-[#0c1117]"
            >
              {copy.top10}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="cursor-pointer rounded-full border border-slate-200 bg-white px-3 py-1 font-semibold text-slate-500 transition hover:border-slate-400 hover:text-slate-700"
          >
            {copy.clear}
          </button>
        </div>
      </div>

      <div className="pill-rail mt-3">
        {sortedTeams.map((team) => {
          const active = selectedSet.has(team.id);
          const displayRank = getEkidenProgressionDisplayRank(team);
          return (
            <button
              key={team.id}
              type="button"
              onClick={() => toggleTeam(team.id)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                active
                  ? "border-slate-300 bg-white text-[#0c1117] shadow-2xs"
                  : "border-transparent bg-slate-200/50 text-slate-500 hover:bg-slate-200"
              }`}
            >
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: active ? team.color : "#94a3b8" }}
                aria-hidden="true"
              />
              <span>
                {displayRank ? `${displayRank}. ` : ""}
                {team.name}
              </span>
            </button>
          );
        })}
      </div>

      {selectedTeams.length > 0 ? (
        <div className="mt-4 h-[300px] w-full rounded-xl border border-slate-200/70 bg-white p-1.5 sm:h-[360px] sm:p-4">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="legAxisLabel"
                interval={0}
                tick={{ fontSize: 11, fill: "#475569", fontWeight: 600 }}
                axisLine={{ stroke: "#cbd5e1" }}
                tickLine={false}
              />
              <YAxis
                reversed
                domain={[1, maxRank]}
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                width={26}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const legNum = Number(payload[0]?.payload?.leg ?? 0);
                  const fullLabel = String(payload[0]?.payload?.legLabel ?? "");
                  const sortedPayload = [...payload]
                    .filter((entry) => typeof entry.value === "number")
                    .sort((a, b) => Number(a.value) - Number(b.value));
                  return (
                    <div className="rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur">
                      <p className="mb-2 font-bold text-[#0c1117]">{fullLabel}</p>
                      <div className="space-y-1">
                        {sortedPayload.map((entry) => {
                          const teamId = String(entry.dataKey);
                          const mark = markLookup.get(`${teamId}:${legNum}`);
                          return (
                            <div key={teamId} className="flex items-center justify-between gap-4">
                              <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                                <span
                                  className="inline-block h-2 w-2 rounded-full"
                                  style={{ backgroundColor: entry.color }}
                                />
                                {entry.name}
                              </span>
                              <span className="stat-num font-mono font-bold text-[#0c1117]">
                                {copy.rankLabel(Number(entry.value))}
                                {mark ? <span className="ml-1.5 font-normal text-slate-500">{mark}</span> : null}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                }}
              />
              {selectedTeams.map((team) => (
                <Line
                  key={team.id}
                  type="monotone"
                  dataKey={team.id}
                  name={team.name}
                  stroke={team.color}
                  strokeWidth={2.5}
                  strokeDasharray={team.squadLabel && team.squadLabel !== "A" ? "6 4" : undefined}
                  dot={{ r: 3.5, strokeWidth: 1.5, fill: "#ffffff" }}
                  activeDot={{ r: 5.5 }}
                  connectNulls
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white py-8 text-center text-xs text-slate-500">
          {copy.selectHint}
        </p>
      )}
    </div>
  );
}
