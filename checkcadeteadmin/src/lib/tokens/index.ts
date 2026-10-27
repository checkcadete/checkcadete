/**
 * ISSUE-007: Centralized Design Tokens
 * Master export for all visual design tokens in Check Cadete Admin.
 */
import { SPACING_TOKENS, SEMANTIC_SPACING } from "./spacing";
import { RADIUS_TOKENS, COMPONENT_RADIUS_MAP } from "./radius";
import { SHADOW_TOKENS, ELEVATION_MAP } from "./shadows";
import { TYPOGRAPHY_TOKENS } from "./typography";
import { BREAKPOINT_TOKENS } from "./breakpoints";
import { MOTION_TOKENS } from "./motion";
import { GRID_TOKENS } from "./grid";

export const Z_INDEX_TOKENS = {
  hide: -1,
  base: 0,
  elevated: 1,
  dropdown: 1000,
  sticky: 1100,
  fixed: 1200,
  drawer: 1250,
  modalBackdrop: 1300,
  modal: 1400,
  popover: 1500,
  tooltip: 1600,
  toast: 1700,
} as const;

export const OPACITY_TOKENS = {
  disabled: 0.38,
  subtle: 0.1,
  medium: 0.6,
  hover: 0.85,
  full: 1,
} as const;

export const BORDER_WIDTH_TOKENS = {
  none: "0px",
  thin: "1px",
  medium: "2px",
  thick: "4px",
} as const;

export const SIZE_TOKENS = {
  icon: {
    xs: "0.75rem (12px)",
    sm: "1rem (16px)",
    md: "1.25rem (20px)",
    lg: "1.5rem (24px)",
    xl: "2rem (32px)",
  },
  avatar: {
    xs: "1.5rem (24px)",
    sm: "2rem (32px)",
    md: "2.5rem (40px)",
    lg: "3rem (48px)",
    xl: "4rem (64px)",
  },
  button: {
    sm: "2rem (32px)",
    md: "2.5rem (40px)",
    lg: "3rem (48px)",
  },
} as const;

export const DESIGN_TOKENS = {
  spacing: SPACING_TOKENS,
  semanticSpacing: SEMANTIC_SPACING,
  radius: RADIUS_TOKENS,
  componentRadius: COMPONENT_RADIUS_MAP,
  shadows: SHADOW_TOKENS,
  elevation: ELEVATION_MAP,
  typography: TYPOGRAPHY_TOKENS,
  breakpoints: BREAKPOINT_TOKENS,
  motion: MOTION_TOKENS,
  grid: GRID_TOKENS,
  zIndex: Z_INDEX_TOKENS,
  opacity: OPACITY_TOKENS,
  borderWidth: BORDER_WIDTH_TOKENS,
  sizes: SIZE_TOKENS,
} as const;

export type DesignTokens = typeof DESIGN_TOKENS;

export {
  SPACING_TOKENS,
  SEMANTIC_SPACING,
  RADIUS_TOKENS,
  COMPONENT_RADIUS_MAP,
  SHADOW_TOKENS,
  ELEVATION_MAP,
  TYPOGRAPHY_TOKENS,
  BREAKPOINT_TOKENS,
  MOTION_TOKENS,
  GRID_TOKENS,
};
