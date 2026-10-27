-- CreateTable
CREATE TABLE "MealReview" (
    "id" TEXT NOT NULL,
    "mealId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "isAnonymous" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MealReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MealReview_mealId_idx" ON "MealReview"("mealId");

-- CreateIndex
CREATE INDEX "MealReview_userId_idx" ON "MealReview"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "MealReview_mealId_userId_key" ON "MealReview"("mealId", "userId");

-- AddForeignKey
ALTER TABLE "MealReview" ADD CONSTRAINT "MealReview_mealId_fkey" FOREIGN KEY ("mealId") REFERENCES "Meal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MealReview" ADD CONSTRAINT "MealReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
