-- AlterTable
ALTER TABLE "video_jobs" ADD COLUMN     "actualCredits" DECIMAL(10,2),
ADD COLUMN     "costUSD" DECIMAL(10,4),
ADD COLUMN     "creditConsumed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "creditReserved" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "estimatedCredits" DECIMAL(10,2),
ADD COLUMN     "usedApiKey" BOOLEAN NOT NULL DEFAULT false;
