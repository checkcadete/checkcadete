import React from "react";
import { CardSkeleton } from "@/components/common/Skeleton";

export default function Loading() {
  return (
    <div className="animate-fade-in space-y-6">
      <div className="h-10 w-48 bg-purple-mid/40 animate-pulse rounded-sm" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <CardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}
