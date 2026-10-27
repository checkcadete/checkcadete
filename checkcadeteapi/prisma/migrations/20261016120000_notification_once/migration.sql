-- CreateTable
CREATE TABLE "NotificationOnce" (
    "key" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificationOnce_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "NotificationOnce_createdAt_idx" ON "NotificationOnce"("createdAt");

