type Json = Record<string, unknown>;

const PUBLIC_AGENT_METRIC_KEYS = [
  "llmCalls",
  "networkCalls",
  "inputTokens",
  "outputTokens",
  "durationMs",
  "ruleDecisions",
  "normalizationStages",
  "normalizationSummary",
  "membershipOrganizations",
  "normalizationPolicyVersion",
] as const;

export function sanitizeAgentMetrics(
  metrics: Json | null,
  includePrivateDetails: boolean,
): Json | null {
  if (!metrics || includePrivateDetails) return metrics;
  const out: Json = {};
  for (const key of PUBLIC_AGENT_METRIC_KEYS) {
    if (metrics[key] !== undefined) out[key] = metrics[key];
  }
  return out;
}

export function sanitizeTaskSummary(
  summary: Json | null,
  includePrivateDetails: boolean,
): Json | null {
  if (!summary || includePrivateDetails) return summary;
  return Object.fromEntries(
    Object.entries(summary).filter(
      ([key]) => key !== "unresolvedDetails" && key !== "error",
    ),
  );
}
