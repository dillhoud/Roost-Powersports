-- CreateEnum
CREATE TYPE "DealerVerification" AS ENUM ('unverified', 'pending', 'verified');

-- AlterTable
ALTER TABLE "Dealer" ADD COLUMN     "hours" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "logoUrl" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "publicEmail" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "tradeIns" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "verification" "DealerVerification" NOT NULL DEFAULT 'unverified',
ADD COLUMN     "verifiedAt" TIMESTAMP(3);

