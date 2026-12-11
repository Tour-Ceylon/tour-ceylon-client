"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  motion,
  useMotionValue,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { useHydratedReducedMotion } from "@/components/motion/Reveal";
import { smooth, STICKY_TOP } from "@/components/motion/pin";

/**
 * Staged scroll reveal for the featured packages showcase.
 *
 * At rest the section is a circular photograph and nothing else — every piece
 * of furniture (the tab row, the glass detail card and its contents, the
 * counter and arrows) is at opacity 0 and nudged 24px down. Scrolling stretches
 * the circle open into a full-width banner and then assembles the rest on top
 * of it:
 *
 *   0.00 – 0.33   the circle stretches open into the full-bleed banner
 *   0.34 – 0.50   the category tab row drops in from above
 *   0.48 – 0.64   the glass card rises from below
 *   0.58 – 0.86   its contents follow, one after another
 *   0.86 – 0.98   the counter and arrows arrive last
 *
 * ONE SCROLL SOURCE. There is a single useScroll here, over this section's own
 * track, and every property above is a useTransform off that one progress value
 * — including the ones read inside FeaturedShowcase, which get it through the
 * context below rather than opening a scroll observer of their own. useTransform
 * is arithmetic on a motion value, not a listener, so the whole section costs
 * exactly one scroll subscription.
 *
 * HOW THE CIRCLE WORKS. Three values move together off the same eased progress,
 * and the shape only reads as a circle because all three agree:
 *
 *   scaleX, scaleY   independent, so the box's ASPECT RATIO changes — it is
 *                    square at rest and the banner's full ratio at the end. A
 *                    uniform scale can only make the banner smaller; it can
 *                    never make it square.
 *   border-radius     a PERCENTAGE, not a pixel length. 50% of a wide box is an
 *                    ellipse, and squashing that ellipse by the same non-uniform
 *                    scale that squares the box turns it into a true circle —
 *                    the two effects cancel exactly. A px radius could not do
 *                    this, because it would be scaled unevenly on each axis.
 *   photoScaleX       the correction, applied to the photograph alone. The
 *                    container's uneven scale would stretch the image with it,
 *                    so the photo layer is scaled by scaleY/scaleX to cancel the
 *                    difference. That leaves the photo at its true proportions,
 *                    sized to fill the short side and cropped by the container's
 *                    overflow — which is exactly what object-fit: cover does for
 *                    a square window.
 *
 * All three land at 1 / 0% / 1 together at the end of the image stage, which is
 * before the first piece of furniture arrives — so nothing is ever painted on a
 * distorted box.
 *
 * THE PIN — the sticky-track technique the hero uses:
 *
 *   track    height = box height + PIN_DISTANCE
 *     pane   position: sticky, top = the collapsed navbar
 *       (scaling box) → children
 *
 * A sticky element is released when its container's bottom edge reaches it, so
 * the pane holds for exactly the PIN_DISTANCE of extra height the track carries
 * beyond it. That hold is what gives the five stages room to play out at a
 * readable pace.
 *
 * WHY THE BOX IS MEASURED. The rest scales are REST_SIZE over the box's own
 * width and height, and the track must be `box height + PIN_DISTANCE`. Both need
 * real pixels, which come from the child's responsive classes and the viewport
 * and so are only knowable in the browser. A ResizeObserver keeps them current
 * across breakpoints and orientation changes. Until it has measured, the track
 * is plain flow and nothing is transformed.
 *
 * REVERSIBLE BY CONSTRUCTION. Nothing here is a triggered animation; every value
 * is a pure function of scroll position, so scrolling back up runs the stages
 * backwards and closes the banner back into a circle.
 *
 * SELF-CONTAINED. Its own ref, its own useScroll. It shares no state with the
 * hero, the navbar or any other section.
 */

/** Scroll held while the reveal plays. Enough for five stages to read as a
 *  sequence rather than a flicker. */
