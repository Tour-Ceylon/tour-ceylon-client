"use client";

import {
  useMotionTemplate,
  useMotionValue,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { useHydratedReducedMotion } from "@/components/motion/Reveal";
import { clamp01, smooth } from "@/components/motion/pin";

/**
 * A SECTION HEADING ARRIVING FROM THE RIGHT, scroll-linked.
 *
 * Extracted from the Safari section so the Stays showcase can use the same
 * gesture rather than a second copy of it — two headings sliding in at
 * different speeds would read as two different ideas. Both sections now call
 * this; the constants below are the single source for the throw and the fade.
 *
 * SCROLL-LINKED, NOT TIMED. The caller supplies progress over whatever window
 * it wants the arrival to occupy — typically a `useScroll` with
 * `offset: ["start end", "start start"]`, which runs from the section's top
 * entering the viewport to the section reaching the top. Because every value is
 * a pure function of that progress, the heading tracks the wheel exactly and
 * runs backwards when you scroll back up.
 *
 * `progress` is optional: a presentation with no such window (a loading state,
 * a stacked mobile fallback) omits it and gets the heading settled. The hook
 * still runs unconditionally — a constant 1 stands in, rather than a branch
 * that would change the hook order.
 */

/** How far to the right of its resting place the heading starts, in vw, so the
 *  throw reads the same on any monitor. */
export const HEADING_TRAVEL_VW = 40;

/**
 * Where on the window the fade finishes. Opacity is driven from the RAW
 * progress and the movement from the EASED progress, so by the time this is
 * reached the heading is solid while still carrying roughly 9vw of travel —
 * which is what makes it arrive rather than materialise.
 */
export const HEADING_OPACITY_DONE = 0.7;

export function useHeadingEntrance(progress?: MotionValue<number>) {
  const reduced = Boolean(useHydratedReducedMotion());

  /* A hook cannot be called conditionally, so the no-progress case gets a
     constant 1 — already arrived — rather than a branch. */
  const settled = useMotionValue(1);
  const source = progress ?? settled;

  /* smooth() is the shared smoothstep the pinned sections' journeys run through
     (see motion/pin). Deliberately NOT a spring: a spring would lag the wheel
     and overshoot on reversal, and the brief is that the heading follow the
     scroll exactly in both directions. */
  const eased = useTransform(source, (p) => smooth(clamp01(p)));

  const travel = useTransform(eased, (t) =>
    reduced ? 0 : (1 - t) * HEADING_TRAVEL_VW
  );
  const transform = useMotionTemplate`translate3d(${travel}vw, 0, 0)`;

  /* Off the RAW progress, so the fade completes while the travel is still
     running out — see HEADING_OPACITY_DONE. */
  const opacity = useTransform(source, [0, HEADING_OPACITY_DONE], [0, 1]);

  return { transform, opacity };
}
