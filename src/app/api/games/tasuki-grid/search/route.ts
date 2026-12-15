import { NextResponse } from "next/server";
import { buildPersonSearchWhere } from "@/lib/multilingual-search";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const searchWhere = buildPersonSearchWhere(q);
  if (!searchWhere) {
    return NextResponse.json({ results: [] });
  }

  // Strictly scoped to the 333 official 103rd Hakone Ekiden team entry athletes!
  const people = await prisma.person.findMany({
    where: {
      AND: [
        {
          raceResults: {
            some: {
              race: { slug: "hakone-ekiden-103-team-entry" },
            },
          },
        },
        searchWhere,
      ],
    },
    select: {
      id: true,
      slug: true,
      displayNameJa: true,
      displayNameKana: true,
      displayNameRoman: true,
    },
    orderBy: [{ displayNameJa: "asc" }],
    take: 10,
  });

  return NextResponse.json({
    results: people,
  });
}
