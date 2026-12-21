import type { Locale } from "@/lib/i18n";

const FALLBACK_ORDER: readonly Locale[] = ["ja", "en", "zh", "zh-Hant", "ko"];

function pickLocalizedString(value: unknown, locale: Locale): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  const candidates: Locale[] = [locale, ...FALLBACK_ORDER.filter((l) => l !== locale)];
  for (const key of candidates) {
    const raw = record[key];
    if (typeof raw === "string") {
      const trimmed = raw.trim();
      if (trimmed.length > 0) {
        return trimmed;
      }
    }
  }
  return null;
}

/**
 * Resolve the 5-locale inclusion/filtering scope note for a competition edition.
 * Edition-level note takes precedence over competition-level note.
 */
export function resolveLocalizedInclusionNote(
  editionInclusionNote: unknown,
  competitionInclusionNote: unknown,
  locale: Locale,
): string | null {
  return (
    pickLocalizedString(editionInclusionNote, locale) ??
    pickLocalizedString(competitionInclusionNote, locale)
  );
}
