import { Prisma } from "@prisma/client";
import type { DataStatus, EventDiscipline, OrganizationType } from "@prisma/client";
import { expandMultilingualTextVariants, extractLatinTokens } from "@/lib/multilingual-search";

export const PLAYER_DIRECTORY_SORT_MODES = [
  "featured",
  "recent",
  "pb_10000m",
  "pb_5000m",
  "pb_half",
] as const;

export type PlayerDirectorySortMode = (typeof PLAYER_DIRECTORY_SORT_MODES)[number];

export const DEFAULT_PLAYER_DIRECTORY_SORT: PlayerDirectorySortMode = "featured";

export function parsePlayerDirectorySort(value: string | undefined): PlayerDirectorySortMode {
  if (value && (PLAYER_DIRECTORY_SORT_MODES as readonly string[]).includes(value)) {
    return value as PlayerDirectorySortMode;
  }

  return DEFAULT_PLAYER_DIRECTORY_SORT;
}

export function isNonDefaultPlayerSort(sort: PlayerDirectorySortMode): boolean {
  return sort !== DEFAULT_PLAYER_DIRECTORY_SORT;
}

export function getPersonalBestSortDiscipline(sort: PlayerDirectorySortMode): EventDiscipline | null {
  switch (sort) {
    case "pb_10000m":
      return "m10000";
    case "pb_5000m":
      return "m5000";
    case "pb_half":
      return "half_marathon";
    default:
      return null;
  }
}

export const PB_QUALITY_BENCHMARKS: Record<
  "m5000" | "m10000" | "half_marathon" | "marathon" | "m3000sc" | "m1500",
  { floorMs: number; rangeMs: number; maxPoints: number }
> = {
  m5000: { floorMs: 875000, rangeMs: 95000, maxPoints: 100 },
  m10000: { floorMs: 1830000, rangeMs: 210000, maxPoints: 100 },
  half_marathon: { floorMs: 3960000, rangeMs: 390000, maxPoints: 100 },
  marathon: { floorMs: 8220000, rangeMs: 720000, maxPoints: 100 },
  m3000sc: { floorMs: 545000, rangeMs: 60000, maxPoints: 100 },
  m1500: { floorMs: 232000, rangeMs: 17000, maxPoints: 90 },
};

/**
 * Pure mirror of the SQL PB quality scoring formula for unit testing and inspection.
 * Ranks athletes by their top two disciplines (best * 1.6 + second * 0.8) so specialists
 * with 2-3 elite events are not penalized against multi-event veterans.
 */
export function scorePersonalBestQuality(
  pbs: Array<{ discipline: string; markMillis: number | null }>,
): number {
  const bestByDiscipline = new Map<string, number>();

  for (const pb of pbs) {
    if (pb.markMillis === null || !(pb.discipline in PB_QUALITY_BENCHMARKS)) {
      continue;
    }

    const existing = bestByDiscipline.get(pb.discipline);
    if (existing === undefined || pb.markMillis < existing) {
      bestByDiscipline.set(pb.discipline, pb.markMillis);
    }
  }

  const disciplineScores = [...bestByDiscipline.entries()]
    .map(([discipline, bestMs]) => {
      const benchmark = PB_QUALITY_BENCHMARKS[discipline as keyof typeof PB_QUALITY_BENCHMARKS];
      const raw = Math.round(((benchmark.floorMs - bestMs) * benchmark.maxPoints) / benchmark.rangeMs);
      return Math.max(0, Math.min(benchmark.maxPoints, raw));
    })
    .sort((left, right) => right - left);

  const primary = disciplineScores[0] ?? 0;
  const secondary = disciplineScores[1] ?? 0;

  return Math.round(primary * 1.6 + secondary * 0.8);
}

export type PlayerSearchCandidate = {
  id: string;
  slug: string;
  displayNameJa: string;
  displayNameJaSearch: string;
  displayNameKana: string | null;
  displayNameRoman: string | null;
  displayNameZh: string | null;
  displayNameEn: string | null;
  directoryScore: number;
  latestRaceAt: Date | null;
  nameVariants?: Array<{ value: string }>;
  bestSortPbMillis?: number | null;
};

