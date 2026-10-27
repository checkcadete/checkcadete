/*
  Warnings:

  - A unique constraint covering the columns `[externalInviteId]` on the table `VisitFeedbackInvite` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `externalInviteId` to the `VisitFeedbackInvite` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "VisitFeedbackInvite" ADD COLUMN     "externalInviteId" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "VisitFeedbackInvite_externalInviteId_key" ON "VisitFeedbackInvite"("externalInviteId");

-- AddForeignKey
ALTER TABLE "VisitFeedback" ADD CONSTRAINT "VisitFeedback_inviteId_fkey" FOREIGN KEY ("inviteId") REFERENCES "VisitFeedbackInvite"("id") ON DELETE CASCADE ON UPDATE CASCADE;
