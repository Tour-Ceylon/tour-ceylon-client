"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  useScroll,
  useTransform,
  useMotionTemplate,
  useMotionValue,
  type MotionValue,
} from "framer-motion";

/** How much plain page scroll collapses the navbar on pages with no hero. */
const NAV_FALLBACK_DISTANCE = 90;

/* The at-rest (fully expanded) navbar metrics, written as plain CSS strings.
   These are what BOTH the server and every consumer's first client render emit
   — see the MOUNTED GATE note below.

   ONE CONVENTION, ONE SOURCE. Each row constant is its own motion template
   evaluated at navExpand === 1, reduced by hand: collapsed + 1 * (expanded -
   collapsed) is just `expanded`. The total is then COMPOSED from the two row
   constants rather than spelled out again, so the three can never drift into
   different formulas for the same resting state. Nothing moves when the live
   values take over at rest. */
const NAV_TOP_ROW_AT_REST = "var(--navbar-top-expanded)";
const NAV_CATEGORY_ROW_AT_REST = "var(--navbar-cat-expanded)";
const NAV_LIVE_HEIGHT_AT_REST = `calc(${NAV_TOP_ROW_AT_REST} + ${NAV_CATEGORY_ROW_AT_REST})`;

/**
 * The ONE scroll-progress source for the hero collapse.
 *
 * Both the navbar (Header) and the hero search pill (ScrollHero) size themselves
 * from this. They live in different subtrees — Header is a sibling of <main> in
 * SiteShell — so the value is lifted to a provider above both. Neither component
 * may call useScroll itself: two independent scroll observers would drift by a
 * frame and the pill would gap or overlap the navbar's bottom edge everywhere
 * except the endpoints.
 *
 * TWO TRIGGERS, ONE MOTION. The navbar shrink looks identical on every page; only
 * what drives it differs:
 *
 *   home page      ScrollHero attaches `rulerRef` and calls registerHero(), so
 *                  the navbar follows the hero collapse and stays locked to the
 *                  pill's dock offset frame for frame.
 *   every other     no hero mounts, so the navbar follows plain window scroll
 *   page            over the first NAV_FALLBACK_DISTANCE px instead.
 *
 * Both feed the SAME navExpand, and the pill's dock offset is built from that, so
 * adding the fallback cannot desync the home page. The pill itself only exists
 * inside ScrollHero, so it never renders on the other pages at all.
 *
 * TWO FLOW INVARIANTS make this safe; breaking either one creates a feedback
 * loop, because the thing being measured would move as a result of the value it
 * produces:
 *
 *  1. The ruler is offset by the STATIC --navbar-height, never the live height.
 *     It defines the scroll range and must stay anchored to the at-rest layout.
 *  2. The <header> reserves a CONSTANT flow height (--navbar-height) while only
 *     its painted inner shell shrinks. If the header's own flow height shrank,
 *     every element below it — the ruler included — would slide up by 40px as
 *     you scrolled, changing the progress that drives the shrink.
 *
 * MOUNTED GATE — AND WHY IT LIVES IN THE CONSUMER, NOT HERE.
 *
 * The server has no window, so it can only render the navbar at rest. The
 * browser may already be scrolled on the very first paint (scroll restoration
 * on refresh, a #hash landing, a back-navigation), and framer attaches its
 * scroll observer in a microtask, so a real scroll position can land in these
 * motion values while React is still hydrating. Rendering a motion value
 * straight into a `style` therefore risks emitting e.g. `0.70 * (...)` against
 * the server's resting string — a hydration mismatch on every scrolled load.
 *
 * The cure is to render a STATIC at-rest string until a `mounted` flag flips in
 * a useEffect, and only then switch to the live value. Because that effect runs
 * after hydration commits, the first client render is byte-identical to the
 * server's, and the switch afterwards is an ordinary post-mount update.
 *
 * The gate CANNOT live in this provider. Header sits behind a <Suspense>
 * boundary in SiteShell (it calls useSearchParams), and React hydrates
 * boundaries selectively: this provider is outside that boundary, so it commits
 * and runs its effects FIRST. A `mounted` flag owned here is therefore already
 * true by the time Header hydrates, and Header's very first client render emits
 * live values against static server HTML — exactly the mismatch the gate was
 * meant to prevent, just moved to a later boundary. That is the bug this
 * arrangement fixes: a gate in a parent cannot protect a child that hydrates
 * after it.
 *
 * So the provider publishes LIVE motion values only, and every consumer gets
 * them through useNavbarMetrics() below, whose `mounted` state lives in the
 * calling component. A component's own effect can never run before that
 * component has hydrated, so the gate is correct no matter which boundary the
 * consumer sits in.
 */

/* A navbar length is a live MotionValue once mounted, and a plain static CSS
   string before that. `style` accepts either, so consumers just spread it. */
type NavLength = MotionValue<string> | string;

type HeroScroll = {
  /** Attach to the hero's scroll ruler. Stays unattached on pages with no hero. */
  rulerRef: React.RefObject<HTMLDivElement>;
  /** Call from the hero on mount. While a hero is registered the navbar follows
   *  the hero collapse; otherwise it follows plain page scroll. */
  registerHero: () => () => void;
  /** 0 = hero at rest, 1 = hero fully collapsed. Clamped, so it stays 1 for the
   *  rest of the page and reverses on the way back up. */
  scrollYProgress: MotionValue<number>;
  /** 1 = navbar expanded, 0 = navbar collapsed. Driven by the hero collapse on
   *  the home page and by plain page scroll everywhere else — same motion, same
   *  endpoints, only the trigger differs. */
  navExpand: MotionValue<number>;
  /** LIVE height of the navbar's top row. Never put this straight into a
   *  `style` — go through useNavbarMetrics(), which applies the mounted gate. */
  navTopRowHeight: MotionValue<string>;
  /** LIVE height of the navbar's category row. Gate it with useNavbarMetrics(). */
  navCategoryRowHeight: MotionValue<string>;
  /** LIVE total navbar height. The pill's dock offset is built from this, so
   *  the pill is flush against the navbar's bottom edge on every frame. Gate it
   *  with useNavbarMetrics(). */
  navLiveHeight: MotionValue<string>;
};

