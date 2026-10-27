-- CreateEnum
CREATE TYPE "PsReservationStatus" AS ENUM ('RESERVED', 'CHECKED_OUT', 'RETURNED', 'CANCELLED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "PsReturnCondition" AS ENUM ('GOOD', 'DAMAGED');

-- CreateEnum
CREATE TYPE "PsIncidentType" AS ENUM ('DAMAGE', 'LOSS', 'MISUSE', 'TECHNICAL');

-- CreateEnum
CREATE TYPE "PsIncidentStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED');

-- CreateEnum
CREATE TYPE "PsCompensationStatus" AS ENUM ('NOT_APPLICABLE', 'PENDING', 'PAID', 'WAIVED');

-- CreateEnum
CREATE TYPE "PsReportCategory" AS ENUM ('CONDUCT', 'DAMAGE', 'RULES', 'CONTENT', 'OTHER');

-- CreateEnum
CREATE TYPE "PsReportStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "PsSanctionType" AS ENUM ('ACCESS_SUSPENSION', 'WARNING', 'COMPENSATION', 'OTHER');

-- CreateEnum
CREATE TYPE "PsSanctionSeverity" AS ENUM ('MINOR', 'SERIOUS');

-- CreateEnum
CREATE TYPE "PsOverrideMode" AS ENUM ('ALLOW', 'DENY');

-- CreateTable
CREATE TABLE "PsSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "timezone" TEXT NOT NULL DEFAULT 'Africa/Luanda',
    "openWeekdays" INTEGER[] DEFAULT ARRAY[1, 2, 3, 4, 5]::INTEGER[],
    "openTime" TEXT NOT NULL DEFAULT '08:00',
    "closeTime" TEXT NOT NULL DEFAULT '17:00',
    "minAdvanceMin" INTEGER NOT NULL DEFAULT 30,
    "maxDailyMin" INTEGER NOT NULL DEFAULT 60,
    "slotStepMin" INTEGER NOT NULL DEFAULT 15,
    "maxAdvanceDays" INTEGER NOT NULL DEFAULT 7,
    "maxUpcomingPerUser" INTEGER NOT NULL DEFAULT 1,
    "noShowGraceMin" INTEGER NOT NULL DEFAULT 15,
    "maxExtensionMin" INTEGER NOT NULL DEFAULT 60,
    "campusId" INTEGER NOT NULL DEFAULT 68,
    "cursusId" INTEGER NOT NULL DEFAULT 21,
    "requiredProjectSlugs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "maxPace" INTEGER NOT NULL DEFAULT 22,
    "minEvaluations" INTEGER NOT NULL DEFAULT 4,
    "evaluationWindowDays" INTEGER NOT NULL DEFAULT 30,
    "checkMilestoneDeadline" BOOLEAN NOT NULL DEFAULT true,
    "intraCacheMinutes" INTEGER NOT NULL DEFAULT 360,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PsSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PsConsole" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "notes" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PsConsole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PsGame" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT,
    "pegiRating" INTEGER,
    "maxPlayers" INTEGER NOT NULL DEFAULT 2,
    "description" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PsGame_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PsBlackout" (
    "id" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "reason" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PsBlackout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PsReservation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "consoleId" TEXT NOT NULL,
    "gameId" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "durationMin" INTEGER NOT NULL,
    "extendedMin" INTEGER NOT NULL DEFAULT 0,
    "status" "PsReservationStatus" NOT NULL DEFAULT 'RESERVED',
    "checkedOutAt" TIMESTAMP(3),
    "checkedOutById" TEXT,
    "identityVerified" BOOLEAN NOT NULL DEFAULT false,
    "returnedAt" TIMESTAMP(3),
    "returnedById" TEXT,
    "returnCondition" "PsReturnCondition",
    "returnNotes" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" TEXT,
    "cancelReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PsReservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PsIntraSnapshot" (
    "userId" TEXT NOT NULL,
    "validatedProjectSlugs" TEXT[],
    "evaluationsCount" INTEGER NOT NULL,
    "evaluationsFrom" TIMESTAMP(3) NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PsIntraSnapshot_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "PsEligibilityOverride" (
    "userId" TEXT NOT NULL,
    "mode" "PsOverrideMode" NOT NULL,
    "reason" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PsEligibilityOverride_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "PsIncident" (
    "id" TEXT NOT NULL,
    "reservationId" TEXT,
    "consoleId" TEXT,
    "responsibleUserId" TEXT,
    "type" "PsIncidentType" NOT NULL,
    "description" TEXT NOT NULL,
    "status" "PsIncidentStatus" NOT NULL DEFAULT 'OPEN',
    "estimatedCost" DECIMAL(12,2),
    "compensationStatus" "PsCompensationStatus" NOT NULL DEFAULT 'NOT_APPLICABLE',
    "reportedById" TEXT NOT NULL,
    "resolvedAt" TIMESTAMP(3),
    "resolutionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PsIncident_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PsReport" (
    "id" TEXT NOT NULL,
    "reporterId" TEXT,
    "isAnonymous" BOOLEAN NOT NULL DEFAULT false,
    "reportedLogin" TEXT,
    "reportedUserId" TEXT,
    "reservationId" TEXT,
    "category" "PsReportCategory" NOT NULL,
    "description" TEXT NOT NULL,
    "status" "PsReportStatus" NOT NULL DEFAULT 'OPEN',
    "resolutionNote" TEXT,
    "handledById" TEXT,
    "handledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PsReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PsSanction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "PsSanctionType" NOT NULL,
    "severity" "PsSanctionSeverity" NOT NULL DEFAULT 'MINOR',
    "reason" TEXT NOT NULL,
    "articleViolated" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3),
    "approvedByCommission" BOOLEAN NOT NULL DEFAULT false,
    "reportId" TEXT,
    "incidentId" TEXT,
    "issuedById" TEXT NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "revokedById" TEXT,
    "revokeReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PsSanction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PsAuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "data" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PsAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PsConsole_name_key" ON "PsConsole"("name");

-- CreateIndex
CREATE UNIQUE INDEX "PsGame_title_key" ON "PsGame"("title");

-- CreateIndex
CREATE INDEX "PsBlackout_startsAt_endsAt_idx" ON "PsBlackout"("startsAt", "endsAt");

-- CreateIndex
CREATE INDEX "PsReservation_userId_startsAt_idx" ON "PsReservation"("userId", "startsAt");

-- CreateIndex
CREATE INDEX "PsReservation_consoleId_startsAt_idx" ON "PsReservation"("consoleId", "startsAt");

-- CreateIndex
CREATE INDEX "PsReservation_status_startsAt_idx" ON "PsReservation"("status", "startsAt");

-- CreateIndex
CREATE INDEX "PsIncident_status_idx" ON "PsIncident"("status");

-- CreateIndex
CREATE INDEX "PsIncident_responsibleUserId_idx" ON "PsIncident"("responsibleUserId");

-- CreateIndex
CREATE INDEX "PsReport_status_createdAt_idx" ON "PsReport"("status", "createdAt");

-- CreateIndex
CREATE INDEX "PsReport_reporterId_idx" ON "PsReport"("reporterId");

-- CreateIndex
CREATE INDEX "PsSanction_userId_idx" ON "PsSanction"("userId");

-- CreateIndex
CREATE INDEX "PsAuditLog_entityType_entityId_idx" ON "PsAuditLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "PsAuditLog_createdAt_idx" ON "PsAuditLog"("createdAt");

-- AddForeignKey
ALTER TABLE "PsReservation" ADD CONSTRAINT "PsReservation_consoleId_fkey" FOREIGN KEY ("consoleId") REFERENCES "PsConsole"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PsReservation" ADD CONSTRAINT "PsReservation_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "PsGame"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PsIncident" ADD CONSTRAINT "PsIncident_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "PsReservation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PsIncident" ADD CONSTRAINT "PsIncident_consoleId_fkey" FOREIGN KEY ("consoleId") REFERENCES "PsConsole"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PsReport" ADD CONSTRAINT "PsReport_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "PsReservation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

