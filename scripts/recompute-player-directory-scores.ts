import { prisma } from "./lib/prisma";
import { recomputePlayerDirectoryScores } from "../src/lib/player-directory-ranking";

function parsePersonIds(argv: string[]): string[] | undefined {
  const ids: string[] = [];

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--person-id" && argv[index + 1]) {
      ids.push(argv[index + 1]!);
      index += 1;
    } else if (arg?.startsWith("--person-id=")) {
      const value = arg.slice("--person-id=".length).trim();
      if (value) {
        ids.push(value);
      }
    }
  }

  return ids.length > 0 ? ids : undefined;
}

async function main() {
  const personIds = parsePersonIds(process.argv.slice(2));
  const startedAt = Date.now();
  const { updatedCount } = await recomputePlayerDirectoryScores(prisma, personIds);

  const topPreview = await prisma.person.findMany({
    orderBy: [
      { directoryScore: "desc" },
      { latestRaceAt: { sort: "desc", nulls: "last" } },
      { displayNameJa: "asc" },
    ],
    take: 10,
    select: {
      slug: true,
      displayNameJa: true,
      directoryScore: true,
      latestRaceAt: true,
    },
  });

  console.log(
    JSON.stringify(
      {
        scope: personIds ? "incremental" : "full",
        requestedIds: personIds?.length ?? null,
        updatedCount,
        durationMs: Date.now() - startedAt,
        top10: topPreview.map((person) => ({
          slug: person.slug,
          name: person.displayNameJa,
          directoryScore: person.directoryScore,
          latestRaceAt: person.latestRaceAt?.toISOString().slice(0, 10) ?? null,
        })),
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error("Failed to recompute player directory scores:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
