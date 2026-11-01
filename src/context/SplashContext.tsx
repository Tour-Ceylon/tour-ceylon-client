"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

/**
 * Splash timing and the readiness gate.
 *
 * The splash no longer hides on a fixed timer. It hides when BOTH of these are
 * true:
 *   1. MIN_HOLD_MS has elapsed - always, so a warm cache cannot make the splash
 *      flash past in 200ms and read as a glitch.
 *   2. Every readiness key the current page declared has reported in.
 *
 * ...or when READY_TIMEOUT_MS is up, whichever comes first. The cap is the only
 * thing standing between a hung API and a user stuck staring at a GIF, so it is
 * deliberately not optional.
 */
const MIN_HOLD_MS = 3000;

/**
 * Readiness cap. 7s is chosen against the two failure modes either side of it:
 * under ~5s a genuinely cold backend (first request wakes the API, three
 * parallel listing searches) gets cut off and the splash stops meaning
 * anything; past ~8-10s users conclude the page is broken and leave. Hitting
 * the cap is not an error - it just reveals a homepage still showing its own
 * section loaders, which is exactly what it would have shown anyway.
 */
const READY_TIMEOUT_MS = 7000;

/** The cross-fade. Splash out and homepage in share this window exactly. */
const REVEAL_MS = 700;
const REDUCED_REVEAL_MS = 200;

/**
 * "holding"   - overlay up, waiting on the floor and the readiness keys.
 * "revealing" - the cross-fade is running; the overlay is still mounted.
 * "done"      - overlay unmounted, the page owns the screen.
 */
export type SplashPhase = "holding" | "revealing" | "done";

/* Module scope, so it survives a remount of the provider within the page's
   lifetime. A soft navigation should not remount the root layout at all, but if
   anything ever does - a route-group boundary change, StrictMode's second mount
   after the splash has already finished - the splash must not replay. */
let splashFinished = false;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Hard-pin the document to the top.
 *
 * `behavior: "instant"` rather than the two-argument form on purpose: the short
 * form still obeys a `scroll-behavior: smooth` set anywhere up the tree, and a
 * smooth-scrolled correction is exactly the visible lurch this is meant to
 * prevent. Nothing in globals.css sets it today - this is so that adding it
 * later cannot quietly break the fix.
 */
export function pinToTop() {
  if (typeof window === "undefined") return;
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
}

type SplashContextValue = {
  phase: SplashPhase;
  revealMs: number;
  /** Declare the keys this page's above-the-fold content will report on. */
  require: (keys: readonly string[]) => () => void;
  /** Report one key ready. Idempotent - extra calls are free. */
  signalReady: (key: string) => void;
};

const SplashContext = createContext<SplashContextValue | null>(null);