function compactText(value: string): string {
  return value.toLocaleLowerCase().replace(/[\s　・･\-_]+/g, "");
}

/**
 * Scores how closely a player's name matches a search query:
 * 4 = exact match on primary display name (Ja/Search/Zh/En/Kana/Roman/Slug)
 * 3 = exact match on name variant or exact unordered Latin full-name tokens
 * 2 = prefix match on primary display name (or all Latin tokens match word prefixes)
 * 1 = prefix match on name variant
 * 0 = substring match
 */
export function scorePersonSearchRelevance(candidate: PlayerSearchCandidate, rawQuery: string): number {
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return 0;
  }

  const variants = expandMultilingualTextVariants(trimmed);
  const queryForms = variants
    .map((variant) => ({
      lower: variant.trim().toLocaleLowerCase(),
      compact: compactText(variant),
    }))
    .filter((form) => Boolean(form.lower || form.compact));

  const primaryFields = [
    candidate.displayNameJa,
    candidate.displayNameJaSearch,
    candidate.displayNameKana,
    candidate.displayNameRoman,
    candidate.displayNameZh,
    candidate.displayNameEn,
    candidate.slug,
  ]
    .filter((field): field is string => Boolean(field && field.trim()))
    .map((field) => ({
      lower: field.trim().toLocaleLowerCase(),
      compact: compactText(field),
    }));

  const variantFields = (candidate.nameVariants ?? [])
    .map((entry) => entry.value)
    .filter((field): field is string => Boolean(field && field.trim()))
    .map((field) => ({
      lower: field.trim().toLocaleLowerCase(),
      compact: compactText(field),
    }));

  let best = 0;

  for (const queryForm of queryForms) {
    for (const field of primaryFields) {
      if (
        (queryForm.lower && field.lower === queryForm.lower) ||
        (queryForm.compact && field.compact === queryForm.compact)
      ) {
        return 4;
      }

      if (
        best < 2 &&
        ((queryForm.lower && field.lower.startsWith(queryForm.lower)) ||
          (queryForm.compact && field.compact.startsWith(queryForm.compact)))
      ) {
        best = 2;
      }
    }

    for (const field of variantFields) {
      if (
        best < 3 &&
        ((queryForm.lower && field.lower === queryForm.lower) ||
          (queryForm.compact && field.compact === queryForm.compact))
      ) {
        best = 3;
      } else if (
        best < 1 &&
        ((queryForm.lower && field.lower.startsWith(queryForm.lower)) ||
          (queryForm.compact && field.compact.startsWith(queryForm.compact)))
      ) {
        best = 1;
      }
    }
  }

  // Handle order-independent Romaji / English queries (e.g., "Asahi Kuroda" vs "Kuroda Asahi")
  const latinTokens = extractLatinTokens(trimmed);
  if (latinTokens.length >= 2) {
    const latinSources = [candidate.displayNameRoman, candidate.displayNameEn, candidate.slug].filter(
      (field): field is string => Boolean(field && field.trim()),
    );

    for (const source of latinSources) {
      const sourceTokens = source
        .toLocaleLowerCase()
        .split(/[\s　\-_.]+/)
        .filter(Boolean);

      if (sourceTokens.length === latinTokens.length && latinTokens.every((token) => sourceTokens.includes(token))) {
        best = Math.max(best, 3);
      } else if (latinTokens.every((token) => sourceTokens.some((word) => word.startsWith(token)))) {
        best = Math.max(best, 2);
      }
    }
  }

  return best;
}

function compareNullableDateDesc(left: Date | null, right: Date | null): number {
  const leftTime = left ? left.getTime() : Number.NEGATIVE_INFINITY;
  const rightTime = right ? right.getTime() : Number.NEGATIVE_INFINITY;
  if (leftTime === rightTime) {
    return 0;
  }

  return rightTime - leftTime;
}

function compareNullableMillisAsc(left: number | null | undefined, right: number | null | undefined): number {
  const leftMs = left ?? Number.POSITIVE_INFINITY;
  const rightMs = right ?? Number.POSITIVE_INFINITY;
  if (leftMs === rightMs) {
    return 0;
  }

  return leftMs - rightMs;
}

