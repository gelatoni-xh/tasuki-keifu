-- AlterTable
ALTER TABLE "public"."Person"
ADD COLUMN "directoryScore" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "latestRaceAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Person_directoryScore_latestRaceAt_displayNameJa_idx"
ON "public"."Person"("directoryScore" DESC, "latestRaceAt" DESC, "displayNameJa" ASC);

-- CreateIndex
CREATE INDEX "Person_latestRaceAt_directoryScore_idx"
ON "public"."Person"("latestRaceAt" DESC, "directoryScore" DESC);

-- CreateIndex
CREATE INDEX "PersonalBest_discipline_markMillis_idx"
ON "public"."PersonalBest"("discipline", "markMillis");

-- Backfill precomputed directoryScore and latestRaceAt for all existing people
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
)
UPDATE "public"."Person" AS p
SET
  "directoryScore" = computed.directory_score,
  "latestRaceAt" = computed.latest_race_at
FROM computed
WHERE p.id = computed.id;
