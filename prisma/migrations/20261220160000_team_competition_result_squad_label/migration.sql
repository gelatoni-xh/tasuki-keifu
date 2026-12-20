-- Support multi-squad entries (e.g. A/B/C teams) for the same organization within an ekiden edition
ALTER TABLE public."TeamCompetitionResult"
  ADD COLUMN IF NOT EXISTS "squadLabel" TEXT NOT NULL DEFAULT '';

ALTER TABLE public."TeamCompetitionResult"
  DROP CONSTRAINT IF EXISTS "TeamCompetitionResult_competitionEditionId_organizationId_key";

DROP INDEX IF EXISTS public."TeamCompetitionResult_competitionEditionId_organizationId_key";

CREATE UNIQUE INDEX IF NOT EXISTS "TeamCompetitionResult_edition_org_squad_key"
  ON public."TeamCompetitionResult" ("competitionEditionId", "organizationId", "squadLabel")
  WHERE "organizationId" IS NOT NULL;
