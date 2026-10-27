-- CreateEnum
CREATE TYPE "ManagedEventStatus" AS ENUM ('PLANNED', 'ACTIVE', 'CONCLUDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ManagedEventParticipantType" AS ENUM ('STUDENT', 'EXTERNAL');

-- CreateEnum
CREATE TYPE "ManagedEventAttendanceAction" AS ENUM ('CHECKIN', 'CHECKOUT');

-- CreateTable
CREATE TABLE "ManagedEvent" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "description" TEXT,
    "location" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "organizer" TEXT NOT NULL,
    "intraEventId" INTEGER,
    "status" "ManagedEventStatus" NOT NULL DEFAULT 'PLANNED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ManagedEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ManagedEventParticipant" (
    "id" TEXT NOT NULL,
    "managedEventId" TEXT NOT NULL,
    "type" "ManagedEventParticipantType" NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "institution" TEXT,
    "role" TEXT,
    "category" TEXT NOT NULL,
    "qrToken" TEXT NOT NULL,
    "checkedInAt" TIMESTAMP(3),
    "checkedOutAt" TIMESTAMP(3),
    "emailInviteSentAt" TIMESTAMP(3),
    "whatsappInviteSentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ManagedEventParticipant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ManagedEventAttendance" (
    "id" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "action" "ManagedEventAttendanceAction" NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "performedById" TEXT NOT NULL,

    CONSTRAINT "ManagedEventAttendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ManagedEventParticipantReview" (
    "id" TEXT NOT NULL,
    "managedEventId" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ManagedEventParticipantReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ManagedEvent_intraEventId_key" ON "ManagedEvent"("intraEventId");

-- CreateIndex
CREATE INDEX "ManagedEvent_status_idx" ON "ManagedEvent"("status");

-- CreateIndex
CREATE INDEX "ManagedEvent_date_idx" ON "ManagedEvent"("date");

-- CreateIndex
CREATE INDEX "ManagedEvent_type_idx" ON "ManagedEvent"("type");

-- CreateIndex
CREATE INDEX "ManagedEvent_intraEventId_idx" ON "ManagedEvent"("intraEventId");

-- CreateIndex
CREATE UNIQUE INDEX "ManagedEventParticipant_qrToken_key" ON "ManagedEventParticipant"("qrToken");

-- CreateIndex
CREATE INDEX "ManagedEventParticipant_managedEventId_idx" ON "ManagedEventParticipant"("managedEventId");

-- CreateIndex
CREATE INDEX "ManagedEventParticipant_managedEventId_category_idx" ON "ManagedEventParticipant"("managedEventId", "category");

-- CreateIndex
CREATE INDEX "ManagedEventParticipant_userId_idx" ON "ManagedEventParticipant"("userId");

-- CreateIndex
CREATE INDEX "ManagedEventAttendance_participantId_occurredAt_idx" ON "ManagedEventAttendance"("participantId", "occurredAt");

-- CreateIndex
CREATE INDEX "ManagedEventAttendance_performedById_idx" ON "ManagedEventAttendance"("performedById");

-- CreateIndex
CREATE INDEX "ManagedEventParticipantReview_managedEventId_idx" ON "ManagedEventParticipantReview"("managedEventId");

-- CreateIndex
CREATE INDEX "ManagedEventParticipantReview_participantId_idx" ON "ManagedEventParticipantReview"("participantId");

-- CreateIndex
CREATE UNIQUE INDEX "ManagedEventParticipantReview_managedEventId_participantId_key" ON "ManagedEventParticipantReview"("managedEventId", "participantId");

-- AddForeignKey
ALTER TABLE "ManagedEventParticipant" ADD CONSTRAINT "ManagedEventParticipant_managedEventId_fkey" FOREIGN KEY ("managedEventId") REFERENCES "ManagedEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManagedEventParticipant" ADD CONSTRAINT "ManagedEventParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManagedEventAttendance" ADD CONSTRAINT "ManagedEventAttendance_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "ManagedEventParticipant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManagedEventAttendance" ADD CONSTRAINT "ManagedEventAttendance_performedById_fkey" FOREIGN KEY ("performedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManagedEventParticipantReview" ADD CONSTRAINT "ManagedEventParticipantReview_managedEventId_fkey" FOREIGN KEY ("managedEventId") REFERENCES "ManagedEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManagedEventParticipantReview" ADD CONSTRAINT "ManagedEventParticipantReview_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "ManagedEventParticipant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
