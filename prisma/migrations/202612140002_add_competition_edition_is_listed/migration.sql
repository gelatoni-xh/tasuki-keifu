-- Add isListed flag to CompetitionEdition so partial historical record shells can stay hidden from public directories and sitemaps.
ALTER TABLE "public"."CompetitionEdition"
ADD COLUMN IF NOT EXISTS "isListed" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS "CompetitionEdition_isListed_idx"
ON "public"."CompetitionEdition" ("isListed");
