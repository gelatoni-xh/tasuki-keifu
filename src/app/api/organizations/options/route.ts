import { NextResponse } from "next/server";
import {
  getOrganizationFilterOptions,
  isAllowedPlayerOrganizationType,
} from "@/lib/organization-options";

export async function GET(request: Request) {
  const typeParam = new URL(request.url).searchParams.get("type");

  if (!isAllowedPlayerOrganizationType(typeParam)) {
    return NextResponse.json([], {
      headers: {
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
      },
    });
  }

  const options = await getOrganizationFilterOptions(typeParam);

  return NextResponse.json(options, {
    headers: {
      "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
    },
  });
}
