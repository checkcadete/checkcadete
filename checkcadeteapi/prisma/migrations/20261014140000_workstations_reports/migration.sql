-- CreateTable
CREATE TABLE "WsClusterSnapshot" (
    "id" TEXT NOT NULL,
    "takenAt" TIMESTAMP(3) NOT NULL,
    "clusterId" TEXT NOT NULL,
    "total" INTEGER NOT NULL,
    "ok" INTEGER NOT NULL,
    "degraded" INTEGER NOT NULL,
    "down" INTEGER NOT NULL,
    "maintenance" INTEGER NOT NULL,
    "occupied" INTEGER NOT NULL,

    CONSTRAINT "WsClusterSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WsClusterSnapshot_clusterId_takenAt_key" ON "WsClusterSnapshot"("clusterId", "takenAt");

-- CreateIndex
CREATE INDEX "WsClusterSnapshot_takenAt_idx" ON "WsClusterSnapshot"("takenAt");
