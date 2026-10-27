/**
 * ISSUE-010: Escala Tipografica (Typography Scale)
 * Centralized typographic scale relating font size, weight, line height, and letter spacing.
 */
export const TYPOGRAPHY_TOKENS = {
  displayLg: {
    size: "4rem (64px)",
    weight: "700 (Bold)",
    lineHeight: "1 (Tight)",
    tracking: "-0.05em",
    className: "text-display-lg",
  },
  displayMd: {
    size: "3rem (48px)",
    weight: "700 (Bold)",
    lineHeight: "1.25 (Tight)",
    tracking: "-0.025em",
    className: "text-display-md",
  },
  displaySm: {
    size: "2.25rem (36px)",
    weight: "700 (Bold)",
    lineHeight: "1.25 (Tight)",
    tracking: "-0.025em",
    className: "text-display-sm",
  },
  h1: {
    size: "2rem (32px)",
    weight: "700 (Bold)",
    lineHeight: "1.25 (Tight)",
    tracking: "-0.025em",
    className: "text-heading-h1",
  },
  h2: {
    size: "1.5rem (24px)",
    weight: "600 (Semibold)",
    lineHeight: "1.375 (Snug)",
    tracking: "-0.025em",
    className: "text-heading-h2",
  },
  h3: {
    size: "1.25rem (20px)",
    weight: "600 (Semibold)",
    lineHeight: "1.375 (Snug)",
    tracking: "0em",
    className: "text-heading-h3",
  },
  h4: {
    size: "1.125rem (18px)",
    weight: "600 (Semibold)",
    lineHeight: "1.5 (Normal)",
    tracking: "0em",
    className: "text-heading-h4",
  },
  subtitleLg: {
    size: "1.125rem (18px)",
    weight: "500 (Medium)",
    lineHeight: "1.625 (Relaxed)",
    tracking: "0em",
    className: "text-subtitle-lg",
  },
  subtitleMd: {
    size: "1rem (16px)",
    weight: "500 (Medium)",
    lineHeight: "1.625 (Relaxed)",
    tracking: "0em",
    className: "text-subtitle-md",
  },
  bodyLg: {
    size: "1.125rem (18px)",
    weight: "400 (Regular)",
    lineHeight: "1.625 (Relaxed)",
    tracking: "0em",
    className: "text-body-lg",
  },
  bodyMd: {
    size: "1rem (16px)",
    weight: "400 (Regular)",
    lineHeight: "1.5 (Normal)",
    tracking: "0em",
    className: "text-body-md",
  },
  bodySm: {
    size: "0.875rem (14px)",
    weight: "400 (Regular)",
    lineHeight: "1.5 (Normal)",
    tracking: "0em",
    className: "text-body-sm",
  },
  labelLg: {
    size: "0.875rem (14px)",
    weight: "600 (Semibold)",
    lineHeight: "1.25 (Tight)",
    tracking: "0.025em",
    className: "text-label-lg",
  },
  labelMd: {
    size: "0.75rem (12px)",
    weight: "600 (Semibold)",
    lineHeight: "1.25 (Tight)",
    tracking: "0.025em",
    className: "text-label-md",
  },
  labelSm: {
    size: "0.6875rem (11px)",
    weight: "600 (Semibold)",
    lineHeight: "1.25 (Tight)",
    tracking: "0.025em",
    className: "text-label-sm",
  },
  captionLg: {
    size: "0.75rem (12px)",
    weight: "400 (Regular)",
    lineHeight: "1.25 (Tight)",
    tracking: "0em",
    className: "text-caption-lg",
  },
  captionSm: {
    size: "0.6875rem (11px)",
    weight: "400 (Regular)",
    lineHeight: "1.25 (Tight)",
    tracking: "0em",
    className: "text-caption-sm",
  },
  overline: {
    size: "0.6875rem (11px)",
    weight: "700 (Bold)",
    lineHeight: "1.25 (Tight)",
    tracking: "0.1em",
    className: "text-overline",
  },
} as const;

export type TypographyTokenKey = keyof typeof TYPOGRAPHY_TOKENS;
