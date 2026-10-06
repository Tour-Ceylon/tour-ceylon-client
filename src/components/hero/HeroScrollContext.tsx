"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import {
  useScroll,
  useMotionTemplate,
  useMotionValue,
  type MotionValue,
} from "framer-motion";

/** How much plain page scroll collapses the navbar on pages with no hero. */
const NAV_FALLBACK_DISTANCE = 90;

/** Quiet time after the last scroll update before the navbar snaps - see
 *  TWO STATES, NEVER THREE below. Long enough not to fight a slow drag, short
 *  enough that letting go reads as the navbar settling. */
const NAV_SNAP_IDLE_MS = 170;

/** The snap itself: a short ease-out, so it looks like settling into place
 *  rather than a second, separate movement. */
const NAV_SNAP_DURATION_MS = 220;

/** easeOutQuad. Inlined rather than taken from framer because the snap is
 *  driven by hand - see runSnap. */
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);

/** The navbar has exactly two resting states; this picks the nearer one.
 *  1 = fully expanded, 0 = fully collapsed. */
function nearestRestState(expand: number): 0 | 1 {
  return expand < 0.5 ? 0 : 1;
}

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
   *  endpoints, only the trigger differs. Snaps to one of those two endpoints
   *  once scrolling stops, so it never comes to rest in between; see TWO STATES,
   *  NEVER THREE in the provider. */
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

  /* Read only to key the resync effect below. The navbar lives in SiteShell and
     is NOT remounted by a client-side navigation, so a pathname change is the
     only signal that the page under it has been swapped. */
  const pathname = usePathname();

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
     NAV_FALLBACK_DISTANCE px, read straight off this value in readCollapse
     below. Clamped there, so the navbar stays collapsed for the rest of that
     page and grows back smoothly on the way up. */
  const { scrollY } = useScroll();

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

  /**
   * THE collapse progress: 0 = expanded, 1 = collapsed, off whichever trigger is
   * live. Both the navbar and (through navLiveHeight) the pill's dock offset
   * resolve from this, so they still read the same number in the same frame -
   * the home-page sync is unaffected by the fallback existing.
   *
   * A FUNCTION, NOT A DERIVED MotionValue, and that is the whole point.
   *
   * framer recomputes a derived value (useTransform / useMotionTemplate) by
   * scheduling it on the frame loop, so a value derived from another derived
   * value settles one notification LATE. Composing this as
   * useTransform([scrollYProgress, fallbackProgress, heroPresent]) therefore
   * left the navbar a step behind the scroll, and the LAST update of a gesture
   * has nothing after it to flush: stop mid-threshold and the navbar kept the
   * second-to-last value, resting at a height that matched no scroll position at
   * all. Scrolling further "fixed" it only because the next update flushed the
   * previous one.
   *
   * scrollY, the hero's scrollYProgress and heroPresent are all written
   * DIRECTLY - by framer's scroll handler and by registerHero - so .get() on
   * them is always the current frame's truth. Reading them on demand keeps the
   * navbar exactly one level deep and removes the lag entirely.
   */
  const readCollapse = useCallback(() => {
    const progress = heroPresent.get()
      ? scrollYProgress.get()
      : scrollY.get() / NAV_FALLBACK_DISTANCE;
    return Math.min(1, Math.max(0, progress));
  }, [heroPresent, scrollYProgress, scrollY]);

  /**
   * TWO STATES, NEVER THREE.
   *
   * navExpand is WRITTEN rather than derived, because two things drive it and
   * only one of them is the scroll position:
   *
   *   while scrolling   it mirrors collapseProgress frame for frame, so the
   *                     shrink stays continuous and reversible under the finger.
   *   once scrolling    NAV_SNAP_IDLE_MS after the last update it animates the
   *   stops             rest of the way to the NEARER endpoint.
   *
   * The second rule is the point: the navbar may only ever come to REST fully
   * expanded (156px) or fully collapsed (116px). Stopping halfway into the
   * threshold used to leave it parked at whatever height that exact scroll
   * offset mapped to - a third size that is neither state.
   *
   * Snapping cannot feed back into the value that drives it, thanks to the TWO
   * FLOW INVARIANTS above: the hero's ruler is offset by the STATIC
   * --navbar-height and the <header> reserves a CONSTANT flow height, so nothing
   * the painted shell does can move the thing being measured.
   *
   * For the same reason the snap is applied HERE and deliberately NOT to
   * scrollYProgress: the hero image and the search pill keep following the real
   * scroll, and the pill still sits flush because its dock offset is built from
   * navLiveHeight - the snapped value - rather than from the raw progress.
   */
  const navExpand = useMotionValue(1);

  /**
   * FLUSHING THE RESTING STATE.
   *
   * The three navbar heights below are useMotionTemplate values, and framer
   * recomputes those on its frame loop rather than inline. During a scroll that
   * is invisible, because the next update flushes the previous one - but the
   * value that parks the navbar has nothing after it, and more than once it was
   * simply never applied: navExpand read 1 while the navbar still painted at its
   * collapsed 116px.
   *
   * useCombineMotionValues (what useMotionTemplate is built on) also recomputes
   * SYNCHRONOUSLY during render, so forcing one render at the moment the navbar
   * parks makes the resting height certain without waiting on the frame loop.
   * It costs one render per settled scroll gesture, and `children` is the same
   * element across it, so only the context consumers re-render.
   */
  const [, markSettled] = useReducer((tick: number) => tick + 1, 0);

  /* A snap is a pending timer OR a running animation, never both, and either is
     abandoned the instant a real scroll update arrives. */
  const snapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapFrame = useRef<number | null>(null);

  const cancelSnap = useCallback(() => {
    if (snapTimer.current !== null) {
      clearTimeout(snapTimer.current);
      snapTimer.current = null;
    }
    if (snapFrame.current !== null) {
      cancelAnimationFrame(snapFrame.current);
      snapFrame.current = null;
    }
  }, []);

  /**
   * Walk navExpand to an endpoint on plain requestAnimationFrame rather than
   * through framer's animate().
   *
   * framer stops a running animation whenever the value it drives is briefly
   * left without change subscribers (MotionValue.stopIfUnobserved), and the
   * useMotionTemplate consumers below re-subscribe on EVERY render, so a render
   * landing mid-snap could kill the animation and strand the navbar at whatever
   * partial height it had reached - the exact failure this is meant to remove.
   * A hand-driven loop calling set() is immune: set() is the same path the
   * scroll itself uses, and nothing in framer cancels it.
   *
   * The final frame assigns the target exactly, so the resting value is 0 or 1
   * and never 0.998.
   */
  const runSnap = useCallback(
    (target: 0 | 1) => {
      const from = navExpand.get();
      if (from === target) return;

      const started = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - started) / NAV_SNAP_DURATION_MS);
        if (t < 1) {
          navExpand.set(from + (target - from) * easeOut(t));
          snapFrame.current = requestAnimationFrame(step);
        } else {
          navExpand.set(target);
          snapFrame.current = null;
          markSettled();
        }
      };
      snapFrame.current = requestAnimationFrame(step);
    },
    [navExpand, markSettled]
  );

  /* Follow the live trigger, re-arming the snap on every update. The snap can
     therefore only fire from the LAST update of a scroll, because each new one
     clears the timer the previous one set.

     Subscribed to the three PRIMITIVES rather than to one value composed from
     them - see readCollapse. Whichever of them fires, the handler re-reads all
     of them, so a redundant call is simply idempotent. */
  useEffect(() => {
    const follow = () => {
      /* A scroll always beats a snap that is pending or in flight: stop it
         first, or the set below is overwritten on the next animation frame. */
      cancelSnap();
      navExpand.set(1 - readCollapse());

      snapTimer.current = setTimeout(() => {
        snapTimer.current = null;
        runSnap(nearestRestState(navExpand.get()));
      }, NAV_SNAP_IDLE_MS);
    };

    const unsubscribe = [scrollY, scrollYProgress, heroPresent].map((value) =>
      value.on("change", follow)
    );

    /* Adopt the current scroll position straight away. On mount that is what
       picks up a page loaded already scrolled; if this effect ever re-runs it
       also re-arms a snap the cleanup below just cancelled, so an interrupted
       snap always finishes rather than stranding the navbar. */
    follow();

    return () => {
      unsubscribe.forEach((stop) => stop());
      cancelSnap();
    };
  }, [
    scrollY,
    scrollYProgress,
    heroPresent,
    navExpand,
    readCollapse,
    runSnap,
    cancelSnap,
  ]);

  /**
   * STALE PROGRESS ACROSS A CLIENT-SIDE NAVIGATION.
   *
   * SiteShell persists across route changes, so nothing above is reinitialised
   * when the page under the navbar is swapped. Everything feeding it is scroll-
   * EVENT driven, and a navigation can complete without a usable scroll event
   * ever landing here:
   *
   *   - `useScroll` is re-created whenever `hasHero` flips (leaving or entering
   *     the home page), which detaches and reattaches its listener. Next.js
   *     resets the document scroll in that same commit, so the one event that
   *     would have zeroed `scrollY` can fall into the gap.
   *   - If the new page loads at scroll 0 and the old one was already at 0, no
   *     scroll event fires at all.
   *
   * Either way `scrollY` goes on describing the PREVIOUS page's scroll and the
   * navbar sits at the height that implies: collapsed at the top of the new
   * page, or stuck at a partial size if the old page was parked inside the
   * threshold.
   *
   * So on every pathname change - and on mount - read the real window.scrollY
   * and resolve from that instead of waiting to be told.
   */
  useEffect(() => {
    const resync = () => {
      const y = typeof window === "undefined" ? 0 : window.scrollY;

      /* Push the truth back into the scroll observer's cached value so
         readCollapse, and anything else reading it, agrees with the document
         rather than with the page we just left. A real scroll event later
         overwrites this with the same number. */
      scrollY.set(y);

      /* At the very top of a page there is exactly one correct answer and it
         holds whichever trigger is live. Asking readCollapse here would mean
         trusting a hero ruler that may be mounting in this same commit and not
         yet measured. */
      const progress = y <= 0 ? 0 : readCollapse();

      /* A freshly navigated page gets its resting state at once: jump, not
         animate - there is nothing to animate away from. */
      cancelSnap();
      navExpand.jump(nearestRestState(1 - progress));
      markSettled();
    };

    resync();

    /* Next.js applies the navigation's scroll reset (and the browser its scroll
       restoration) around this commit, which can land after this effect runs,
       so re-read on the next frame and let the final position stick. */
    const frame = requestAnimationFrame(resync);

    /* Back/forward navigations that change only the query string never change
       `pathname`, so key off history movement as well. */
    window.addEventListener("popstate", resync);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("popstate", resync);
    };
  }, [pathname, scrollY, readCollapse, navExpand, cancelSnap, markSettled]);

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
