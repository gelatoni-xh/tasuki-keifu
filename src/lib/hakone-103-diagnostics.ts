import type { Locale } from "@/lib/i18n";
import type { Hakone103TeamEntry } from "@/lib/seo-hubs";

export type DiagnosticMetric = "m10000" | "half" | "m5000";

export type TeamSeasonRecord = {
  izumoRank: number | null;
  allJapanRank: number | null;
  lastHakoneRank: number | null;
  qualifierRank: number | null;
};

export type TeamMetricStats = {
  count: number;
  top10AvgMs: number | null;
  top1Ms: number | null;
  top10thMs: number | null;
  rank: number | null;
};

export type TeamObjectiveProfile = {
  slug: string;
  nameJa: string;
  nameKana?: string | null;
  nameRoman?: string | null;
  nameZh: string | null;
  nameEn: string | null;
  orderIndex: number;
  totalRunners: number;
  gradeCounts: { g1: number; g2: number; g3: number; g4: number; unknown: number };
  underclassCount: number; // 1年生 + 2年生
  sub28Count: number; // 10000m < 28:00.00
  sub29Count: number; // 10000m < 29:00.00
  sub62HalfCount: number; // half < 1:02:00
  metrics: Record<DiagnosticMetric, TeamMetricStats>;
  seasonRecord: TeamSeasonRecord;
};

export type GradeTopGroup = {
  grade: 1 | 2 | 3 | 4;
  runnerCount: number;
  top10000: Array<{
    personSlug: string;
    nameJa: string;
    nameZh: string | null;
    nameEn: string | null;
    teamSlug: string;
    teamNameJa: string;
    teamNameZh: string | null;
    teamNameEn: string | null;
    pb10000: string;
    pb10000Ms: number;
  }>;
};

export type Hakone103ComparisonSummary = {
  teams: TeamObjectiveProfile[];
  leaders: {
    fastest10k: TeamObjectiveProfile | null;
    fastestHalf: TeamObjectiveProfile | null;
    mostSub29: TeamObjectiveProfile | null;
    mostUnderclass: TeamObjectiveProfile | null;
  };
  gradeGroups: GradeTopGroup[];
};

export function parseMarkToMillis(mark: string | null | undefined): number | null {
  if (!mark) return null;
  const trimmed = mark.trim();
  if (!trimmed) return null;
  const parts = trimmed.split(":");
  if (parts.length === 2) {
    const mins = Number(parts[0]);
    const secs = Number(parts[1]);
    if (!Number.isFinite(mins) || !Number.isFinite(secs)) return null;
    return Math.round((mins * 60 + secs) * 1000);
  }
  if (parts.length === 3) {
    const hrs = Number(parts[0]);
    const mins = Number(parts[1]);
    const secs = Number(parts[2]);
    if (!Number.isFinite(hrs) || !Number.isFinite(mins) || !Number.isFinite(secs)) return null;
    return Math.round((hrs * 3600 + mins * 60 + secs) * 1000);
  }
  return null;
}

