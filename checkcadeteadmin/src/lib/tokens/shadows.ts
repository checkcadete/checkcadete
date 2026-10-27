/**
 * ISSUE-006: Sistema de Sombras (Elevation)
 * Standardized elevation depth levels for components.
 */
export const SHADOW_TOKENS = {
  none: { value: "none", label: "Shadow None" },
  xs: { value: "var(--shadow-xs)", label: "Shadow XS" },
  sm: { value: "var(--shadow-sm)", label: "Shadow SM" },
  md: { value: "var(--shadow-md)", label: "Shadow MD" },
  lg: { value: "var(--shadow-lg)", label: "Shadow LG" },
  xl: { value: "var(--shadow-xl)", label: "Shadow XL" },
  inner: { value: "var(--shadow-inner)", label: "Shadow Inner" },
} as const;

export type ShadowTokenKey = keyof typeof SHADOW_TOKENS;

export const ELEVATION_MAP = {
  flat: "var(--elevation-flat)",
  card: "var(--elevation-card)",
  cardHover: "var(--elevation-card-hover)",
  dropdown: "var(--elevation-dropdown)",
  popover: "var(--elevation-popover)",
  tooltip: "var(--elevation-tooltip)",
  sidebar: "var(--elevation-sidebar)",
  modal: "var(--elevation-modal)",
} as const;
