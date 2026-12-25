import { NextResponse } from "next/server";
import { isLocale, type Locale } from "@/lib/i18n";
import { searchRelationsLabPeople } from "@/lib/relations-lab-server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const localeParam = searchParams.get("locale") ?? "ja";
  const locale: Locale = isLocale(localeParam) ? localeParam : "ja";
  const query = searchParams.get("q") ?? "";
  const minOrgRaw = Number(searchParams.get("minOrg") ?? "3");
  const minOrg = Number.isFinite(minOrgRaw) && minOrgRaw >= 3 ? Math.min(minOrgRaw, 50) : 3;
  const limitRaw = Number(searchParams.get("limit") ?? "30");
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, limitRaw), 60) : 30;

  const people = await searchRelationsLabPeople({ locale, query, minOrg, limit });

  return NextResponse.json(
    { people },
    {
      headers: {
        "Cache-Control": "public, max-age=120, stale-while-revalidate=600",
      },
    },
  );
}
