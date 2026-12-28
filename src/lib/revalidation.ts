import { createHash, timingSafeEqual } from "node:crypto";
import { locales } from "@/lib/i18n";

export type RevalidatePreset = "hakone-2027" | "new-year-ekiden-2027" | "all-2027";

const HAKONE_LEG_SLUGS = Array.from({ length: 10 }, (_, idx) => `hakone-leg-${idx + 1}`);

export const REVALIDATE_CACHE_PREFIXES = [
  "cache-scope-version:",
  "seo-hub:",
  "competition:",
  "competitions:",
  "home-discovery:",
  "search-discovery:",
  "seo-ranking:",
  "player:detail:",
] as const;

export const MAX_REVALIDATE_PATHS = 250;

/**
 * Constant-time secret check using SHA-256 digests so lengths are never leaked.
 */
export function verifyRevalidateSecret(
  provided: string | null | undefined,
  configured: string | null | undefined,
): boolean {
  const a = provided?.trim() ?? "";
  const b = configured?.trim() ?? "";
  if (!a || !b) return false;
  const hashA = createHash("sha256").update(a).digest();
  const hashB = createHash("sha256").update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

export function extractBearerOrHeaderSecret(headers: {
  authorization?: string | null;
  revalidateSecret?: string | null;
}): string | null {
  const direct = headers.revalidateSecret?.trim();
  if (direct) return direct;
  const auth = headers.authorization?.trim();
  if (!auth) return null;
  const match = auth.match(/^Bearer\s+(.+)$/i);
  return match ? match[1]!.trim() : null;
}

export function isRevalidatePreset(value: unknown): value is RevalidatePreset {
  return value === "hakone-2027" || value === "new-year-ekiden-2027" || value === "all-2027";
}

function localizedPaths(subpath: string): string[] {
  const normalized = subpath === "/" ? "" : subpath.startsWith("/") ? subpath : `/${subpath}`;
  return locales.map((locale) => `/${locale}${normalized}`);
}

export function resolveRevalidatePresetPaths(
  preset: RevalidatePreset,
  raceSlugs: string[] = [],
): string[] {
  const set = new Set<string>();
  const addLocalized = (subpath: string) => {
    for (const p of localizedPaths(subpath)) set.add(p);
  };

  addLocalized("/");
  addLocalized("/competitions");

  if (preset === "hakone-2027" || preset === "all-2027") {
    addLocalized("/hubs/hakone-2027");
    addLocalized("/competitions/hakone-ekiden-103");
    addLocalized("/rankings");
    for (const legSlug of HAKONE_LEG_SLUGS) {
      addLocalized(`/rankings/${legSlug}`);
    }
    for (const raceSlug of raceSlugs) {
      const trimmed = raceSlug.trim();
      if (trimmed && !trimmed.includes("..")) {
        addLocalized(`/competitions/hakone-ekiden-103/races/${trimmed}`);
      }
    }
  }

  if (preset === "new-year-ekiden-2027" || preset === "all-2027") {
    addLocalized("/hubs/new-year-ekiden-2027");
    addLocalized("/competitions/new-year-ekiden-71");
    for (const raceSlug of raceSlugs) {
      const trimmed = raceSlug.trim();
      if (trimmed && !trimmed.includes("..")) {
        addLocalized(`/competitions/new-year-ekiden-71/races/${trimmed}`);
      }
    }
  }

  return Array.from(set);
}

export function normalizeExplicitRevalidatePaths(rawPaths: unknown): string[] {
  if (!Array.isArray(rawPaths)) return [];
  const valid: string[] = [];
  for (const item of rawPaths) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed.startsWith("/") || trimmed.includes("..") || trimmed.includes("://")) continue;
    valid.push(trimmed);
  }
  return Array.from(new Set(valid));
}
