-- CreateTable
CREATE TABLE "MealReception" (
    "id" TEXT NOT NULL,
    "mealId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MealReception_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MealReception_mealId_idx" ON "MealReception"("mealId");

-- CreateIndex
CREATE INDEX "MealReception_userId_idx" ON "MealReception"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "MealReception_mealId_userId_key" ON "MealReception"("mealId", "userId");

-- AddForeignKey
ALTER TABLE "MealReception" ADD CONSTRAINT "MealReception_mealId_fkey" FOREIGN KEY ("mealId") REFERENCES "Meal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MealReception" ADD CONSTRAINT "MealReception_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
