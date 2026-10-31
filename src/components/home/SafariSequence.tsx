"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import { clamp01, lerp, smooth, STICKY_TOP } from "@/components/motion/pin";
import { useIsAtLeast } from "@/components/motion/useIsAtLeast";
import type { UiListing } from "@/lib/mappers/listings";

/**
 * Scroll-driven image sequence for the safari section.
 *
 * A sticky stage holds one large portrait photograph in the centre, the
 * previous safari's as a small thumbnail top-left, and the next one's
 * bottom-right. Scrolling hands the centre over: the outgoing photo shrinks and
 * travels to the top-left slot while the bottom-right thumbnail grows and
 * travels into the centre. Copy on the right swaps with it, and scrolling back
 * runs the whole thing in reverse.
 *
 * THE SCROLL DISTANCE IS THE WRAPPER'S HEIGHT.
 *
 *     wrapper   height: 100vh * N          ← the only thing creating scroll
 *       stage   position: sticky; top: 0; height: 100vh
 *         slides (all mounted, absolutely positioned, moved by transform)
 *
 * The stage is one viewport tall inside a wrapper N viewports tall, so it stays
 * stuck for exactly (N - 1) viewports and is then released by its own bottom
 * edge. useScroll over ["start start", "end end"] measures precisely that span:
 * 0 as the wrapper's top meets the viewport's top, 1 as its bottom meets the
 * viewport's bottom. No arithmetic is needed to find the pinned window, because
 * the wrapper IS the pinned window.
 *
 * WHY THE PINNED PART IS ITS OWN COMPONENT. useScroll attaches its observer in a
 * layout effect when the component mounts, and never re-attaches — nothing in
 * its dependencies changes afterwards. So if the element carrying `target` is
 * behind a `mounted`/breakpoint gate that is false on the first render, framer
 * measures a null ref once and scrollYProgress stays 0 for the life of the
 * page: a sequence that renders one slide and never moves. PinnedSequence is
 * therefore mounted only when it is definitely going to render the wrapper, so
 * its very first render already has the element. The gates live in
 * SafariSequence below, outside it.
 *
 * ONE VALUE DRIVES EVERYTHING. `pos` is scroll progress multiplied by (N - 1):
 * a CONTINUOUS float, where 1.6 means 60% of the way from slide 1 to slide 2.
 * Each slide derives its own appearance from `d = index - pos`, its signed
 * distance from the centre — -1 is the top-left slot, 0 the centre, +1 the
 * bottom-right slot — and interpolates continuously between those states. At
 * d = 0.4 a slide is genuinely 60% of the way in from the bottom-right corner
 * at 60% of the way up to full size. Nothing here crossfades one slide for
 * another; every slide is mounted the whole time and is only ever moved.
 *
 * TRANSFORM AND OPACITY ONLY. Every position is an explicit translate3d plus a
 * scale, so no scroll frame can trigger layout. Border-radius is the single
 * exception, which costs no layout and which the design needs — and it is
 * specified in PAINTED pixels: a 16px radius on an element scaled to 0.2 paints
 * as 3px, so the element's own radius is the painted target divided by the
 * current scale. That is what holds the centre photo at a true 16px and a
 * thumbnail at a true 10px while one continuously becomes the other.
 *
 * IT CANNOT TRAP THE USER. Sticky positioning inside a tall wrapper — the page
 * scrolls normally throughout, and the stage is released the moment the
 * wrapper's bottom edge reaches it. Nothing calls scrollTo, listens for wheel
 * events, or uses scroll snapping, so leaving the section in either direction
 * happens at whatever speed the user chose.
 *
 * SELF-CONTAINED. Its own ref, its own useScroll, its own mounted gate. It
 * shares no state with the hero, the navbar or any other section.
 */

/** Painted corner radii, px — the centre photo and a thumbnail. */
const RADIUS_CENTRE = 16;
const RADIUS_THUMB = 10;

/** Thumbnail slot size, px. The painted thumbnail is the centre photo scaled to
 *  this width — about 0.2 — and at 4:5 that is the ~90x110 the design calls
 *  for. */
const THUMB_WIDTH = 90;
const THUMB_HEIGHT = THUMB_WIDTH * 1.25;

/**
 * How near an integer `pos` has to be for the copy to be fully up, and how far
 * before it is fully gone. The copy is therefore readable while a photo is
 * settled and absent while one is travelling.
 */
