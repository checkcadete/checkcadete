"use client";

import { Icon } from "./Icon";

export type ListView = "table" | "cards";

export interface ViewToggleProps {
  value: ListView;
  onChange: (view: ListView) => void;
  className?: string;
}

/**
 * Alternador entre a vista em tabela (densa, boa para comparar valores) e a
 * vista em cartões (mais detalhada e sem corte horizontal em ecrãs estreitos).
 */
export function ViewToggle({ value, onChange, className = "" }: ViewToggleProps) {
  const options: { view: ListView; icon: string; label: string }[] = [
    { view: "table", icon: "List", label: "Ver em tabela" },
    { view: "cards", icon: "LayoutGrid", label: "Ver em cartões" },
  ];

  return (
    <div className={`border-border/60 flex shrink-0 items-center border ${className}`}>
      {options.map((option) => (
        <button
          key={option.view}
          type="button"
          onClick={() => onChange(option.view)}
          aria-pressed={value === option.view}
          title={option.label}
          aria-label={option.label}
          className={`flex h-9 w-9 cursor-pointer items-center justify-center transition-colors ${
            value === option.view
              ? "bg-[#14E8C4]/15 text-[#14E8C4]"
              : "text-text-muted hover:text-text-primary"
          }`}
        >
          <Icon name={option.icon} size="sm" />
        </button>
      ))}
    </div>
  );
}
