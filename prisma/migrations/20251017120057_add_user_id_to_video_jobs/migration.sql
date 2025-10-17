-- AlterTable
ALTER TABLE "video_jobs" ADD COLUMN "userId" TEXT;

-- CreateIndex
CREATE INDEX "video_jobs_userId_idx" ON "video_jobs"("userId");

-- AddForeignKey
ALTER TABLE "video_jobs" ADD CONSTRAINT "video_jobs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
