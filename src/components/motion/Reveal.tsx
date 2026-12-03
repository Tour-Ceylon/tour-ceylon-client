"use client";

import { useEffect, useRef, useState } from "react";
import {
  motion,
  useInView,
  useReducedMotion,
  animate,
  type Variants,
} from "framer-motion";
import { ENTRANCE_EASE } from "@/components/motion/easings";

/**
 * Shared viewport-triggered motion primitives for the homepage sections below
 * the hero.
 *
 * These are deliberately NOT scroll-linked. The hero scrubs a continuous
 * scrollYProgress because its geometry has to track the scroll position exactly;
 * everything below just needs to play once on entry, so it uses whileInView with
 * `once: true`. That is cheaper (no per-frame work after the first play) and it
 * cannot drift or fight the sticky layout the way a scrubbed transform can.
 *
 * Every export here honours prefers-reduced-motion by collapsing to the final
 * state with a 0s transition — the content appears instantly and fully, rather
 * than being animated or hidden.
 */

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/**
 * Hydration-safe reduced motion: returns null on SSR and initial client hydration
 * to prevent hydration mismatches when the user's OS has "reduced motion" enabled.
 */
export function useHydratedReducedMotion(): boolean | null {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  return mounted ? reduced : null;
}

/** Shared viewport config: play once, when 30% of the element is visible. */
const VIEWPORT = { once: true, amount: 0.3 } as const;

/**
 * Entrance kinds. Each homepage section uses a different one so the sections read
 * as distinct rather than as one template replayed:
 *   up     – fade + short slide-up (headings, Packages)
 *   right  – slides in from the right (Experiences strip)
 *   left   – slides in from the left (Safari vendor card)
 *   scale  – scales 0.9 -> 1 while fading (Stays)
 */
export type RevealKind = "up" | "right" | "left" | "scale";

/**
 * `distance` is small on purpose — the brief is a refined entrance, not a jump.
 * Under reduced motion every kind collapses to the finished state instantly.
 */
export function fadeUpVariants(
  reduced: boolean | null,
  distance = 20,
  kind: RevealKind = "up"
): Variants {
  const settled = { opacity: 1, x: 0, y: 0, scale: 1 };
  if (reduced) {
    return {
      hidden: settled,
      visible: { ...settled, transition: { duration: 0 } },
    };
  }
  const from =
    kind === "right"
      ? { opacity: 0, x: distance, y: 0, scale: 1 }
      : kind === "left"
        ? { opacity: 0, x: -distance, y: 0, scale: 1 }
        : kind === "scale"
          ? { opacity: 0, x: 0, y: 0, scale: 0.9 }
          : { opacity: 0, x: 0, y: distance, scale: 1 };
  return {
    hidden: from,
    visible: {
      ...settled,
      transition: { duration: 0.5, ease: EASE_OUT },
    },
  };
}

/**
 * Parent container that cascades its children. Children must be <RevealItem>
 * (or any motion element using the `fadeUpVariants` names) for the stagger to
 * reach them — variants propagate by name through the tree.
 */
export function staggerVariants(reduced: boolean | null): Variants {
  return {
    hidden: {},
    visible: {
      transition: reduced
        ? { duration: 0 }
        : { staggerChildren: 0.1, delayChildren: 0.05 },
    },
  };
}

/** A section heading, eyebrow label, or any single block that fades up on entry. */
export function Reveal({
  children,
  className,
  distance = 20,
  kind = "up",
}: {
  children: React.ReactNode;
  className?: string;
  distance?: number;
  kind?: RevealKind;
}) {
  const reduced = useHydratedReducedMotion();
  return (
    <motion.div
      className={className}
      variants={fadeUpVariants(reduced, distance, kind)}
      initial="hidden"
      whileInView="visible"
      viewport={VIEWPORT}
    >
      {children}
    </motion.div>
  );
}

