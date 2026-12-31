import {
  formatDeltaSeconds,
  formatMillisToMark,
  parseMarkToMillis,
  type DiagnosticMetric,
} from "@/lib/hakone-103-diagnostics";

export { formatDeltaSeconds, formatMillisToMark, parseMarkToMillis };
export type { DiagnosticMetric };

export type NewYearRegionKey = "east" | "chubu" | "hokuriku" | "kansai" | "chugoku" | "kyushu";

export const NEW_YEAR_REGION_ORDER: readonly NewYearRegionKey[] = [
  "east",
  "chubu",
  "hokuriku",
  "kansai",
  "chugoku",
  "kyushu",
] as const;

const REGION_BY_TEAM_NAME: Record<string, NewYearRegionKey> = {
  // 東日本 (13)
  ロジスティード: "east",
  GMOインターネットグループ: "east",
  サンベルクス: "east",
  SUBARU: "east",
  富士通: "east",
  ヤクルト: "east",
  コニカミノルタ: "east",
  Honda: "east",
  "M＆Aベストパートナーズ": "east",
  "M&Aベストパートナーズ": "east",
  MABPマーヴェリック: "east",
  JR東日本: "east",
  "NTT ExCパートナーG": "east",
  "NTT ExCパートナー": "east",
  "NTTExCパートナーG": "east",
  "NTTExCパートナーグループ": "east",
  プレス工業: "east",
  コモディイイダ: "east",
  // 中部 (6)
  トヨタ自動車: "chubu",
  愛知製鋼: "chubu",
  トヨタ紡織: "chubu",
  NTN: "chubu",
  トーエネック: "chubu",
  愛三工業: "chubu",
  // 北陸 (1)
  YKK: "hokuriku",
  // 関西 (5)
  SGホールディングス: "kansai",
  大塚製薬: "kansai",
  住友電工: "kansai",
  大阪ガス: "kansai",
  大阪府警: "kansai",
  // 中国 (3)
  中国電力: "chugoku",
  マツダ: "chugoku",
  中電工: "chugoku",
  // 九州 (9)
  旭化成: "kyushu",
  クラフティア: "kyushu",
  九電工: "kyushu",
  安川電機: "kyushu",
  西鉄: "kyushu",
  黒崎播磨: "kyushu",
  トヨタ自動車九州: "kyushu",
  三菱重工: "kyushu",
  ひらまつ病院: "kyushu",
  戸上電機製作所: "kyushu",
};

export function inferNewYear71Region(teamNameJa: string): NewYearRegionKey {
  const exact = REGION_BY_TEAM_NAME[teamNameJa.trim()];
  if (exact) return exact;
  for (const [key, region] of Object.entries(REGION_BY_TEAM_NAME)) {
    if (teamNameJa.includes(key) || key.includes(teamNameJa)) return region;
  }
  return "east";
}

export type NewYear71EntryRunner = {
  personId: string;
  slug: string;
  nameJa: string;
  nameZh: string | null;
  nameEn: string | null;
  displayNameKana: string | null;
  isRookie: boolean;
  isCaptain: boolean;
  teamTenureYear?: number | null;
  teamJoinedYear?: number | null;
  teamSlug: string;
  teamNameJa: string;
  teamNameKana?: string | null;
  teamNameRoman?: string | null;
  teamNameZh: string | null;
  teamNameEn: string | null;
  university: {
    slug: string;
    nameJa: string;
    nameKana?: string | null;
    nameRoman?: string | null;
    nameZh: string | null;
    nameEn: string | null;
  } | null;
  highSchool: {
    slug: string;
    nameJa: string;
    nameKana?: string | null;
    nameRoman?: string | null;
    nameZh: string | null;
    nameEn: string | null;
  } | null;
  pb5000: string | null;
  pb10000: string | null;
  pbHalf: string | null;
};

export type NewYear71TeamEntry = {
  slug: string;
  nameJa: string;
  nameKana?: string | null;
  nameRoman?: string | null;
  nameZh: string | null;
  nameEn: string | null;
  type: string;
  region: NewYearRegionKey;
  lastYearRank: number | null;
  runners: NewYear71EntryRunner[];
};

export type NewYear71UniversityPipeline = {
  slug: string;
  nameJa: string;
  nameKana?: string | null;
  nameRoman?: string | null;
  nameZh: string | null;
  nameEn: string | null;
  runnerCount: number;
  destinations: Array<{
    teamSlug: string;
    teamNameJa: string;
    teamNameKana?: string | null;
    teamNameRoman?: string | null;
    teamNameZh: string | null;
    teamNameEn: string | null;
    count: number;
  }>;
  runners: Array<{
    personSlug: string;
    displayNameKana?: string | null;
    nameJa: string;
    nameZh: string | null;
    nameEn: string | null;
    isRookie: boolean;
    teamTenureYear?: number | null;
    teamJoinedYear?: number | null;
    teamSlug: string;
    teamNameJa: string;
    teamNameKana?: string | null;
    teamNameRoman?: string | null;
    teamNameZh: string | null;
    teamNameEn: string | null;
    pb10000: string | null;
  }>;
};

