/**
 * ISSUE-008: Sistema de Grid
 * Grid columns, gutters, margins, and container max-widths.
 */
export const GRID_TOKENS = {
  columns: 12,
  gutters: {
    sm: "0.75rem (12px)",
    md: "1rem (16px)",
    lg: "1.5rem (24px)",
    xl: "2rem (32px)",
  },
  margins: {
    mobile: "1rem (16px)",
    tablet: "1.5rem (24px)",
    desktop: "2rem (32px)",
    ultrawide: "3rem (48px)",
  },
  containers: {
    sm: "640px",
    md: "768px",
    lg: "1024px",
    xl: "1280px",
    "2xl": "1400px",
    max: "1920px",
  },
  layoutPatterns: [
    "Dashboard (Sidebar + Header + Grid Content)",
    "Landing Page (Hero + Feature Cards Grid + CTA)",
    "Formularios (Single column stacked / 2-column grid)",
    "Tabelas (Data Grid with filter bar & responsive card view)",
    "Modais (Centered dialog overlay layout)",
  ],
} as const;
