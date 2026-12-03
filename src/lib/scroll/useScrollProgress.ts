"use client";

import { useEffect, useRef } from "react";

/**
 * Drives a 0-1 "how far through this tall wrapper has the user scrolled"
 * number for a pinned/scroll-scrubbed section (a tall wrapper with a
 * `position: sticky` stage inside it) — e.g. the home hero's "short film".
 *
 * DELIBERATELY NOT REACT STATE. `progressRef` is a plain mutable ref, and
 * `onFrame` (if given) is called directly from the rAF loop — callers are
 * expected to mutate DOM nodes through their own refs (style.transform,
 * style.opacity) inside `onFrame`, never to setState from it. That's what
 * keeps a scroll-scrubbed animation at 60fps instead of a React re-render
 * per frame.
 *
 * ONE rAF loop, gated by an IntersectionObserver on the wrapper itself: the
 * loop only runs while the wrapper is in or near the viewport, and is
 * cancelled the instant it scrolls out (or this unmounts) rather than
 * ticking forever in the background.
 *
 * progress = clamp(-rect.top / (wrapper.offsetHeight - innerHeight), 0, 1)
 * — 0 the instant the wrapper's top reaches the top of the viewport (pin
 * engages), 1 once it has scrolled up by exactly one wrapper-height-minus-
 * one-viewport (pin releases).
 */
export interface UseScrollProgressOptions {
  /** Set false (e.g. under prefers-reduced-motion, where callers skip the
   *  tall-wrapper layout entirely) to never attach the observer/loop. */
  enabled?: boolean;
  /** Called every animation frame, while intersecting, with the latest
   *  progress. Do not call setState from here. */
  onFrame?: (progress: number) => void;
  /** How far outside the viewport to start/stop the loop — a little slack
   *  avoids starting a frame late on the very first scroll tick. */
  rootMargin?: string;
}

export function useScrollProgress<T extends HTMLElement = HTMLDivElement>(
  options: UseScrollProgressOptions = {}
) {
  const { enabled = true, onFrame, rootMargin = "200px 0px 200px 0px" } = options;

  const wrapperRef = useRef<T | null>(null);
  const progressRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  /* onFrame is read through a ref so the IntersectionObserver effect below
     doesn't need to re-run (and re-create the observer) every time the
     caller's onFrame closure changes identity across renders. */
  const onFrameRef = useRef(onFrame);
  useEffect(() => {
    onFrameRef.current = onFrame;
  });

  useEffect(() => {
    if (!enabled) return;
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    let running = false;

    const tick = () => {
      if (!running) return;
      const el = wrapperRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        const scrollable = el.offsetHeight - window.innerHeight;
        const progress = scrollable > 0 ? Math.min(1, Math.max(0, -rect.top / scrollable)) : 0;
        progressRef.current = progress;
        onFrameRef.current?.(progress);
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    const start = () => {
      if (running) return;
      running = true;
      rafRef.current = requestAnimationFrame(tick);
    };

    const stop = () => {
      running = false;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) start();
        else stop();
      },
      { rootMargin }
    );
    observer.observe(wrapper);

    return () => {
      observer.disconnect();
      stop();
    };
  }, [enabled, rootMargin]);

  return { wrapperRef, progressRef };
}

/** clamp(x, 0, 1) — used throughout a frame's per-element progress math. */
export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Maps `progress` into a clamped 0-1 local progress across [start, start +
 *  duration] — the one piece of arithmetic every staggered element in a
 *  scroll-scrubbed section needs. */
export function windowProgress(progress: number, start: number, duration: number): number {
  if (duration <= 0) return progress >= start ? 1 : 0;
  return clamp01((progress - start) / duration);
}
