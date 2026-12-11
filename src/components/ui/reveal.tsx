"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ENTRANCE_VIEWPORT, fadeRise } from "@/components/motion/easings";

/** This component's own rise distance, px — deliberately smaller than
 *  easings.ts's own RISE_PX (24) default, per the brief's "slides up 16px". */
const REVEAL_RISE_PX = 16;

export interface RevealProps {
  children: React.ReactNode;
  className?: string;
  /** Stagger offset, seconds. Pass an increasing value per sibling for a
   *  cascade (e.g. `index * 0.08`). Dropped under reduced motion, same as
   *  every other entrance built on easings.ts. @default 0 */
  delay?: number;
}

/**
 * Fades a block in and slides it up 16px, once, the moment it enters the
 * viewport. 600ms, the shared ENTRANCE_EASE ease-out — see
 * @/components/motion/easings, which this is a thin wrapper over, so a
 * `<Reveal>` entrance reads as the same movement as every other
 * viewport-triggered entrance on the site rather than inventing its own feel.
 *
 * Under prefers-reduced-motion: no slide, a plain (and brief) fade to
 * visible — see fadeRise/entranceTransition for the exact values.
 *
 * NOT @/components/motion/Reveal.tsx. That one is older, finished, and in
 * active use by SafariSequence/ExperienceGallery on its own distinct
 * kind/distance API and curve; this is a smaller, separate primitive with a
 * plain `delay` prop, for anything new that just wants the shared one-shot
 * fade-and-rise.
 */
export function Reveal({ children, className, delay = 0 }: RevealProps) {
  const reduced = Boolean(useReducedMotion());

  return (
    <motion.div
      className={className}
      variants={fadeRise(reduced, { delay, y: REVEAL_RISE_PX })}
      initial="hidden"
      whileInView="visible"
      viewport={ENTRANCE_VIEWPORT}
    >
      {children}
    </motion.div>
  );
}