const PIN_DISTANCE = 700;

/** The circle's diameter at rest, in px. Capped below to whatever the section
 *  can actually fit, so it stays square on a narrow phone too. */
const REST_SIZE = 420;

/** Never let the circle span more than this share of the section's width, so
 *  there is always visible margin around it. */
const REST_MAX_WIDTH_SHARE = 0.85;

/** How far each piece of furniture is nudged down before it rises into place. */
const RISE = 24;

/**
 * The stage windows, as fractions of the pinned scroll. Exported because
 * FeaturedShowcase reads the same table — the order of the reveal is described
 * in exactly one place.
 */
export const STAGE = {
  image: [0, 0.33],
  pills: [0.34, 0.5],
  card: [0.48, 0.64],
  /** Card contents: the nth item runs [start + n*step, start + n*step + span]. */
  cardItemStart: 0.58,
  cardItemStep: 0.04,
  cardItemSpan: 0.12,
  nav: [0.86, 0.98],
} as const;

/** Window for the nth item inside the glass card. */
export function cardItemStage(n: number): [number, number] {
  const start = STAGE.cardItemStart + n * STAGE.cardItemStep;
  return [start, start + STAGE.cardItemSpan];
}

/* STICKY_TOP (where a pinned pane sits, flush under the collapsed navbar) and
   smooth() (the shared soft-in/soft-out easing) now live in
   components/motion/pin.ts, so this section and the safari sequence cannot
   drift apart on either. Their reasoning is documented there. */

type ShowcaseReveal = {
  /** 0 → 1 across the pinned window. */
  progress: MotionValue<number>;
  /** Horizontal correction for the photograph, cancelling the container's
   *  uneven scale so the image is never stretched. 1 once the banner is open. */
  photoScaleX: MotionValue<number>;
  /** False on the server, before hydration, and under reduced motion — where
   *  consumers must render the finished state instead of a scroll-linked one. */
  active: boolean;
};

const ShowcaseRevealContext = createContext<ShowcaseReveal | null>(null);

/**
 * The single progress value, for anything inside the showcase that reveals with
 * it. Outside a provider it reports `active: false` and settled values, so
 * FeaturedShowcase still renders — fully assembled — if it is ever used on its
 * own.
 */
export function useShowcaseReveal(): ShowcaseReveal {
  const context = useContext(ShowcaseRevealContext);
  const settled = useMotionValue(1);
  const unscaled = useMotionValue(1);
  return context ?? { progress: settled, photoScaleX: unscaled, active: false };
}

/**
 * One piece of furniture's fade-and-rise over its stage window. Returns motion
 * values unconditionally — hooks cannot be skipped — which the caller applies
 * only when the reveal is active.
 */
export function useStage(
  progress: MotionValue<number>,
  [start, end]: readonly [number, number] | [number, number]
) {
  const eased = useTransform(progress, (p) =>
    smooth((p - start) / (end - start))
  );
  const opacity = eased;
  const y = useTransform(eased, (e) => (1 - e) * RISE);
  return { opacity, y };
}

