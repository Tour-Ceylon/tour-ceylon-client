"use client";

import { useSplash } from "@/context/SplashContext";

/**
 * The other half of the cross-fade: the wrapper the whole app renders inside.
 *
 * Without this, the splash would dissolve off a homepage that was already
 * sitting there at full opacity - the overlay would look like a lid being
 * lifted off a finished page. Instead the page starts slightly faded and
 * slightly low and rises into place over the SAME window the overlay dissolves
 * in, so the two meet in the middle.
 *
 * The start state is NOT set here, it is set in globals.css under
 * `html[data-trt-splash="show"]`. That matters: on a repeat visit, where the
 * pre-paint script never stamps the attribute, the rule simply does not apply
 * and the page paints at full opacity on the very first frame. Driving the
 * start state from React state instead would dim the page for one frame on
 * every load the splash is NOT supposed to appear on.
 *
 * All this component does is add the class that moves it to the end state.
 */
export function SplashReveal({ children }: { children: React.ReactNode }) {
  const { phase } = useSplash();

  return (
    <div
      id="trt-reveal"
      className={phase === "holding" ? undefined : "trt-revealing"}
    >
      {children}
    </div>
  );
}
