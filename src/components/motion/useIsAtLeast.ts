"use client";

import { useEffect, useState } from "react";

/**
 * True once the viewport is known to be at least `minWidth` wide.
 *
 * Deliberately starts false and only turns true from an effect: the server has
 * no viewport, so committing to the desktop branch during render would be a
 * guess, and a wrong guess is a hydration mismatch. Sections that use this to
 * choose between a desktop treatment and a stacked mobile one therefore paint
 * the mobile one first — which is the cheaper of the two and, in both current
 * callers, also what the loading state resolves into, so nothing shifts.
 *
 * Kept as a subscription rather than a one-shot read so the branch is still
 * correct after a window resize or an orientation change.
 */
export function useIsAtLeast(minWidth: number): boolean {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const query = window.matchMedia(`(min-width: ${minWidth}px)`);
    const sync = () => setMatches(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [minWidth]);

  return matches;
}
