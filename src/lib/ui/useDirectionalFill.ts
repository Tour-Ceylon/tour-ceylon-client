"use client";

import { useCallback } from "react";

/**
 * Directional fill-on-hover (see .btn-fill in globals.css): on pointer
 * enter/leave, records WHERE on the element's own box the pointer crossed
 * (as a --fx/--fy percentage) and flips data-fill so the CSS clip-path wipe
 * expands from / collapses toward that exact point.
 *
 * Stateless — safe to call once per component and spread the same handlers
 * onto several buttons; each handler reads event.currentTarget, not a ref.
 */
export function useDirectionalFill() {
  const setFillPoint = (event: React.PointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const fx = ((event.clientX - rect.left) / rect.width) * 100;
    const fy = ((event.clientY - rect.top) / rect.height) * 100;
    event.currentTarget.style.setProperty("--fx", `${fx}%`);
    event.currentTarget.style.setProperty("--fy", `${fy}%`);
  };

  const onPointerEnter = useCallback((event: React.PointerEvent<HTMLElement>) => {
    setFillPoint(event);
    event.currentTarget.setAttribute("data-fill", "in");
  }, []);

  const onPointerLeave = useCallback((event: React.PointerEvent<HTMLElement>) => {
    setFillPoint(event);
    event.currentTarget.setAttribute("data-fill", "out");
  }, []);

  return { onPointerEnter, onPointerLeave };
}
