import { getScopeVersion } from "@/lib/cache-invalidation";
import {
  buildEkiden2027SpotlightIndex,
  type Ekiden2027SpotlightIndex,
  type OrganizationEkiden2027Spotlight,
  type PlayerEkiden2027EntryBadge,
} from "@/lib/ekiden-2027-spotlight-builder";
import {
  getHakone103EntryData,
  getHakone103LegLineupData,
  getNewYear71EntryData,
  getNewYear71LegLineupData,
} from "@/lib/seo-hubs";
import { getCachedValue } from "@/lib/server-cache";

export * from "@/lib/ekiden-2027-spotlight-builder";

const SPOTLIGHT_CACHE_TTL_MS = 1000 * 60 * 15;

async function getEkiden2027SpotlightIndex(): Promise<Ekiden2027SpotlightIndex> {
  const scopeVersion = await getScopeVersion("competition-detail");
  return getCachedValue(`ekiden-2027-spotlight:v2:${scopeVersion}`, SPOTLIGHT_CACHE_TTL_MS, async () => {
    const [hakoneEntry, newYearEntry] = await Promise.all([
      getHakone103EntryData(),
      getNewYear71EntryData(),
    ]);
    const [hakoneLineup, newYearLineup] = await Promise.all([
      getHakone103LegLineupData(hakoneEntry.teams),
      getNewYear71LegLineupData(newYearEntry.teams),
    ]);
    return buildEkiden2027SpotlightIndex({
      hakoneTeams: hakoneEntry.teams,
      hakoneLineup,
      newYearTeams: newYearEntry.teams,
      newYearLineup,
    });
  });
}

export async function getOrganizationEkiden2027Spotlight(
  orgSlug: string,
): Promise<OrganizationEkiden2027Spotlight | null> {
  try {
    const index = await getEkiden2027SpotlightIndex();
    return index.byOrgSlug.get(orgSlug) ?? null;
  } catch {
    return null;
  }
}

export async function getPlayerEkiden2027Badges(
  personId: string,
): Promise<PlayerEkiden2027EntryBadge[]> {
  try {
    const index = await getEkiden2027SpotlightIndex();
    return index.byPersonId.get(personId) ?? [];
  } catch {
    return [];
  }
}
