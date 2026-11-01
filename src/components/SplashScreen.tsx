"use client";

import { useSplash } from "@/context/SplashContext";

/**
 * First-load-of-session splash overlay.
 *
 * Deliberately rendered on the server AND on the first client render, so the
 * #091620 background is part of the very first paint with nothing behind it
 * visible - no waiting on hydration, no flash of the page underneath.
 *
 * Whether it is *visible* is therefore NOT decided here: a blocking inline
 * script at the top of <body> (see src/app/layout.tsx) reads sessionStorage
 * before the browser paints and stamps data-trt-splash="show" on <html> only
 * on the first load of the session. The `html:not([data-trt-splash="show"])`
 * rule in globals.css hides this overlay pre-paint on every other load. That
 * split is what keeps SSR output and the first client render identical - there
 * is no hydration mismatch, because nothing here reads sessionStorage during
 * render.
 *
 * WHEN it hides is owned by SplashProvider, which holds the 3s floor, the
 * per-section readiness gate and the timeout cap. This file is the overlay and
 * its exit animation, nothing more.
 */
export function SplashScreen() {
  const { phase, revealMs } = useSplash();

  if (phase === "done") return null;

  const revealing = phase === "revealing";

  return (
    <div
      id="trt-splash"
      className={revealing ? "trt-splash-revealing" : undefined}
      /* Decorative chrome, not content: the real page is already in the DOM
         underneath and readable right away, so the overlay stays out of the
         accessibility tree entirely rather than announcing itself. */
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        backgroundColor: "#091620",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        /* The exit is opacity AND a slight scale-up, so the overlay dissolves
           outward rather than simply switching off. Duration comes from the
           provider, which already resolved prefers-reduced-motion; the scale is
           dropped for reduced motion in globals.css. */
        opacity: revealing ? 0 : 1,
        transform: revealing ? "scale(1.04)" : "scale(1)",
        transition: `opacity ${revealMs}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${revealMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
        /* Fully automatic - nothing to tap - but while it is opaque it must not
           let clicks through to the page it is covering. Released the moment
           the dissolve starts so the page is live as it appears. */
        pointerEvents: revealing ? "none" : "auto",
      }}
    >
      {/* Plain <img>, not next/image: the optimiser re-encodes and can freeze a
          GIF to its first frame. width/height carry the native 800x1422 so the
          box is reserved from the intrinsic ratio before the bytes land. */}
      <img
        id="trt-splash-img"
        src="/images/splashscreen.gif"
        alt=""
        width={800}
        height={1422}
        fetchPriority="high"
        decoding="sync"
        draggable={false}
      />
    </div>
  );
}
