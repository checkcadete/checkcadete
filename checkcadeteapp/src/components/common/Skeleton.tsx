import React from "react";

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = "" }: SkeletonProps) {
  return (
    <div
      className={`animate-pulse bg-lavender/20 rounded-sm ${className}`}
    />
  );
}

export function CardSkeleton() {
  return (
    <div className="relative bg-purple-deep/40 border border-lavender/10 shadow-md flex flex-col rounded-sm overflow-hidden p-5 space-y-4">
      <div className="flex items-center space-x-4">
        <Skeleton className="w-16 h-16 rounded-sm bg-purple-mid/60" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-4 w-3/4 bg-purple-mid/60" />
          <Skeleton className="h-3 w-1/2 bg-purple-mid/40" />
        </div>
      </div>
      <Skeleton className="h-12 w-full bg-purple-mid/40" />
      <div className="grid grid-cols-2 gap-2 pt-2">
        <Skeleton className="h-8 w-full bg-purple-mid/50" />
        <Skeleton className="h-8 w-full bg-purple-mid/50" />
      </div>
    </div>
  );
}