export type NewYearTeamMetricStats = {
  count: number;
  top7AvgMs: number | null;
  top1Ms: number | null;
  top7thMs: number | null;
  rank: number | null;
};

export type NewYearTeamObjectiveProfile = {
  slug: string;
  nameJa: string;
  nameKana?: string | null;
  nameRoman?: string | null;
  nameZh: string | null;
  nameEn: string | null;
  region: NewYearRegionKey;
  lastYearRank: number | null;
  totalRunners: number;
  rookieCount: number;
  sub28Count: number;
  sub29Count: number;
  metrics: Record<DiagnosticMetric, NewYearTeamMetricStats>;
};

export type NewYear71ComparisonSummary = {
  teams: NewYearTeamObjectiveProfile[];
  leaders: {
    fastest10k: NewYearTeamObjectiveProfile | null;
    fastestHalf: NewYearTeamObjectiveProfile | null;
    mostSub28: NewYearTeamObjectiveProfile | null;
    mostRookies: NewYearTeamObjectiveProfile | null;
  };
};

function computeTop7MetricStats(
  runners: NewYear71EntryRunner[],
  field: "pb10000" | "pbHalf" | "pb5000",
): NewYearTeamMetricStats {
  const valid = runners
    .map((r) => parseMarkToMillis(r[field]))
    .filter((ms): ms is number => ms !== null && ms > 0)
    .sort((a, b) => a - b);

  if (valid.length === 0) {
    return { count: 0, top7AvgMs: null, top1Ms: null, top7thMs: null, rank: null };
  }

  const topN = valid.slice(0, Math.min(7, valid.length));
  const avgMs = Math.round(topN.reduce((sum, x) => sum + x, 0) / topN.length);

  return {
    count: valid.length,
    top7AvgMs: avgMs,
    top1Ms: valid[0],
    top7thMs: valid[Math.min(6, valid.length - 1)],
    rank: null,
  };
}

export function buildNewYear71Comparison(teams: NewYear71TeamEntry[]): NewYear71ComparisonSummary {
  const profiles: NewYearTeamObjectiveProfile[] = teams.map((team) => {
    let rookieCount = 0;
    let sub28Count = 0;
    let sub29Count = 0;

    for (const r of team.runners) {
      if (r.isRookie) rookieCount += 1;
      const ms10k = parseMarkToMillis(r.pb10000);
      if (ms10k !== null) {
        if (ms10k < 28 * 60 * 1000) sub28Count += 1;
        if (ms10k < 29 * 60 * 1000) sub29Count += 1;
      }
    }

    return {
      slug: team.slug,
      nameJa: team.nameJa,
      nameKana: team.nameKana,
      nameRoman: team.nameRoman,
      nameZh: team.nameZh,
      nameEn: team.nameEn,
      region: team.region,
      lastYearRank: team.lastYearRank,
      totalRunners: team.runners.length,
      rookieCount,
      sub28Count,
      sub29Count,
      metrics: {
        m10000: computeTop7MetricStats(team.runners, "pb10000"),
        half: computeTop7MetricStats(team.runners, "pbHalf"),
        m5000: computeTop7MetricStats(team.runners, "pb5000"),
      },
    };
  });

  for (const metric of ["m10000", "half", "m5000"] as const) {
    const ranked = profiles
      .filter((p) => p.metrics[metric].top7AvgMs !== null)
      .sort((a, b) => (a.metrics[metric].top7AvgMs ?? Infinity) - (b.metrics[metric].top7AvgMs ?? Infinity));
    ranked.forEach((p, idx) => {
      p.metrics[metric].rank = idx + 1;
    });
  }

  const leaders = {
    fastest10k:
      [...profiles]
        .filter((p) => p.metrics.m10000.top7AvgMs !== null)
        .sort((a, b) => (a.metrics.m10000.top7AvgMs ?? Infinity) - (b.metrics.m10000.top7AvgMs ?? Infinity))[0] ?? null,
    fastestHalf:
      [...profiles]
        .filter((p) => p.metrics.half.top7AvgMs !== null)
        .sort((a, b) => (a.metrics.half.top7AvgMs ?? Infinity) - (b.metrics.half.top7AvgMs ?? Infinity))[0] ?? null,
    mostSub28:
      [...profiles].sort((a, b) => b.sub28Count - a.sub28Count || b.sub29Count - a.sub29Count)[0] ?? null,
    mostRookies:
      [...profiles].sort((a, b) => b.rookieCount - a.rookieCount || (a.lastYearRank ?? 99) - (b.lastYearRank ?? 99))[0] ?? null,
  };

  return { teams: profiles, leaders };
}
