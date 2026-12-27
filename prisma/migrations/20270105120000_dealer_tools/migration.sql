-- CreateEnum
CREATE TYPE "DealerRole" AS ENUM ('owner', 'manager', 'salesperson', 'inventory', 'read_only');

-- AlterTable
ALTER TABLE "Dealer" ADD COLUMN     "defaultPriceType" TEXT NOT NULL DEFAULT 'negotiable',
ADD COLUMN     "leadCc" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "respondedAt" TIMESTAMP(3),
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'listing';

-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "locationId" TEXT;

-- CreateTable
CREATE TABLE "DealerUser" (
    "id" TEXT NOT NULL,
    "dealerId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "role" "DealerRole" NOT NULL DEFAULT 'read_only',
    "passwordHash" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DealerUser_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DealerLocation" (
    "id" TEXT NOT NULL,
    "dealerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "street" TEXT NOT NULL DEFAULT '',
    "city" TEXT NOT NULL,
    "province" TEXT NOT NULL,
    "postalCode" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DealerLocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeaturedPlacement" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "dealerId" TEXT NOT NULL,
    "placement" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "endedReason" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FeaturedPlacement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportLog" (
    "id" TEXT NOT NULL,
    "dealerId" TEXT NOT NULL,
    "actor" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL DEFAULT 'csv',
    "fileName" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL,
    "received" INTEGER NOT NULL DEFAULT 0,
    "created" INTEGER NOT NULL DEFAULT 0,
    "updated" INTEGER NOT NULL DEFAULT 0,
    "unchanged" INTEGER NOT NULL DEFAULT 0,
    "markedSold" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "errors" JSONB NOT NULL DEFAULT '[]',
    "warnings" JSONB NOT NULL DEFAULT '[]',
    "note" TEXT NOT NULL DEFAULT '',
    "templateId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImportLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportTemplate" (
    "id" TEXT NOT NULL,
    "dealerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mapping" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ImportTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DealerUser_email_key" ON "DealerUser"("email");

-- CreateIndex
CREATE INDEX "DealerUser_dealerId_idx" ON "DealerUser"("dealerId");

-- CreateIndex
CREATE INDEX "DealerLocation_dealerId_idx" ON "DealerLocation"("dealerId");

-- CreateIndex
CREATE INDEX "FeaturedPlacement_listingId_idx" ON "FeaturedPlacement"("listingId");

-- CreateIndex
CREATE INDEX "FeaturedPlacement_placement_startsAt_idx" ON "FeaturedPlacement"("placement", "startsAt");

-- CreateIndex
CREATE INDEX "FeaturedPlacement_dealerId_idx" ON "FeaturedPlacement"("dealerId");

-- CreateIndex
CREATE INDEX "ImportLog_dealerId_createdAt_idx" ON "ImportLog"("dealerId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ImportTemplate_dealerId_name_key" ON "ImportTemplate"("dealerId", "name");

-- AddForeignKey
ALTER TABLE "DealerUser" ADD CONSTRAINT "DealerUser_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "Dealer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealerLocation" ADD CONSTRAINT "DealerLocation_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "Dealer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeaturedPlacement" ADD CONSTRAINT "FeaturedPlacement_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeaturedPlacement" ADD CONSTRAINT "FeaturedPlacement_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "Dealer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportLog" ADD CONSTRAINT "ImportLog_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "Dealer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportTemplate" ADD CONSTRAINT "ImportTemplate_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "Dealer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Listing" ADD CONSTRAINT "Listing_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "DealerLocation"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Carry over units that were featured with the old on/off switch: home + category, no end date.
INSERT INTO "FeaturedPlacement" ("id", "listingId", "dealerId", "placement", "startsAt", "createdAt")
SELECT 'fp_' || p.placement || '_' || l."id", l."id", l."dealerId", p.placement, NOW(), NOW()
FROM "Listing" l CROSS JOIN (VALUES ('home'), ('category')) AS p(placement)
WHERE l."featured" = true AND l."status" IN ('published', 'pending_sale') AND l."hidden" = false;

-- "Listing"."featured" is no longer used (FeaturedPlacement replaces it). It is kept for now so the
-- version still serving traffic during this deploy keeps working; drop it in a later migration.

