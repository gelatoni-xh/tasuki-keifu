import { Client } from "pg";
import { loadWorkspaceEnv } from "./lib/load-env";

loadWorkspaceEnv();

const FOREIGN_NAME_REGEX = "^[ァ-ヶー・A-Za-z .'-]+$";

async function main() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to audit ranking nationalities.");
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();

  try {
    const [untaggedRes, dirtyRes] = await Promise.all([
      client.query<{
        id: string;
        slug: string;
        displayNameJa: string;
        appearances: string;
      }>(
        `
        WITH pb_candidates AS (
          SELECT DISTINCT ON (pb.discipline, pb."personId")
            pb.discipline::text AS src,
            pb."personId",
            pb.mark,
            ROW_NUMBER() OVER (PARTITION BY pb.discipline ORDER BY pb."markMillis" ASC, pb."achievedOn" DESC NULLS LAST) AS rn
          FROM public."PersonalBest" pb
          WHERE pb.discipline IN ('m5000', 'm10000', 'half_marathon') AND pb."markMillis" > 0
        ),
        pb_top AS (
          SELECT "personId", string_agg(src || '#' || rn || '(' || mark || ')', ', ') AS appearances
          FROM pb_candidates
          WHERE rn <= 150
          GROUP BY "personId"
        ),
        hakone_candidates AS (
          SELECT
            r.leg,
            rr."personId",
            rr.mark,
            ROW_NUMBER() OVER (PARTITION BY r.leg ORDER BY rr."markMillis" ASC, rr.rank ASC NULLS LAST) AS rn
          FROM public."RaceResult" rr
          JOIN public."Race" r ON r.id = rr."raceId"
          JOIN public."CompetitionEdition" ce ON ce.id = r."competitionEditionId"
          WHERE ce.slug LIKE 'hakone-ekiden-%' AND rr."markMillis" > 0 AND rr.mark IS NOT NULL AND r.leg BETWEEN 1 AND 10
        ),
        hakone_top AS (
          SELECT "personId", string_agg('hakone-L' || leg || '#' || rn || '(' || mark || ')', ', ') AS appearances
          FROM hakone_candidates
          WHERE rn <= 20
          GROUP BY "personId"
        ),
        combined AS (
          SELECT COALESCE(p."personId", h."personId") AS "personId",
                 concat_ws('; ', p.appearances, h.appearances) AS appearances
          FROM pb_top p
          FULL OUTER JOIN hakone_top h ON p."personId" = h."personId"
        )
        SELECT per.id, per.slug, per."displayNameJa", c.appearances
        FROM combined c
        JOIN public."Person" per ON per.id = c."personId"
        WHERE per.nationality IS NULL AND per."displayNameJa" ~ $1
        ORDER BY per."displayNameJa"
        `,
        [FOREIGN_NAME_REGEX],
      ),
      client.query<{
        id: string;
        slug: string;
        displayNameJa: string;
        nationality: string;
      }>(
        `
        SELECT id, slug, "displayNameJa", nationality
        FROM public."Person"
        WHERE nationality IS NOT NULL AND nationality !~ '^[A-Z]{3}$'
        ORDER BY "displayNameJa"
        `,
      ),
    ]);

    const issues = untaggedRes.rows.length + dirtyRes.rows.length;
    console.log(
      JSON.stringify(
        {
          ok: issues === 0,
          untaggedForeignInRankings: untaggedRes.rows,
          nonIsoNationalities: dirtyRes.rows,
        },
        null,
        2,
      ),
    );

    if (issues > 0) {
      process.exitCode = 1;
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
