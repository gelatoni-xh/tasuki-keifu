import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (q.length < 1) {
    return NextResponse.json({ results: [] });
  }

  const compact = q.replace(/[\s　]+/g, "");
  const people = await prisma.person.findMany({
    where: {
      OR: [
        { displayNameJa: { contains: q, mode: "insensitive" } },
        { displayNameJaSearch: { contains: compact, mode: "insensitive" } },
        { displayNameKana: { contains: q, mode: "insensitive" } },
        { displayNameRoman: { contains: q, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      slug: true,
      displayNameJa: true,
      displayNameKana: true,
      displayNameRoman: true,
      _count: {
        select: { raceResults: true },
      },
    },
    orderBy: [{ raceResults: { _count: "desc" } }, { displayNameJa: "asc" }],
    take: 10,
  });

  return NextResponse.json({
    results: people.map((p) => ({
      id: p.id,
      slug: p.slug,
      displayNameJa: p.displayNameJa,
      displayNameKana: p.displayNameKana,
      displayNameRoman: p.displayNameRoman,
    })),
  });
}
