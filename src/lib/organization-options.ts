import type { OrganizationType } from "@prisma/client";
import { getScopeVersion } from "@/lib/cache-invalidation";
import { prisma } from "@/lib/prisma";
import { publicOrganizationTypes } from "@/lib/public-organizations";
import { getCachedValue } from "@/lib/server-cache";

export type OrganizationFilterOption = {
  id: string;
  label: string;
  slug: string;
  type: OrganizationType;
};

const ORGANIZATION_OPTIONS_CACHE_TTL_MS = 1000 * 60 * 10;

export function isAllowedPlayerOrganizationType(value: string | null | undefined): value is OrganizationType {
  return Boolean(value && publicOrganizationTypes.includes(value as OrganizationType));
}

export async function getOrganizationFilterOptions(
  organizationType: OrganizationType,
): Promise<OrganizationFilterOption[]> {
  const scopeVersion = await getScopeVersion("players-filter");

  return getCachedValue(
    `players:organization-options:${organizationType}:${scopeVersion}`,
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
          shortName: true,
          slug: true,
          type: true,
        },
        orderBy: [{ nameJa: "asc" }],
      });

      return organizations.map((organization) => ({
        id: organization.id,
        label: organization.shortName ?? organization.nameJa,
        slug: organization.slug,
        type: organization.type,
      }));
    },
  );
}
