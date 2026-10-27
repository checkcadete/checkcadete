/**
 * ISSUE-012: Motion Guidelines
 * Durations, easings, and animation tokens.
 */
export const MOTION_TOKENS = {
  durations: {
    fast: "150ms",
    normal: "200ms",
    slow: "300ms",
    ultraSlow: "500ms",
  },
  easings: {
    default: "cubic-bezier(0.4, 0, 0.2, 1)",
    in: "cubic-bezier(0.4, 0, 1, 1)",
    out: "cubic-bezier(0, 0, 0.2, 1)",
    inOut: "cubic-bezier(0.4, 0, 0.2, 1)",
    spring: "cubic-bezier(0.175, 0.885, 0.32, 1.275)",
    bounce: "cubic-bezier(0.68, -0.55, 0.265, 1.55)",
  },
  presetTransitions: {
    hover: "all 150ms cubic-bezier(0, 0, 0.2, 1)",
    focus: "box-shadow 150ms cubic-bezier(0, 0, 0.2, 1)",
    modal: "all 300ms cubic-bezier(0.175, 0.885, 0.32, 1.275)",
    dropdown: "all 150ms cubic-bezier(0, 0, 0.2, 1)",
    toast: "all 300ms cubic-bezier(0.175, 0.885, 0.32, 1.275)",
  },
} as const;

export type MotionDurationKey = keyof typeof MOTION_TOKENS.durations;
export type MotionEasingKey = keyof typeof MOTION_TOKENS.easings;
