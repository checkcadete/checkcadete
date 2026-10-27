/**
 * ISSUE-009: Breakpoints Responsivos & ISSUE-013 Adaptive Design
 * Responsive device breakpoints and media query values.
 */
export const BREAKPOINT_TOKENS = {
  mobile: { minWidth: "320px", px: 320, label: "Mobile (320px)" },
  mobileLg: { minWidth: "480px", px: 480, label: "Mobile Large (480px)" },
  tablet: { minWidth: "768px", px: 768, label: "Tablet (768px)" },
  laptop: { minWidth: "1024px", px: 1024, label: "Laptop (1024px)" },
  desktop: { minWidth: "1280px", px: 1280, label: "Desktop (1280px)" },
  desktopLg: { minWidth: "1440px", px: 1440, label: "Desktop Large (1440px)" },
  ultrawide: { minWidth: "1920px", px: 1920, label: "Ultra Wide (1920px)" },
} as const;

export type BreakpointTokenKey = keyof typeof BREAKPOINT_TOKENS;
