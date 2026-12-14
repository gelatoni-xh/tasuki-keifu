import type { MetadataRoute } from "next";
import { createLogger } from "@/lib/logger";
import type { Locale } from "@/lib/i18n";
import {
  getIndexableCompetitions,
  getIndexableCompetitionRaces,
  getIndexableOrganizations,
  getIndexablePlayers,
} from "@/lib/search-discovery";
import { buildLocalizedUrl } from "@/lib/site";
import { buildCompetitionRacePath } from "@/lib/competition-races";
import { ENABLE_PUBLIC_RANKINGS, ENABLED_SEO_RANKING_SLUGS, FEATURED_COMPARE_PAIRS, SEO_HUB_SLUGS } from "@/lib/seo-hubs";

export const dynamic = "force-dynamic";

export const sitemapIds = [
  "static",
  "players",
  "competitions",
  "organizations",
  "zh",
  "zh-Hant",
  "ko",
  "en",
] as const;
export type SitemapId = (typeof sitemapIds)[number];
const sitemapLogger = createLogger("sitemap-route");

const localizedSitemapLocales = new Set<Locale>(["zh", "zh-Hant", "ko", "en"]);

function buildStaticEntries(locale: Locale, lastModified: Date): MetadataRoute.Sitemap {
  return [
    {
      url: buildLocalizedUrl(locale),
      lastModified,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: buildLocalizedUrl(locale, "/players"),
      lastModified,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: buildLocalizedUrl(locale, "/competitions"),
      lastModified,
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: buildLocalizedUrl(locale, "/organizations"),
      lastModified,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: buildLocalizedUrl(locale, "/play/grid"),
      lastModified,
      changeFrequency: "daily",
      priority: 0.9,
    },
    ...SEO_HUB_SLUGS.map((slug) => ({
      url: buildLocalizedUrl(locale, `/hubs/${slug}`),
      lastModified,
      changeFrequency: "daily" as const,
      priority: 0.95,
    })),
    ...(ENABLE_PUBLIC_RANKINGS
      ? [
          {
            url: buildLocalizedUrl(locale, "/rankings"),
            lastModified,
            changeFrequency: "weekly" as const,
            priority: 0.9,
          },
        ]
      : []),
    ...ENABLED_SEO_RANKING_SLUGS.map((slug) => ({
      url: buildLocalizedUrl(locale, `/rankings/${slug}`),
      lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...FEATURED_COMPARE_PAIRS.map((pair) => ({
      url: buildLocalizedUrl(locale, `/compare/${pair}`),
      lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.75,
    })),
  ];
}

function getMostRecentUpdatedAt(items: Array<{ updatedAt: Date }>) {
  return items.reduce<Date | null>((latest, item) => {
    if (!latest || item.updatedAt > latest) {
      return item.updatedAt;
    }

    return latest;
  }, null);
}

async function getLatestIndexableUpdatedAt() {
  const [players, competitions, organizations] = await Promise.all([
    getIndexablePlayers(),
    getIndexableCompetitions(),
    getIndexableOrganizations(),
  ]);

  return getMostRecentUpdatedAt([
    ...players,
    ...competitions,
    ...organizations,
  ]);
}

export async function getSitemapLastModified(id: SitemapId) {
  if (id === "static" || localizedSitemapLocales.has(id as Locale)) {
    return (await getLatestIndexableUpdatedAt()) ?? new Date();
  }

  if (id === "players") {
    const players = await getIndexablePlayers();
    return getMostRecentUpdatedAt(players) ?? new Date();
  }

  if (id === "competitions") {
    const [competitions, races] = await Promise.all([getIndexableCompetitions(), getIndexableCompetitionRaces()]);
    return getMostRecentUpdatedAt([...competitions, ...races]) ?? new Date();
  }

  const organizations = await getIndexableOrganizations();
  return getMostRecentUpdatedAt(organizations) ?? new Date();
}

export async function generateSitemaps() {
  sitemapLogger.info("sitemap_index_generated", {
    sitemap_ids: sitemapIds,
  });
  return sitemapIds.map((id) => ({ id }));
}

export default async function sitemap({
  id,
}: {
  id: Promise<SitemapId>;
}): Promise<MetadataRoute.Sitemap> {
  const resolvedId = await id;
  const now = new Date();

  try {
    if (resolvedId === "static") {
      const entries = buildStaticEntries("ja", await getSitemapLastModified("static"));
      sitemapLogger.info("sitemap_generated", {
        sitemap_id: resolvedId,
        entry_count: entries.length,
      });
      return entries;
    }

    if (resolvedId === "players") {
      const players = await getIndexablePlayers();

      const entries = players.map((player) => ({
        url: buildLocalizedUrl("ja", `/players/${player.slug}`),
        lastModified: player.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      }));
      sitemapLogger.info("sitemap_generated", {
        sitemap_id: resolvedId,
        entry_count: entries.length,
      });
      return entries;
    }

    if (resolvedId === "competitions") {
      const [competitions, races] = await Promise.all([getIndexableCompetitions(), getIndexableCompetitionRaces()]);

      const entries = [
        ...competitions.map((competition) => ({
          url: buildLocalizedUrl("ja", `/competitions/${competition.slug}`),
          lastModified: competition.updatedAt,
          changeFrequency: "weekly" as const,
          priority: 0.7,
        })),
        ...races.map((race) => ({
          url: buildLocalizedUrl("ja", buildCompetitionRacePath(race.editionSlug, race.slug)),
          lastModified: race.updatedAt,
          changeFrequency: "weekly" as const,
          priority: 0.6,
        })),
      ];
      sitemapLogger.info("sitemap_generated", {
        sitemap_id: resolvedId,
        entry_count: entries.length,
      });
      return entries;
    }

    if (resolvedId === "organizations") {
      const organizations = await getIndexableOrganizations();

      const entries = organizations.map((organization) => ({
        url: buildLocalizedUrl("ja", `/organizations/${organization.slug}`),
        lastModified: organization.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.6,
      }));
      sitemapLogger.info("sitemap_generated", {
        sitemap_id: resolvedId,
        entry_count: entries.length,
      });
      return entries;
    }

    if (localizedSitemapLocales.has(resolvedId as Locale)) {
      const locale = resolvedId as Locale;
      const [players, competitions, races, organizations] = await Promise.all([
        getIndexablePlayers(),
        getIndexableCompetitions(),
        getIndexableCompetitionRaces(),
        getIndexableOrganizations(),
      ]);
      const latest = getMostRecentUpdatedAt([...players, ...competitions, ...races, ...organizations]) ?? now;
      const entries: MetadataRoute.Sitemap = [
        ...buildStaticEntries(locale, latest),
        ...competitions.map((competition) => ({
          url: buildLocalizedUrl(locale, `/competitions/${competition.slug}`),
          lastModified: competition.updatedAt,
          changeFrequency: "weekly" as const,
          priority: 0.8,
        })),
        ...races.map((race) => ({
          url: buildLocalizedUrl(locale, buildCompetitionRacePath(race.editionSlug, race.slug)),
          lastModified: race.updatedAt,
          changeFrequency: "weekly" as const,
          priority: 0.6,
        })),
        ...organizations.map((organization) => ({
          url: buildLocalizedUrl(locale, `/organizations/${organization.slug}`),
          lastModified: organization.updatedAt,
          changeFrequency: "weekly" as const,
          priority: 0.7,
        })),
        ...players.map((player) => ({
          url: buildLocalizedUrl(locale, `/players/${player.slug}`),
          lastModified: player.updatedAt,
          changeFrequency: "weekly" as const,
          priority: 0.7,
        })),
      ];
      sitemapLogger.info("sitemap_generated", {
        sitemap_id: resolvedId,
        entry_count: entries.length,
      });
      return entries;
    }

    const fallbackEntries = buildStaticEntries("ja", now);
    sitemapLogger.warn("sitemap_generated_with_unknown_id", {
      sitemap_id: resolvedId,
      entry_count: fallbackEntries.length,
    });
    return fallbackEntries;
  } catch (error) {
    sitemapLogger.error("sitemap_generation_failed", {
      sitemap_id: resolvedId,
      error,
    });
    return resolvedId === "static" ? buildStaticEntries("ja", now) : [];
  }
}
