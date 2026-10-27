/*
  Warnings:

  - You are about to drop the column `usedAt` on the `VisitFeedbackInvite` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "VisitFeedbackInvite_usedAt_idx";

-- AlterTable
ALTER TABLE "VisitFeedbackInvite" DROP COLUMN "usedAt";
