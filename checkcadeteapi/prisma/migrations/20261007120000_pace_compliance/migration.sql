-- CreateEnum
CREATE TYPE "PaceRuleMode" AS ENUM ('DRY_RUN', 'ENFORCE');

-- CreateEnum
CREATE TYPE "PaceDataSource" AS ENUM ('WEBHOOK', 'CSV');

-- CreateEnum
CREATE TYPE "PaceAuditAction" AS ENUM ('SUSPENDED', 'RESTORED', 'EXEMPTED', 'EXEMPTION_REMOVED');

-- CreateEnum
CREATE TYPE "PaceAuditTrigger" AS ENUM ('WEBHOOK', 'CSV', 'CRON', 'RULE_CHANGE', 'MANUAL');

-- CreateEnum
CREATE TYPE "PaceWebhookType" AS ENUM ('PACE_USER', 'FREEZE_USER', 'FREEZE');

-- CreateTable
CREATE TABLE "PaceRule" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "cursusStartFrom" DATE NOT NULL,
    "cursusStartTo" DATE NOT NULL,
    "maxPace" INTEGER NOT NULL DEFAULT 18,
    "enforceFrom" TIMESTAMP(3) NOT NULL,
    "mode" "PaceRuleMode" NOT NULL DEFAULT 'DRY_RUN',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "confirmedById" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "confirmedSuspensionCount" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaceRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentPaceStatus" (
    "id" TEXT NOT NULL,
    "intraId" INTEGER,
    "login" TEXT,
    "campusId" INTEGER,
    "cursusBeginDate" DATE,
    "pace" INTEGER,
    "milestone" INTEGER,
    "deadline" DATE,
    "cumulativeFreezeDays" INTEGER,
    "paceActivated" BOOLEAN,
    "isFrozen" BOOLEAN NOT NULL DEFAULT false,
    "blackholeStatus" TEXT,
    "closedKind" TEXT,
    "paceSource" "PaceDataSource",
    "paceUpdatedAt" TIMESTAMP(3),
    "freezeUpdatedAt" TIMESTAMP(3),
    "exempt" BOOLEAN NOT NULL DEFAULT false,
    "exemptReason" TEXT,
    "suspended" BOOLEAN NOT NULL DEFAULT false,
    "suspendedAt" TIMESTAMP(3),
    "suspendedReason" TEXT,
    "suspendedByRuleId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentPaceStatus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaceAuditLog" (
    "id" TEXT NOT NULL,
    "statusId" TEXT NOT NULL,
    "intraId" INTEGER,
    "login" TEXT,
    "action" "PaceAuditAction" NOT NULL,
    "trigger" "PaceAuditTrigger" NOT NULL,
    "reason" TEXT NOT NULL,
    "pace" INTEGER,
    "ruleId" TEXT,
    "performedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaceAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaceWebhookEvent" (
    "id" TEXT NOT NULL,
    "type" "PaceWebhookType" NOT NULL,
    "payload" JSONB NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "error" TEXT,

    CONSTRAINT "PaceWebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PaceRule_active_idx" ON "PaceRule"("active");

-- CreateIndex
CREATE UNIQUE INDEX "StudentPaceStatus_intraId_key" ON "StudentPaceStatus"("intraId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentPaceStatus_login_key" ON "StudentPaceStatus"("login");

-- CreateIndex
CREATE INDEX "StudentPaceStatus_suspended_idx" ON "StudentPaceStatus"("suspended");

-- CreateIndex
CREATE INDEX "StudentPaceStatus_cursusBeginDate_idx" ON "StudentPaceStatus"("cursusBeginDate");

-- CreateIndex
CREATE INDEX "PaceAuditLog_statusId_idx" ON "PaceAuditLog"("statusId");

-- CreateIndex
CREATE INDEX "PaceAuditLog_createdAt_idx" ON "PaceAuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "PaceWebhookEvent_type_receivedAt_idx" ON "PaceWebhookEvent"("type", "receivedAt");

