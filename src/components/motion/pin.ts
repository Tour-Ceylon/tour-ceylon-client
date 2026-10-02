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
 * Where a pinned pane sits: exactly the navbar's PAINTED height, so the pane's
 * top edge is flush against it with no gap.
 *
 * Composed from the same two collapsed row heights the navbar itself sizes
 * from, rather than from --navbar-height. Those are different numbers by
 * design: --navbar-height (156px at lg) is the constant FLOW height the
 * <header> reserves — an invariant the hero depends on, since its scroll ruler
 * is offset by it and a shrinking reservation would move the very element whose
 * position produces the progress — while the painted shell inside collapses to
 * 116px. The header is sticky and transparent below that shell, so reserving
 * the larger number costs nothing; pinning to it would leave a 40px gap.
 *
 * Any section that can be pinned sits far below the hero, whose collapse has
 * long since finished, so the navbar is always fully collapsed by then. Below
 * lg the collapsed values equal the expanded ones, so this is simply the navbar
 * height there.
 */
export const STICKY_TOP =
  "calc(var(--navbar-top-collapsed) + var(--navbar-cat-collapsed))";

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
