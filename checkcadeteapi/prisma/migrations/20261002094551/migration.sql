-- AlterTable
ALTER TABLE "VisitFeedbackInvite" ADD COLUMN     "usedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "VisitFeedbackInvite_usedAt_idx" ON "VisitFeedbackInvite"("usedAt");
