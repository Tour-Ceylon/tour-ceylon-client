"use client";

import { useMemo, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { BedDouble } from "lucide-react";
import { useScrollProgress, clamp01 } from "@/lib/scroll/useScrollProgress";
import { cn } from "@/components/ui/utils";
import { useDirectionalFill } from "@/lib/ui/useDirectionalFill";
import { Button } from "@/components/ui/button";

/**
 * Stays — built exactly like the home hero's "short film": a tall wrapper
 * (height = (count * 130 + 100)vh) holding a `position: sticky` stage, with
 * useScrollProgress's rAF loop (gated by an IntersectionObserver on the
 * wrapper, same as ScrollHero.tsx) turning scroll distance into a single 0-1
 * `progress` number and writing panel/copy/progress-line styles straight
 * through refs every frame — no GSAP, no ScrollTrigger, no React state per
 * frame. One full-screen photo panel per stay, later panels stacked on top
 * and revealed by a clip-path wipe, each panel holding with a slow image
 * drift between transitions. See computeStageFrame for the exact timeline
 * math. A single stay renders as one plain card (no pin, any width); 2+
 * stays on mobile/tablet or under reduced motion render as a vertical card
 * list — both the pinned stage and the vertical list are ALWAYS in the
 * markup, CSS (`hidden lg:block` / `lg:hidden`, plus `motion-reduce:`
 * variants) picks exactly one. Hiding the stage via `display: none` is also
 * what gates the scroll engine itself: an element with no layout box never
 * reports as intersecting, so the rAF loop simply never starts below
 * 1024px or under reduced motion, with no separate matchMedia bookkeeping
 * needed.
 */

export const MAX_STAYS = 5;

const displayFontStyle = { fontFamily: "var(--font-display)" } as const;

/** Same left-edge math every other full-bleed homepage section uses to line
 *  up with the site's max-w-[1440px] content grid. */
const CONTENT_LEFT_PAD = "max(1rem, calc((100vw - 1440px) / 2 + 2rem))";

/** Arbitrary timeline time units (not seconds — `progress` is scrubbed, so
 *  only the RATIO between these matters). A hold is short next to the
 *  transition it leads into, so the drift reads as a pause rather than dead
 *  scroll. */
const TRANSITION_UNIT = 1;
const HOLD_UNIT = 0.8;
/** A panel's photo enters at this scale and eases down to 1 as its wipe
 *  completes, then drifts up by HOLD_IMAGE_SCALE_DELTA across its hold. */
const ENTRANCE_IMAGE_SCALE = 1.12;
const HOLD_IMAGE_SCALE_DELTA = 0.04;
/** The copy fade/shift window, as a fraction of one transition: the outgoing
 *  block is gone by COPY_FADE_SPAN (40%) of the next panel's wipe, and the
 *  incoming block starts at 1 - COPY_FADE_SPAN (60%). */
const COPY_FADE_SPAN = 0.4;
const COPY_SHIFT_PX = 16;
/** Wrapper height = count * WRAPPER_VH_PER_STAY + WRAPPER_VH_BASE, vh. */
const WRAPPER_VH_PER_STAY = 130;
const WRAPPER_VH_BASE = 100;

const FALLBACK_GRADIENT = "linear-gradient(160deg, #12284a 0%, #0a1628 100%)";

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

interface StageFrame {
  /** Index 0 is never read — panel 0 never animates (see PinnedStayStage). */
  panelClipPath: string[];
  panelImageScale: number[];
  copyOpacity: number[];
  copyTranslateY: number[];
  progressScaleY: number;
}

/**
 * The entire Stays timeline as a pure function of `progress` (0-1, from
 * useScrollProgress) and the stay count — called once per frame from the
 * scroll loop AND once at render time (progress 0) for each element's
 * initial inline style, so the two can never disagree.
 *
 * T = TRANSITION_UNIT, H = HOLD_UNIT. total = H + (count-1)*(T+H); u =
 * progress * total. For panel i>=1, r_i = clamp((u - H - (i-1)*(T+H)) / T,
 * 0, 1), eased — the wipe fraction panel i has completed. hp_i is the same
 * shape one unit later (clamp((u - holdStart_i) / H, 0, 1)) — how far panel
 * i is through its OWN hold once fully revealed; it's exactly 0 while r_i is
 * still ramping and exactly 1 once the next panel's wipe begins, so the two
 * terms below never fight over the same instant.
 */
function computeStageFrame(progress: number, count: number): StageFrame {
  const total = HOLD_UNIT + (count - 1) * (TRANSITION_UNIT + HOLD_UNIT);
  const u = clamp01(progress) * total;

  const r: number[] = new Array(count).fill(0);
  const panelClipPath: string[] = new Array(count).fill("");
  const panelImageScale: number[] = new Array(count).fill(1);

  for (let i = 1; i < count; i++) {
    const transitionStart = HOLD_UNIT + (i - 1) * (TRANSITION_UNIT + HOLD_UNIT);
    const ri = easeInOutCubic(clamp01((u - transitionStart) / TRANSITION_UNIT));
    r[i] = ri;

    const holdStart = transitionStart + TRANSITION_UNIT;
    const hp = clamp01((u - holdStart) / HOLD_UNIT);

    panelClipPath[i] = `inset(${(1 - ri) * 100}% 0 0 0)`;
    panelImageScale[i] = ENTRANCE_IMAGE_SCALE - (ENTRANCE_IMAGE_SCALE - 1) * ri + HOLD_IMAGE_SCALE_DELTA * hp;
  }

  const copyOpacity: number[] = new Array(count).fill(0);
  const copyTranslateY: number[] = new Array(count).fill(0);
  for (let i = 0; i < count; i++) {
    const fadeIn = i === 0 ? 1 : clamp01((r[i] - (1 - COPY_FADE_SPAN)) / COPY_FADE_SPAN);
    const fadeOut = i === count - 1 ? 1 : 1 - clamp01(r[i + 1] / COPY_FADE_SPAN);
    copyOpacity[i] = fadeIn * fadeOut;
    copyTranslateY[i] = (1 - fadeIn) * COPY_SHIFT_PX - (1 - fadeOut) * COPY_SHIFT_PX;
  }

  return { panelClipPath, panelImageScale, copyOpacity, copyTranslateY, progressScaleY: clamp01(progress) };
}

export interface StayShowcaseItem {
  id: string;
  title: string;
  /** UNDEFINED when the feed gave a street address instead of a town. */
  town?: string;
  /** Already formatted with the stay's own currency, e.g. "$150". */
  priceLabel?: string;
  /** The stay's one photograph, or null to draw the navy placeholder. */
  photo: string | null;
  href: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function StaysHeading({
  className,
  moreHref,
  moreLabel,
}: {
  className?: string;
  moreHref?: string;
  moreLabel?: string;
}) {
  return (
    <div className={cn("flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end", className)}>
      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em]" style={{ color: "var(--gold)" }}>
          Stays
        </p>
        <h2
          className="font-normal text-[color:var(--cream)]"
          style={{ ...displayFontStyle, fontSize: "clamp(32px, 4vw, 56px)" }}
        >
          Where you&apos;ll <span style={{ fontStyle: "italic" }}>sleep.</span>
        </h2>
      </div>
      {moreHref && (
        <Button asChild variant="link" surface="dark" className="pointer-events-auto shrink-0">
          <Link href={moreHref}>{moreLabel ?? "View all stays"}</Link>
        </Button>
      )}
    </div>
  );
}

function PanelPhoto({ url, title, eager }: { url: string | null; title: string; eager: boolean }) {
  if (!url) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center" style={{ background: FALLBACK_GRADIENT }}>
        <BedDouble className="h-8 w-8 text-white/25" aria-hidden="true" />
        <span className="max-w-[80%] text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-white/35">{title}</span>
      </div>
    );
  }
  return (
    <Image
      src={url}
      alt={title}
      fill
      sizes="100vw"
      priority={false}
      loading={eager ? "eager" : "lazy"}
      className="object-cover"
    />
  );
}