export function comparePlayerDirectoryCandidates(
  left: PlayerSearchCandidate,
  right: PlayerSearchCandidate,
  sort: PlayerDirectorySortMode,
  rawQuery = "",
): number {
  const hasQuery = Boolean(rawQuery.trim());
  const leftRelevance = hasQuery ? scorePersonSearchRelevance(left, rawQuery) : 0;
  const rightRelevance = hasQuery ? scorePersonSearchRelevance(right, rawQuery) : 0;

  if (sort === "featured") {
    if (hasQuery && leftRelevance !== rightRelevance) {
      return rightRelevance - leftRelevance;
    }
  } else if (sort === "recent") {
    const dateDelta = compareNullableDateDesc(left.latestRaceAt, right.latestRaceAt);
    if (dateDelta !== 0) {
      return dateDelta;
    }
    if (hasQuery && leftRelevance !== rightRelevance) {
      return rightRelevance - leftRelevance;
    }
  } else {
    const pbDelta = compareNullableMillisAsc(left.bestSortPbMillis, right.bestSortPbMillis);
    if (pbDelta !== 0) {
      return pbDelta;
    }
    if (hasQuery && leftRelevance !== rightRelevance) {
      return rightRelevance - leftRelevance;
    }
  }

  if (left.directoryScore !== right.directoryScore) {
    return right.directoryScore - left.directoryScore;
  }

  const dateDelta = compareNullableDateDesc(left.latestRaceAt, right.latestRaceAt);
  if (dateDelta !== 0) {
    return dateDelta;
  }

  return left.displayNameJa.localeCompare(right.displayNameJa, "ja");
}

type RecomputeClient = {
  $executeRaw: (query: Prisma.Sql) => Promise<number>;
  cacheInvalidation?: {
    upsert: (args: {
      where: { scope: string };
      update: { version: Date };
      create: { scope: string; version: Date };
    }) => Promise<unknown>;
  };
};

/**
 * Recomputes precomputed Person.directoryScore and Person.latestRaceAt in PostgreSQL.
 * Pass personIds to incrementally update a subset of people, or omit to refresh everyone.
 */
