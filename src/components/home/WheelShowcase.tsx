"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
} from "framer-motion";
import { BedDouble } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { useHeadingEntrance } from "@/components/motion/useHeadingEntrance";

/* ═══════════════════════════════════════════════════════════════════════════
   TUNING CONSTANTS
   ═══════════════════════════════════════════════════════════════════════════ */

/** Panel height. The vh term keeps it inside the space under the sticky nav on
 *  a short screen; the px bounds stop it collapsing or sprawling. */
const PANEL_HEIGHT = "clamp(480px, 62vh, 620px)";

/** Below this many items the wheel is pointless — two names cannot read as a
 *  scroll wheel — so the panel renders large cards instead. */
const WHEEL_MIN_ITEMS = 3;

/** Fixed row height, so centring the active row is arithmetic rather than a
 *  layout measurement — which is what lets it never be a frame late. */
const WHEEL_ROW_H = 68;
const WHEEL_ACTIVE_PX = "clamp(1.75rem, 2.4vw, 2.4rem)";
const WHEEL_INACTIVE_PX = "clamp(1.375rem, 1.8vw, 1.75rem)";

/** Opacity and scale by distance from the active row: index 0 is active, 1 its
 *  neighbours, 2+ everything further out. */
const WHEEL_OPACITY = [1, 0.7, 0.2];
const WHEEL_SCALE = [1, 0.93, 0.88];

/** The list's top and bottom fade out. A mask rather than a gradient overlay,
 *  so it works over the panel's own navy without having to match it. */
const WHEEL_MASK =
  "linear-gradient(to bottom, transparent 0%, #000 16%, #000 84%, transparent 100%)";

/** The spring that carries the track. Stiff enough to feel attached, damped
 *  enough not to wobble. */
const WHEEL_SPRING = { type: "spring", stiffness: 190, damping: 26 } as const;

/** Hover selects, but not instantly — a cursor crossing the list on its way
 *  somewhere else would otherwise strobe through every name. */
const HOVER_DELAY_MS = 120;

/** Gentle auto-advance. Stops PERMANENTLY at the first real interaction, and
 *  pauses while the pointer is anywhere over the panel. */
const AUTO_ADVANCE = true;
const AUTO_ADVANCE_MS = 6000;

/** The image swap. Transform and opacity only. */
const IMAGE_DURATION_S = 0.5;
const IMAGE_STAGGER_S = 0.08;
const IMAGE_SLIDE_PX = 12;

/** The panel's own arrival, once, as it scrolls into view. */
const PANEL_RISE_PX = 24;
const PANEL_RISE_S = 0.6;

/** How many meta chips the details strip shows. */
const CHIP_COUNT = 3;

/** next/image can only optimise hosts declared in next.config.ts; anything else
 *  fails through the optimiser. Listing photos come from whatever the admin
 *  portal uploaded to, so the host is checked and a plain <img> used otherwise. */
const OPTIMISABLE_HOSTS = ["res.cloudinary.com", "images.unsplash.com"];

const IMAGE_SIZES = "(min-width: 1024px) 35vw, 92vw";
const IMAGE_QUALITY = 75;

/* ═══════════════════════════════════════════════════════════════════════════
   END OF TUNING CONSTANTS
   ═══════════════════════════════════════════════════════════════════════════ */

export interface WheelItem {
  id: string;
  title: string;
  /** The line under the title in the details strip — a town, a park, a date. */
  subtitle?: string;
  /** Anything else worth showing beside it. Rendered as-is. */
  meta?: React.ReactNode;
  /** Already formatted, including its own currency. The showcase never formats
   *  money itself, so it can never guess a currency symbol. */
  price?: string;
  /** Short labels, rendered as chips. Trimmed to CHIP_COUNT. */
  chips?: string[];
  /**
   * Photographs, best first. An EMPTY array is a supported state and renders
   * the placeholder — callers should pass nothing rather than a shared stock
   * image, so a listing with no picture of its own looks deliberately bare
   * instead of looking like every other listing with no picture.
   */
  images: string[];
  href: string;
}

function ladder<T>(values: T[], distance: number): T {
  return values[Math.min(distance, values.length - 1)];
}