const COPY_FULL_WITHIN = 0.08;
const COPY_GONE_BEYOND = 0.3;

/** A slide is on screen out to its neighbour's slot, and fades out over the
 *  half-slide beyond it. */
const FADE_FROM = 1;
const FADE_TO = 1.5;

/** Below this the sequence is not attempted at all — see SafariStack. */
const SEQUENCE_MIN_WIDTH = 768;

/**
 * The centre photograph's ceiling. Its real height is whatever the stage has
 * left after the heading — it fills the row it sits in — and this only stops it
 * getting so tall on a big monitor that it crowds the copy beside it. Width
 * follows from the 4:5 ratio, so there is nothing to keep in sync.
 */
const CENTRE_MAX_HEIGHT = "30vw";

/**
 * Horizontal padding on the heading, chosen so it can never reach a corner
 * thumbnail: a thumbnail's outer edge is at 5vw + THUMB_WIDTH, and this clears
 * that by 14px at every viewport width. Expressed against the same 5vw the
 * thumbnails are positioned from, so the two cannot drift apart.
 */
const HEADING_INSET = `calc(5vw + ${THUMB_WIDTH + 14}px)`;

/**
 * The stage is stuck at top: 0, so its top strip sits behind the navbar. This
 * insets the CONTENT by the navbar's painted height instead of moving the
 * sticky origin — the wrapper-height arithmetic above depends on the stage
 * being exactly one viewport tall and starting at 0.
 */
const NAV_INSET = STICKY_TOP;

/** Offsets from the centre slot to each thumbnail slot, in px, measured from
 *  the live layout. */
type Geometry = {
  prev: { dx: number; dy: number; scale: number };
  next: { dx: number; dy: number; scale: number };
};

const RESTING_GEOMETRY: Geometry = {
  prev: { dx: 0, dy: 0, scale: 1 },
  next: { dx: 0, dy: 0, scale: 1 },
};

function listingHref(safari: UiListing) {
  return safari.id ? `/detail/${safari.id}` : "/browse?tab=Safaris";
}

/**
 * One photograph, mounted for the life of the section and only ever moved.
 *
 * Its own component so its transforms are its own hooks — the slide count comes
 * from the API, and a `map` of useTransform calls in the parent would change
 * the hook order the moment the API returned a different number of safaris.
 */
function SlidePhoto({
  safari,
  index,
  pos,
  geometryRef,
  eager,
}: {
  safari: UiListing;
  index: number;
  pos: MotionValue<number>;
  geometryRef: React.MutableRefObject<Geometry>;
  eager: boolean;
}) {
  /* Signed distance from the centre. Which slot a slide is travelling to or
     from is just the sign of it, and at 0 both slots give the same answer, so
     the sign flipping through the centre is not a discontinuity. */
  const distance = useTransform(pos, (p) => index - p);
  const slotOf = (d: number) => geometryRef.current[d < 0 ? "prev" : "next"];

  /* How far along that journey, eased. Clamped at 1 so a slide further out than
     one step is parked on the slot rather than flying off past it. Translate and
     scale share this single value, which is what makes the motion read as one
     object travelling and growing rather than two properties drifting apart. */
  const journey = (d: number) => smooth(clamp01(Math.abs(d)));

  const x = useTransform(distance, (d) => lerp(0, slotOf(d).dx, journey(d)));
  const y = useTransform(distance, (d) => lerp(0, slotOf(d).dy, journey(d)));
  const scale = useTransform(distance, (d) =>
    lerp(1, slotOf(d).scale, journey(d))
  );

  /* Explicit translate3d, so the layer is handed to the compositor on the
     Z-enabled form rather than left to the browser to promote or not. */
  const transform = useMotionTemplate`translate3d(${x}px, ${y}px, 0) scale(${scale})`;

  /* Painted radius over current scale — see the note at the top of the file. */
  const borderRadius = useTransform(distance, (d) => {
    const t = journey(d);
    const current = lerp(1, slotOf(d).scale, t);
    const painted = lerp(RADIUS_CENTRE, RADIUS_THUMB, t);
    return `${current > 0 ? painted / current : painted}px`;
  });

  /* Only the centre and its two neighbours are on screen. A slide beyond that
     fades out where it is parked, under whichever slide is arriving there. */
  const opacity = useTransform(distance, (d) =>
    1 - smooth((Math.abs(d) - FADE_FROM) / (FADE_TO - FADE_FROM))
  );

  return (
    <motion.div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden will-change-transform"
      style={{ transform, borderRadius, opacity }}
    >
      <ImageWithFallback
        src={safari.image}
        alt=""
        loading={eager ? undefined : "lazy"}
        className="h-full w-full object-cover"
      />
    </motion.div>
  );
}