export async function recomputePlayerDirectoryScores(
  db: RecomputeClient,
  personIds?: string[],
): Promise<{ updatedCount: number }> {
  const uniqueIds = personIds ? Array.from(new Set(personIds.filter(Boolean))) : null;
  if (uniqueIds && uniqueIds.length === 0) {
    return { updatedCount: 0 };
  }

  const targetPersonFilter = uniqueIds
    ? Prisma.sql`WHERE p.id = ANY(${uniqueIds}::text[])`
    : Prisma.empty;
  const targetRaceResultFilter = uniqueIds
    ? Prisma.sql`WHERE rr."personId" = ANY(${uniqueIds}::text[])`
    : Prisma.empty;
  const targetPbFilter = uniqueIds
    ? Prisma.sql`AND pb."personId" = ANY(${uniqueIds}::text[])`
    : Prisma.empty;
  const targetMembershipFilter = uniqueIds
    ? Prisma.sql`WHERE "personId" = ANY(${uniqueIds}::text[])`
    : Prisma.empty;

  const updatedCount = await db.$executeRaw(Prisma.sql`
    WITH ref_date AS (
      SELECT COALESCE(MAX("startsAt") FILTER (WHERE "startsAt" <= NOW()), NOW()) AS max_date
      FROM "public"."Race"
    ),
    rr_scored AS (
      SELECT
        rr."personId",
        MAX(r."startsAt") FILTER (
          WHERE rr."isStarter" = true
            AND r."startsAt" IS NOT NULL
            AND r."startsAt" <= NOW()
        ) AS latest_race_at,
        SUM(
          CASE
            WHEN rr."isStarter" = false THEN 0
            ELSE (
              CASE
                WHEN c.slug = 'hakone-ekiden' THEN
                  28
                  + CASE WHEN COALESCE(rr.notes, '') NOT LIKE '%OP%' AND rr.notes LIKE '%区間新%' THEN 55 ELSE 0 END
                  + CASE WHEN COALESCE(rr.notes, '') NOT LIKE '%OP%' AND (rr.notes LIKE '%区間賞%' OR rr.rank = 1) THEN 40
                         WHEN COALESCE(rr.notes, '') NOT LIKE '%OP%' AND rr.rank <= 3 THEN 18
                         ELSE 0 END
                WHEN c.slug IN ('all-japan-university-ekiden', 'izumo-ekiden', 'new-year-ekiden') THEN
                  20
                  + CASE WHEN COALESCE(rr.notes, '') NOT LIKE '%OP%' AND rr.notes LIKE '%区間新%' THEN 40 ELSE 0 END
                  + CASE WHEN COALESCE(rr.notes, '') NOT LIKE '%OP%' AND (rr.notes LIKE '%区間賞%' OR rr.rank = 1) THEN 30
                         WHEN COALESCE(rr.notes, '') NOT LIKE '%OP%' AND rr.rank <= 3 THEN 14
                         ELSE 0 END
                WHEN c.slug IN ('japanese-championships-5000m', 'japanese-championships-10000m', 'mgc') THEN
                  18
                  + CASE WHEN rr.rank = 1 THEN 45
                         WHEN rr.rank <= 3 THEN 25
                         WHEN rr.rank <= 8 THEN 12
                         ELSE 0 END
                WHEN c.slug IN ('national-high-school-ekiden', 'national-prefectural-ekiden-men') THEN
                  10
                  + CASE WHEN rr.notes LIKE '%区間新%' THEN 25 ELSE 0 END
                  + CASE WHEN rr.notes LIKE '%区間賞%' OR rr.rank = 1 THEN 18
                         WHEN rr.rank <= 3 THEN 8
                         ELSE 0 END
                WHEN c.slug IN (
                  'tokyo-marathon',
                  'fukuoka-international-marathon',
                  'osaka-marathon',
                  'beppu-oita-mainichi-marathon',
                  'lake-biwa-mainichi-marathon'
                ) THEN
                  12
                  + CASE WHEN rr.rank = 1 THEN 38
                         WHEN rr.rank <= 3 THEN 22
                         WHEN rr.rank <= 8 THEN 12
                         ELSE 0 END
                ELSE 0
              END
              * CASE
                  WHEN r."startsAt" >= (SELECT max_date FROM ref_date) - INTERVAL '2 years' THEN 1.35
                  WHEN r."startsAt" >= (SELECT max_date FROM ref_date) - INTERVAL '4 years' THEN 1.10
                  ELSE 0.85
                END
            )
          END
        ) AS major_raw,
        LEAST(24, SUM(
          CASE
            WHEN rr."isStarter" = false THEN 0
            WHEN c.slug IN (
              'east-japan-corporate-ekiden',
              'kyushu-corporate-ekiden',
              'kansai-corporate-ekiden',
              'chugoku-corporate-ekiden',
              'chubu-corporate-ekiden',
              'hokuriku-corporate-ekiden',
              'hakone-qualifier',
              'japan-intercollegiate-championships',
              'kanto-intercollegiate-championships',
              'jita-championships-5000m',
              'jita-championships-10000m',
              'kagawa-marugame-half-marathon',
              'japan-student-half-marathon',
              'jita-half-marathon',
              'national-high-school-inter-high',
              'national-junior-high-school-ekiden'
            ) THEN 3
            ELSE 0
          END
        )) AS tier2_score,
        LEAST(10, SUM(
          CASE
            WHEN rr."isStarter" = true AND c.slug NOT IN (
              'hakone-ekiden',
              'all-japan-university-ekiden',
              'izumo-ekiden',
              'new-year-ekiden',
              'japanese-championships-5000m',
              'japanese-championships-10000m',
              'mgc',
              'national-high-school-ekiden',
              'national-prefectural-ekiden-men',
              'tokyo-marathon',
              'fukuoka-international-marathon',
              'osaka-marathon',
              'beppu-oita-mainichi-marathon',
              'lake-biwa-mainichi-marathon',
              'east-japan-corporate-ekiden',
              'kyushu-corporate-ekiden',
              'kansai-corporate-ekiden',
              'chugoku-corporate-ekiden',
              'chubu-corporate-ekiden',
              'hokuriku-corporate-ekiden',
              'hakone-qualifier',
              'japan-intercollegiate-championships',
              'kanto-intercollegiate-championships',
              'jita-championships-5000m',
              'jita-championships-10000m',
              'kagawa-marugame-half-marathon',
              'japan-student-half-marathon',
              'jita-half-marathon',
              'national-high-school-inter-high',
              'national-junior-high-school-ekiden'
            ) THEN 1
            ELSE 0
          END
        )) AS tier3_score
      FROM "public"."RaceResult" rr
      JOIN "public"."Race" r ON r.id = rr."raceId"
      JOIN "public"."CompetitionEdition" ce ON ce.id = r."competitionEditionId"
      JOIN "public"."Competition" c ON c.id = ce."competitionId"
      ${targetRaceResultFilter}
      GROUP BY rr."personId"
    ),
    pb_per_disc AS (
      SELECT
        pb."personId",
        pb.discipline,
        MIN(pb."markMillis") AS best_ms
      FROM "public"."PersonalBest" pb
      WHERE pb."markMillis" IS NOT NULL
        AND pb.discipline IN ('m5000', 'm10000', 'half_marathon', 'marathon', 'm3000sc', 'm1500')
        ${targetPbFilter}
      GROUP BY pb."personId", pb.discipline
    ),
    pb_scored_each AS (
      SELECT
        "personId",
        CASE discipline
          WHEN 'm5000' THEN GREATEST(0, LEAST(100, ROUND((875000 - best_ms) * 100.0 / 95000)))
          WHEN 'm10000' THEN GREATEST(0, LEAST(100, ROUND((1830000 - best_ms) * 100.0 / 210000)))
          WHEN 'half_marathon' THEN GREATEST(0, LEAST(100, ROUND((3960000 - best_ms) * 100.0 / 390000)))
          WHEN 'marathon' THEN GREATEST(0, LEAST(100, ROUND((8220000 - best_ms) * 100.0 / 720000)))
          WHEN 'm3000sc' THEN GREATEST(0, LEAST(100, ROUND((545000 - best_ms) * 100.0 / 60000)))
          WHEN 'm1500' THEN GREATEST(0, LEAST(90, ROUND((232000 - best_ms) * 90.0 / 17000)))
          ELSE 0
        END AS disc_score
      FROM pb_per_disc
    ),
    pb_ranked AS (
      SELECT
        "personId",
        disc_score,
        ROW_NUMBER() OVER (PARTITION BY "personId" ORDER BY disc_score DESC) AS rn
      FROM pb_scored_each
    ),
    pb_scored AS (
      SELECT
        "personId",
        ROUND(
          COALESCE(MAX(disc_score) FILTER (WHERE rn = 1), 0) * 1.6
          + COALESCE(MAX(disc_score) FILTER (WHERE rn = 2), 0) * 0.8
        )::integer AS pb_quality_score
      FROM pb_ranked
      GROUP BY "personId"
    ),
    mem_scored AS (
      SELECT "personId", LEAST(12, COUNT(*) * 3)::integer AS mem_score
      FROM "public"."Membership"
      ${targetMembershipFilter}
      GROUP BY "personId"
    ),
    computed AS (
      SELECT
        p.id,
        (
          CASE WHEN p.status IN ('conflicting', 'missing') THEN -1000 ELSE 0 END
          + CASE WHEN p.type = 'athlete' THEN 0 ELSE -500 END
          + ROUND(16 * SQRT(GREATEST(0, COALESCE(rr.major_raw, 0))))
          + COALESCE(rr.tier2_score, 0)
          + COALESCE(rr.tier3_score, 0)
          + COALESCE(pb.pb_quality_score, 0)
          + COALESCE(ms.mem_score, 0)
          + CASE
              WHEN rr.latest_race_at IS NULL THEN 0
              WHEN rr.latest_race_at >= (SELECT max_date FROM ref_date) - INTERVAL '1 year' THEN 60
              WHEN rr.latest_race_at >= (SELECT max_date FROM ref_date) - INTERVAL '2 years' THEN 35
              WHEN rr.latest_race_at >= (SELECT max_date FROM ref_date) - INTERVAL '3 years' THEN 15
              ELSE 0
            END
        )::integer AS directory_score,
        rr.latest_race_at
      FROM "public"."Person" p
      LEFT JOIN rr_scored rr ON rr."personId" = p.id
      LEFT JOIN pb_scored pb ON pb."personId" = p.id
      LEFT JOIN mem_scored ms ON ms."personId" = p.id
      ${targetPersonFilter}
    )
    UPDATE "public"."Person" AS p
    SET
      "directoryScore" = computed.directory_score,
      "latestRaceAt" = computed.latest_race_at
    FROM computed
    WHERE p.id = computed.id
  `);

  if (db.cacheInvalidation) {
    try {
      const now = new Date();
      await db.cacheInvalidation.upsert({
        where: { scope: "players-list" },
        update: { version: now },
        create: { scope: "players-list", version: now },
      });
    } catch {
      // Ignore if CacheInvalidation table is unavailable during early migration runs.
    }
  }

  return { updatedCount };
}

