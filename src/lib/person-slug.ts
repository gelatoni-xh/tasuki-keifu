export const FORMER_SLUG_LANGUAGE = "slug";

/**
 * Convert a romanized athlete name (e.g. "MASHIKO Yota", "SHIOJIRI Kazuya")
 * into a clean, readable ASCII URL slug (e.g. "mashiko-yota", "shiojiri-kazuya").
 * Returns null if the input is missing, single-word/incomplete, or unsafe.
 */
export function buildReadablePersonSlug(displayNameRoman: string | null | undefined): string | null {
  if (!displayNameRoman) {
    return null;
  }

  const normalized = displayNameRoman
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!normalized || normalized.length < 4 || normalized.length > 64) {
    return null;
  }

  if (normalized.startsWith("person-")) {
    return null;
  }

  const parts = normalized.split("-").filter(Boolean);
  if (parts.length < 2) {
    return null;
  }

  if (!parts.some((part) => /[a-z]{2,}/.test(part))) {
    return null;
  }

  return normalized;
}

export function resolveUniquePersonSlug(baseSlug: string, usedSlugs: Set<string>): string {
  if (!usedSlugs.has(baseSlug)) {
    usedSlugs.add(baseSlug);
    return baseSlug;
  }

  let suffix = 2;
  while (usedSlugs.has(`${baseSlug}-${suffix}`)) {
    suffix += 1;
  }

  const uniqueSlug = `${baseSlug}-${suffix}`;
  usedSlugs.add(uniqueSlug);
  return uniqueSlug;
}

export async function resolveFormerPersonSlug(slug: string): Promise<string | null> {
  if (!slug) {
    return null;
  }

  try {
    const { prisma } = await import("@/lib/prisma");
    const match = await prisma.nameVariant.findFirst({
      where: {
        value: slug,
        language: FORMER_SLUG_LANGUAGE,
        type: "former",
        personId: { not: null },
      },
      select: {
        person: {
          select: { slug: true },
        },
      },
    });

    const targetSlug = match?.person?.slug ?? null;
    if (!targetSlug || targetSlug === slug) {
      return null;
    }

    return targetSlug;
  } catch {
    return null;
  }
}

export async function resolveFormerOrganizationSlug(slug: string): Promise<string | null> {
  if (!slug) {
    return null;
  }

  try {
    const { prisma } = await import("@/lib/prisma");
    const match = await prisma.nameVariant.findFirst({
      where: {
        value: slug,
        language: FORMER_SLUG_LANGUAGE,
        type: "former",
        organizationId: { not: null },
      },
      select: {
        organization: {
          select: { slug: true },
        },
      },
    });

    const targetSlug = match?.organization?.slug ?? null;
    if (!targetSlug || targetSlug === slug) {
      return null;
    }

    return targetSlug;
  } catch {
    return null;
  }
}