/** One slide's copy block. Same reasoning as SlidePhoto for being its own
 *  component. */
function SlideCopy({
  safari,
  index,
  pos,
  isActive,
}: {
  safari: UiListing;
  index: number;
  pos: MotionValue<number>;
  isActive: boolean;
}) {
  /* Up while `pos` is near this slide's integer, gone while it is travelling
     between two. The photo reaches full size at exactly the same moment the
     copy reaches full opacity, because both are functions of the same
     distance. */
  const opacity = useTransform(pos, (p) => {
    const dist = Math.abs(index - p);
    return (
      1 - smooth((dist - COPY_FULL_WITHIN) / (COPY_GONE_BEYOND - COPY_FULL_WITHIN))
    );
  });
  const y = useTransform(opacity, (o) => (1 - o) * 14);

  /* -50% of its own height, then the entrance nudge, in one transform so the
     two cannot overwrite each other. */
  const transform = useMotionTemplate`translate3d(0, calc(-50% + ${y}px), 0)`;

  return (
    <motion.div
      className="absolute inset-x-0 top-1/2"
      style={{
        opacity,
        transform,
        /* Hidden copy must not be reachable: without this, five "Discover the
           Experience" links sit stacked and invisible in the tab order.
           visibility (rather than opacity alone) is what takes an element out
           of both the tab order and the accessibility tree, and it flips at the
           halfway point of a hand-over, by which point opacity has long since
           reached 0 — so it is never seen to cut. */
        visibility: isActive ? "visible" : "hidden",
      }}
    >
      <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--forest-green)]">
        <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
        {safari.location}
      </p>
      <h3
        className="mb-4 font-bold leading-tight text-primary"
        style={{ fontSize: "clamp(1.75rem, 2.6vw, 2.75rem)" }}
      >
        {safari.title}
      </h3>
      <p className="mb-8 line-clamp-3 text-base leading-relaxed text-foreground/80">
        {safari.description}
      </p>
      <Link
        href={listingHref(safari)}
        className="text-sm font-bold uppercase tracking-[0.15em] text-primary underline decoration-1 underline-offset-8 transition-colors hover:text-[color:var(--forest-green)]"
      >
        Discover the Experience
      </Link>
    </motion.div>
  );
}

/**
 * The section's title block.
 *
 * It lives INSIDE the sticky stage rather than above it, so the section opens
 * directly on the imagery instead of spending a screen on an intro that reads
 * as a separate section. That also means it is static by construction: it is
 * plain markup in the pinned pane, with no motion value anywhere near it, so it
 * holds still while the photographs cycle underneath. Nothing here fades or
 * moves between slides because nothing here is subscribed to `pos`.
 *
 * Shared with the stacked fallback and with the section's loading and empty
 * states, so the heading is written once and appears exactly once in all of
 * them.
 */
export function SafariHeading({
  className,
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div className={`text-center ${className ?? ""}`} style={style}>
      <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--forest-green)]">
        Wildlife Adventures
      </p>

      <div className="mx-auto mb-3 h-[2px] w-12 bg-[var(--forest-green)]" />

      <h2
        className="mb-2 font-bold leading-tight text-[color:var(--forest-green)]"
        style={{ fontSize: "clamp(1.5rem, 2.2vw, 2.25rem)" }}
      >
        Safari Expeditions
      </h2>

      {/* Sized to sit on one line down to the 768px breakpoint, inside the
          inset above — it is a subtitle sharing a screen with the sequence now,
          not a standalone lede. */}
      <p className="mx-auto text-xs text-foreground/80 lg:text-sm">
        Embark on unforgettable wildlife encounters in Sri Lanka&apos;s pristine
        national parks
      </p>
    </div>
  );
}

/**
 * The stacked presentation: one photo above its copy, in normal flow. This is
 * what mobile gets, what reduced motion gets, and what renders on the server —
 * so the section is complete and readable in every case where the sequence
 * cannot run.
 */
