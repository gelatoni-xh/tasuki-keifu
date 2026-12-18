import { isLocale } from "@/lib/i18n";
import { NextResponse } from "next/server";
import {
  getOrganizationFilterOptions,
  isAllowedPlayerOrganizationType,
} from "@/lib/organization-options";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const typeParam = searchParams.get("type");

  if (!isAllowedPlayerOrganizationType(typeParam)) {
    return NextResponse.json([], {
      headers: {
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
      },
    });
  }

  const localeParam = searchParams.get("locale") ?? "ja";
  const options = await getOrganizationFilterOptions(typeParam, isLocale(localeParam) ? localeParam : "ja");

  return NextResponse.json(options, {
    headers: {
      "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
    },
  });
}
