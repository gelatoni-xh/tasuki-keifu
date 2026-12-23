-- CreateTable
CREATE TABLE "public"."SeasonBest" (
    "id" TEXT NOT NULL,
    "seasonYear" INTEGER NOT NULL,
    "personId" TEXT NOT NULL,
    "discipline" "public"."EventDiscipline" NOT NULL,
    "mark" TEXT NOT NULL,
    "markMillis" INTEGER NOT NULL,
    "achievedOn" TIMESTAMP(3),
    "competitionName" TEXT,
    "venue" TEXT,
    "isIndoor" BOOLEAN NOT NULL DEFAULT false,
    "status" "public"."DataStatus" NOT NULL DEFAULT 'verified',
    "notes" TEXT,
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeasonBest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SeasonBest_seasonYear_personId_discipline_isIndoor_key" ON "public"."SeasonBest"("seasonYear", "personId", "discipline", "isIndoor");

-- CreateIndex
CREATE INDEX "SeasonBest_seasonYear_discipline_isIndoor_markMillis_idx" ON "public"."SeasonBest"("seasonYear", "discipline", "isIndoor", "markMillis");

-- CreateIndex
CREATE INDEX "SeasonBest_personId_idx" ON "public"."SeasonBest"("personId");

-- AddForeignKey
ALTER TABLE "public"."SeasonBest" ADD CONSTRAINT "SeasonBest_personId_fkey" FOREIGN KEY ("personId") REFERENCES "public"."Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."SeasonBest" ADD CONSTRAINT "SeasonBest_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "public"."Source"("id") ON DELETE SET NULL ON UPDATE CASCADE;