type PersonalBestSortQueryClient = {
  $queryRaw: <T = unknown>(query: Prisma.Sql) => Promise<T>;
};

export async function findPlayerIdsSortedByPersonalBest(
  db: PersonalBestSortQueryClient,
  params: {
    discipline: EventDiscipline;
    status?: DataStatus | "";
    hometown?: string;
    organizationSlug?: string;
    organizationType?: OrganizationType | "";
    skip: number;
    take: number;
  },
): Promise<string[]> {
  const whereClauses: Prisma.Sql[] = [];

  if (params.status) {
    whereClauses.push(Prisma.sql`p.status = ${params.status}::"public"."DataStatus"`);
  }

  if (params.hometown) {
    whereClauses.push(Prisma.sql`p.hometown = ${params.hometown}`);
  }

  let orgCteSql = Prisma.empty;
  let orgJoinSql = Prisma.empty;

  if (params.organizationSlug || params.organizationType) {
    const orgConditions: Prisma.Sql[] = [];
    if (params.organizationSlug) {
      orgConditions.push(Prisma.sql`o.slug = ${params.organizationSlug}`);
    }
    if (params.organizationType) {
      orgConditions.push(Prisma.sql`o.type = ${params.organizationType}::"public"."OrganizationType"`);
    }
    const orgFilterSql = Prisma.join(orgConditions, " AND ");

    orgCteSql = Prisma.sql`
      WITH org_people AS (
        SELECT m."personId" AS id
        FROM "public"."Membership" m
        JOIN "public"."Organization" o ON o.id = m."organizationId"
        WHERE ${orgFilterSql}
        UNION
        SELECT rr."personId" AS id
        FROM "public"."RaceResult" rr
        JOIN "public"."Organization" o ON o.id = rr."organizationId"
        WHERE rr."organizationId" IS NOT NULL
          AND ${orgFilterSql}
      )
    `;
    orgJoinSql = Prisma.sql`JOIN org_people op ON op.id = p.id`;
  }

  const whereSql =
    whereClauses.length > 0 ? Prisma.sql`WHERE ${Prisma.join(whereClauses, " AND ")}` : Prisma.empty;

  const rows = await db.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    ${orgCteSql}
    SELECT p.id
    FROM "public"."Person" p
    ${orgJoinSql}
    LEFT JOIN (
      SELECT "personId", MIN("markMillis") AS best_ms
      FROM "public"."PersonalBest"
      WHERE discipline = ${params.discipline}::"public"."EventDiscipline"
        AND "markMillis" IS NOT NULL
      GROUP BY "personId"
    ) pb ON pb."personId" = p.id
    ${whereSql}
    ORDER BY
      pb.best_ms ASC NULLS LAST,
      p."directoryScore" DESC,
      p."latestRaceAt" DESC NULLS LAST,
      p."displayNameJa" ASC
    LIMIT ${params.take}
    OFFSET ${params.skip}
  `);

  return rows.map((row) => row.id);
}

