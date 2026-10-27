/**
 * ISSUE-004: Sistema de Espacamentos (Spacing System)
 * Standardized spacing scale based on multiples of 4px / 8px grid system.
 */
export const SPACING_TOKENS = {
  "3xs": { value: "0.125rem", px: 2, label: "3XS (2px)" },
  "2xs": { value: "0.25rem", px: 4, label: "2XS (4px)" },
  xs: { value: "0.5rem", px: 8, label: "XS (8px)" },
  sm: { value: "0.75rem", px: 12, label: "SM (12px)" },
  md: { value: "1rem", px: 16, label: "MD (16px)" },
  lg: { value: "1.5rem", px: 24, label: "LG (24px)" },
  xl: { value: "2rem", px: 32, label: "XL (32px)" },
  "2xl": { value: "3rem", px: 48, label: "XXL (48px)" },
  "3xl": { value: "4rem", px: 64, label: "3XL (64px)" },
  "4xl": { value: "6rem", px: 96, label: "4XL (96px)" },
} as const;

export type SpacingTokenKey = keyof typeof SPACING_TOKENS;

export const SEMANTIC_SPACING = {
  internal: "var(--space-internal)",
  component: "var(--space-component)",
  card: "var(--space-card)",
  gap: "var(--space-element-gap)",
  section: "var(--space-section)",
} as const;
