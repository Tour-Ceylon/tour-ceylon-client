"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/components/ui/utils";

/**
 * The sticky section tabs that sit under the navbar on a detail page.
 *
 * ONE IMPLEMENTATION. This was previously two byte-identical files —
 * PackageInPageNav and StayInPageNav — differing only in their NAV_ITEMS array.
 * They drifted: both hardcoded the navbar's FLOW height as their sticky offset,
 * so both pinned 40px too low, and fixing it meant editing the same bug twice.
 * Adding Safari would have made three copies, so the body moved here and the
 * page-level components became the item lists they always really were.
 *
 * WIDTH. The bar is rendered as the first child of a page's LEFT CONTENT
 * COLUMN, not above the grid, so it is exactly as wide as the content beneath
 * it. It used to span the container and bleed to the page edges, which meant
 * that once pinned its opaque background slid over the top of the booking card
 * in the right-hand column.
 *
 * Items whose section is not on the page are harmless: scrollTo bails when the
 * element is missing and the spy simply skips it, which is what lets a page
 * declare a section that renders conditionally.
 */

export type InPageNavItem = { id: string; label: string };

export function DetailInPageNav({
  items,
  className,
}: {
  items: readonly InPageNavItem[];
  className?: string;
}) {
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? "");
  const [isStuck, setIsStuck] = useState(false);

  const navRef = useRef<HTMLDivElement>(null);
  /* While a click-to-scroll is in flight the spy stands down, so the sections
     streaming past the line on the way to the target cannot repaint the tab
     the user just pressed. This is what made clicking a tab appear to "jump
     back": the smooth scroll passed through earlier sections and each one
     overwrote the selection before the scroll finished. */
  const lockedId = useRef<string | null>(null);
  const unlockTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const frame = useRef<number | null>(null);

  /**
   * Where the page is considered to "begin" in viewport coordinates: below the
   * navbar AND below this bar. It is read from a section's own resolved
   * scroll-margin-top (--navbar-pinned-anchor), which is the very offset
   * scrollTo lands on — so the measurement and the destination are the same
   * number by construction and cannot disagree.
   */
  const readLine = (el: HTMLElement) =>
    parseFloat(getComputedStyle(el).scrollMarginTop) || 0;

  const sync = useCallback(() => {
    const nav = navRef.current;
    if (!nav) return;

    /* Stuck when the bar has reached its pinned offset. Read off the element's
       own resolved `top`, so it follows --navbar-pinned-top at any breakpoint.
       (The previous IntersectionObserver test could never fire: a sticky bar
       pinned at the top of the viewport always intersects it.) */
    const pinnedTop = parseFloat(getComputedStyle(nav).top) || 0;
    setIsStuck(nav.getBoundingClientRect().top <= pinnedTop + 1);

    if (lockedId.current) return;

    const measured = items
      .map(({ id }) => {
        const el = document.getElementById(id);
        return el ? { id, top: el.getBoundingClientRect().top, el } : null;
      })
      .filter((s): s is { id: string; top: number; el: HTMLElement } => !!s)
      /* By document position rather than array order, so a page that lists its
         items out of order still spies correctly. */
      .sort((a, b) => a.top - b.top);

    if (!measured.length) return;

    /* The last section whose top has passed the line is the one being read.
       The previous version compared intersectionRatio inside a 20%/40% band,
       which is a comparison between unlike things: ratio is a share of the
       SECTION, so a short section (FAQ) reaches 1.0 easily while a long one
       (Itinerary) never can, and the short one further down the page would win
       and yank the highlight off the section actually on screen. */
    const line = readLine(measured[0].el);

    const docEnd =
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 2;
    if (docEnd) {
      setActiveId(measured[measured.length - 1].id);
      return;
    }

    let current = measured[0].id;
    for (const section of measured) {
      if (section.top - line <= 1) current = section.id;
    }
    setActiveId(current);
  }, [items]);

  const release = useCallback(() => {
    lockedId.current = null;
    if (unlockTimer.current) {
      clearTimeout(unlockTimer.current);
      unlockTimer.current = null;
    }
    sync();
  }, [sync]);

  useEffect(() => {
    const onScroll = () => {
      if (frame.current !== null) return;
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        sync();
      });
    };

    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    /* Ends the lock as soon as the smooth scroll actually finishes; the timer
       in scrollTo is the fallback for browsers without scrollend. */
    window.addEventListener("scrollend", release);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("scrollend", release);
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      if (unlockTimer.current) clearTimeout(unlockTimer.current);
    };
  }, [sync, release]);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;

    const top = el.getBoundingClientRect().top + window.scrollY - readLine(el);

    setActiveId(id);
    lockedId.current = id;
    if (unlockTimer.current) clearTimeout(unlockTimer.current);
    unlockTimer.current = setTimeout(release, 1000);

    window.scrollTo({ top, behavior: "smooth" });
  };

  return (
    /* Pins flush against the navbar's PAINTED bottom edge. The offset is
       --navbar-pinned-top (globals.css) and NOT --navbar-height: the header
       reserves 156px of flow at lg but paints only 116px once collapsed, so
       pinning to the reservation left a 40px gap with the page scrolling
       through it. */
    <div
      ref={navRef}
      className={cn(
        "sticky top-[var(--navbar-pinned-top)] z-30 min-w-0 max-w-full",
        className
      )}
    >
      <div
        className={cn(
          /* The right-edge fade is the scroll affordance: the tab strip
             overflows on a phone and `no-scrollbar` hides the bar that would
             otherwise hint at it. It fades out once everything fits. */
          "relative min-w-0 max-w-full bg-card border-b border-border transition-shadow",
          "after:pointer-events-none after:absolute after:inset-y-0 after:right-0 after:w-8",
          "after:bg-gradient-to-l after:from-card after:to-transparent sm:after:hidden",
          isStuck && "shadow-md"
        )}
      >
        <nav
          className="flex items-center gap-0 overflow-x-auto no-scrollbar"
          aria-label="Page sections"
        >
          {items.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => scrollTo(id)}
              aria-current={activeId === id ? "true" : undefined}
              className={cn(
                "relative shrink-0 px-4 py-4 text-sm font-semibold transition-colors whitespace-nowrap",
                activeId === id
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {label}
              {activeId === id && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full" />
              )}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
