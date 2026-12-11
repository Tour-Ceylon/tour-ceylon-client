/**
 * Shared primitives for the homepage's sticky-track pins.
 *
 * Both pinned sections — the packages showcase and the safari sequence — need
 * the same two things, and they must not be allowed to drift apart: a section
 * pinned 4px below the other would be obvious the moment you scroll between
 * them, and two different easings would make one sequence feel softer than the
 * other for no reason.
 */

/**
 * Where a pinned pane sits: exactly the header's height, so the pane's top
 * edge is flush against it with no gap.
 *
 * This is the site-wide pin offset, not a homepage-only one — the detail
 * pages' in-page section navs and booking sidebars pin to the same value, and
 * they must not drift apart from these panes. It lives in globals.css as
 * --navbar-pinned-top: an alias for --header-h now that the header is one
 * constant-height row rather than a two-row navbar with a separate reserved
 * vs. painted height, kept under its old name so none of those callers had
 * to change when the header did.
 *
 * Re-exported here as a string so TS callers building inline styles have the
 * same single source the className-based callers read directly.
 */
export const STICKY_TOP = "var(--navbar-pinned-top)";

/** Clamp to 0..1. */
export function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

/**
 * Smoothstep: soft in, soft out, no overshoot. Every pinned stage eases on
 * this, so nothing in a sequence tracks the wheel linearly or bounces.
 */
export function smooth(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/** Linear interpolation, used once the easing has already shaped `t`. */
export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}