export function ShowcaseReveal({ children }: { children: React.ReactNode }) {
  const reduced = useHydratedReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const [box, setBox] = useState({ width: 0, height: 0 });

  /**
   * Mounted gate — the same one that fixed the navbar and hero hydration
   * mismatches. The server has no scroll position, so it can only emit the
   * resting state; framer attaches its scroll observer in a microtask, so a real
   * progress value can reach these transforms while React is still hydrating.
   * Writing one into `style` on the first client render is a mismatch on any
   * load that starts part-way down the page. Static until the effect commits.
   */
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  /* offsetWidth/offsetHeight are LAYOUT values, so they report the box at its
     natural size no matter what transform is currently painted on it — which is
     what makes it safe to measure the very element being scaled. */
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () =>
      setBox({ width: el.offsetWidth, height: el.offsetHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    /* 0 when the track's top meets the viewport's top, 1 when its bottom does,
       so the range is the track's own height — independent of the viewport,
       which is what makes the pinned share below a reliable number. */
    offset: ["start start", "end start"],
  });

  /**
   * The share of the track that is pinned time; the box occupies the rest. The
   * pinned window is therefore PIN_DISTANCE / (box height + PIN_DISTANCE) of the
   * raw range, starting at 0, and `progress` below restretches it to 0 → 1 so
   * the stage table can be written in plain fractions.
   *
   * Held in a ref as well as in state so the transform reads a fresh value even
   * from a stale closure — it runs on every scroll frame, long after the render
   * that created it. The rest scales below are kept the same way.
   */
  const pinnedShareRef = useRef(1);
  pinnedShareRef.current =
    box.height > 0 ? PIN_DISTANCE / (box.height + PIN_DISTANCE) : 1;

  /* The circle at rest: one diameter, divided by each axis of the box, so the
     rendered result is square whatever the box's real proportions are. Capped
     to the box itself so it can never exceed the space available. */
  const restRef = useRef({ x: 1, y: 1 });
  {
    const diameter = Math.min(
      REST_SIZE,
      box.width * REST_MAX_WIDTH_SHARE,
      box.height
    );
    restRef.current =
      box.width > 0 && box.height > 0
        ? { x: diameter / box.width, y: diameter / box.height }
        : { x: 1, y: 1 };
  }

  const progress = useTransform(scrollYProgress, (p) => {
    const share = pinnedShareRef.current;
    const scaled = share > 0 ? p / share : 1;
    return scaled < 0 ? 0 : scaled > 1 ? 1 : scaled;
  });

  const imageEase = useTransform(progress, (p) =>
    smooth((p - STAGE.image[0]) / (STAGE.image[1] - STAGE.image[0]))
  );

  const scaleX = useTransform(
    imageEase,
    (e) => restRef.current.x + (1 - restRef.current.x) * e
  );
  const scaleY = useTransform(
    imageEase,
    (e) => restRef.current.y + (1 - restRef.current.y) * e
  );

  /* 50% of the box is an ellipse; the uneven scale above squashes it into a
     circle. Both reach their finished value — 0% and 1 — on the same frame. */
  const borderRadius = useTransform(imageEase, (e) => `${50 * (1 - e)}%`);

  /* Cancels the difference between the two axes for the photograph only, so it
     keeps its true proportions and is cropped rather than stretched. */
  const photoScaleX = useTransform(imageEase, (e) => {
    const x = restRef.current.x + (1 - restRef.current.x) * e;
    const y = restRef.current.y + (1 - restRef.current.y) * e;
    return x > 0 ? y / x : 1;
  });

  /* Off until the box has been measured, so the unmeasured pass — server, first
     client render, reduced motion — is the finished showcase in normal flow:
     full-bleed, square corners, everything visible. */
  const active = mounted && !reduced && box.width > 0 && box.height > 0;

  return (
    <ShowcaseRevealContext.Provider value={{ progress, photoScaleX, active }}>
      <div
        ref={trackRef}
        /* The bottom spacing lives here rather than on the showcase itself: a
           margin inside the scaling box would be measured as part of it and
           throw off the diameter arithmetic above. */
        className="relative mb-16"
        style={active ? { height: box.height + PIN_DISTANCE } : undefined}
      >
        <div
          className={active ? "sticky" : undefined}
          style={active ? { top: STICKY_TOP } : undefined}
        >
          {/* The scaling box. overflow-hidden is what makes the radius visible:
              it clips the photograph to the circle at rest and to a square
              full-bleed edge once the banner is open. */}
          <motion.div
            ref={boxRef}
            className="origin-center overflow-hidden"
            style={active ? { scaleX, scaleY, borderRadius } : undefined}
          >
            {children}
          </motion.div>
        </div>
      </div>
    </ShowcaseRevealContext.Provider>
  );
}