function SafariStack({ safaris }: { safaris: UiListing[] }) {
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-16 px-4 sm:px-6 lg:px-8 py-24">
      <SafariHeading />
      {safaris.map((safari, index) => (
        <article key={safari.id || index}>
          <div className="mb-6 overflow-hidden rounded-2xl">
            <ImageWithFallback
              src={safari.image}
              alt={safari.title}
              loading="lazy"
              className="aspect-[4/5] w-full object-cover"
            />
          </div>
          <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--forest-green)]">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            {safari.location}
          </p>
          <h3 className="mb-3 text-2xl font-bold leading-tight text-primary">
            {safari.title}
          </h3>
          <p className="mb-6 line-clamp-4 text-base leading-relaxed text-foreground/80">
            {safari.description}
          </p>
          <Link
            href={listingHref(safari)}
            className="text-sm font-bold uppercase tracking-[0.15em] text-primary underline decoration-1 underline-offset-8"
          >
            Discover the Experience
          </Link>
        </article>
      ))}
    </div>
  );
}

/**
 * The pinned sequence itself.
 *
 * Mounted ONLY when it is going to render — see the note at the top about
 * useScroll and the null ref. There is deliberately no early return anywhere in
 * this component: the wrapper it measures must exist on its first render.
 */
function PinnedSequence({ safaris }: { safaris: UiListing[] }) {
  const count = safaris.length;

  const wrapperRef = useRef<HTMLDivElement>(null);
  const centreSlotRef = useRef<HTMLDivElement>(null);
  const prevSlotRef = useRef<HTMLDivElement>(null);
  const nextSlotRef = useRef<HTMLDivElement>(null);

  /* Read on every scroll frame from inside a transform, long after the render
     that created it, so it is held in a ref rather than in state. */
  const geometryRef = useRef<Geometry>(RESTING_GEOMETRY);

  /**
   * Measures the two thumbnail slots against the centre one and reduces them to
   * the offsets between them.
   *
   * getBoundingClientRect rather than offsetLeft/offsetTop because the slots
   * are positioned against different ancestors — the centre one sits in a flex
   * row, the thumbnails are absolute against the stage — and a viewport rect is
   * the only frame of reference the three share. The slots are never
   * transformed, so their rects are their true layout boxes.
   *
   * useLayoutEffect, not useEffect: this runs before the browser paints, so the
   * first frame is already correct and there is no pass where every photo is
   * stacked on the centre. Safe here because this component only ever mounts on
   * the client, behind the gates in SafariSequence.
   */
  useLayoutEffect(() => {
    const centre = centreSlotRef.current;
    const prev = prevSlotRef.current;
    const next = nextSlotRef.current;
    if (!centre || !prev || !next) return;

    const measure = () => {
      const c = centre.getBoundingClientRect();
      if (c.width === 0) return;
      const centreX = c.left + c.width / 2;
      const centreY = c.top + c.height / 2;
      const toSlot = (el: HTMLElement) => {
        const r = el.getBoundingClientRect();
        return {
          dx: r.left + r.width / 2 - centreX,
          dy: r.top + r.height / 2 - centreY,
          /* Uniform, so a thumbnail is the same photograph shrunk rather than a
             differently-proportioned crop of it. */
          scale: r.width / c.width,
        };
      };
      geometryRef.current = { prev: toSlot(prev), next: toSlot(next) };
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(centre);
    return () => observer.disconnect();
  }, [count]);

  const { scrollYProgress } = useScroll({
    target: wrapperRef,
    /* 0 as the wrapper's top meets the viewport's top, 1 as its bottom meets
       the viewport's bottom — which, for a wrapper N viewports tall holding a
       stage one viewport tall, is exactly the span during which the stage is
       stuck. */
    offset: ["start start", "end end"],
  });

  /* Continuous slide position: 0 .. N-1. */
  const pos = useTransform(scrollYProgress, (p) => p * (count - 1));

  /**
   * Which slide is settled, as React state. Changes once per slide rather than
   * once per frame, and exists for the two things a motion value cannot do:
   * take the inactive copy blocks out of the tab order, and warm the next
   * photograph.
   */
  const [activeIndex, setActiveIndex] = useState(0);
  useMotionValueEvent(pos, "change", (p) => {
    const nearest = Math.min(count - 1, Math.max(0, Math.round(p)));
    setActiveIndex((current) => (current === nearest ? current : nearest));
  });

  /* Warm the photograph after this one so a hand-over can never paint a blank
     frame. Every slide layer is mounted, so this is belt and braces against a
     lazily-loaded image the browser has not got to yet. */
  useEffect(() => {
    const upcoming = safaris[activeIndex + 1];
    if (!upcoming?.image) return;
    const img = new window.Image();
    img.src = upcoming.image;
  }, [activeIndex, safaris]);

  return (
    <div ref={wrapperRef} style={{ height: `calc(100vh * ${count})` }}>
      <div className="sticky top-0 h-screen overflow-hidden">
        {/* A column: the heading anchored at the top, the imagery taking
            whatever height is left. Sizing the photo from the LEFTOVER space
            rather than from a constant is what guarantees the two fit inside
            one viewport together — the row cannot overflow the column, so
            nothing is ever cut off or needs scrolling inside the stage. */}
        <div
          className="absolute inset-0 flex flex-col"
          style={{ paddingTop: NAV_INSET }}
        >
          <SafariHeading
            className="shrink-0 pb-[2vh] pt-[3vh]"
            style={{ paddingLeft: HEADING_INSET, paddingRight: HEADING_INSET }}
          />

          {/* The centre photo and the copy, as one centred pair: the photo is
              the visual centre of the stage, the copy sits to its right. The
              bottom padding keeps them clear of the caption and the
              bottom-right thumbnail. */}
          <div className="flex min-h-0 flex-1 items-center justify-center gap-[4vw] px-[6vw] pb-[14vh]">
          <div
            ref={centreSlotRef}
            className="relative h-full shrink-0"
            style={{ aspectRatio: "4 / 5", maxHeight: CENTRE_MAX_HEIGHT }}
          >
            {safaris.map((safari, index) => (
              <SlidePhoto
                key={safari.id || index}
                safari={safari}
                index={index}
                pos={pos}
                geometryRef={geometryRef}
                /* The first two are wanted immediately; the rest are warmed by
                   the preload effect as the sequence approaches them. */
                eager={index < 2}
              />
            ))}
          </div>

          <div className="relative h-full w-[26vw] max-w-[26rem] shrink-0">
            {safaris.map((safari, index) => (
              <SlideCopy
                key={safari.id || index}
                safari={safari}
                index={index}
                pos={pos}
                isActive={index === activeIndex}
              />
            ))}
          </div>
          </div>
        </div>

        {/* Marker slots. Empty and invisible — they exist so that the layout,
            not JavaScript, decides where the thumbnails sit; the effect above
            only reads them. The photographs are drawn by the slide layers,
            transformed onto these boxes. */}
        <div
          ref={prevSlotRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-[5vw]"
          style={{
            /* Clear of the heading twice over: HEADING_INSET keeps the two
               apart horizontally at every width, and this drops the thumbnail
               below the heading's band as well. */
            top: `calc(${NAV_INSET} + 9vh)`,
            width: THUMB_WIDTH,
            height: THUMB_HEIGHT,
          }}
        />
        <div
          ref={nextSlotRef}
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[10vh] right-[5vw]"
          style={{ width: THUMB_WIDTH, height: THUMB_HEIGHT }}
        />

        <p className="absolute bottom-[10vh] left-[5vw] text-xs font-bold uppercase tracking-[0.25em] text-primary/50">
          Safari Highlights
        </p>
      </div>
    </div>
  );
}

export function SafariSequence({ safaris }: { safaris: UiListing[] }) {
  const reduced = useReducedMotion();
  const wideEnough = useIsAtLeast(SEQUENCE_MIN_WIDTH);

  /* Mounted gate. The server has no scroll position, and framer attaches its
     scroll observer in a microtask, so a real progress value can reach a
     transform while React is still hydrating — a mismatch on any load that
     starts part-way down the page. Note that this gate decides whether
     PinnedSequence MOUNTS; it never sits inside it, gating styles on a wrapper
     that is already rendered. That is the difference between a sequence that
     works and one whose useScroll measured a null ref once and stayed at 0. */
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted || reduced || !wideEnough || safaris.length < 2) {
    return <SafariStack safaris={safaris} />;
  }

  return <PinnedSequence safaris={safaris} />;
}
