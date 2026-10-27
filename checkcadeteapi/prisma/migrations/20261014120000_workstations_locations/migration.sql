-- CreateEnum
CREATE TYPE "WsSuspectReason" AS ENUM ('SHORT_SESSIONS', 'IDLE_WHILE_BUSY');

-- AlterTable
ALTER TABLE "WsWorkstation" ADD COLUMN     "suspect" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "suspectReason" "WsSuspectReason",
ADD COLUMN     "suspectSince" TIMESTAMP(3),
ADD COLUMN     "suspectDismissedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "WsSession" (
    "id" TEXT NOT NULL,
    "intraLocationId" INTEGER NOT NULL,
    "host" TEXT NOT NULL,
    "userIntraId" INTEGER NOT NULL,
    "login" TEXT NOT NULL,
    "beginAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3),
    "endInferred" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WsSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WsSession_intraLocationId_key" ON "WsSession"("intraLocationId");

-- CreateIndex
CREATE INDEX "WsSession_host_beginAt_idx" ON "WsSession"("host", "beginAt");

-- CreateIndex
CREATE INDEX "WsSession_endAt_idx" ON "WsSession"("endAt");

-- AlterTable
ALTER TABLE "WsCluster" ADD COLUMN     "hostPrefix" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "WsCluster_hostPrefix_key" ON "WsCluster"("hostPrefix");
