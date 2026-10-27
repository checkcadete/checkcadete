-- DropIndex
DROP INDEX "MealReception_mealId_idx";

-- CreateIndex
CREATE INDEX "MealReception_mealId_receivedAt_idx" ON "MealReception"("mealId", "receivedAt");
