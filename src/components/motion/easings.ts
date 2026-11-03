/**
 * THE ONE ENTRANCE CURVE AND ITS TIMINGS.
 *
 * Before this file the homepage had two ease-outs in circulation:
 *
 *   [0.16, 1, 0.3, 1]    SafariSequence, StaysShowcase, TransportSection
 *   [0.22, 1, 0.36, 1]   motion/Reveal.tsx (its private EASE_OUT)
 *
 * The first is the majority and the sharper of the two, and it is the one the
 * finished sections use, so it wins: it is ENTRANCE_EASE below. Every animation
 * added from here on reads from this file rather than inventing its own curve,
 * which is the whole point — a page where eight sections each ease slightly
 * differently reads as eight separate effects, not as one piece of design.
 *
 * WHY motion/Reveal.tsx WAS LEFT ON ITS OWN CURVE. Reveal is imported by
 * SafariSequence and ExperienceGallery, whose animation is finished and must not
 * change. Repointing Reveal's EASE_OUT at ENTRANCE_EASE would have silently
 * retimed both of them. The two curves are close enough (both sharp ease-outs
 * landing at the same endpoint) that the difference is not legible side by side,
 * so the inconsistency is parked rather than fixed. If those sections are ever
 * reopened, deleting Reveal's private EASE_OUT in favour of this one is the
 * cleanup.
 */

/**
 * Sharp ease-out: roughly 80% of the travel in the first third of the duration,
 * settling without overshoot. Framer-motion cubic-bezier form.
 */
export const ENTRANCE_EASE = [0.16, 1, 0.3, 1] as const;

/** The same curve for CSS `transition-timing-function`. */
export const ENTRANCE_EASE_CSS = "cubic-bezier(0.16, 1, 0.3, 1)";

/** Standard entrance length, seconds. */
export const ENTRANCE_DURATION_S = 0.6;

/** Gap between consecutive items in a cascade, seconds. */
export const STAGGER_S = 0.08;

/**
 * Reduced-motion entrance length. Not zero: a plain opacity fade this short
 * still reads as the element arriving rather than popping, and it costs no
 * movement. Every helper below collapses `y`/`scale` to nothing at this
 * setting, so what remains is strictly a cross-fade.
 */
export const REDUCED_DURATION_S = 0.25;

/**
 * Shared viewport config for one-shot entrances: play once, when 30% of the
 * element is on screen. Matches what motion/Reveal already used, so a section
 * using this file and a section using Reveal still trigger at the same point.
 */
export const ENTRANCE_VIEWPORT = { once: true, amount: 0.3 } as const;

/** Default rise distance for a fade-and-rise, px. */
export const RISE_PX = 24;

/**
 * One entrance transition. `reduced` drops the delay as well as shortening the
 * duration — a cascade under reduced motion should arrive at once, not stagger
 * a row of cross-fades over a second.
 */
export function entranceTransition(reduced: boolean, delay = 0) {
  return {
    duration: reduced ? REDUCED_DURATION_S : ENTRANCE_DURATION_S,
    delay: reduced ? 0 : delay,
    ease: ENTRANCE_EASE,
  };
}

/**
 * Fade-and-rise variants, as `hidden` / `visible`.
 *
 * Transform and opacity only, so a play costs compositing and never layout.
 * Under reduced motion `hidden` carries no `y` at all, which is what makes the
 * fallback a pure fade rather than a shorter slide.
 */
export function fadeRise(
  reduced: boolean,
  { delay = 0, y = RISE_PX }: { delay?: number; y?: number } = {}
) {
  return {
    hidden: reduced ? { opacity: 0 } : { opacity: 0, y },
    visible: {
      opacity: 1,
      y: 0,
      transition: entranceTransition(reduced, delay),
    },
  };
}
