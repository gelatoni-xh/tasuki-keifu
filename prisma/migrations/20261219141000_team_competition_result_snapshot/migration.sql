-- Allow snapshot-only teams (clubs, mixed/select teams, B teams) in TeamCompetitionResult
ALTER TABLE public."TeamCompetitionResult"
  ALTER COLUMN "organizationId" DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS "teamNameSnapshot" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "TeamCompetitionResult_edition_snapshot_key"
  ON public."TeamCompetitionResult" ("competitionEditionId", "teamNameSnapshot")
  WHERE "organizationId" IS NULL AND "teamNameSnapshot" IS NOT NULL;
