import { localizeOrganizationName } from "@/lib/entity-localization";
import { type Locale } from "@/lib/i18n";
import type { OrganizationType } from "@prisma/client";
import { getScopeVersion } from "@/lib/cache-invalidation";
import { prisma } from "@/lib/prisma";
import { publicOrganizationTypes } from "@/lib/public-organizations";
import { getCachedValue } from "@/lib/server-cache";

export type OrganizationFilterOption = {
  id: string;
  label: string;
  searchText: string;
  slug: string;
  type: OrganizationType;
};

const ORGANIZATION_OPTIONS_CACHE_TTL_MS = 1000 * 60 * 10;

export function isAllowedPlayerOrganizationType(value: string | null | undefined): value is OrganizationType {
  return Boolean(value && publicOrganizationTypes.includes(value as OrganizationType));
}

export async function getOrganizationFilterOptions(
  organizationType: OrganizationType,
  locale: Locale = "ja",
): Promise<OrganizationFilterOption[]> {
  const scopeVersion = await getScopeVersion("players-filter");

  return getCachedValue(
    `players:organization-options:${organizationType}:${locale}:${scopeVersion}`,
    ORGANIZATION_OPTIONS_CACHE_TTL_MS,
    async () => {
      const organizations = await prisma.organization.findMany({
        where: {
          type: organizationType,
          OR: [{ memberships: { some: {} } }, { raceResults: { some: { organizationId: { not: null } } } }],
        },
        select: {
          id: true,
          nameJa: true,
          nameKana: true,
          nameRoman: true,
          nameZh: true,
          nameEn: true,
          shortName: true,
          slug: true,
          type: true,
        },
        orderBy: [{ nameJa: "asc" }],
      });

      return organizations.map((organization) => {
        const label =
          locale === "ja" && organization.shortName
            ? organization.shortName
            : localizeOrganizationName(organization, locale);

        return {
          id: organization.id,
          label,
          searchText: [
            label,
            organization.nameJa,
            organization.shortName,
            organization.nameKana,
            organization.nameRoman,
            organization.nameZh,
            organization.nameEn,
            organization.slug.replace(/-/g, " "),
            localizeOrganizationName(organization, "zh"),
            localizeOrganizationName(organization, "zh-Hant"),
            localizeOrganizationName(organization, "en"),
            localizeOrganizationName(organization, "ko"),
          ]
            .filter(Boolean)
            .join(" ")
            .toLocaleLowerCase(),
          slug: organization.slug,
          type: organization.type,
        };
      });
    },
  );
}
