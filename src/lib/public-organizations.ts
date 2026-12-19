import type { OrganizationType } from "@prisma/client";

export const publicOrganizationTypes: OrganizationType[] = [
  "junior_high_school",
  "high_school",
  "university",
  "prefecture_representative",
  "student_union_select",
  "corporate_team",
  "club",
];

export function isPublicOrganizationType(type: OrganizationType | null | undefined) {
  if (!type) {
    return false;
  }

  return publicOrganizationTypes.includes(type);
}
