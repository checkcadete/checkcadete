-- CreateTable
CREATE TABLE "PsReservationParticipant" (
    "id" TEXT NOT NULL,
    "reservationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PsReservationParticipant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PsReservationParticipant_reservationId_userId_key" ON "PsReservationParticipant"("reservationId", "userId");

-- CreateIndex
CREATE INDEX "PsReservationParticipant_userId_idx" ON "PsReservationParticipant"("userId");

-- CreateIndex
CREATE INDEX "PsReservationParticipant_reservationId_idx" ON "PsReservationParticipant"("reservationId");

-- AddForeignKey
ALTER TABLE "PsReservationParticipant" ADD CONSTRAINT "PsReservationParticipant_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "PsReservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PsReservationParticipant" ADD CONSTRAINT "PsReservationParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill the reservation owner so legacy reservations expose a complete participant list.
INSERT INTO "PsReservationParticipant" ("id", "reservationId", "userId")
SELECT 'psrp_' || "id", "id", "userId"
FROM "PsReservation";
