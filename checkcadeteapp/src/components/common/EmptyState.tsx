import React from "react";
import { Icon } from "@/components/common/Icon";

interface EmptyStateProps {
  icon?: string;
  title: string;
  description?: string;
}

export function EmptyState({ icon = "FolderX", title, description }: EmptyStateProps) {
  return (
    <div className="col-span-full py-16 px-4 text-center flex flex-col items-center justify-center gap-3 bg-lavender/5 border border-lavender/30 rounded-sm">
      <div className="w-12 h-12 rounded-full bg-purple-mid/40 flex items-center justify-center text-turquoise">
        <Icon name={icon as any} size="lg" />
      </div>
      <h3 className="font-heading font-black text-base uppercase text-ink tracking-wide">
        {title}
      </h3>
      {description && (
        <p className="text-xs text-gray max-w-sm">
          {description}
        </p>
      )}
    </div>
  );
}
