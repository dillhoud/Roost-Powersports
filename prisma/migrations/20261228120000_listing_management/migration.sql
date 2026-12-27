-- Listing statuses: draft → pending_review → published, plus paused, pending_sale, sold, archived, rejected.
-- Existing units keep their meaning: active → published, pending → pending_sale, expired → archived.
CREATE TYPE "ListingStatus_new" AS ENUM ('draft', 'pending_review', 'published', 'paused', 'pending_sale', 'sold', 'archived', 'rejected');
ALTER TABLE "Listing" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "SnowmobileListing" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Listing" ALTER COLUMN "status" TYPE "ListingStatus_new" USING (
  CASE "status"::text WHEN 'active' THEN 'published' WHEN 'pending' THEN 'pending_sale' WHEN 'expired' THEN 'archived' ELSE "status"::text END
)::"ListingStatus_new";
ALTER TABLE "SnowmobileListing" ALTER COLUMN "status" TYPE "ListingStatus_new" USING (
  CASE "status"::text WHEN 'active' THEN 'published' WHEN 'pending' THEN 'pending_sale' WHEN 'expired' THEN 'archived' ELSE "status"::text END
)::"ListingStatus_new";
ALTER TYPE "ListingStatus" RENAME TO "ListingStatus_old";
ALTER TYPE "ListingStatus_new" RENAME TO "ListingStatus";
DROP TYPE "ListingStatus_old";
ALTER TABLE "Listing" ALTER COLUMN "status" SET DEFAULT 'draft';
ALTER TABLE "SnowmobileListing" ALTER COLUMN "status" SET DEFAULT 'draft';

-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "accessories" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "location" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "modifications" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "rejectionReason" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "salePrice" INTEGER,
ADD COLUMN     "serviceNotes" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "specs" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "tradeIns" BOOLEAN,
ALTER COLUMN "status" SET DEFAULT 'draft';

-- AlterTable
ALTER TABLE "SnowmobileListing" ALTER COLUMN "status" SET DEFAULT 'draft';

-- CreateTable
CREATE TABLE "ListingEvent" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "fromStatus" TEXT NOT NULL DEFAULT '',
    "toStatus" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListingEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ListingEvent_listingId_createdAt_idx" ON "ListingEvent"("listingId", "createdAt");

-- AddForeignKey
ALTER TABLE "ListingEvent" ADD CONSTRAINT "ListingEvent_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