export function SplashProvider({ children }: { children: React.ReactNode }) {
  /* "holding" on the server AND on the first client render, so the SSR'd
     overlay and the first hydration pass agree. Whether the overlay is
     VISIBLE is decided pre-paint in CSS by the inline script in the root
     layout - never here. See SplashScreen for the full explanation. */
  const [phase, setPhase] = useState<SplashPhase>("holding");
  const [floorElapsed, setFloorElapsed] = useState(false);
  const [capReached, setCapReached] = useState(false);
  const [revealMs, setRevealMs] = useState(REVEAL_MS);

  /* Required keys are refcounted, not a plain set: StrictMode mounts each
     consumer twice, and a bare delete on the first cleanup would drop a key
     the second mount still needs. */
  const requiredRef = useRef<Map<string, number>>(new Map());
  const [requiredKeys, setRequiredKeys] = useState<readonly string[]>([]);
  const [readyKeys, setReadyKeys] = useState<readonly string[]>([]);

  const publishRequired = useCallback(() => {
    setRequiredKeys([...requiredRef.current.keys()]);
  }, []);

  const require = useCallback(
    (keys: readonly string[]) => {
      const map = requiredRef.current;
      for (const k of keys) map.set(k, (map.get(k) ?? 0) + 1);
      publishRequired();

      return () => {
        for (const k of keys) {
          const next = (map.get(k) ?? 0) - 1;
          if (next > 0) map.set(k, next);
          else map.delete(k);
        }
        publishRequired();
      };
    },
    [publishRequired]
  );

  const signalReady = useCallback((key: string) => {
    setReadyKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
  }, []);

  /* A page that declares nothing - every route but the homepage - is trivially
     ready, so the splash there is governed by the 3s floor alone. */
  const allReady = useMemo(
    () => requiredKeys.every((k) => readyKeys.includes(k)),
    [requiredKeys, readyKeys]
  );

  /* -- Mount: pin the scroll, then start the clocks --------------------- */
  useEffect(() => {
    /* Runs on EVERY full load, before the splash decision below and regardless
       of the sessionStorage flag - a repeat visitor with no splash must still
       land at the top. The inline script already did this pre-paint; this
       catches anything the browser restored after that script ran. */
    pinToTop();

    const root = document.documentElement;

    if (splashFinished || root.getAttribute("data-trt-splash") !== "show") {
      root.setAttribute("data-trt-splash", "done");
      setPhase("done");
      /* One more frame later: the pinned sections (SafariSequence,
         StaysShowcase) size their wrappers in vh, so the document height moves
         as they lay out, and a restored offset can survive the first reset.
         No splash is covering this one, hence a single rAF rather than a
         correction the user would see arrive late. */
      const raf = requestAnimationFrame(pinToTop);
      return () => cancelAnimationFrame(raf);
    }

    setRevealMs(prefersReducedMotion() ? REDUCED_REVEAL_MS : REVEAL_MS);

    const floorTimer = window.setTimeout(
      () => setFloorElapsed(true),
      MIN_HOLD_MS
    );
    const capTimer = window.setTimeout(
      () => setCapReached(true),
      READY_TIMEOUT_MS
    );

    return () => {
      window.clearTimeout(floorTimer);
      window.clearTimeout(capTimer);
    };
  }, []);

  /* -- holding -> revealing ---------------------------------------------
     The floor is non-negotiable; readiness OR the cap satisfies the rest. */
  useEffect(() => {
    if (phase !== "holding" || !floorElapsed) return;
    if (!allReady && !capReached) return;
    setPhase("revealing");
  }, [phase, floorElapsed, allReady, capReached]);

  /* -- revealing -> done ------------------------------------------------- */
  useEffect(() => {
    if (phase !== "revealing") return;

    const timer = window.setTimeout(() => {
      /* Flip the attribute only now, never at reveal-start: the CSS gate keys
         on "show", so changing it mid-transition would display:none the
         overlay AND strip the reveal's start state, cutting both animations
         dead. Both have already landed on their end values here, so dropping
         the rules is visually a no-op. */
      splashFinished = true;
      document.documentElement.setAttribute("data-trt-splash", "done");
      setPhase("done");

      /* Safety net, as specified: the pinned sections measured and laid out
         while the overlay hid the screen, and any of that could have nudged
         the scroll offset. This is the last moment it can be corrected
         without the user seeing it happen. */
      pinToTop();
    }, revealMs);

    return () => window.clearTimeout(timer);
  }, [phase, revealMs]);

  const value = useMemo(
    () => ({ phase, revealMs, require, signalReady }),
    [phase, revealMs, require, signalReady]
  );

  return (
    <SplashContext.Provider value={value}>{children}</SplashContext.Provider>
  );
}

/**
 * Read the splash phase. Returns a settled "done" when there is no provider, so
 * a consumer rendered outside it degrades to "the splash is not my problem"
 * rather than throwing.
 */
export function useSplash(): SplashContextValue {
  return (
    useContext(SplashContext) ?? {
      phase: "done",
      revealMs: REVEAL_MS,
      require: () => () => {},
      signalReady: () => {},
    }
  );
}

/**
 * Declare which readiness keys the splash should wait for on this page. Call it
 * from the PAGE, not from the sections: declaring them in one place means they
 * are all registered in the same commit the provider mounts in, so there is no
 * window in which the splash believes it is already fully ready.
 */
export function useRequireReady(keys: readonly string[]) {
  const { require } = useSplash();
  /* Joined, so an inline array literal at the call site does not re-register on
     every render. */
  const token = keys.join("|");

  useEffect(() => {
    return require(token ? token.split("|") : []);
  }, [require, token]);
}

/**
 * For a section that owns one of the declared keys. Returns a stable reporter;
 * call it once the section has something real on screen.
 */
export function useReadySignal(key: string) {
  const { signalReady } = useSplash();
  return useCallback(() => signalReady(key), [signalReady, key]);
}
