/**
 * ISSUE-005: Sistema de Border Radius
 * Standardized rounded corners for components across the interface.
 */
export const RADIUS_TOKENS = {
  none: { value: "0px", px: 0, label: "None (0px)" },
  sm: { value: "0.25rem", px: 4, label: "Small (4px)" },
  md: { value: "0.5rem", px: 8, label: "Medium (8px)" },
  lg: { value: "0.75rem", px: 12, label: "Large (12px)" },
  xl: { value: "1rem", px: 16, label: "Extra Large (16px)" },
  "2xl": { value: "1.5rem", px: 24, label: "2X Large (24px)" },
  full: { value: "9999px", px: 9999, label: "Full Rounded (9999px)" },
} as const;

export type RadiusTokenKey = keyof typeof RADIUS_TOKENS;

export const COMPONENT_RADIUS_MAP = {
  button: "var(--radius-button)",
  input: "var(--radius-input)",
  card: "var(--radius-card)",
  modal: "var(--radius-modal)",
  avatar: "var(--radius-avatar)",
  badge: "var(--radius-badge)",
  dropdown: "var(--radius-dropdown)",
  tooltip: "var(--radius-tooltip)",
} as const;
