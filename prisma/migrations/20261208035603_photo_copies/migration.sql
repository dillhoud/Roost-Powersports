-- CreateEnum
CREATE TYPE "PhotoCopyStatus" AS ENUM ('pending', 'done', 'failed');

-- CreateTable
CREATE TABLE "PhotoCopy" (
    "id" TEXT NOT NULL,
    "dealerId" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "url" TEXT,
    "status" "PhotoCopyStatus" NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PhotoCopy_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PhotoCopy_status_createdAt_idx" ON "PhotoCopy"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PhotoCopy_dealerId_sourceUrl_key" ON "PhotoCopy"("dealerId", "sourceUrl");
