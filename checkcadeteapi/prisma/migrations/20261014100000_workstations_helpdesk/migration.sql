-- CreateEnum
CREATE TYPE "WsHealth" AS ENUM ('OK', 'DEGRADED', 'DOWN', 'MAINTENANCE', 'RETIRED');

-- CreateEnum
CREATE TYPE "WsTicketImpact" AS ENUM ('PARTIAL', 'BLOCKING');

-- CreateEnum
CREATE TYPE "WsTicketStatus" AS ENUM ('OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'WAITING_PARTS', 'RESOLVED', 'CLOSED', 'REJECTED');

-- CreateEnum
CREATE TYPE "WsTicketCategory" AS ENUM ('PERIPHERALS', 'DISPLAY', 'NETWORK', 'LOGIN_SESSION', 'SYSTEM_SOFTWARE', 'HARDWARE', 'FURNITURE_POWER', 'OTHER');

-- CreateEnum
CREATE TYPE "WsRootCause" AS ENUM ('CABLE_CONNECTION', 'PERIPHERAL_REPLACED', 'HARDWARE_REPAIRED', 'HARDWARE_REPLACED', 'OS_REINSTALLED', 'SOFTWARE_FIXED', 'NETWORK_INFRA', 'ACCOUNT_SESSION', 'FURNITURE_POWER', 'USER_ERROR', 'NO_FAULT_FOUND', 'OTHER');

-- CreateEnum
CREATE TYPE "WsTicketEventType" AS ENUM ('CREATED', 'STATUS_CHANGED', 'ASSIGNED', 'COMMENT', 'CONFIRMED', 'VERIFIED', 'REOPENED', 'AUTO_CLOSED');

-- CreateTable
CREATE TABLE "WsCluster" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "location" TEXT,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "layout" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WsCluster_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WsWorkstation" (
    "id" TEXT NOT NULL,
    "host" TEXT NOT NULL,
    "clusterId" TEXT NOT NULL,
    "label" TEXT,
    "row" INTEGER,
    "seat" INTEGER,
    "posX" DOUBLE PRECISION,
    "posY" DOUBLE PRECISION,
    "health" "WsHealth" NOT NULL DEFAULT 'OK',
    "inMaintenance" BOOLEAN NOT NULL DEFAULT false,
    "maintenanceNote" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "qrToken" TEXT NOT NULL,
    "assetTag" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WsWorkstation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WsTicket" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "workstationId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "assigneeId" TEXT,
    "category" "WsTicketCategory" NOT NULL,
    "subcategory" TEXT,
    "impact" "WsTicketImpact" NOT NULL,
    "description" TEXT,
    "status" "WsTicketStatus" NOT NULL DEFAULT 'OPEN',
    "recurrent" BOOLEAN NOT NULL DEFAULT false,
    "previousTicketId" TEXT,
    "confirmationsCount" INTEGER NOT NULL DEFAULT 0,
    "rootCause" "WsRootCause",
    "resolutionNote" TEXT,
    "rejectReason" TEXT,
    "acknowledgedAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "resolvedById" TEXT,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WsTicket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WsTicketAttachment" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "objectKey" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WsTicketAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WsTicketEvent" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "actorId" TEXT,
    "type" "WsTicketEventType" NOT NULL,
    "fromStatus" "WsTicketStatus",
    "toStatus" "WsTicketStatus",
    "comment" TEXT,
    "internal" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WsTicketEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WsTicketConfirmation" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WsTicketConfirmation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WsCluster_name_key" ON "WsCluster"("name");

-- CreateIndex
CREATE UNIQUE INDEX "WsCluster_slug_key" ON "WsCluster"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "WsWorkstation_host_key" ON "WsWorkstation"("host");

-- CreateIndex
CREATE UNIQUE INDEX "WsWorkstation_qrToken_key" ON "WsWorkstation"("qrToken");

-- CreateIndex
CREATE INDEX "WsWorkstation_clusterId_idx" ON "WsWorkstation"("clusterId");

-- CreateIndex
CREATE INDEX "WsWorkstation_health_idx" ON "WsWorkstation"("health");

-- CreateIndex
CREATE UNIQUE INDEX "WsTicket_number_key" ON "WsTicket"("number");

-- CreateIndex
CREATE INDEX "WsTicket_workstationId_status_idx" ON "WsTicket"("workstationId", "status");

-- CreateIndex
CREATE INDEX "WsTicket_status_createdAt_idx" ON "WsTicket"("status", "createdAt");

-- CreateIndex
CREATE INDEX "WsTicket_reporterId_idx" ON "WsTicket"("reporterId");

-- CreateIndex
CREATE INDEX "WsTicket_assigneeId_idx" ON "WsTicket"("assigneeId");

-- CreateIndex
CREATE UNIQUE INDEX "WsTicketAttachment_objectKey_key" ON "WsTicketAttachment"("objectKey");

-- CreateIndex
CREATE INDEX "WsTicketAttachment_ticketId_idx" ON "WsTicketAttachment"("ticketId");

-- CreateIndex
CREATE INDEX "WsTicketEvent_ticketId_createdAt_idx" ON "WsTicketEvent"("ticketId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "WsTicketConfirmation_ticketId_userId_key" ON "WsTicketConfirmation"("ticketId", "userId");

-- AddForeignKey
ALTER TABLE "WsWorkstation" ADD CONSTRAINT "WsWorkstation_clusterId_fkey" FOREIGN KEY ("clusterId") REFERENCES "WsCluster"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WsTicket" ADD CONSTRAINT "WsTicket_workstationId_fkey" FOREIGN KEY ("workstationId") REFERENCES "WsWorkstation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WsTicketAttachment" ADD CONSTRAINT "WsTicketAttachment_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "WsTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WsTicketEvent" ADD CONSTRAINT "WsTicketEvent_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "WsTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WsTicketConfirmation" ADD CONSTRAINT "WsTicketConfirmation_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "WsTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Clusters actuais da 42 Luanda (o staff pode renomear, reordenar e indicar a zona)
INSERT INTO "WsCluster" ("id", "name", "slug", "sortOrder", "updatedAt") VALUES
    ('ws_cluster_angola_norte', 'Angola Norte', 'angola-norte', 1, CURRENT_TIMESTAMP),
    ('ws_cluster_angola_sul', 'Angola Sul', 'angola-sul', 2, CURRENT_TIMESTAMP),
    ('ws_cluster_luanda', 'Luanda', 'luanda', 3, CURRENT_TIMESTAMP),
    ('ws_cluster_baia_de_luanda', 'Baía de Luanda', 'baia-de-luanda', 4, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;
