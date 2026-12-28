import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { createLogger } from "@/lib/logger";
import {
  extractBearerOrHeaderSecret,
  isRevalidatePreset,
  MAX_REVALIDATE_PATHS,
  normalizeExplicitRevalidatePaths,
  REVALIDATE_CACHE_PREFIXES,
  resolveRevalidatePresetPaths,
  verifyRevalidateSecret,
} from "@/lib/revalidation";
import { clearCachedValuesByPrefix } from "@/lib/server-cache";

export const dynamic = "force-dynamic";

const logger = createLogger("internal-revalidate-api");

type RevalidateRequestBody = {
  preset?: unknown;
  paths?: unknown;
  raceSlugs?: unknown;
  clearServerCache?: unknown;
};

function getConfiguredRevalidateSecret(): string {
  return (
    process.env.TASUKI_REVALIDATE_SECRET?.trim() ||
    process.env.TASUKI_ADMIN_SESSION_SECRET?.trim() ||
    ""
  );
}

export async function POST(request: Request) {
  const configuredSecret = getConfiguredRevalidateSecret();
  if (!configuredSecret) {
    logger.warn("revalidate_not_configured");
    return NextResponse.json(
      { ok: false, error: "Revalidation secret is not configured" },
      { status: 503 },
    );
  }

  const providedSecret = extractBearerOrHeaderSecret({
    authorization: request.headers.get("authorization"),
    revalidateSecret: request.headers.get("x-revalidate-secret"),
  });

  if (!verifyRevalidateSecret(providedSecret, configuredSecret)) {
    logger.warn("revalidate_unauthorized");
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let body: RevalidateRequestBody = {};
  try {
    const raw = await request.text();
    if (raw.trim()) {
      body = JSON.parse(raw) as RevalidateRequestBody;
    }
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const raceSlugs = Array.isArray(body.raceSlugs)
    ? body.raceSlugs.filter((s): s is string => typeof s === "string" && s.trim().length > 0)
    : [];

  const pathSet = new Set<string>();
  if (body.preset !== undefined) {
    if (!isRevalidatePreset(body.preset)) {
      return NextResponse.json(
        { ok: false, error: "Invalid preset; expected hakone-2027, new-year-ekiden-2027, or all-2027" },
        { status: 400 },
      );
    }
    for (const p of resolveRevalidatePresetPaths(body.preset, raceSlugs)) {
      pathSet.add(p);
    }
  }

  for (const p of normalizeExplicitRevalidatePaths(body.paths)) {
    pathSet.add(p);
  }

  if (pathSet.size === 0) {
    for (const p of resolveRevalidatePresetPaths("all-2027", raceSlugs)) {
      pathSet.add(p);
    }
  }

  const pathsToRevalidate = Array.from(pathSet).slice(0, MAX_REVALIDATE_PATHS);

  const shouldClearServerCache = body.clearServerCache !== false;
  const clearedCachePrefixes: string[] = [];
  if (shouldClearServerCache) {
    for (const prefix of REVALIDATE_CACHE_PREFIXES) {
      clearCachedValuesByPrefix(prefix);
      clearedCachePrefixes.push(prefix);
    }
  }

  for (const path of pathsToRevalidate) {
    revalidatePath(path);
  }

  logger.info("revalidate_completed", {
    preset: isRevalidatePreset(body.preset) ? body.preset : null,
    revalidated_count: pathsToRevalidate.length,
    cleared_cache_prefixes: clearedCachePrefixes.length,
  });

  return NextResponse.json({
    ok: true,
    clearedCachePrefixes,
    revalidatedCount: pathsToRevalidate.length,
    revalidatedPaths: pathsToRevalidate,
    timestamp: new Date().toISOString(),
  });
}
