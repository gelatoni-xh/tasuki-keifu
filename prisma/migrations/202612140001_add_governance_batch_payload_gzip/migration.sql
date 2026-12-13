-- Store compressed raw GovernanceBatch payloads directly in PostgreSQL so
-- submitters and workers no longer need manual out-of-band file transfers.
-- Existing rows keep payloadGzip NULL and continue to fall back to rawPayloadRef.
ALTER TABLE "governance"."GovernanceBatch"
  ADD COLUMN IF NOT EXISTS "payloadGzip" BYTEA;