/** One copy block's text content — reused by the pinned stage, the vertical
 *  list and the single-card layout so the three never drift apart. */
function StayCopy({
  item,
  index,
  count,
  size = "large",
  asLink = true,
}: {
  item: StayShowcaseItem;
  index: number;
  count: number;
  size?: "large" | "medium";
  /** FALSE when an ancestor is already an <a> (e.g. the mobile vertical
   *  list's card-as-link) — nesting an <a> inside an <a> is invalid HTML and
   *  throws a hydration error, so the pill renders as a <span> with the same
   *  classes instead. */
  asLink?: boolean;
}) {
  const metaParts = [item.town, item.priceLabel ? `From ${item.priceLabel} / night` : undefined].filter(
    (part): part is string => Boolean(part)
  );
  const fill = useDirectionalFill();
  /* Only the asLink=false (decorative <span>) branch below still needs this
     — the real <Link> branch now renders a <Button>, which drives its own
     fill internally. Kept in the shared "btn-fill--primary-dark" recipe name
     (identical colours to the old "gold-on-dark" one) so both read as the
     same system even though one is a real Button and the other can't be
     (nesting a <button> inside the outer <Link> would be invalid HTML). */
  const pillClassName =
    "btn-fill btn-fill--primary-dark transition-colors inline-flex min-h-[52px] items-center rounded-[var(--radius-pill)] bg-[color:var(--gold)] px-7 text-xs font-bold uppercase tracking-widest text-[color:var(--navy-dark)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--cream)] focus-visible:ring-offset-[3px] focus-visible:ring-offset-black";

  return (
    <>
      {count > 1 && (
        <p className="mb-3 text-xs font-bold tracking-[0.2em]" style={{ color: "var(--gold)" }}>
          {pad2(index + 1)} / {pad2(count)}
        </p>
      )}
      <h3
        className="mb-3 font-normal text-[color:var(--cream)]"
        style={{
          ...displayFontStyle,
          fontSize: size === "large" ? "clamp(40px, 5vw, 72px)" : "clamp(28px, 3.4vw, 40px)",
          textShadow: "0 1px 10px rgba(0, 0, 0, 0.6)",
        }}
      >
        {item.title}
      </h3>
      {metaParts.length > 0 && (
        <p
          className="mb-6 text-[15px] text-[color:var(--cream)]/90"
          style={{ textShadow: "0 1px 10px rgba(0, 0, 0, 0.6)" }}
        >
          {metaParts.join(" · ")}
        </p>
      )}
      {asLink ? (
        <Button asChild variant="primary" surface="dark">
          <Link href={item.href}>View stay</Link>
        </Button>
      ) : (
        <span className={pillClassName} {...fill}>
          View stay
        </span>
      )}
    </>
  );
}