function isOptimisable(url: string): boolean {
  if (!url || url.startsWith("data:")) return false;
  try {
    return OPTIMISABLE_HOSTS.includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

/* ── One photo frame ───────────────────────────────────────────────────────
   Only the ACTIVE item's frames are mounted; the next item's first photo is
   warmed by an effect on the showcase. */
function PhotoFrame({
  url,
  title,
  slot,
  reduced,
  priority,
  className,
}: {
  url: string | undefined;
  title: string;
  slot: number;
  reduced: boolean;
  priority: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-white/10 bg-[#0f1d36] shadow-[0_18px_40px_-16px_rgba(0,0,0,0.7)]",
        className
      )}
    >
      <AnimatePresence initial={false}>
        <motion.div
          /* Keyed on the photo, so an item change swaps the layer rather than
             mutating the src — which is what gives the crossfade something to
             fade between. */
          key={url ?? `${title}-empty-${slot}`}
          className="absolute inset-0"
          initial={{ opacity: 0, y: reduced ? 0 : IMAGE_SLIDE_PX }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: reduced ? 0.18 : IMAGE_DURATION_S,
            delay: reduced ? 0 : slot * IMAGE_STAGGER_S,
            ease: [0.16, 1, 0.3, 1],
          }}
        >
          {url ? (
            isOptimisable(url) ? (
              <Image
                src={url}
                alt={title}
                fill
                sizes={IMAGE_SIZES}
                quality={IMAGE_QUALITY}
                priority={priority}
                loading={priority ? undefined : "lazy"}
                className="object-cover"
              />
            ) : (
              /* A host next/image is not configured for, or a data URL.
                 eslint-disable-next-line @next/next/no-img-element */
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={url}
                alt={title}
                loading={priority ? "eager" : "lazy"}
                decoding="async"
                className="h-full w-full object-cover"
              />
            )
          ) : (
            /* No photograph of its own. A navy panel naming the thing — never
               a broken image, and never someone else's stock photo. */
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#16294a] to-[#0a1628] px-4 text-center">
              <BedDouble className="h-7 w-7 text-white/25" aria-hidden="true" />
              <span className="text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-white/35">
                {title}
              </span>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* ── The details strip for the active item ───────────────────────────────── */
function DetailsStrip({
  item,
  ctaLabel,
  reduced,
}: {
  item: WheelItem;
  ctaLabel: string;
  reduced: boolean;
}) {
  const chips = (item.chips ?? []).slice(0, CHIP_COUNT);

  return (
    <motion.div
      key={item.id}
      initial={{ opacity: 0, y: reduced ? 0 : 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0.18 : 0.35, ease: "easeOut" }}
      className="mt-6 border-t border-white/10 pt-5"
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/70">
        {item.subtitle && (
          <span className="inline-flex items-center gap-1.5">{item.subtitle}</span>
        )}
        {item.meta}
        {item.price && <span className="text-white">{item.price}</span>}
      </div>

      {chips.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {chips.map((chip) => (
            <span
              key={chip}
              className="rounded-full border border-white/15 px-2.5 py-1 text-[0.7rem] font-medium text-white/70"
            >
              {chip}
            </span>
          ))}
        </div>
      )}

      <div className="mt-5">
        <Link
          href={item.href}
          className="inline-block rounded-full bg-accent px-7 py-3 text-xs font-bold uppercase tracking-widest text-accent-foreground transition-colors hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1628]"
        >
          {ctaLabel}
        </Link>
      </div>
    </motion.div>
  );
}

/* ── The one- or two-item fallback ───────────────────────────────────────── */
function SimpleCards({
  items,
  ctaLabel,
  reduced,
}: {
  items: WheelItem[];
  ctaLabel: string;
  reduced: boolean;
}) {
  return (
    <div
      className={cn(
        "grid gap-6",
        items.length > 1 ? "lg:grid-cols-2" : "lg:grid-cols-1"
      )}
    >
      {items.map((item, index) => (
        <div key={item.id} className="flex flex-col">
          <PhotoFrame
            url={item.images[0]}
            title={item.title}
            slot={0}
            reduced={reduced}
            priority={index === 0}
            className="aspect-[16/10] w-full"
          />
          <h3 className="mt-5 text-2xl font-semibold text-white">
            {item.title}
          </h3>
          <DetailsStrip item={item} ctaLabel={ctaLabel} reduced={reduced} />
        </div>
      ))}
    </div>
  );
}

/**
 * WHEEL SHOWCASE — a vertical wheel of names with the active one's photographs
 * beside it, on a dark panel.
 *
 * GENERIC ON PURPOSE. It knows nothing about stays, rooms, safaris or prices:
 * the caller maps its own records to `WheelItem`s, formats its own money, and
 * decides what counts as a photograph. That is what lets the same panel be
 * reused for rooms later without carrying a stay's vocabulary into it.
 *
 * IT DOES NOT TOUCH THE PAGE SCROLL. Nothing pins, and no wheel or touch event
 * is intercepted: the list moves itself with a spring on its own transform,
 * driven by which item is active. Scrolling past the section behaves exactly as
 * it does anywhere else.
 *
 * ONLY THE ACTIVE ITEM'S PHOTOS ARE MOUNTED, with the next one's first photo
 * warmed by an effect. Listing photo fields are plain URL strings, which means
 * they can legitimately hold base64 data URLs, and mounting every item's images
 * at once would then put megabytes of inline data in the DOM.
 */
export function WheelShowcase({
  items,
  ctaLabel,
  eyebrow,
  heading,
  moreHref,
  moreLabel,
}: {
  items: WheelItem[];
  ctaLabel: string;
  eyebrow?: string;
  heading?: string;
  moreHref?: string;
  moreLabel?: string;
}) {
  const reduced = Boolean(useReducedMotion());
  const sectionRef = useRef<HTMLDivElement>(null);

  const [active, setActive] = useState(0);
  /* Once the guest has touched anything the wheel stops advancing for good —
     an auto-advance that fights the person using it is worse than none. */
  const [userEngaged, setUserEngaged] = useState(false);
  const [pointerInside, setPointerInside] = useState(false);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pillRefs = useRef<Array<HTMLButtonElement | null>>([]);

  /* The heading rides the same arrival the Safari section's does — see
     useHeadingEntrance. The window is this section's own: 0 as its top meets
     the viewport's bottom, 1 as its top meets the viewport's top. */
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "start start"],
  });
  const headingMotion = useHeadingEntrance(scrollYProgress);

  const clampIndex = useCallback(
    (index: number) =>
      items.length === 0
        ? 0
        : ((index % items.length) + items.length) % items.length,
    [items.length]
  );

  const engage = useCallback(
    (index: number) => {
      setUserEngaged(true);
      setActive(clampIndex(index));
    },
    [clampIndex]
  );

  const hoverSelect = useCallback(
    (index: number) => {
      if (hoverTimer.current) clearTimeout(hoverTimer.current);
      hoverTimer.current = setTimeout(() => engage(index), HOVER_DELAY_MS);
    },
    [engage]
  );
  const cancelHover = useCallback(() => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
  }, []);
  useEffect(() => cancelHover, [cancelHover]);

  /* Auto-advance: off under reduced motion, off once engaged, paused while the
     pointer is over the panel. */
  useEffect(() => {
    if (!AUTO_ADVANCE || reduced || userEngaged || pointerInside) return;
    if (items.length < 2) return;
    const id = setInterval(
      () => setActive((current) => clampIndex(current + 1)),
      AUTO_ADVANCE_MS
    );
    return () => clearInterval(id);
  }, [reduced, userEngaged, pointerInside, items.length, clampIndex]);

  useEffect(() => {
    setActive((current) => clampIndex(current));
  }, [clampIndex]);

  const activeItem = items[active];

  /* Warm the next item's first photo so a swap never paints an empty frame.
     One image, not every item's. */
  useEffect(() => {
    const next = items[clampIndex(active + 1)];
    const url = next?.images?.[0];
    if (!url || url.startsWith("data:")) return;
    const img = new window.Image();
    img.src = url;
  }, [active, items, clampIndex]);

  /* Roving tabindex: the active tab is the only one in the tab order, and the
     arrow keys move between them. */
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const next = clampIndex(active + (event.key === "ArrowDown" ? 1 : -1));
    engage(next);
    tabRefs.current[next]?.focus();
  };

  /* The active pill scrolls itself into view on mobile. */
  useEffect(() => {
    pillRefs.current[active]?.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [active, reduced]);

  const panelId = useMemo(
    () => `wheel-panel-${items[0]?.id ?? "none"}`,
    [items]
  );

  if (items.length === 0 || !activeItem) return null;

  const useWheel = items.length >= WHEEL_MIN_ITEMS;

  return (
    <div ref={sectionRef}>
      {(eyebrow || heading) && (
        <div className="mb-10 overflow-hidden">
          {eyebrow && (
            <motion.p
              className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--gold-deep-text)]"
              style={headingMotion}
            >
              {eyebrow}
            </motion.p>
          )}
          {heading && (
            <motion.h2
              className="font-bold leading-tight text-primary"
              style={{
                fontSize: "clamp(2rem, 2.6vw, 2.75rem)",
                ...headingMotion,
              }}
            >
              {heading}
            </motion.h2>
          )}
        </div>
      )}

      {/* The panel rises once as it comes into view. */}
      <motion.div
        initial={{ opacity: 0, y: reduced ? 0 : PANEL_RISE_PX }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{
          duration: reduced ? 0.2 : PANEL_RISE_S,
          ease: [0.16, 1, 0.3, 1],
        }}
        className="overflow-hidden rounded-[24px] bg-primary p-6 md:p-10"
        onPointerEnter={() => setPointerInside(true)}
        onPointerLeave={() => {
          setPointerInside(false);
          cancelHover();
        }}
      >
        {!useWheel ? (
          <SimpleCards items={items} ctaLabel={ctaLabel} reduced={reduced} />
        ) : (
          <>
            {/* ── Mobile and tablet: images, pill tabs, details ───────── */}
            <div className="lg:hidden">
              <div className="grid grid-cols-3 gap-3">
                <PhotoFrame
                  url={activeItem.images[0]}
                  title={activeItem.title}
                  slot={0}
                  reduced={reduced}
                  priority
                  className="col-span-2 aspect-[4/3]"
                />
                <PhotoFrame
                  url={activeItem.images[1] ?? activeItem.images[0]}
                  title={activeItem.title}
                  slot={1}
                  reduced={reduced}
                  priority={false}
                  className="aspect-[3/4]"
                />
              </div>

              <div
                role="tablist"
                aria-label={heading ?? "Items"}
                aria-orientation="horizontal"
                className="-mx-6 mt-5 flex snap-x snap-mandatory gap-2 overflow-x-auto px-6 pb-2 [scrollbar-width:none]"
              >
                {items.map((item, index) => {
                  const isActive = index === active;
                  return (
                    <button
                      key={item.id}
                      ref={(node) => {
                        pillRefs.current[index] = node;
                      }}
                      role="tab"
                      id={`wheel-tab-${item.id}`}
                      aria-selected={isActive}
                      aria-controls={panelId}
                      tabIndex={isActive ? 0 : -1}
                      onClick={() => engage(index)}
                      className={cn(
                        "shrink-0 snap-start rounded-full px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                        isActive
                          ? "bg-accent text-accent-foreground"
                          : "border border-white/15 text-white/60"
                      )}
                    >
                      {item.title}
                    </button>
                  );
                })}
              </div>

              <div
                id={panelId}
                role="tabpanel"
                aria-labelledby={`wheel-tab-${activeItem.id}`}
              >
                <DetailsStrip
                  item={activeItem}
                  ctaLabel={ctaLabel}
                  reduced={reduced}
                />
              </div>
            </div>

            {/* ── Desktop: the wheel ──────────────────────────────────── */}
            <div
              className="hidden lg:grid lg:grid-cols-[42fr_58fr] lg:gap-10"
              style={{ height: PANEL_HEIGHT }}
            >
              <div className="flex min-h-0 flex-col">
                <div
                  role="tablist"
                  aria-label={heading ?? "Items"}
                  aria-orientation="vertical"
                  onKeyDown={onKeyDown}
                  className="relative min-h-0 flex-1 overflow-hidden"
                  style={{
                    maskImage: WHEEL_MASK,
                    WebkitMaskImage: WHEEL_MASK,
                  }}
                >
                  {/* The track is translated so the active row lands on the
                      list's vertical centre. The offset is pure arithmetic off
                      WHEEL_ROW_H — no measuring, so it cannot be a frame
                      late. */}
                  <motion.div
                    className="absolute inset-x-0 top-1/2"
                    animate={{
                      y: -(active * WHEEL_ROW_H) - WHEEL_ROW_H / 2,
                    }}
                    transition={reduced ? { duration: 0 } : WHEEL_SPRING}
                  >
                    {items.map((item, index) => {
                      const distance = Math.abs(index - active);
                      const isActive = index === active;
                      return (
                        <button
                          key={item.id}
                          ref={(node) => {
                            tabRefs.current[index] = node;
                          }}
                          role="tab"
                          id={`wheel-tab-${item.id}`}
                          aria-selected={isActive}
                          aria-controls={panelId}
                          tabIndex={isActive ? 0 : -1}
                          /* Clicking the name that is already active follows
                             its link; clicking any other one selects it. The
                             panel itself is never a link, so a stray click
                             never navigates. */
                          onClick={() => {
                            if (isActive) {
                              window.location.assign(item.href);
                              return;
                            }
                            engage(index);
                          }}
                          onPointerEnter={() => hoverSelect(index)}
                          onPointerLeave={cancelHover}
                          onFocus={() => engage(index)}
                          className="flex w-full items-center gap-3 rounded-lg px-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                          style={{ height: WHEEL_ROW_H }}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              "h-6 w-[3px] shrink-0 rounded-full transition-colors",
                              isActive ? "bg-accent" : "bg-transparent"
                            )}
                          />
                          <motion.span
                            animate={{
                              opacity: ladder(WHEEL_OPACITY, distance),
                              scale: reduced
                                ? 1
                                : ladder(WHEEL_SCALE, distance),
                            }}
                            transition={{ duration: reduced ? 0 : 0.3 }}
                            className={cn(
                              "origin-left truncate",
                              isActive
                                ? "font-semibold text-white"
                                : "font-medium text-white/80"
                            )}
                            style={{
                              fontSize: isActive
                                ? WHEEL_ACTIVE_PX
                                : WHEEL_INACTIVE_PX,
                            }}
                          >
                            {item.title}
                          </motion.span>
                        </button>
                      );
                    })}
                  </motion.div>
                </div>

                <div
                  id={panelId}
                  role="tabpanel"
                  aria-labelledby={`wheel-tab-${activeItem.id}`}
                  className="shrink-0"
                >
                  <DetailsStrip
                    item={activeItem}
                    ctaLabel={ctaLabel}
                    reduced={reduced}
                  />
                </div>
              </div>

              {/* Two stacked frames, or one tall one when the item has a single
                  photograph. */}
              <div className="flex min-h-0 flex-col gap-4">
                {activeItem.images.length > 1 ? (
                  <>
                    <PhotoFrame
                      url={activeItem.images[0]}
                      title={activeItem.title}
                      slot={0}
                      reduced={reduced}
                      priority
                      className="min-h-0 flex-1"
                    />
                    <PhotoFrame
                      url={activeItem.images[1]}
                      title={activeItem.title}
                      slot={1}
                      reduced={reduced}
                      priority={false}
                      className="min-h-0 flex-1"
                    />
                  </>
                ) : (
                  <PhotoFrame
                    url={activeItem.images[0]}
                    title={activeItem.title}
                    slot={0}
                    reduced={reduced}
                    priority
                    className="min-h-0 flex-1"
                  />
                )}
              </div>
            </div>
          </>
        )}
      </motion.div>

      {moreHref && moreLabel && (
        <div className="mt-12 text-center">
          <Link
            href={moreHref}
            className="inline-block rounded-full bg-primary px-12 py-4 text-sm font-bold uppercase tracking-wide text-primary-foreground shadow-lg transition-[background-color,box-shadow,transform] duration-300 ease-out hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-xl motion-reduce:transform-none"
          >
            {moreLabel}
          </Link>
        </div>
      )}
    </div>
  );
}
