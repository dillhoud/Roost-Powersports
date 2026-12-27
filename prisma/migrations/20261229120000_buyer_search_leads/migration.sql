-- Lead statuses: new, contacted, in progress, sold, closed, spam. Existing won → sold, lost → closed.
CREATE TYPE "LeadStatus_new" AS ENUM ('new', 'contacted', 'in_progress', 'sold', 'closed', 'spam');
ALTER TABLE "Lead" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Lead" ALTER COLUMN "status" TYPE "LeadStatus_new" USING (
  CASE "status"::text WHEN 'won' THEN 'sold' WHEN 'lost' THEN 'closed' ELSE "status"::text END
)::"LeadStatus_new";
ALTER TYPE "LeadStatus" RENAME TO "LeadStatus_old";
ALTER TYPE "LeadStatus_new" RENAME TO "LeadStatus";
DROP TYPE "LeadStatus_old";
ALTER TABLE "Lead" ALTER COLUMN "status" SET DEFAULT 'new';

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "bestTime" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "buyerId" TEXT,
ADD COLUMN     "consentAt" TIMESTAMP(3),
ADD COLUMN     "notes" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "preferredContact" TEXT NOT NULL DEFAULT 'email',
ADD COLUMN     "submissionKey" TEXT,
ADD COLUMN     "wantsTradeIn" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Buyer" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Buyer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnalyticsEvent" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "path" TEXT NOT NULL DEFAULT '',
    "listingId" TEXT,
    "dealerId" TEXT,
    "session" TEXT NOT NULL DEFAULT '',
    "props" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnalyticsEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Buyer_email_key" ON "Buyer"("email");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_name_createdAt_idx" ON "AnalyticsEvent"("name", "createdAt");

-- CreateIndex
CREATE INDEX "AnalyticsEvent_dealerId_name_createdAt_idx" ON "AnalyticsEvent"("dealerId", "name", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_submissionKey_key" ON "Lead"("submissionKey");

-- CreateIndex
CREATE INDEX "Lead_listingId_email_idx" ON "Lead"("listingId", "email");

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "Buyer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

