-- CreateTable
CREATE TABLE "VisitFeedbackInvite" (
    "id" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "managedEventId" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VisitFeedbackInvite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VisitFeedbackInvite_participantId_idx" ON "VisitFeedbackInvite"("participantId");

-- CreateIndex
CREATE INDEX "VisitFeedbackInvite_managedEventId_idx" ON "VisitFeedbackInvite"("managedEventId");

-- CreateIndex
CREATE INDEX "VisitFeedbackInvite_expiresAt_idx" ON "VisitFeedbackInvite"("expiresAt");

-- CreateIndex
CREATE INDEX "VisitFeedbackInvite_usedAt_idx" ON "VisitFeedbackInvite"("usedAt");

-- CreateIndex
CREATE UNIQUE INDEX "VisitFeedbackInvite_participantId_managedEventId_key" ON "VisitFeedbackInvite"("participantId", "managedEventId");

-- AddForeignKey
ALTER TABLE "VisitFeedbackInvite" ADD CONSTRAINT "VisitFeedbackInvite_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "ManagedEventParticipant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisitFeedbackInvite" ADD CONSTRAINT "VisitFeedbackInvite_managedEventId_fkey" FOREIGN KEY ("managedEventId") REFERENCES "ManagedEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