/**
 * Wraps a grid/row of cards so they cascade in. Put <RevealItem> around each
 * card. The group owns the viewport trigger; the items inherit it, so the
 * cascade runs off one intersection observation rather than one per card.
 */
export function RevealGroup({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useHydratedReducedMotion();
  return (
    <motion.div
      className={className}
      variants={staggerVariants(reduced)}
      initial="hidden"
      whileInView="visible"
      viewport={VIEWPORT}
    >
      {children}
    </motion.div>
  );
}

/** One cascading child of <RevealGroup>. No viewport prop — the group drives it. */
export function RevealItem({
  children,
  className,
  distance = 20,
  kind = "up",
}: {
  children: React.ReactNode;
  className?: string;
  distance?: number;
  kind?: RevealKind;
}) {
  const reduced = useHydratedReducedMotion();
  return (
    <motion.div
      className={className}
      variants={fadeUpVariants(reduced, distance, kind)}
    >
      {children}
    </motion.div>
  );
}

/**
 * A nested stagger container. Unlike RevealGroup it declares NO viewport trigger,
 * so it inherits the outer group's `visible` and cascades its own children after
 * whatever came before it — for a section that reveals one lead element and then
 * ripples a cluster in behind it. Currently unused: Packages dropped its
 * featured/sidebar split for a single even grid, which needs only RevealGroup.
 */
export function RevealSubGroup({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduced = useHydratedReducedMotion();
  return (
    <motion.div className={className} variants={staggerVariants(reduced)}>
      {children}
    </motion.div>
  );
}

/**
 * Counts up to `value` once the number scrolls into view.
 *
 * Uses framer-motion's `animate()` on a plain number and writes the formatted
 * result into local state — no new dependency. `suffix`/`prefix` keep the
 * original label intact ("15+", "10K+", "100%"), and `decimals` handles "4.9".
 *
 * `delay` holds the count back after the number enters view. A row of these
 * would otherwise all fire on the same intersection; passing the caller's
 * stagger offset makes them run one after another instead.
 *
 * Under reduced motion it renders the final value immediately.
 */
export function CountUp({
  value,
  suffix = "",
  prefix = "",
  decimals = 0,
  duration = 1.6,
  delay = 0,
  className,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const reduced = useHydratedReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const [display, setDisplay] = useState(() => (0).toFixed(decimals));

  useEffect(() => {
    if (!inView) return;
    if (reduced) {
      setDisplay(value.toFixed(decimals));
      return;
    }
    if (!inView) return;
    const controls = animate(0, value, {
      duration,
      delay,
      /* The shared entrance curve, not framer's generic "easeOut". A count-up
         on the same curve as the block it sits in reads as one movement: the
         figure decelerates into place as its card settles. CountUp is imported
         only by WhyChooseUs, so this retiming cannot reach the Safari or
         Gallery sections that use this file's other exports. */
      ease: ENTRANCE_EASE,
      onUpdate: (latest) => setDisplay(latest.toFixed(decimals)),
    });
    return () => controls.stop();
  }, [inView, reduced, value, decimals, duration, delay]);

  return (
    <span ref={ref} className={className}>
      {/* aria-hidden on the animating text plus a static accessible label, so
          screen readers announce the real figure instead of a ticking number. */}
      <span aria-hidden="true">
        {prefix}
        {display}
        {suffix}
      </span>
      <span className="sr-only">
        {prefix}
        {value.toFixed(decimals)}
        {suffix}
      </span>
    </span>
  );
}

/**
 * Hover preset for cards: a small lift/scale plus a deeper shadow. Applied as a
 * className so the shadow transition stays in CSS, alongside `whileHover` for
 * the scale. Kept at 1.02 and ~250ms per the brief.
 */
export const cardHoverClass =
  "transition-[box-shadow,transform] duration-300 ease-out hover:shadow-2xl";

/** Image zoom for a card image. The container must have overflow-hidden. */
export const cardImageZoomClass =
  "transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none";