const HeroScrollContext = createContext<HeroScroll | null>(null);

export function HeroScrollProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const rulerRef = useRef<HTMLDivElement>(null);

  /* `hasHero` is React state, not just a MotionValue, precisely so that the
     target below can switch. Passing a ref whose .current is null makes motion
     throw "Target ref is defined but not hydrated" — which is what every page
     without a hero would have done. Passing no target at all is safe (motion
     skips the check), and the resulting value is ignored anyway because
     navExpand only reads it when a hero is registered. */
  const [hasHero, setHasHero] = useState(false);

  const { scrollYProgress } = useScroll(
    hasHero
      ? { target: rulerRef, offset: ["start start", "end start"] as const }
      : {}
  );

  /* Fallback trigger for pages with no hero: plain window scroll over the first
     NAV_FALLBACK_DISTANCE px. Clamped, so the navbar stays collapsed for the rest
     of that page and grows back smoothly on the way up. */
  const { scrollY } = useScroll();
  const fallbackProgress = useTransform(
    scrollY,
    [0, NAV_FALLBACK_DISTANCE],
    [0, 1],
    { clamp: true }
  );

  /* Which trigger is live, held as a MotionValue rather than React state so
     flipping it costs no re-render and is picked up on the very next frame. */
  const heroPresent = useMotionValue(0);
  const registerHero = useCallback(() => {
    /* Called from the hero's own effect, so by the time this runs its ruler ref
       is already attached — the re-render this triggers is what lets useScroll
       above adopt a ref that is guaranteed hydrated. */
    setHasHero(true);
    heroPresent.set(1);
    return () => {
      setHasHero(false);
      heroPresent.set(0);
    };
  }, [heroPresent]);

  /* ONE derived value. Both the navbar and the pill's dock offset are built from
     this, so whichever trigger is active they still read the same number in the
     same frame — the home-page sync is unaffected by the fallback existing. */
  const navExpand = useTransform(
    [scrollYProgress, fallbackProgress, heroPresent],
    ([hero, fallback, present]: number[]) => 1 - (present ? hero : fallback)
  );

  /* The endpoints live in CSS variables rather than as numbers here, so the
     breakpoints stay correct: below lg the collapsed values equal the expanded
     ones (no shrink) and the category row is 0, because it is `hidden lg:flex`.
     Every expression below is a linear blend on the single navExpand value. */
  const liveTopRowHeight =
    useMotionTemplate`calc(var(--navbar-top-collapsed) + ${navExpand} * (var(--navbar-top-expanded) - var(--navbar-top-collapsed)))`;

  const liveCategoryRowHeight =
    useMotionTemplate`calc(var(--navbar-cat-collapsed) + ${navExpand} * (var(--navbar-cat-expanded) - var(--navbar-cat-collapsed)))`;

  /* Deliberately the SUM of the same two expressions, off the same value, so it
     cannot disagree with what the two rows actually render. */
  const liveNavHeight =
    useMotionTemplate`calc(var(--navbar-top-collapsed) + ${navExpand} * (var(--navbar-top-expanded) - var(--navbar-top-collapsed)) + var(--navbar-cat-collapsed) + ${navExpand} * (var(--navbar-cat-expanded) - var(--navbar-cat-collapsed)))`;

  return (
    <HeroScrollContext.Provider
      value={{
        rulerRef,
        registerHero,
        scrollYProgress,
        navExpand,
        navTopRowHeight: liveTopRowHeight,
        navCategoryRowHeight: liveCategoryRowHeight,
        navLiveHeight: liveNavHeight,
      }}
    >
      {children}
    </HeroScrollContext.Provider>
  );
}

export function useHeroScrollProgress(): HeroScroll {
  const ctx = useContext(HeroScrollContext);
  if (!ctx) {
    throw new Error(
      "useHeroScrollProgress must be used inside <HeroScrollProvider> (see SiteShell)."
    );
  }
  return ctx;
}

/**
 * THE ONLY SUPPORTED WAY to turn the navbar's scroll values into a style.
 *
 * Returns the static at-rest strings until the CALLING component has hydrated,
 * then the live motion values — see the MOUNTED GATE note above for why the
 * `mounted` state has to belong to the caller rather than to the provider.
 *
 * `mounted` is returned too, for consumers with their own scroll-derived styles
 * to gate (the hero pill's sizing, for one) so that every gate in the tree flips
 * on the same signal.
 */
export function useNavbarMetrics(): {
  navTopRowHeight: NavLength;
  navCategoryRowHeight: NavLength;
  navLiveHeight: NavLength;
  mounted: boolean;
} {
  const { navTopRowHeight, navCategoryRowHeight, navLiveHeight } =
    useHeroScrollProgress();

  /* useEffect, not useLayoutEffect: it must not run until this component's
     hydration has committed. */
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return mounted
    ? { navTopRowHeight, navCategoryRowHeight, navLiveHeight, mounted }
    : {
        navTopRowHeight: NAV_TOP_ROW_AT_REST,
        navCategoryRowHeight: NAV_CATEGORY_ROW_AT_REST,
        navLiveHeight: NAV_LIVE_HEIGHT_AT_REST,
        mounted,
      };
}