/** 1 stay: a single plain card, every width, no pin. */
function SingleStayCard({ item }: { item: StayShowcaseItem }) {
  return (
    <div className="mx-auto max-w-[1312px] px-4 py-16 sm:px-6 lg:px-8">
      <div
        className="relative w-full overflow-hidden rounded-[24px]"
        style={{ height: "min(70dvh, 560px)", backgroundColor: "#000" }}
      >
        <PanelPhoto url={item.photo} title={item.title} eager />
        <div aria-hidden="true" className="absolute inset-0" style={{ backgroundColor: "rgba(0, 0, 0, 0.12)" }} />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: "linear-gradient(0deg, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.2) 55%, rgba(0,0,0,0.35) 100%)" }}
        />
        <div className="absolute inset-x-0 bottom-0 z-10 p-8 sm:p-10">
          <StayCopy item={item} index={0} count={1} />
        </div>
      </div>
    </div>
  );
}

/** 2+ stays, mobile/tablet (below 1024px) OR prefers-reduced-motion: a plain
 *  vertical list, no pin, no GSAP. */
function StaysVerticalList({
  items,
  moreHref,
  moreLabel,
  className,
}: {
  items: StayShowcaseItem[];
  moreHref?: string;
  moreLabel?: string;
  className?: string;
}) {
  return (
    <div className={className} style={{ backgroundColor: "#000", padding: "56px 20px" }}>
      <StaysHeading className="mb-10" moreHref={moreHref} moreLabel={moreLabel} />
      <div className="flex flex-col gap-5">
        {items.map((item, index) => (
          <Link
            key={item.id}
            href={item.href}
            className="group relative block w-full overflow-hidden rounded-[24px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--gold)] focus-visible:ring-offset-[3px] focus-visible:ring-offset-black"
            style={{ aspectRatio: "4 / 5" }}
          >
            <PanelPhoto url={item.photo} title={item.title} eager={index < 2} />
            <div aria-hidden="true" className="absolute inset-0" style={{ backgroundColor: "rgba(0, 0, 0, 0.12)" }} />
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{ background: "linear-gradient(0deg, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.2) 55%, rgba(0,0,0,0.35) 100%)" }}
            />
            <div className="absolute inset-x-0 bottom-0 z-10 p-6">
              <StayCopy item={item} index={index} count={items.length} size="medium" asLink={false} />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

/** 2+ stays, desktop (1024px+, no prefers-reduced-motion): the sticky scene
 *  stack, hero-style. Hidden via CSS at every other width/preference — and
 *  because a `display: none` element has no layout box, the hook's own
 *  IntersectionObserver never reports it as intersecting there either, so
 *  the scroll loop never runs outside that condition without any matchMedia
 *  bookkeeping of its own. */
function PinnedStayStage({
  items,
  moreHref,
  moreLabel,
}: {
  items: StayShowcaseItem[];
  moreHref?: string;
  moreLabel?: string;
}) {
  const count = items.length;
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const imageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const copyRefs = useRef<(HTMLDivElement | null)[]>([]);
  const progressFillRef = useRef<HTMLDivElement>(null);

  /** The frame rendered for progress 0 — used for every element's initial
   *  inline style so first paint already agrees with the scroll loop below,
   *  with no separate hand-written "resting state" to keep in sync. */
  const initialFrame = useMemo(() => computeStageFrame(0, count), [count]);

  const { wrapperRef } = useScrollProgress<HTMLDivElement>({
    onFrame: (progress) => {
      const frame = computeStageFrame(progress, count);

      // Panel 0 is excluded on purpose: it is fully visible and static from
      // the start and must never receive a clip-path or transform.
      for (let i = 1; i < count; i++) {
        const panel = panelRefs.current[i];
        if (panel) panel.style.clipPath = frame.panelClipPath[i];
        const img = imageRefs.current[i];
        if (img) img.style.transform = `scale(${frame.panelImageScale[i]})`;
      }

      for (let i = 0; i < count; i++) {
        const copy = copyRefs.current[i];
        if (!copy) continue;
        const opacity = frame.copyOpacity[i];
        copy.style.opacity = String(opacity);
        copy.style.transform = `translateY(${frame.copyTranslateY[i]}px)`;
        copy.style.pointerEvents = opacity < 0.5 ? "none" : "auto";
      }

      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleY(${frame.progressScaleY})`;
      }
    },
  });

  /** Keyboard focus on an off-screen copy pill scrolls the wrapper to the
   *  middle of that stay's hold — the sticky-stage equivalent of the old
   *  ScrollTrigger-native focus-into-view. */
  const focusStayIntoView = (index: number) => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const scrollable = wrapper.offsetHeight - window.innerHeight;
    if (scrollable <= 0) return;

    const total = HOLD_UNIT + (count - 1) * (TRANSITION_UNIT + HOLD_UNIT);
    const transitionStart = index === 0 ? 0 : HOLD_UNIT + (index - 1) * (TRANSITION_UNIT + HOLD_UNIT);
    const holdStart = index === 0 ? 0 : transitionStart + TRANSITION_UNIT;
    const desiredProgress = clamp01((holdStart + HOLD_UNIT / 2) / total);

    const rect = wrapper.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + rect.top + desiredProgress * scrollable });
  };

  return (
    <div
      ref={wrapperRef}
      className="relative hidden w-full lg:block motion-reduce:lg:hidden"
      style={{ height: `${count * WRAPPER_VH_PER_STAY + WRAPPER_VH_BASE}vh` }}
    >
      {/* #000 is a fallback only — every pixel of the stage is covered by
          panel 0 (never clipped) from the very first frame, so it should
          never actually be seen. */}
      <div className="sticky top-0 h-dvh w-full overflow-hidden" style={{ backgroundColor: "#000" }}>
        {/* PANEL STACK — each panel is absolute/inset-0, stacked by z-index
            (later stays on top), 100% of the stage. The ONLY thing animated
            on a panel is its own clip-path; nothing here ever gets a
            translate/y/top/opacity tween, and a panel is never hidden or
            unmounted once revealed — the next panel simply wipes over it. */}
        {items.map((item, index) => (
          <div
            key={item.id}
            ref={(el) => {
              panelRefs.current[index] = el;
            }}
            className="absolute inset-0"
            style={{
              zIndex: index + 1,
              clipPath: index === 0 ? undefined : initialFrame.panelClipPath[index],
            }}
          >
            <div
              ref={(el) => {
                imageRefs.current[index] = el;
              }}
              className="absolute inset-0"
              style={{ transform: index === 0 ? undefined : `scale(${initialFrame.panelImageScale[index]})` }}
            >
              <PanelPhoto url={item.photo} title={item.title} eager={index < 2} />
            </div>
            <div aria-hidden="true" className="absolute inset-0" style={{ backgroundColor: "rgba(0, 0, 0, 0.12)" }} />
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{ background: "linear-gradient(0deg, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.2) 55%, rgba(0,0,0,0.35) 100%)" }}
            />
          </div>
        ))}

        {/* COPY LAYER — one block per stay, sitting above every panel
            (z-40 > the highest panel z-index) but below the fixed overlay.
            Driven only by opacity + a small y, entirely separate from the
            panel underneath it. */}
        {items.map((item, index) => (
          <div
            key={item.id}
            ref={(el) => {
              copyRefs.current[index] = el;
            }}
            className="absolute z-40"
            style={{
              bottom: 96,
              left: CONTENT_LEFT_PAD,
              right: 56,
              maxWidth: 640,
              opacity: initialFrame.copyOpacity[index],
              transform: `translateY(${initialFrame.copyTranslateY[index]}px)`,
              pointerEvents: initialFrame.copyOpacity[index] < 0.5 ? "none" : "auto",
            }}
          >
            <div onFocusCapture={() => focusStayIntoView(index)}>
              <StayCopy item={item} index={index} count={count} />
            </div>
          </div>
        ))}

        {/* FIXED OVERLAY — heading, "View all stays" and the progress line.
            One layer above every panel and every copy block, pointer-events
            off so it never blocks the panels' own links, and never touched
            by the scroll loop: it does not move for the whole pin. */}
        <div className="pointer-events-none absolute inset-0 z-50">
          <div
            className="absolute left-0 right-0"
            style={{ top: "calc(var(--header-offset) + 24px)", paddingLeft: CONTENT_LEFT_PAD, paddingRight: 56 }}
          >
            <StaysHeading moreHref={moreHref} moreLabel={moreLabel} />
          </div>

          <div
            aria-hidden="true"
            className="absolute bottom-24 right-6 top-24 w-[2px] rounded-full"
            style={{ backgroundColor: "rgba(245, 241, 232, 0.2)" }}
          >
            <div
              ref={progressFillRef}
              className="h-full w-full origin-top rounded-full"
              style={{ backgroundColor: "var(--gold)", transform: `scaleY(${initialFrame.progressScaleY})` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function StaysShowcase({
  items: allItems,
  moreHref,
  moreLabel,
}: {
  items: StayShowcaseItem[];
  moreHref?: string;
  moreLabel?: string;
}) {
  const items = useMemo(() => allItems.slice(0, MAX_STAYS), [allItems]);

  if (items.length === 0) return null;

  if (items.length === 1) {
    return (
      <div style={{ backgroundColor: "#000" }}>
        <SingleStayCard item={items[0]} />
      </div>
    );
  }

  return (
    <>
      <PinnedStayStage items={items} moreHref={moreHref} moreLabel={moreLabel} />
      <StaysVerticalList
        items={items}
        moreHref={moreHref}
        moreLabel={moreLabel}
        className="lg:hidden motion-reduce:lg:block"
      />
    </>
  );
}