export function formatMillisToMark(ms: number | null, metric: DiagnosticMetric): string {
  if (ms === null || !Number.isFinite(ms) || ms <= 0) return "-";
  const totalSeconds = ms / 1000;
  if (metric === "half") {
    const rounded = Math.round(totalSeconds);
    const hrs = Math.floor(rounded / 3600);
    const mins = Math.floor((rounded % 3600) / 60);
    const secs = rounded % 60;
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds - mins * 60;
  return `${mins}:${secs.toFixed(2).padStart(5, "0")}`;
}

export function formatDeltaSeconds(deltaMs: number | null, locale: Locale = "en"): string {
  if (deltaMs === null || !Number.isFinite(deltaMs)) return "-";
  if (Math.abs(deltaMs) < 50) return "—";
  const sign = deltaMs > 0 ? "+" : "-";
  const absSec = Math.abs(deltaMs) / 1000;
  if (absSec >= 60) {
    const mins = Math.floor(absSec / 60);
    const rem = Math.round(absSec - mins * 60);
    return `${sign}${mins}:${String(rem).padStart(2, "0")}`;
  }
  const unit = { ja: "秒", zh: "秒", "zh-Hant": "秒", ko: "초", en: "s" }[locale];
  return `${sign}${absSec.toFixed(1)}${unit}`;
}

function computeMetricStats(
  runners: Hakone103TeamEntry["runners"],
  field: "pb10000" | "pbHalf" | "pb5000",
): TeamMetricStats {
  const valid = runners
    .map((r) => parseMarkToMillis(r[field]))
    .filter((ms): ms is number => ms !== null && ms > 0)
    .sort((a, b) => a - b);

  if (valid.length === 0) {
    return { count: 0, top10AvgMs: null, top1Ms: null, top10thMs: null, rank: null };
  }

  const topN = valid.slice(0, Math.min(10, valid.length));
  const avgMs = Math.round(topN.reduce((sum, x) => sum + x, 0) / topN.length);

  return {
    count: valid.length,
    top10AvgMs: avgMs,
    top1Ms: valid[0],
    top10thMs: valid[Math.min(9, valid.length - 1)],
    rank: null,
  };
}

export function buildHakone103Comparison(
  teams: Hakone103TeamEntry[],
  seasonContext: Record<string, Partial<TeamSeasonRecord>> = {},
): Hakone103ComparisonSummary {
  const profiles: TeamObjectiveProfile[] = teams.map((team) => {
    const gradeCounts = { g1: 0, g2: 0, g3: 0, g4: 0, unknown: 0 };
    let sub28Count = 0;
    let sub29Count = 0;
    let sub62HalfCount = 0;

    for (const r of team.runners) {
      if (r.grade === 1) gradeCounts.g1 += 1;
      else if (r.grade === 2) gradeCounts.g2 += 1;
      else if (r.grade === 3) gradeCounts.g3 += 1;
      else if (r.grade === 4) gradeCounts.g4 += 1;
      else gradeCounts.unknown += 1;

      const ms10k = parseMarkToMillis(r.pb10000);
      if (ms10k !== null) {
        if (ms10k < 28 * 60 * 1000) sub28Count += 1;
        if (ms10k < 29 * 60 * 1000) sub29Count += 1;
      }
      const msHalf = parseMarkToMillis(r.pbHalf);
      if (msHalf !== null && msHalf < 62 * 60 * 1000) {
        sub62HalfCount += 1;
      }
    }

    return {
      slug: team.slug,
      nameJa: team.nameJa,
      nameKana: team.nameKana,
      nameRoman: team.nameRoman,
      nameZh: team.nameZh,
      nameEn: team.nameEn,
      orderIndex: team.orderIndex,
      totalRunners: team.runners.length,
      gradeCounts,
      underclassCount: gradeCounts.g1 + gradeCounts.g2,
      sub28Count,
      sub29Count,
      sub62HalfCount,
      metrics: {
        m10000: computeMetricStats(team.runners, "pb10000"),
        half: computeMetricStats(team.runners, "pbHalf"),
        m5000: computeMetricStats(team.runners, "pb5000"),
      },
      seasonRecord: {
        izumoRank: seasonContext[team.slug]?.izumoRank ?? null,
        allJapanRank: seasonContext[team.slug]?.allJapanRank ?? null,
        lastHakoneRank: seasonContext[team.slug]?.lastHakoneRank ?? null,
        qualifierRank: seasonContext[team.slug]?.qualifierRank ?? null,
      },
    };
  });

  for (const metric of ["m10000", "half", "m5000"] as const) {
    const ranked = profiles
      .filter((p) => p.metrics[metric].top10AvgMs !== null)
      .sort((a, b) => (a.metrics[metric].top10AvgMs ?? Infinity) - (b.metrics[metric].top10AvgMs ?? Infinity));
    ranked.forEach((p, idx) => {
      p.metrics[metric].rank = idx + 1;
    });
  }

  const leaders = {
    fastest10k:
      [...profiles]
        .filter((p) => p.metrics.m10000.top10AvgMs !== null)
        .sort((a, b) => (a.metrics.m10000.top10AvgMs ?? Infinity) - (b.metrics.m10000.top10AvgMs ?? Infinity))[0] ?? null,
    fastestHalf:
      [...profiles]
        .filter((p) => p.metrics.half.top10AvgMs !== null)
        .sort((a, b) => (a.metrics.half.top10AvgMs ?? Infinity) - (b.metrics.half.top10AvgMs ?? Infinity))[0] ?? null,
    mostSub29:
      [...profiles].sort((a, b) => b.sub29Count - a.sub29Count || b.sub28Count - a.sub28Count)[0] ?? null,
    mostUnderclass:
      [...profiles].sort((a, b) => b.underclassCount - a.underclassCount || b.gradeCounts.g1 - a.gradeCounts.g1)[0] ?? null,
  };

  const gradeBuckets = new Map<1 | 2 | 3 | 4, { count: number; runners: GradeTopGroup["top10000"] }>([
    [4, { count: 0, runners: [] }],
    [3, { count: 0, runners: [] }],
    [2, { count: 0, runners: [] }],
    [1, { count: 0, runners: [] }],
  ]);

  for (const team of teams) {
    for (const r of team.runners) {
      if (r.grade !== 1 && r.grade !== 2 && r.grade !== 3 && r.grade !== 4) continue;
      const bucket = gradeBuckets.get(r.grade)!;
      bucket.count += 1;
      const ms = parseMarkToMillis(r.pb10000);
      if (ms !== null && r.pb10000) {
        bucket.runners.push({
          personSlug: r.slug,
          nameJa: r.nameJa,
          nameZh: r.nameZh,
          nameEn: r.nameEn,
          teamSlug: team.slug,
          teamNameJa: team.nameJa,
          teamNameZh: team.nameZh,
          teamNameEn: team.nameEn,
          pb10000: r.pb10000,
          pb10000Ms: ms,
        });
      }
    }
  }

  const gradeGroups: GradeTopGroup[] = ([4, 3, 2, 1] as const).map((grade) => {
    const bucket = gradeBuckets.get(grade)!;
    return {
      grade,
      runnerCount: bucket.count,
      top10000: bucket.runners.sort((a, b) => a.pb10000Ms - b.pb10000Ms).slice(0, 3),
    };
  });

  return { teams: profiles, leaders, gradeGroups };
}
