"use client";

import React from "react";

export interface Column<T> {
  key: (keyof T & string) | string;
  header: string;
  render?: (row: T) => React.ReactNode;
}

export interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T) => string;
}

/**
 * 42 Luanda Adaptive Table Component
 * - Desktop/Tablet: Deep purple header with cyan accent indicators and high-contrast row hover states.
 * - Mobile: Responsive cards view with sharp cut accents.
 */
export function Table<T>({ columns, data, keyExtractor }: TableProps<T>) {
  return (
    <div className="w-full">
      {/* Mobile Card List View (< md) */}
      <div className="flex flex-col gap-4 p-4 md:hidden">
        {data.map((row) => (
          <div
            key={keyExtractor(row)}
            className="border-border bg-card relative flex flex-col gap-2 overflow-hidden border-2 p-4 shadow-sm"
          >
            <div className="absolute top-0 bottom-0 left-0 w-1 bg-[#14E8C4]" />
            {columns.map((col) => (
              <div
                key={String(col.key)}
                className="border-border/40 flex items-center justify-between gap-3 border-b pb-1.5 last:border-0 last:pb-0"
              >
                <span className="text-text-muted flex shrink-0 items-center gap-0.5 text-xs font-black uppercase">
                  <span className="text-[#14E8C4]">_</span>
                  {col.header}
                </span>
                <span className="text-text-primary min-w-0 text-right text-xs font-medium break-words">
                  {col.render ? col.render(row) : String(row[col.key as keyof T] ?? "")}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Desktop Table View (>= md) */}
      <div className="border-border bg-surface hidden w-full overflow-x-auto border shadow-sm md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-module-accent/40 bg-module-deep border-b-2 text-white">
              {columns.map((col) => (
                <th
                  key={String(col.key)}
                  className="px-4 py-2.5 text-[11px] font-black tracking-wider text-white uppercase sm:py-3 sm:text-xs"
                >
                  <span className="mr-0.5 text-[#14E8C4]">_</span>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {data.map((row) => (
              <tr
                key={keyExtractor(row)}
                className="hover:bg-module-mid/10 transition-colors duration-150"
              >
                {columns.map((col) => (
                  <td
                    key={String(col.key)}
                    className="text-text-primary px-4 py-2.5 text-xs sm:py-3"
                  >
                    {col.render ? col.render(row) : String(row[col.key as keyof T] ?? "")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
