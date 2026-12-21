ALTER TABLE "public"."Competition" ADD COLUMN IF NOT EXISTS "inclusionNote" JSONB;
ALTER TABLE "public"."CompetitionEdition" ADD COLUMN IF NOT EXISTS "inclusionNote" JSONB;
