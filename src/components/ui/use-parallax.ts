"use client";

import { type RefObject, useEffect } from "react";
import {
  scroll,
  useMotionValue,
  useTransform,
  useReducedMotion,
  type MotionValue,
} from "framer-motion";

/**
 * The scroll-driven vertical drift <ParallaxImage> uses, extracted so other
 * sections with their OWN existing scroll-linked logic (a pinned/scrubbing
 * stage, say) can layer the same subtle motion onto an image THEY already
 * render, without adopting ParallaxImage's markup or re-deriving the maths.
 *
 * Returns `y` only (a percentage-string MotionValue) — pair it with
 * `parallaxOverscanScale(strength)` on the SAME element for the zoom that
 * keeps the drift from ever exposing an edge. Both must use the same
 * `strength`; see that function's doc comment for why.
 *
 * Progress runs 0 -> 1 as `ref`'s element crosses the viewport top to
 * bottom — the ordinary "this element is on screen" range, not a "while
 * pinned" one. A target that is itself part of a pinned/sticky stage barely
 * moves relative to the viewport while pinned, so this hook is the wrong
 * tool there: that case wants a small offset derived from the stage's OWN
 * progress value instead (see the call sites in SafariSequence.tsx /
 * StaysShowcase.tsx / ExperienceGallery.tsx for the pattern).
 *
 * NOT framer-motion's useScroll({ target: ref }). That hook re-checks
 * `ref.current` itself, from inside a layout effect and then a deferred
 * microtask, and throws "Target ref is defined but not hydrated" if the two
 * disagree — which this codebase hit in practice once enough OTHER useScroll
 * instances were mounting in the same tick elsewhere on the page (see
 * ExperienceGallery.tsx's and SafariSequence.tsx's own notes on this error).
 * Calling framer-motion's plain `scroll()` function imperatively, from this
 * hook's OWN effect, sidesteps that machinery entirely: an effect only runs
 * after commit, so `ref.current` is simply read once, already attached — no
 * ref-pending check, no shared microtask queue, nothing for a sibling
 * component's own scroll setup to race against.
 */
export function useParallaxY(
  ref: RefObject<HTMLElement>,
  { strength, disabled }: { strength: number; disabled?: boolean }
): MotionValue<string> {
  const reduced = Boolean(useReducedMotion());
  const inactive = Boolean(disabled) || reduced;

  const scrollYProgress = useMotionValue(0);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    return scroll((progress) => scrollYProgress.set(progress), {
      target: element,
      offset: ["start end", "end start"],
    });
  }, [ref, scrollYProgress]);

  return useTransform(
    scrollYProgress,
    [0, 1],
    inactive ? ["0%", "0%"] : [`-${strength}%`, `${strength}%`]
  );
}

/**
 * The scale a ±`strength`% vertical drift needs so it never exposes an edge
 * of the image underneath it.
 *
 * A `transform: scale(s)` centred on an element adds `(s - 1) / 2` of
 * overscan on EACH edge, as a fraction of that edge's own length. Setting
 * that equal to `strength / 100` and solving for `s` gives the formula
 * below — e.g. strength 6 (ParallaxImage's default) needs scale 1.12,
 * strength 15 needs 1.30. The two must always be computed from the SAME
 * `strength`: a drift bigger than its scale's overscan is exactly the "edge
 * shows through" bug this function exists to prevent.
 */
export function parallaxOverscanScale(strength: number): number {
  return 1 + (2 * strength) / 100;
}
