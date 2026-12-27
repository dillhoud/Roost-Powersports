-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('new', 'under_review', 'resolved', 'dismissed');

-- DropIndex
DROP INDEX "Report_resolved_createdAt_idx";

-- AlterTable
ALTER TABLE "Buyer" ADD COLUMN     "lastLoginAt" TIMESTAMP(3),
ADD COLUMN     "sessionSalt" TEXT NOT NULL DEFAULT md5(random()::text || clock_timestamp()::text),
ADD COLUMN     "verifiedAt" TIMESTAMP(3);
ALTER TABLE "Buyer" ALTER COLUMN "sessionSalt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "adminNote" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "dealerId" TEXT,
ADD COLUMN     "status" "ReportStatus" NOT NULL DEFAULT 'new',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
-- Keep what was already handled, and tie each report to the listing's dealer.
UPDATE "Report" SET "status" = 'resolved' WHERE "resolved" = true;
UPDATE "Report" r SET "dealerId" = l."dealerId" FROM "Listing" l WHERE l."id" = r."listingId";
ALTER TABLE "Report" DROP COLUMN "resolved";

-- CreateTable
CREATE TABLE "BuyerLoginToken" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "next" TEXT NOT NULL DEFAULT '/account',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BuyerLoginToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedListing" (
    "id" TEXT NOT NULL,
    "buyerId" TEXT NOT NULL,
    "listingId" TEXT,
    "title" TEXT NOT NULL,
    "savedPrice" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedListing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedSearch" (
    "id" TEXT NOT NULL,
    "buyerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "query" TEXT NOT NULL,
    "paused" BOOLEAN NOT NULL DEFAULT false,
    "alertsConsentAt" TIMESTAMP(3),
    "lastCheckedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastNotifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedSearch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PriceObservation" (
    "id" TEXT NOT NULL,
    "listingId" TEXT,
    "dealerId" TEXT,
    "observedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "price" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "make" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "trim" TEXT NOT NULL DEFAULT '',
    "modelSlug" TEXT,
    "category" TEXT NOT NULL,
    "condition" TEXT NOT NULL,
    "usage" INTEGER NOT NULL,
    "province" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'dealer_listing',
    "groupKey" TEXT NOT NULL,

    CONSTRAINT "PriceObservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResearchPage" (
    "slug" TEXT NOT NULL,
    "bestUse" TEXT NOT NULL DEFAULT '',
    "strengths" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "weaknesses" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "reliability" TEXT NOT NULL DEFAULT '',
    "sources" JSONB NOT NULL DEFAULT '[]',
    "checklist" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "hiddenSections" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "insufficientData" BOOLEAN NOT NULL DEFAULT false,
    "reviewedAt" TIMESTAMP(3),
    "contentUpdatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ResearchPage_pkey" PRIMARY KEY ("slug")
);

-- CreateIndex
CREATE UNIQUE INDEX "BuyerLoginToken_tokenHash_key" ON "BuyerLoginToken"("tokenHash");

-- CreateIndex
CREATE INDEX "BuyerLoginToken_email_createdAt_idx" ON "BuyerLoginToken"("email", "createdAt");

-- CreateIndex
CREATE INDEX "SavedListing_listingId_idx" ON "SavedListing"("listingId");

-- CreateIndex
CREATE UNIQUE INDEX "SavedListing_buyerId_listingId_key" ON "SavedListing"("buyerId", "listingId");

-- CreateIndex
CREATE INDEX "SavedSearch_buyerId_idx" ON "SavedSearch"("buyerId");

-- CreateIndex
CREATE INDEX "SavedSearch_paused_idx" ON "SavedSearch"("paused");

-- CreateIndex
CREATE INDEX "PriceObservation_groupKey_observedAt_idx" ON "PriceObservation"("groupKey", "observedAt");

-- CreateIndex
CREATE INDEX "PriceObservation_listingId_observedAt_idx" ON "PriceObservation"("listingId", "observedAt");

-- CreateIndex
CREATE INDEX "Report_status_createdAt_idx" ON "Report"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Report_dealerId_idx" ON "Report"("dealerId");

-- AddForeignKey
ALTER TABLE "SavedListing" ADD CONSTRAINT "SavedListing_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "Buyer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedListing" ADD CONSTRAINT "SavedListing_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedSearch" ADD CONSTRAINT "SavedSearch_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "Buyer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceObservation" ADD CONSTRAINT "PriceObservation_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Price intelligence starts from the asking prices already on the site.
INSERT INTO "PriceObservation" ("id", "listingId", "dealerId", "observedAt", "price", "year", "make", "model", "trim", "modelSlug", "category", "condition", "usage", "province", "city", "source", "groupKey")
SELECT 'obs_' || l."id", l."id", l."dealerId", COALESCE(l."listedAt", l."createdAt"), COALESCE(l."salePrice", l."price"), l."year", l."make", l."model", l."trim", l."modelSlug",
       l."category", l."condition", l."usage", d."province", d."city", 'dealer_listing',
       COALESCE(l."modelSlug", lower(trim(l."make")) || ':' || lower(trim(l."model"))) || '|' || CASE WHEN l."condition" = 'new' THEN 'new' ELSE 'used' END
FROM "Listing" l JOIN "Dealer" d ON d."id" = l."dealerId"
WHERE l."status" IN ('published', 'pending_sale', 'sold') AND l."price" > 0;
