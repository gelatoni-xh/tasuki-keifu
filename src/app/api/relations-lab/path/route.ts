import { NextResponse } from "next/server";
import { isLocale, type Locale } from "@/lib/i18n";
import { computeRelationsLabPath } from "@/lib/relations-lab-server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const localeParam = searchParams.get("locale") ?? "ja";
  const locale: Locale = isLocale(localeParam) ? localeParam : "ja";
  const from = (searchParams.get("from") ?? "").trim();
  const to = (searchParams.get("to") ?? "").trim();
  const minOrgRaw = Number(searchParams.get("minOrg") ?? "3");
  const minOrg = Number.isFinite(minOrgRaw) && minOrgRaw >= 3 ? Math.min(minOrgRaw, 50) : 3;

  if (!from || !to) {
    return NextResponse.json(
      { found: false, samePerson: false, from: null, to: null, hops: [], people: [] },
      { status: 400 },
    );
  }

  const result = await computeRelationsLabPath({ locale, from, to, minOrg });

  return NextResponse.json(result, {
    headers: {
      "Cache-Control": "public, max-age=120, stale-while-revalidate=600",
    },
  });
}
