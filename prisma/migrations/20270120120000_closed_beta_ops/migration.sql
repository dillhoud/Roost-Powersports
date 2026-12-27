-- AlterEnum
ALTER TYPE "DealerStatus" ADD VALUE 'rejected';

-- AlterTable
ALTER TABLE "AuthToken" ADD COLUMN     "openedAt" TIMESTAMP(3),
ADD COLUMN     "supersededAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Dealer" ADD COLUMN     "registeredAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "SupportRequest" ADD COLUMN     "category" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "feature" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "mergedIntoId" TEXT,
ADD COLUMN     "priority" TEXT NOT NULL DEFAULT 'normal',
ADD COLUMN     "publicTitle" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "shared" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "FeedbackVote" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "dealerId" TEXT NOT NULL,
    "voter" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FeedbackVote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeedbackAttachment" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FeedbackAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Announcement" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "link" TEXT NOT NULL DEFAULT '',
    "audience" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "emailed" INTEGER NOT NULL DEFAULT 0,
    "emailFailed" INTEGER NOT NULL DEFAULT 0,
    "showUntil" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Announcement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnnouncementRecipient" (
    "id" TEXT NOT NULL,
    "announcementId" TEXT NOT NULL,
    "dealerId" TEXT NOT NULL,
    "emailOk" BOOLEAN,
    "dismissedBy" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnnouncementRecipient_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FeedbackVote_dealerId_idx" ON "FeedbackVote"("dealerId");

-- CreateIndex
CREATE UNIQUE INDEX "FeedbackVote_requestId_dealerId_key" ON "FeedbackVote"("requestId", "dealerId");

-- CreateIndex
CREATE UNIQUE INDEX "FeedbackAttachment_requestId_key" ON "FeedbackAttachment"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "Announcement_key_key" ON "Announcement"("key");

-- CreateIndex
CREATE INDEX "AnnouncementRecipient_dealerId_idx" ON "AnnouncementRecipient"("dealerId");

-- CreateIndex
CREATE UNIQUE INDEX "AnnouncementRecipient_announcementId_dealerId_key" ON "AnnouncementRecipient"("announcementId", "dealerId");

-- CreateIndex
CREATE INDEX "SupportRequest_dealerId_createdAt_idx" ON "SupportRequest"("dealerId", "createdAt");

-- CreateIndex
CREATE INDEX "SupportRequest_shared_status_idx" ON "SupportRequest"("shared", "status");

-- AddForeignKey
ALTER TABLE "SupportRequest" ADD CONSTRAINT "SupportRequest_mergedIntoId_fkey" FOREIGN KEY ("mergedIntoId") REFERENCES "SupportRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeedbackVote" ADD CONSTRAINT "FeedbackVote_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "SupportRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FeedbackAttachment" ADD CONSTRAINT "FeedbackAttachment_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "SupportRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnnouncementRecipient" ADD CONSTRAINT "AnnouncementRecipient_announcementId_fkey" FOREIGN KEY ("announcementId") REFERENCES "Announcement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnnouncementRecipient" ADD CONSTRAINT "AnnouncementRecipient_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "Dealer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Data: registration time from the invitation audit trail, or the first login for dealers given a password.
UPDATE "Dealer" d SET "registeredAt" = a.at
FROM (SELECT "dealerId", MIN("createdAt") AS at FROM "AuditLog" WHERE action = 'dealer.invite_accepted' AND "dealerId" IS NOT NULL GROUP BY "dealerId") a
WHERE a."dealerId" = d.id AND d."registeredAt" IS NULL;
UPDATE "Dealer" SET "registeredAt" = COALESCE("lastLoginAt", "createdAt") WHERE "registeredAt" IS NULL AND "passwordHash" IS NOT NULL;
-- Feedback statuses: "resolved" is now "completed"; categories default from the kind.
UPDATE "SupportRequest" SET status = 'completed' WHERE status = 'resolved';
UPDATE "SupportRequest" SET category = CASE kind WHEN 'bug' THEN 'bug' WHEN 'feature' THEN 'feature' WHEN 'feedback' THEN 'feature' ELSE 'question' END WHERE category = '';
