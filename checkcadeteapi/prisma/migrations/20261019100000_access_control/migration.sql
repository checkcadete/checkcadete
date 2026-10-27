-- CreateEnum
CREATE TYPE "StaffArea" AS ENUM ('STUDENTS', 'MEALS', 'EVENTS', 'MANAGED_EVENTS', 'PACE', 'PLAYSTATION', 'WORKSTATIONS', 'VISIT_FEEDBACK', 'REPORTS');

-- CreateEnum
CREATE TYPE "AccessLevel" AS ENUM ('VIEW', 'MANAGE');

-- CreateEnum
CREATE TYPE "AccessAuditAction" AS ENUM ('PERMISSIONS_CHANGED', 'ROLE_CHANGED');

-- CreateTable
CREATE TABLE "UserPermission" (
    "userId" TEXT NOT NULL,
    "area" "StaffArea" NOT NULL,
    "level" "AccessLevel" NOT NULL,
    "grantedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserPermission_pkey" PRIMARY KEY ("userId","area")
);

-- CreateTable
CREATE TABLE "AccessAuditLog" (
    "id" TEXT NOT NULL,
    "action" "AccessAuditAction" NOT NULL,
    "actorId" TEXT,
    "actorLogin" TEXT NOT NULL,
    "targetUserId" TEXT NOT NULL,
    "targetLogin" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccessAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AccessAuditLog_targetUserId_createdAt_idx" ON "AccessAuditLog"("targetUserId", "createdAt");

-- CreateIndex
CREATE INDEX "AccessAuditLog_createdAt_idx" ON "AccessAuditLog"("createdAt");

-- AddForeignKey
ALTER TABLE "UserPermission" ADD CONSTRAINT "UserPermission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

