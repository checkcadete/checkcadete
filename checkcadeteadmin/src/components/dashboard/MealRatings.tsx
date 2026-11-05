"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

type Meal = {
  id: string;
  name: string;
  type: string;
  rating: number;
  quantity: number;
  nbr_ratings: number;
};

export type RawMeal = {
  id?: string;
  name?: string;
  type?: string;
  averageRating?: number;
  ratingCount?: number;
  quantity?: number;
};

export function MealRatings({ meals }: { meals: RawMeal[] }) {
  const normalizedMeals = (meals || []).map((meal: RawMeal, index: number) => ({
    id: meal.id ?? index.toString(),
    name: meal.name ?? "Refeição",
    type: meal.type ?? "",
    rating: meal.averageRating ?? 0,
    nbr_ratings: meal.ratingCount ?? 0,
    quantity: meal.quantity ?? 0,
  }));

  const [showAll, setShowAll] = useState(false);
  const displayMeals = showAll ? normalizedMeals : normalizedMeals.slice(0, 3);

  if (normalizedMeals.length === 0) {
    return (
      <p className="text-text-secondary text-xs">Nenhuma refeição avaliada no período.</p>
    );
  }

  return (
    <div className="space-y-4">
      {displayMeals.map((meal: Meal) => (
        <div
          key={meal.id}
          className="hover:bg-secondary/40 flex items-center rounded-lg border border-transparent p-3 transition-colors hover:border-[#3E1C7E]"
        >
          <div className="mr-3 flex h-10 w-10 shrink-0 items-center justify-center rounded border border-[#14E8C4]/20 bg-[#5B21C4]/20 text-[#14E8C4] sm:mr-4">
            <Icon name="Coffee" size="md" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-text-primary text-sm font-black break-words uppercase">
              {meal.name}
            </p>
            <p className="text-text-secondary text-xs font-bold uppercase">
              {meal.type} • {meal.quantity} porções
              {meal.nbr_ratings > 0 && ` • ${meal.nbr_ratings} avaliações`}
            </p>
          </div>
          <div className="ml-2 flex shrink-0 items-center gap-2">
            <div className="flex items-center gap-0.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Icon
                  key={i}
                  name="Star"
                  size="xs"
                  className={
                    i < Math.round(meal.rating) ? "fill-[#14E8C4] text-[#14E8C4]" : "text-[#3E1C7E]"
                  }
                />
              ))}
              <span className="text-text-primary ml-2 text-xs font-black">
                {meal.rating > 0 ? meal.rating.toFixed(1) : "N/A"}
              </span>
            </div>
          </div>
        </div>
      ))}

      {normalizedMeals.length > 3 && (
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => setShowAll((s) => !s)}
        >
          {showAll ? "Ocultar" : "Ver o restante"}
        </Button>
      )}
    </div>
  );
}
