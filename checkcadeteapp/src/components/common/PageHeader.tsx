import React from "react";
import { Icon } from "@/components/common/Icon";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export function PageHeader({ title, subtitle, action }: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-lavender/30 pb-4">
      <div className="min-w-0">
        <h1 className="font-heading font-black text-xl sm:text-2xl text-ink uppercase flex items-center gap-2 break-words">
          <span className="text-turquoise font-mono">_</span>{title}
        </h1>
        {subtitle && (
          <p className="text-xs text-gray mt-1 font-mono">{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0 max-w-full">{action}</div>}
    </div>
  );
}
