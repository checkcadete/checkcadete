-- DropForeignKey
ALTER TABLE "VisitFeedback" DROP CONSTRAINT "VisitFeedback_inviteId_fkey";

-- AlterTable
ALTER TABLE "VisitFeedback" ALTER COLUMN "inviteId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "VisitFeedback" ADD CONSTRAINT "VisitFeedback_inviteId_fkey" FOREIGN KEY ("inviteId") REFERENCES "VisitFeedbackInvite"("id") ON DELETE SET NULL ON UPDATE CASCADE;
