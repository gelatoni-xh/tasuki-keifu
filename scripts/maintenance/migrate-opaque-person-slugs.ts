import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import {
  buildReadablePersonSlug,
  FORMER_SLUG_LANGUAGE,
  resolveUniquePersonSlug,
} from "../../src/lib/person-slug";

function parseArgs(argv: string[]) {
  const apply = argv.includes("--apply");
  const limitArg = argv.find((arg) => arg.startsWith("--limit="));
  const limit = limitArg ? Number(limitArg.split("=")[1]) : 500;
  const minResultsArg = argv.find((arg) => arg.startsWith("--min-results="));
  const minResults = minResultsArg ? Number(minResultsArg.split("=")[1]) : 5;
  return {
    apply,
    limit: Number.isFinite(limit) && limit > 0 ? limit : 500,
    minResults: Number.isFinite(minResults) && minResults >= 0 ? minResults : 5,
  };
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }

  const { apply, limit, minResults } = parseArgs(process.argv.slice(2));
  const pool = new Pool({ connectionString: databaseUrl });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const existingPeople = await prisma.person.findMany({
      select: { slug: true },
    });
    const usedSlugs = new Set(existingPeople.map((p) => p.slug));

    const candidates = await prisma.person.findMany({
      where: {
        slug: { startsWith: "person-" },
        displayNameRoman: { not: null },
      },
      select: {
        id: true,
        slug: true,
        displayNameJa: true,
        displayNameRoman: true,
        _count: {
          select: {
            raceResults: true,
            personalBests: true,
            memberships: true,
          },
        },
      },
    });

    const eligible = candidates
      .filter((p) => p._count.raceResults >= minResults || p._count.personalBests >= 1)
      .sort(
        (a, b) =>
          b._count.raceResults - a._count.raceResults ||
          b._count.personalBests - a._count.personalBests ||
          b._count.memberships - a._count.memberships ||
          a.slug.localeCompare(b.slug),
      );

    const plan: Array<{
      id: string;
      displayNameJa: string;
      oldSlug: string;
      newSlug: string;
      results: number;
      pbs: number;
    }> = [];
    let skippedInvalidRoman = 0;

    for (const person of eligible) {
      if (plan.length >= limit) {
        break;
      }
      const baseSlug = buildReadablePersonSlug(person.displayNameRoman);
      if (!baseSlug) {
        skippedInvalidRoman += 1;
        continue;
      }
      const newSlug = resolveUniquePersonSlug(baseSlug, usedSlugs);
      plan.push({
        id: person.id,
        displayNameJa: person.displayNameJa,
        oldSlug: person.slug,
        newSlug,
        results: person._count.raceResults,
        pbs: person._count.personalBests,
      });
    }

    console.log(
      JSON.stringify({
        mode: apply ? "apply" : "dry-run",
        totalOpaqueWithRoman: candidates.length,
        eligibleCount: eligible.length,
        plannedCount: plan.length,
        skippedInvalidRoman,
        sample: plan.slice(0, 15),
      }, null, 2),
    );

    if (!apply) {
      return;
    }

    let migrated = 0;
    for (const item of plan) {
      await prisma.$transaction(async (tx) => {
        const existingAlias = await tx.nameVariant.findFirst({
          where: {
            personId: item.id,
            value: item.oldSlug,
            language: FORMER_SLUG_LANGUAGE,
            type: "former",
          },
          select: { id: true },
        });
        if (!existingAlias) {
          await tx.nameVariant.create({
            data: {
              personId: item.id,
              value: item.oldSlug,
              language: FORMER_SLUG_LANGUAGE,
              type: "former",
              isPrimary: false,
            },
          });
        }
        await tx.person.update({
          where: { id: item.id },
          data: { slug: item.newSlug },
        });
      });
      migrated += 1;
    }

    const now = new Date();
    for (const scope of ["sitemap", "player-detail", "players-list"]) {
      await prisma.cacheInvalidation.upsert({
        where: { scope },
        update: { version: now },
        create: { scope, version: now },
      });
    }

    console.log(`Migration complete: migrated=${migrated}, invalidated scopes=sitemap,player-detail,players-list`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
