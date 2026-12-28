-- AlterTable
ALTER TABLE "public"."Organization"
ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "dissolvedAt" TIMESTAMP(3);
