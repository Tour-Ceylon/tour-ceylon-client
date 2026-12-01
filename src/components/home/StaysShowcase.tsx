"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { BedDouble, ChevronRight, MapPin } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { clamp01, STICKY_TOP } from "@/components/motion/pin";
import { useIsAtLeast } from "@/components/motion/useIsAtLeast";

/* ═══════════════════════════════════════════════════════════════════════════
   TUNING CONSTANTS
   ═══════════════════════════════════════════════════════════════════════════ */

/** Hard ceiling on how many stays ride the stage. The homepage currently asks
 *  the API for four; this is the cap if that number is ever raised. */
export const MAX_STAYS = 8;

/** The desktop breakpoint. Narrower than this gets the stacked tiles,
 *  whatever the stay count — there is no left/right scene, pinned or
 *  static, below it. */
const DESKTOP_MIN_WIDTH = 1024;

/** THE SCROLL DISTANCE. The wrapper is the pinned window: one viewport for the
 *  stage itself plus this much travel per stay, so each stay gets roughly half
 *  a screen of scroll. Capped so a long list cannot turn the section into a
 *  tunnel the guest has to grind through. */
const WRAPPER_VH_PER_STAY = 55;
const WRAPPER_BASE_VH = 100;
const WRAPPER_MAX_VH = 400;

/** Fixed name-row height, px. Centring the active row is then arithmetic rather
 *  than a layout measurement, which is what lets it never be a frame late. */
const ROW_H = 76;

/** The active name's size. Every row is rendered at this size and the ladder
 *  below scales the inactive ones DOWN — font-size is never animated, because
 *  that would relayout the track on every scroll frame. */
const NAME_FONT = "clamp(1.75rem, 2.6vw, 2.75rem)";

/** The section heading, matched to the safari sequence's treatment: same family,
 *  same `font-bold`, same `leading-tight`, white here because this band is
 *  navy. The safari section's own ramp is a local constant over there
 *  (HEADING_FONT_SEQUENCE) rather than a shared export, so this is its own. */
const HEADING_FONT = "clamp(2.5rem, 3.4vw, 3.75rem)";

/**
 * THE HEADING'S ENTRANCE — a plain fade, fired once on intersection.
 *
 * Deliberately NOT the scroll-linked slide from the right that the safari
 * heading uses (motion/useHeadingEntrance). That hook and its 40vw throw are
 * untouched and still the safari section's; this heading no longer calls it.
 *
 * `HEADING_FADE_Y` is the whole movement budget: a token 8px rise so the fade
 * has a direction, and nothing on x. The eyebrow goes first and the heading
 * follows one stagger later.
 */
const HEADING_FADE_S = 0.6;
const HEADING_FADE_Y = 8;
const HEADING_STAGGER_S = 0.12;
/** How much of the block must be on screen before the fade fires. */
const HEADING_IN_VIEW_AMOUNT = 0.6;

/** Opacity and scale by distance d from the active row. Index 0 is d=0, index 1
 *  is d=1, and so on; values between stops are interpolated linearly, and
 *  anything past the last stop holds it. */
const NAME_OPACITY_LADDER = [1, 0.55, 0.2, 0.08];
const NAME_SCALE_LADDER = [1, 0.9, 0.86, 0.84];

/**
 * THE PHOTO TILES' GEOMETRY — the active tile IS the stage.
 *
 * WHAT WAS WRONG, and it was not a padding or a margin anywhere in the CSS.
 * The tile height used to be SOLVED to be deliberately shorter than the stage,
 * so that a fixed share of every neighbour stayed on screen at rest:
 *
 *     H      = (S/2 - g) / (0.5 + 0.16 * 0.92)      ~= 0.77 * S
 *     margin = (S - H) / 2                          ~= 101px at 1920x1080
 *
 * and the track then CENTRED the active tile, which split that surplus into an
 * equal reserve above and below it. A pair of background-coloured scrims
 * painted the upper reserve solid navy. The result was a permanent ~100px empty
 * band at the top of the stage — reserved whether or not a neighbour existed to
 * occupy it, so the first stay, which has no previous tile at all, showed it
 * too. It read as a crop, because that is what it was.
 *
 * NOW: H = S. The active tile is exactly as tall as the stage, and the track is
 * anchored to the stage's TOP rather than its middle:
 *
 *     step    = H + g
 *     trackY  = -(f * step)
 *
 * At f = 0 that puts tile 0's top edge on the stage's top edge — zero gap, at
 * every viewport, by construction rather than by a tuned value — and its bottom
 * edge on the stage's bottom edge. Tile 1 begins at `step`, which is one stage
 * height plus the gap below the top, so it is entirely past the fold and
 * nothing is reserved for it. Scrolling brings it up from below while tile 0
 * leaves over the top, which is the transition and is meant to be visible.
 *
 * NO CLAMPS. There is nothing left to clamp: the stage's height is the only
 * input and it is also the answer. TILE_H_VH, TILE_H_MIN_PX, TILE_H_MAX_PX,
 * NEIGHBOUR_VISIBLE_TARGET and the scrims are all gone with the solve.
 *
 * NO FEEDBACK LOOP, still. The tiles are absolutely positioned inside the
 * column, so they contribute no height to it: setting H from S cannot change S.
 */

/** The painted gap between two tiles mid-transition. */
const TILE_GAP_PX = 14;

/** Stand-in stage height for the one render before the layout effect measures
 *  the real one. Any plausible value does; it is replaced before paint. */
const GEOMETRY_SEED_PX = 600;

/** How far in from the photo column's LEFT edge a tile sits, px. Not padding
 *  inside the tile — the tile's own content is still edge to edge — but room in
 *  the column for the active tile's gold glow, which would otherwise be clipped
 *  by the column's overflow.
 *
 *  THERE IS NO RIGHT-HAND EQUIVALENT: the tile's right edge is the viewport's
 *  right edge, so any inset there would be exactly the gap this change exists
 *  to remove. The glow is simply clipped on that side. */
const TILE_X_INSET = 10;

/** Painted corner radius, px, and the resting frame.
 *
 *  THE FRAME IS AN INSET BOX-SHADOW, NOT A BORDER. A real `border` on the tile
 *  moves its padding box inward, and every `inset-0` child — the photo layers
 *  included — then sits 1px in from the tile's visible edge with the tile's own
 *  navy showing through all the way round. An inset shadow paints over the
 *  content and shifts nothing. */
const TILE_RADIUS_PX = 20;
const TILE_FRAME = "inset 0 0 0 1px rgba(255,255,255,0.12)";
const TILE_SHADOW = "0 24px 60px -24px rgba(0,0,0,0.75)";

/**
 * THE PINNED STAGE'S TILES ARE ROUNDED ON THE LEFT ONLY.
 *
 * Their right edge is the viewport's right edge. A radius there would curl the
 * photograph away from the screen edge and reinstate, in the corners, exactly
 * the margin this full-bleed change removes — and it would show the tile's navy
 * undercolour in two crescents against the window frame. Square on the right
 * reads as the image continuing past the screen, which is the reference look.
 *
 * The STACKED presentation keeps all four corners: it is a card inside a padded
 * column, not something running off an edge.
 */
const TILE_RADIUS_LEFT_ONLY = `${TILE_RADIUS_PX}px 0 0 ${TILE_RADIUS_PX}px`;

/** THE ACTIVE TILE'S GOLD FRAME AND GLOW — the visual answer to "which photo is
 *  this name?". A 2px inset ring in the brand gold, the same gold as the marker
 *  beside the active name, plus an outward glow. Both live on ONE overlay whose
 *  only animated property is opacity, so neither the ring nor the glow is ever
 *  recomputed per frame. */
const TILE_ACTIVE_RING_PX = 2;
const TILE_ACTIVE_RING = [
  `inset 0 0 0 ${TILE_ACTIVE_RING_PX}px var(--gold)`,
  "0 0 0 1px rgba(201,169,97,0.35)",
  "0 0 34px -4px rgba(201,169,97,0.55)",
].join(", ");

/** Tile scale by distance d, same interpolation as the names. */
const TILE_SCALE_LADDER = [1, 0.92, 0.88, 0.86];

/**
 * Tile opacity by distance d — TIGHTENED from [1, 0.6, 0.35, 0.18].
 *
 * A tile starts crossing the stage's TOP clip edge at about d = 0.17 (the stage
 * half-height minus the tile half-height, over the step) and is still being cut
 * by it at every d above that. At the old ladder the neighbour sitting across
 * that edge at rest was at 0.6 — bright enough that the clip read as a flat,
 * solid sliver laid over the active photograph rather than as a tile receding
 * off the stage. 0.45 at d = 1 puts it in the 40-50% band, so the strip is
 * already visibly dimmer than the active tile by the time it reaches the edge,
 * and the mask below only has to dissolve the cut itself rather than hide a
 * bright band.
 */
const TILE_OPACITY_LADDER = [1, 0.45, 0.22, 0.1];

/** How the COLOUR layer's opacity falls off with d: full colour only on the
 *  active tile, gone by its neighbours. Hover overrides it — see HOVER_S. */
const TILE_COLOUR_LADDER = [1, 0];

/**
 * EVERY GOLD HIGHLIGHT RIDES THIS ONE LADDER: the marker beside the active
 * name, the active tile's gold ring and glow, and the price pill.
 *
 * One ladder, read off the one `f`, in the same frame — which is what makes the
 * highlight physically incapable of lagging behind or running ahead of which
 * name is bold. At f = 1.5 the outgoing tile's ring and the incoming one's are
 * both at 0.5: that is the cross-fade, and it is the same 0.5 the name list is
 * showing.
 */
const ACTIVE_HIGHLIGHT_LADDER = [1, 0];

/** The connector between the columns. It never moves — the active name and the
 *  active tile are both centred on their column's middle, which is the same
 *  line — but it dims between stays and brightens as one settles, so it reads
 *  as locked to whichever name is bold. */
const CONNECTOR_DIM = 0.25;

/** The static filter on the UNDER layer. Applied once in CSS and never
 *  animated — the crossfade is opacity only. */
const TILE_GRAY_FILTER = "grayscale(1) brightness(0.55)";

/**
 * THE NAMES LIST'S top and bottom fade. A mask rather than a gradient overlay,
 * so it needs no knowledge of what is behind it.
 *
 * THE PHOTO COLUMN HAS NO MASK AT ALL — not this one, not a variant of it, and
 * nothing new. Masking that column was tried three times (12%, then 4%, then a
 * geometry-derived pixel fade) and every version had the same failure mode: a
 * mask multiplies the alpha of everything beneath it, so its depth is always a
 * compromise between hiding the clipped neighbour and not thinning the active
 * photograph. The active tile now fills the stage outright, so there is no edge
 * band left to treat at all — no mask and no scrim, and nothing on that element
 * but `overflow-hidden`. This names-list mask stays, and stays a percentage,
 * because the rows it fades are text at 8-20% opacity with no equivalent of an
 * active tile to protect.
 */
const NAME_MASK =
  "linear-gradient(to bottom, transparent 0%, #000 18%, #000 82%, transparent 100%)";

/** The spring that smooths raw scroll progress before anything reads it.
 *
 *  NOTE ON "the same spring the Safari section uses": the safari sequence does
 *  not actually use a spring — it eases its progress through the shared
 *  smoothstep in motion/pin. These are the only spring values in the homepage's
 *  motion code (they carried the wheel this section replaces), kept so the two
 *  dark panels feel like one hand. */
const SPRING = { stiffness: 190, damping: 26, restDelta: 0.0005 } as const;

/** Hover / focus colour-up and overlay slide, seconds. */
const HOVER_S = 0.25;

/** The price readout's digit swap. */
const PRICE_SWAP_S = 0.35;
const PRICE_FONT = "clamp(2rem, 3vw, 3rem)";

/** How many highlight chips the hover overlay shows. */
const CHIP_COUNT = 3;

/**
 * THE STAGE'S COLUMNS — the text side inside the page's content container, the
 * photographs running off the right edge of the screen.
 *
 * THE FULL-BLEED NEEDS NO BREAKOUT TRICK, and deliberately does not use one.
 * StaysSection's <section> is a direct child of HomePage's root div, which has
 * no max-width and no padding, so the section is ALREADY the full width of the
 * viewport. The old gap on the right was not the page constraining the section;
 * it was this component's own `mx-auto max-w-[1440px] px-8` on the stage row.
 * So there is no `width: 100vw`, no `margin-left: calc(50% - 50vw)` and no
 * negative margin anywhere here — which also means a vertical scrollbar can
 * never make the page scroll sideways, because `100vw` (which counts the
 * scrollbar) is never measured against `100%` (which does not).
 *
 * Instead the row is a four-track grid spanning the whole section:
 *
 *     [ gutter ][ names ][ gap ][ photographs: 1fr ]
 *     └── reproduces the content container ──┘ └─ to the viewport edge ─┘
 *
 * The first three tracks reproduce exactly where `mx-auto max-w-[1440px] px-8`
 * would have put the text column — so the heading above, which still uses that
 * container, lines up with the names list to the pixel — and the last track
 * takes everything that is left. Every track is sized in `%` (of the section's
 * own content box) and `px`. The tracks sum to 100% by construction, so there
 * is nothing to overflow.
 */
const CONTENT_MAX_PX = 1440;
/** The content container's side padding — the `px-8` the heading still uses. */
const CONTENT_GUTTER_PX = 32;

/** The content container's INNER width: what `max-w-[1440px] px-8` leaves. */
const CONTENT_W = `(min(100%, ${CONTENT_MAX_PX}px) - ${CONTENT_GUTTER_PX * 2}px)`;

/** The text column and the gap, as shares of that inner width — unchanged from
 *  when both columns lived inside the container, which is what keeps the left
 *  side looking exactly as it did. */
const LEFT_COL_PCT = 40;
const COLUMN_GAP_PCT = 4;

/**
 * Track 1: from the section's left edge to the content container's text column.
 * `calc(50% - 720px)` is the centring offset `mx-auto max-w-[1440px]` produces,
 * and the gutter is added on top; below 1440 the max() collapses to the bare
 * gutter. No `vw`, so the scrollbar cannot shift it.
 */
const STAGE_GUTTER = `max(${CONTENT_GUTTER_PX}px, calc(50% - ${
  CONTENT_MAX_PX / 2
}px + ${CONTENT_GUTTER_PX}px))`;

const STAGE_LEFT_COL = `calc(${CONTENT_W} * ${LEFT_COL_PCT / 100})`;
const STAGE_GAP = `calc(${CONTENT_W} * ${COLUMN_GAP_PCT / 100})`;

/** The photo track is `1fr`: whatever is left, all the way to the viewport's
 *  right edge. On a wide monitor that is far more than the 56% of a centred
 *  container it used to get — at 1920 it is ~1043px rather than ~751px. */
const STAGE_COLUMNS = `${STAGE_GUTTER} ${STAGE_LEFT_COL} ${STAGE_GAP} 1fr`;

/** The connector's width, expressed as a share of the LEFT column because that
 *  is its containing block. Derived from the same two percentages the gap track
 *  is, so it spans exactly the gap at every width — and in `%`, so there is
 *  nothing to measure and nothing to resync on resize. */
const CONNECTOR_WIDTH = `${(COLUMN_GAP_PCT / LEFT_COL_PCT) * 100}%`;

/** next/image can only optimise hosts declared in next.config.ts; a listing
 *  photo comes from wherever the admin portal uploaded it, so the host is
 *  checked and a plain <img> used otherwise. */
const OPTIMISABLE_HOSTS = ["res.cloudinary.com", "images.unsplash.com"];
const IMAGE_SIZES = "(min-width: 1024px) 34vw, 92vw";
const IMAGE_QUALITY = 75;
/** How many tiles are fetched eagerly rather than lazily. */
const EAGER_TILES = 2;

/* ═══════════════════════════════════════════════════════════════════════════
   END OF TUNING CONSTANTS
   ═══════════════════════════════════════════════════════════════════════════ */

export interface StayShowcaseItem {
  id: string;
  title: string;
  /** The town. UNDEFINED when the feed gave a street address instead — see
   *  StaysSection — so the showcase never labels "No. 10 Glenfall Road" as a
   *  town. */
  town?: string;
  /** Already formatted, with the stay's OWN currency, e.g. "$150" or
   *  "LKR 32000". The showcase never formats money itself, so it can never
   *  guess a currency symbol. Undefined when the stay has no price. */
  priceLabel?: string;
  /** Highlights / amenities, trimmed to CHIP_COUNT by the overlay. */
  chips: string[];
  /**
   * The stay's ONE photograph, or null.
   *
   * NULL IS A SUPPORTED STATE and renders the navy placeholder. Callers must
   * pass null rather than the shared stock photo the mapper substitutes, so a
   * stay with no picture of its own looks deliberately bare instead of looking
   * like every other stay with no picture.
   */
  photo: string | null;
  href: string;
}

/** Linear interpolation along a ladder of per-distance stops. d = 1.4 is 40% of
 *  the way from the index-1 stop to the index-2 stop; past the last stop the
 *  value holds. */
function ramp(stops: number[], d: number): number {
  if (!(d > 0)) return stops[0];
  const last = stops.length - 1;
  if (d >= last) return stops[last];
  const i = Math.floor(d);
  return stops[i] + (stops[i + 1] - stops[i]) * (d - i);
}

function isOptimisable(url: string): boolean {
  if (!url || url.startsWith("data:")) return false;
  try {
    return OPTIMISABLE_HOSTS.includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

interface TileGeometry {
  /** The active tile's height — the stage's own height, so the tile fills it. */
  tileH: number;
  /** Centre-to-centre distance between tiles, px — TILE_STEP. */
  step: number;
}

/**
 * The tile height and step for a measured stage — see the geometry note above.
 *
 * `step` is H + g rather than the old scaled `(0.5 + s/2) * H + g`. That
 * shortened form existed to pull a neighbour far enough up to be visible at
 * rest; nothing is visible at rest now, so the plain flow distance is right and
 * the gap between two tiles mid-transition is exactly g.
 */
function solveTileGeometry(stageH: number): TileGeometry {
  const tileH = Math.max(0, Math.round(stageH));
  return { tileH, step: tileH + TILE_GAP_PX };
}

/* ── One photograph, or the placeholder ────────────────────────────────────
   Rendered as a bare fill layer; the caller owns the frame.

   `grayscale` picks the FILTER, not the source: both layers of a tile call this
   with the same url, the same `sizes` and the same `quality`, so next/image
   builds one identical /_next/image URL for both and the browser serves the
   second from cache (and dedupes it outright while the first is still in
   flight). One download per stay, two elements. */
function TilePhoto({
  url,
  title,
  eager,
  grayscale,
}: {
  url: string | null;
  title: string;
  eager: boolean;
  grayscale: boolean;
}) {
  if (!url) {
    return (
      /* No photograph of its own. A navy panel naming the stay — never a broken
         image, and never someone else's stock photo.

         `absolute inset-0`, not `h-full w-full`: the gradient then fills the
         tile edge to edge whatever the parent's sizing happens to be, and there
         is no padding on this element at all. The icon and the label are
         centred INSIDE that full-bleed area — the label carries the horizontal
         inset it needs itself, so no padding can shrink the paint. */
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#16294a] to-[#0a1628] text-center">
        <BedDouble className="h-8 w-8 text-white/25" aria-hidden="true" />
        <span className="max-w-[80%] text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-white/35">
          {title}
        </span>
      </div>
    );
  }

  /* objectFit INLINE as well as via the utility class. next/image writes its own
     inline styles for `fill`, and an inline declaration cannot be lost to
     cascade order the way a utility can — this is the layer that guarantees the
     photo covers the tile rather than being letterboxed inside it. */
  const style: React.CSSProperties = {
    objectFit: "cover",
    ...(grayscale ? { filter: TILE_GRAY_FILTER } : null),
  };

  if (!isOptimisable(url)) {
    /* A host next/image is not configured for, or a base64 data URL. */
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={grayscale ? "" : title}
        aria-hidden={grayscale || undefined}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className="absolute inset-0 block h-full w-full object-cover"
        style={style}
      />
    );
  }

  return (
    <Image
      src={url}
      /* Only the colour layer carries the alt text; the grayscale twin beneath
         it is decoration and would otherwise be announced twice. */
      alt={grayscale ? "" : title}
      aria-hidden={grayscale || undefined}
      fill
      sizes={IMAGE_SIZES}
      quality={IMAGE_QUALITY}
      priority={eager}
      loading={eager ? undefined : "lazy"}
      className="block object-cover"
      style={style}
    />
  );
}

/* ── The hover / focus overlay ─────────────────────────────────────────────
   Pure CSS, driven by group-hover and group-focus-within, so hovering a tile
   costs no React render. pointer-events are off while it is hidden, which is
   what keeps it from swallowing clicks meant for the hit area beneath it. */
function TileOverlay({
  item,
  reduced,
}: {
  item: StayShowcaseItem;
  reduced: boolean;
}) {
  const chips = item.chips.slice(0, CHIP_COUNT);

  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 z-20 translate-y-full bg-gradient-to-t from-[#060f1e] via-[#060f1e]/90 to-transparent p-5 pt-10 opacity-0",
        "transition-[transform,opacity] ease-out",
        "group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100",
        "group-focus-within:pointer-events-auto group-focus-within:translate-y-0 group-focus-within:opacity-100"
      )}
      style={{ transitionDuration: reduced ? "0ms" : `${HOVER_S * 1000}ms` }}
    >
      <p className="truncate text-lg font-semibold text-white">{item.title}</p>

      {item.town && (
        <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-white/65">
          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {item.town}
        </p>
      )}

      {item.priceLabel && (
        <p className="mt-1.5 text-sm text-white">
          From <span className="font-semibold">{item.priceLabel}</span>
          <span className="text-white/55"> / night</span>
        </p>
      )}

      {chips.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {chips.map((chip) => (
            <span
              key={chip}
              className="rounded-full border border-white/20 px-2 py-0.5 text-[0.65rem] font-medium text-white/70"
            >
              {chip}
            </span>
          ))}
        </div>
      )}

      <Link
        href={item.href}
        className="mt-4 inline-block rounded-full bg-accent px-5 py-2 text-[0.7rem] font-bold uppercase tracking-widest text-accent-foreground transition-colors hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1628]"
      >
        View stay
      </Link>
    </div>
  );
}

/* ── One tile on the pinned stage ──────────────────────────────────────────
   Its own component so its useTransforms are created once, at a stable index,
   rather than in a map inside the parent. */
function PhotoTile({
  item,
  index,
  f,
  isActive,
  tileH,
  tileStep,
  eager,
  reduced,
  onSelect,
}: {
  item: StayShowcaseItem;
  index: number;
  f: MotionValue<number>;
  isActive: boolean;
  tileH: number;
  tileStep: number;
  eager: boolean;
  reduced: boolean;
  onSelect: (index: number) => void;
}) {
  const scale = useTransform(f, (fv) =>
    reduced ? 1 : ramp(TILE_SCALE_LADDER, Math.abs(index - fv))
  );
  const opacity = useTransform(f, (fv) =>
    ramp(TILE_OPACITY_LADDER, Math.abs(index - fv))
  );
  /* The gold ring, the glow and the price pill all read this ONE value, and the
     name list's gold marker reads the same ladder off the same `f`. */
  const highlight = useTransform(f, (fv) =>
    ramp(ACTIVE_HIGHLIGHT_LADDER, Math.abs(index - fv))
  );

  /* Hover lives in a motion value rather than React state: the colour layer's
     opacity is max(scroll-activeness, hover), and only a motion value can be
     folded into a scroll-driven transform without a render per pointer move. */
  const hover = useMotionValue(0);
  const colourOpacity = useTransform<number, number>([f, hover], ([fv, h]) =>
    Math.max(ramp(TILE_COLOUR_LADDER, Math.abs(index - fv)), h)
  );
  const setHover = useCallback(
    (on: boolean) => {
      animate(hover, on ? 1 : 0, {
        duration: reduced ? 0 : HOVER_S,
        ease: "easeOut",
      });
    },
    [hover, reduced]
  );

  return (
    <motion.div
      /* ABSOLUTE, at `top: i * step`, NOT in flow. Flow would force the step to
         be tileH + gap, which is too far apart to keep the neighbours on the
         stage — see the geometry note at the top of the file. The tile fills the
         column's width; its height is the solved one, so there is still no
         layout shift. */
      className="group absolute"
      style={{
        /* Inset on the LEFT only, to give the glow somewhere to land. The right
           edge is flush with the column's, which is flush with the viewport's —
           that is the full bleed. NOT padding inside the tile either way: the
           photo still reaches all four of the tile's own edges. */
        left: TILE_X_INSET,
        right: 0,
        top: index * tileStep,
        height: tileH,
        scale,
        opacity,
      }}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocusCapture={() => setHover(true)}
      onBlurCapture={() => setHover(false)}
    >
      {/* THE CLIP. It carries the rounding, the drop shadow and the navy
          undercolour, and it carries NO border and NO padding — so the two
          photo layers below, both `inset-0` against it, are flush with the
          painted edge on all four sides. Its radius is the same
          TILE_RADIUS_LEFT_ONLY the frame overlays use, so no corner can show
          undercolour. */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{
          borderRadius: TILE_RADIUS_LEFT_ONLY,
          background: "#0f1d36",
          boxShadow: TILE_SHADOW,
        }}
      >
        {/* UNDER: desaturated and dimmed, static filter, always opaque. */}
        <TilePhoto
          url={item.photo}
          title={item.title}
          eager={eager}
          grayscale
        />

        {/* OVER: the same source in full colour, crossfaded by opacity alone.
            No filter is ever animated. */}
        <motion.div
          className="absolute inset-0"
          style={{ opacity: colourOpacity }}
        >
          <TilePhoto
            url={item.photo}
            title={item.title}
            eager={eager}
            grayscale={false}
          />
        </motion.div>
      </div>

      {/* THE RESTING FRAME — an inset shadow painted over the photo, so it
          cannot inset the photo the way a border did. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 top-0 z-30"
        style={{
          /* `right` is pushed OUT past the tile, so the frame's right-hand
             segment falls beyond the photo column's clip and is never painted.
             The frame therefore reads as three sides and the photograph runs
             off the screen edge uninterrupted. */
          right: -1,
          borderRadius: TILE_RADIUS_LEFT_ONLY,
          boxShadow: TILE_FRAME,
        }}
      />

      {/* THE ACTIVE FRAME — 2px of the same gold as the marker beside the
          active name, plus the glow. One overlay, opacity-only, off the shared
          highlight ladder, so it cross-fades with the name list rather than
          chasing it. */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 top-0 z-30"
        style={{
          /* Same trick as the resting frame — see above. */
          right: -TILE_ACTIVE_RING_PX,
          borderRadius: TILE_RADIUS_LEFT_ONLY,
          boxShadow: TILE_ACTIVE_RING,
          opacity: highlight,
        }}
      />

      {/* The price pill, top-right, on the active tile only. */}
      {item.priceLabel && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-3 z-20 rounded-full bg-[#060f1e]/80 px-3 py-1.5 text-[0.65rem] font-bold uppercase tracking-widest text-white backdrop-blur-sm"
          style={{ opacity: highlight }}
        >
          From {item.priceLabel}
        </motion.span>
      )}

      {/* The hit area. A button rather than a link, because a non-active tile
          SELECTS instead of navigating — and because a <Link> here could not
          legally contain the overlay's own "View stay" link. It sits BELOW the
          overlay (z-10 against z-20) so that button stays clickable, and
          focusing it is what reveals the overlay via group-focus-within. */}
      <button
        type="button"
        onClick={() => onSelect(index)}
        aria-label={isActive ? `View ${item.title}` : `Show ${item.title}`}
        style={{ borderRadius: TILE_RADIUS_LEFT_ONLY }}
        className="absolute inset-0 z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1628]"
      />

      <TileOverlay item={item} reduced={reduced} />
    </motion.div>
  );
}

/* ── One name in the left-hand list ───────────────────────────────────────── */
function NameRow({
  item,
  index,
  f,
  isActive,
  reduced,
  onSelect,
}: {
  item: StayShowcaseItem;
  index: number;
  f: MotionValue<number>;
  isActive: boolean;
  reduced: boolean;
  onSelect: (index: number) => void;
}) {
  const opacity = useTransform(f, (fv) =>
    ramp(NAME_OPACITY_LADDER, Math.abs(index - fv))
  );
  const scale = useTransform(f, (fv) =>
    reduced ? 1 : ramp(NAME_SCALE_LADDER, Math.abs(index - fv))
  );
  /* The SAME ladder the active tile's gold ring and glow read, off the same
     `f`, in the same frame — see ACTIVE_HIGHLIGHT_LADDER. This is what makes
     the marker beside the bold name and the ring around its photograph
     physically unable to disagree. */
  const markerOpacity = useTransform(f, (fv) =>
    ramp(ACTIVE_HIGHLIGHT_LADDER, Math.abs(index - fv))
  );

  return (
    <button
      type="button"
      onClick={() => onSelect(index)}
      aria-current={isActive ? "true" : undefined}
      className="flex w-full items-center gap-4 rounded-lg px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1628]"
      style={{ height: ROW_H }}
    >
      <motion.span
        aria-hidden="true"
        className="h-[2px] w-7 shrink-0 rounded-full bg-accent"
        style={{ opacity: markerOpacity }}
      />
      <motion.span
        /* Weight is the one step that comes from React state rather than the
           motion value: font-weight cannot be interpolated per frame without
           relayout, and it only needs to change once per stay. */
        className={cn(
          "origin-left truncate leading-tight text-white",
          isActive ? "font-semibold" : "font-medium"
        )}
        style={{ fontSize: NAME_FONT, opacity, scale }}
      >
        {item.title}
      </motion.span>
    </button>
  );
}

/* ── The live price readout ───────────────────────────────────────────────── */
function PriceReadout({
  item,
  reduced,
}: {
  item: StayShowcaseItem;
  reduced: boolean;
}) {
  return (
    /* aria-live, but it can only ever fire on a ROUNDED index change, because
       `item` comes from React state that only PinnedStays' useMotionValueEvent
       writes — never per frame. */
    <div aria-live="polite" className="mt-6 shrink-0">
      {item.priceLabel && (
        <>
          <p className="text-[0.65rem] font-bold uppercase tracking-[0.25em] text-accent">
            From
          </p>
          <div className="mt-1 flex items-end gap-2">
            {/* A one-cell grid so the outgoing figure can be popped out of
                layout while the incoming one defines the width. */}
            <span
              className="grid overflow-hidden font-bold leading-[1.1] text-white"
              style={{ fontSize: PRICE_FONT }}
            >
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  key={item.id}
                  className="col-start-1 row-start-1 tabular-nums"
                  initial={{ y: reduced ? 0 : "100%", opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: reduced ? 0 : "-100%", opacity: 0 }}
                  transition={{
                    duration: reduced ? 0.12 : PRICE_SWAP_S,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                >
                  {item.priceLabel}
                </motion.span>
              </AnimatePresence>
            </span>
            <span className="pb-1 text-sm text-white/55">/ night</span>
          </div>
        </>
      )}

      {item.town && (
        <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-white/65">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          {item.town}
        </p>
      )}
    </div>
  );
}

/**
 * THE SECTION HEADING — gold eyebrow, white "Stays", arriving as a PLAIN FADE.
 *
 * Shared with the loading and empty branches so the copy is written once, and
 * identical in all of them: a fade needs no scroll window, so unlike the
 * scroll-linked version it took no `progress` prop and has no settled-vs-
 * animating variant to get wrong.
 *
 * NOT motion/useHeadingEntrance ANY MORE. That hook — the 40vw scroll-linked
 * throw from the right — is still exactly as it was and is still what the
 * safari heading calls; this heading simply no longer calls it. Nothing about
 * the safari section changed.
 *
 * Fired once by `whileInView` with `amount` so it cannot start while the block
 * is only a sliver on screen. Under reduced motion the 8px rise collapses and
 * only opacity animates.
 */
export function StaysHeading({ className }: { className?: string }) {
  const reduced = Boolean(useReducedMotion());

  /* One fade, two delays. Written as a helper rather than variants so the
     eyebrow and the heading cannot drift apart in duration or easing — the only
     thing that differs between them is `delay`. */
  const fade = (delay: number) => ({
    initial: { opacity: 0, y: reduced ? 0 : HEADING_FADE_Y },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: HEADING_IN_VIEW_AMOUNT },
    transition: {
      duration: reduced ? 0.2 : HEADING_FADE_S,
      delay: reduced ? 0 : delay,
      ease: "easeOut" as const,
    },
  });

  return (
    <div className={className}>
      <motion.p
        /* Same ramp, weight and tracking as the safari section's eyebrow; gold
           rather than --gold-deep-text because this one is on navy, where the
           brand gold clears contrast on its own. */
        className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-accent"
        {...fade(0)}
      >
        Accommodation
      </motion.p>
      <motion.h2
        className="whitespace-nowrap font-bold leading-tight text-white"
        style={{ fontSize: HEADING_FONT }}
        {...fade(HEADING_STAGGER_S)}
      >
        Stays
      </motion.h2>
    </div>
  );
}

/* ── The "more stays" button ──────────────────────────────────────────────── */
function MoreButton({ href, label }: { href: string; label: string }) {
  return (
    <div className="mt-12 text-center">
      <Link
        href={href}
        className="inline-block rounded-full bg-accent px-12 py-4 text-sm font-bold uppercase tracking-wide text-accent-foreground shadow-lg transition-[background-color,box-shadow,transform] duration-300 ease-out hover:-translate-y-0.5 hover:bg-accent/90 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1628] motion-reduce:transform-none"
      >
        {label}
      </Link>
    </div>
  );
}

/**
 * THE STACKED PRESENTATION — what mobile gets, what reduced motion gets, and
 * what renders on the server, at ANY stay count. There is no item-count
 * threshold any more: a screen too narrow for the left/right columns gets
 * this regardless of whether there is one stay or eight.
 *
 * Full-colour photographs, every caption always visible, one fade-up per tile
 * as it enters the viewport, and the whole tile is a link. No pinning, no
 * scrubbing, nothing to discover.
 */
function StaysStack({
  items,
  reduced,
}: {
  items: StayShowcaseItem[];
  reduced: boolean;
}) {
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-8">
      {items.map((item, index) => (
        <motion.div
          key={item.id}
          initial={{ opacity: 0, y: reduced ? 0 : 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{
            duration: reduced ? 0.2 : 0.6,
            ease: [0.16, 1, 0.3, 1],
          }}
        >
          <Link
            href={item.href}
            className="group relative block overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1628]"
            style={{
              borderRadius: TILE_RADIUS_PX,
              boxShadow: `${TILE_FRAME}, ${TILE_SHADOW}`,
              background: "#0f1d36",
            }}
          >
            <div className="relative aspect-[3/2] w-full">
              <TilePhoto
                url={item.photo}
                title={item.title}
                eager={index < EAGER_TILES}
                grayscale={false}
              />
            </div>

            {item.priceLabel && (
              <span className="absolute right-3 top-3 rounded-full bg-[#060f1e]/80 px-3 py-1.5 text-[0.65rem] font-bold uppercase tracking-widest text-white backdrop-blur-sm">
                From {item.priceLabel}
              </span>
            )}

            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#060f1e] via-[#060f1e]/85 to-transparent p-5 pt-12">
              <p className="truncate text-lg font-semibold text-white">
                {item.title}
              </p>
              {item.town && (
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-white/65">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {item.town}
                </p>
              )}
            </div>
          </Link>
        </motion.div>
      ))}
    </div>
  );
}

/**
 * THE PINNED STAGE.
 *
 *     wrapper   height: 100vh + N * 55vh      ← the only thing creating scroll
 *       stage   position: sticky; top: 0; height: 100vh
 *         heading
 *         names track  (translated by -f * ROW_H)
 *         tiles track  (translated by -f * TILE_STEP)
 *
 * The stage is one viewport tall inside a taller wrapper, so it stays stuck for
 * exactly the wrapper's surplus height and is then released by its own bottom
 * edge. useScroll over ["start start", "end end"] measures precisely that span,
 * so no arithmetic is needed to find the pinned window — the wrapper IS the
 * pinned window.
 *
 * ONE VALUE DRIVES EVERYTHING. `f` is smoothed progress times (N - 1): a
 * CONTINUOUS float, where 1.6 means 60% of the way from the second stay to the
 * third. Every name and every tile derives its appearance from d = |i - f| and
 * interpolates continuously along the ladders at the top of this file. React
 * state changes once per stay, never per frame — see activeIndex.
 *
 * MOUNTED ONLY WHEN IT WILL RENDER THE WRAPPER. useScroll attaches its observer
 * in a layout effect on mount and never re-attaches, so if the element carrying
 * `target` were behind a breakpoint gate that is false on the first render,
 * framer would measure a null ref once and progress would stay 0 for the life
 * of the page. The gates therefore live in StaysShowcase, outside this.
 *
 * IT CANNOT TRAP THE USER. Nothing listens for wheel or touch events and
 * nothing snaps; the page scrolls normally throughout and the stage is released
 * the moment the wrapper's bottom edge reaches it. The only scrollTo is the one
 * a click on a name or an inactive tile asks for.
 */
function PinnedStays({
  items,
  moreHref,
  moreLabel,
}: {
  items: StayShowcaseItem[];
  moreHref?: string;
  moreLabel?: string;
}) {
  const count = items.length;
  const wrapperRef = useRef<HTMLDivElement>(null);

  const wrapperVh = Math.min(
    WRAPPER_MAX_VH,
    WRAPPER_BASE_VH + count * WRAPPER_VH_PER_STAY
  );

  /* The tile height and step are SOLVED from the photo column's measured
     height — see the geometry note at the top of the file. Kept in BOTH state
     (the tiles' own height and top styles) and motion values (the track's
     translate), so a resize re-renders the tiles once and cannot leave the
     transform reading a stale closure. */
  const tilesColumnRef = useRef<HTMLDivElement>(null);
  /* Seeded with a plausible stage height for the single render before the
     layout effect measures the real one. */
  const [geometry, setGeometry] = useState<TileGeometry>(() =>
    solveTileGeometry(GEOMETRY_SEED_PX)
  );
  const stepMv = useMotionValue(geometry.step);

  /* useLayoutEffect, not useEffect: this runs before the browser paints, so the
     first frame already has the solved geometry and there is no pass where the
     tiles are at their fallback size. Safe here because PinnedStays only ever
     mounts on the client, behind the gates in StaysShowcase.

     A ResizeObserver on the column rather than a window resize listener,
     because the column's height also moves when the heading's clamped font size
     changes on a WIDTH-only resize. No feedback loop: the tiles inside it are
     absolutely positioned, so their height never feeds back into the column's. */
  useLayoutEffect(() => {
    const el = tilesColumnRef.current;
    if (!el) return;

    const measure = () => {
      const stageH = el.clientHeight;
      if (stageH === 0) return;
      const next = solveTileGeometry(stageH);

      setGeometry((current) =>
        current.tileH === next.tileH && current.step === next.step
          ? current
          : next
      );
      stepMv.set(next.step);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [stepMv]);

  const { scrollYProgress } = useScroll({
    target: wrapperRef,
    /* 0 as the wrapper's top meets the viewport's top, 1 as its bottom meets
       the viewport's bottom — exactly the span the stage is stuck for. */
    offset: ["start start", "end end"],
  });

  const p = useSpring(scrollYProgress, SPRING);
  const f = useTransform(p, (v) => clamp01(v) * (count - 1));

  /* THE NAMES track is centred: anchored at top: 50% and pulled up by the
     active row's own offset plus half a row, so the active name lands on the
     column's vertical centre. */
  const namesY = useTransform(f, (fv) => -(fv * ROW_H) - ROW_H / 2);

  /* THE TILES track is TOP-ANCHORED: anchored at top: 0 and pulled up by whole
     steps only, with no half-tile term. That half-tile term is what used to
     centre the active tile and so reserve an empty band above it; without it,
     tile f's top edge sits exactly on the stage's top edge. The tile is as tall
     as the stage, so its bottom edge sits exactly on the stage's bottom edge
     too. See the geometry note at the top of the file. */
  const tilesY = useTransform<number, number>(
    [f, stepMv],
    ([fv, step]) => -(fv * step)
  );

  const barScale = useTransform(p, (v) => clamp01(v));

  /**
   * The connector's brightness: full when a stay is settled, CONNECTOR_DIM at
   * the midpoint between two.
   *
   * It is the same `f` the tiles' gold rings and the names' gold markers read,
   * so at the midpoint the connector is at its dimmest exactly as the two rings
   * sit at 0.5 each and the name list shows neither name bold. Nothing here can
   * lead or lag the list, because nothing here is a separate animation — it is
   * all one value sampled in one frame.
   */
  const connectorOpacity = useTransform(f, (v) => {
    const settled = 1 - Math.min(1, Math.abs(v - Math.round(v)) * 2);
    return CONNECTOR_DIM + (1 - CONNECTOR_DIM) * settled;
  });

  /* Which stay is settled, as React state. Changes once per stay rather than
     once per frame, and exists only for the things a motion value cannot do:
     the price readout's copy, the counter, the name weights, aria-current and a
     tile's click behaviour. */
  const [activeIndex, setActiveIndex] = useState(0);
  useMotionValueEvent(f, "change", (v) => {
    const nearest = Math.min(count - 1, Math.max(0, Math.round(v)));
    setActiveIndex((current) => (current === nearest ? current : nearest));
  });

  /* PinnedStays never mounts under reduced motion — see the gates in
     StaysShowcase — so everything inside it can assume full motion. */
  const reduced = false;

  /**
   * Scroll the page so stay `i` becomes the active one.
   *
   * wrapperTop + (i / (N - 1)) * scrollRange is the inverse of the useScroll
   * window above: the range is the wrapper's surplus over one viewport, which
   * is precisely the distance progress travels from 0 to 1.
   */
  const scrollToIndex = useCallback(
    (i: number) => {
      const el = wrapperRef.current;
      if (!el || count < 2) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      const range = el.offsetHeight - window.innerHeight;
      window.scrollTo({
        top: top + (i / (count - 1)) * range,
        behavior: "smooth",
      });
    },
    [count]
  );

  /** A name always scrolls. A tile scrolls unless it is already the active one,
   *  in which case it navigates. */
  const selectTile = useCallback(
    (i: number) => {
      if (i === activeIndex) {
        window.location.assign(items[i].href);
        return;
      }
      scrollToIndex(i);
    },
    [activeIndex, items, scrollToIndex]
  );

  const activeItem = items[activeIndex] ?? items[0];

  return (
    <>
      <div
        ref={wrapperRef}
        className="relative"
        style={{ height: `${wrapperVh}vh` }}
      >
        <div className="sticky top-0 h-screen overflow-hidden">
          <div
            className="absolute inset-0 flex flex-col"
            style={{ paddingTop: STICKY_TOP }}
          >
            {/* THE FULL-BLEED ROW, and now the stage's FIRST child — the
                heading used to be a row above it, and that row's height pushed
                BOTH columns down, including the photo column, which has no use
                for the space. All four tracks therefore now start immediately
                below STICKY_TOP and run the stage's full remaining height. The
                heading moved inside the left column, where only the text pays
                for it; see the note on that column below.

                No `mx-auto`, no `max-w`, no `px`: this row spans the whole
                section, which is already the whole viewport, and its first
                three tracks put the text column exactly where the content
                container would have — see STAGE_COLUMNS. There is NO breakout
                trick here, and no `vw` unit, so a vertical scrollbar cannot
                make the page scroll sideways.

                `pb-6` only — a `pr` here would be the very gap the full bleed
                removed. It costs both columns the same 24px and keeps the price
                readout off the viewport's bottom edge; it is not heading
                space. */}
            <div
              className="grid min-h-0 w-full flex-1 pb-6"
              style={{
                gridTemplateColumns: STAGE_COLUMNS,
                /* Explicit rather than relying on an auto row being stretched
                   by align-content: both columns' tracks are absolutely
                   positioned and contribute no height, so an auto row could
                   collapse. minmax(0, 1fr) also lets the columns' min-h-0
                   actually bite. */
                gridTemplateRows: "minmax(0, 1fr)",
              }}
            >
              {/* Track 1: the left gutter. Empty — it only reproduces where the
                  content container's text column starts. */}
              <div aria-hidden="true" />

              {/* ── LEFT: the heading, the names, the price, the progress ── */}
              {/*
                  THE HEADING IS CARVED OUT OF THIS COLUMN'S TOP, not stacked
                  above the grid. Both columns are still grid items in the one
                  `minmax(0, 1fr)` row, so they still start at the same Y and
                  end at the same Y — the left one simply spends the top of that
                  shared height on the heading while the right one spends all of
                  it on the photograph.

                  WHY THE NAMES LIST STILL SPANS THE WHOLE COLUMN. Its
                  `absolute inset-0` is deliberately unchanged, which keeps its
                  vertical centre at the COLUMN's centre — and therefore at the
                  photo column's centre, and therefore on the connector's
                  `top: 50%`. Had the list been re-boxed into the remainder
                  below the heading, its centre would have dropped by half the
                  heading's height, the active name would no longer sit opposite
                  the active tile, and the connector would have needed the
                  heading measured and subtracted. Instead the heading sits ON
                  TOP of the list's upper reaches on a navy scrim — the exact
                  mirror of what the price readout already does at the bottom —
                  so the band the names actually read in is the remainder
                  between the two, with no change to the track's coordinates and
                  no new measurement anywhere. */}
              <div className="relative flex min-h-0 flex-col">
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ maskImage: NAME_MASK, WebkitMaskImage: NAME_MASK }}
                >
                  <motion.div
                    className="absolute inset-x-0 top-1/2"
                    style={{ y: namesY }}
                  >
                    {items.map((item, index) => (
                      <NameRow
                        key={item.id}
                        item={item}
                        index={index}
                        f={f}
                        isActive={index === activeIndex}
                        reduced={reduced}
                        onSelect={scrollToIndex}
                      />
                    ))}
                  </motion.div>
                </div>

                {/* The heading, in flow at this column's top. `shrink-0` so
                    it keeps its intrinsic height and the names area below takes
                    the remainder. Its left edge is this column's left edge,
                    which is exactly where the old `mx-auto max-w-[1440px] px-8`
                    container put it — the gutter track reproduces that offset —
                    so the horizontal position, the font ramp and the fade-in
                    are all untouched. Same navy scrim as the price block, run
                    downwards. */}
                <div className="relative z-10 shrink-0 bg-gradient-to-b from-[#0a1628] from-50% to-transparent pb-20 pt-5">
                  <StaysHeading />
                </div>

                {/* mt-auto: with the heading above it in flow, this pushes to
                    the column's floor — the same bottom edge as before. The
                    scrim is the section's own navy, so it reads as the list
                    fading out rather than as a panel. */}
                <div className="relative z-10 mt-auto bg-gradient-to-t from-[#0a1628] from-50% to-transparent pt-24">
                  {activeItem && (
                    <PriceReadout item={activeItem} reduced={reduced} />
                  )}

                  <div className="mt-6">
                    <p className="text-[0.65rem] font-bold tabular-nums tracking-[0.2em] text-white/45">
                      {pad2(activeIndex + 1)} / {pad2(count)}
                    </p>
                    <div className="mt-2 h-px w-full max-w-[220px] overflow-hidden bg-white/15">
                      <motion.div
                        className="h-full w-full bg-accent"
                        style={{ scaleX: barScale, transformOrigin: "left" }}
                      />
                    </div>
                  </div>
                </div>

                {/* THE CONNECTOR. Lives in the left column so `left: 100%` puts
                    it exactly on the column's right edge and CONNECTOR_WIDTH —
                    derived from the same column percentages — spans exactly the
                    gap. `top: 50%` is the shared centre line, so it needs no
                    measurement and nothing to resync on resize; only its
                    brightness tracks `f`. */}
                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute z-20 flex items-center"
                  style={{
                    left: "100%",
                    width: CONNECTOR_WIDTH,
                    top: "50%",
                    y: "-50%",
                    opacity: connectorOpacity,
                  }}
                >
                  <span className="h-[2px] min-w-0 flex-1 rounded-full bg-gradient-to-r from-transparent via-accent/60 to-accent" />
                  <ChevronRight
                    className="-ml-px h-4 w-4 shrink-0 text-accent"
                    strokeWidth={2.5}
                  />
                </motion.div>
              </div>

              {/* Track 3: the gap between the columns. A real track rather
                  than a `column-gap`, so the connector — which is sized off the
                  same two percentages — provably spans it. Empty: the connector
                  itself lives in the left column so it can be positioned from
                  that column's own right edge. */}
              <div aria-hidden="true" />

              {/* ── RIGHT: one photograph per stay, to the screen's edge ── */}
              {/* NO mask-image, NO -webkit-mask-image AND NO EDGE SCRIMS on
                  this element, by design. The active tile is exactly as tall as
                  this container (see the geometry note at the top of the file),
                  so its top and bottom edges ARE this container's edges: a mask
                  or a scrim here would fade or paint over the active photograph
                  itself, which is the whole thing every previous attempt got
                  wrong. `overflow-hidden` alone does the clipping, and what it
                  clips is only ever a tile mid-transition.

                  `min-w-0` so this 1fr track can never be widened by its
                  contents — they are all absolutely positioned and contribute
                  no min-content width, but the guard costs nothing and is what
                  makes "no horizontal scroll" structural rather than lucky. */}
              <div
                ref={tilesColumnRef}
                className="relative min-h-0 min-w-0 overflow-hidden"
              >
                {/* `top-0`, NOT `top-1/2`. The half-way anchor is the other
                    half of what reserved the empty band: with it, the track's
                    origin was the stage's middle and tilesY had to subtract
                    half a tile to bring the active one back to centre, leaving
                    (S - H) / 2 of nothing above it. Anchored at the top, with
                    tilesY = -(f * step), tile f's top edge is the stage's top
                    edge at every f and every viewport. */}
                <motion.div
                  className="absolute inset-x-0 top-0"
                  style={{ y: tilesY }}
                >
                  {items.map((item, index) => (
                    <PhotoTile
                      key={item.id}
                      item={item}
                      index={index}
                      f={f}
                      isActive={index === activeIndex}
                      tileH={geometry.tileH}
                      tileStep={geometry.step}
                      eager={index < EAGER_TILES}
                      reduced={reduced}
                      onSelect={selectTile}
                    />
                  ))}
                </motion.div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {moreHref && moreLabel && (
        <MoreButton href={moreHref} label={moreLabel} />
      )}
    </>
  );
}

/**
 * THE STATIC SINGLE STAY — what one stay gets on desktop, full motion.
 *
 * Same left/right layout as PinnedStays — heading, name, location, price,
 * "View stay" and a full-bleed image card — but there is nothing to scrub, so
 * none of the scrubbing machinery exists here: no sticky wrapper, no
 * useScroll, no counter, no progress bar, no connector arrow. The scene is one
 * viewport tall and sits in normal flow rather than pinning, so the page just
 * scrolls past it like any other section.
 *
 * REUSES PinnedStays' CONSTANTS, NOT ITS PER-ITEM COMPONENTS. NameRow and
 * PhotoTile are built around a MotionValue<number> `f` compared against a
 * neighbour that does not exist here, so the name and the tile are written
 * directly instead of forcing a single, never-changing value through them.
 * StaysHeading and PriceReadout take no `f` and are reused as-is.
 */
function SingleStay({
  item,
  moreHref,
  moreLabel,
}: {
  item: StayShowcaseItem;
  moreHref?: string;
  moreLabel?: string;
}) {
  return (
    <>
      <div
        className="relative h-screen overflow-hidden"
        style={{ paddingTop: STICKY_TOP }}
      >
        <div
          className="grid h-full min-h-0 w-full pb-6"
          style={{
            gridTemplateColumns: STAGE_COLUMNS,
            gridTemplateRows: "minmax(0, 1fr)",
          }}
        >
          {/* Track 1: the left gutter — see STAGE_COLUMNS. */}
          <div aria-hidden="true" />

          {/* ── LEFT: the heading, the name, the price and location ── */}
          <div className="relative flex min-h-0 flex-col">
            <div className="relative z-10 shrink-0 pb-20 pt-5">
              <StaysHeading />
            </div>

            <div className="relative z-10 mt-auto">
              {/* Same marker + size as NameRow, but static text: there is no
                  neighbour to point the marker away from. */}
              <div
                className="flex items-center gap-4 px-1"
                style={{ height: ROW_H }}
              >
                <span
                  aria-hidden="true"
                  className="h-[2px] w-7 shrink-0 rounded-full bg-accent"
                />
                <span
                  className="truncate font-semibold leading-tight text-white"
                  style={{ fontSize: NAME_FONT }}
                >
                  {item.title}
                </span>
              </div>

              <PriceReadout item={item} reduced={false} />

              <Link
                href={item.href}
                className="mt-6 inline-block rounded-full bg-accent px-8 py-3 text-xs font-bold uppercase tracking-widest text-accent-foreground transition-colors hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1628]"
              >
                View stay
              </Link>
            </div>
          </div>

          {/* Track 3: the gap between the columns — see STAGE_COLUMNS. No
              connector here: a connector points FROM the settled name TO the
              settled tile, and with only one of each there is nothing for an
              arrow to mean. */}
          <div aria-hidden="true" />

          {/* ── RIGHT: the one photograph, to the screen's edge ── */}
          <div className="relative min-h-0 min-w-0 overflow-hidden">
            <Link
              href={item.href}
              aria-label={`View ${item.title}`}
              className="absolute focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1628]"
              style={{
                left: TILE_X_INSET,
                right: 0,
                top: 0,
                bottom: 0,
                borderRadius: TILE_RADIUS_LEFT_ONLY,
              }}
            >
              <div
                className="absolute inset-0 overflow-hidden"
                style={{
                  borderRadius: TILE_RADIUS_LEFT_ONLY,
                  background: "#0f1d36",
                  boxShadow: TILE_SHADOW,
                }}
              >
                <TilePhoto
                  url={item.photo}
                  title={item.title}
                  eager
                  grayscale={false}
                />
              </div>

              {/* Same resting frame as a PhotoTile — no active gold ring,
                  since there is no inactive state for it to be active against. */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 top-0 z-30"
                style={{
                  right: -1,
                  borderRadius: TILE_RADIUS_LEFT_ONLY,
                  boxShadow: TILE_FRAME,
                }}
              />

              {item.priceLabel && (
                <span className="pointer-events-none absolute right-3 top-3 z-20 rounded-full bg-[#060f1e]/80 px-3 py-1.5 text-[0.65rem] font-bold uppercase tracking-widest text-white backdrop-blur-sm">
                  From {item.priceLabel}
                </span>
              )}
            </Link>
          </div>
        </div>
      </div>

      {moreHref && moreLabel && (
        <MoreButton href={moreHref} label={moreLabel} />
      )}
    </>
  );
}

/**
 * STAYS SHOWCASE — a vertical list of stay names with a matching column of one
 * photograph each, both scrubbed by the page's own scroll.
 *
 * This component is only the gates: it decides which of three presentations
 * renders — StaysStack, SingleStay or PinnedStays — and mounts PinnedStays
 * only when that one is definitely going to draw its wrapper (see the note
 * inside PinnedStays about useScroll and the null ref).
 *
 * THE LEFT/RIGHT LAYOUT IS NO LONGER GATED ON "ENOUGH" STAYS. One stay still
 * gets the name/location/price/image-card look, just as a static scene
 * (SingleStay) rather than something there is nothing to scrub — and two or
 * more always gets PinnedStays, whose scroll distance and counter are already
 * sized off the real count, not a hardcoded one. Only a screen too narrow for
 * two columns, or a reduced-motion preference, falls back to StaysStack — and
 * that fallback applies at any stay count, not just one or two.
 */
export function StaysShowcase({
  items: allItems,
  moreHref,
  moreLabel,
}: {
  items: StayShowcaseItem[];
  moreHref?: string;
  moreLabel?: string;
}) {
  const reduced = Boolean(useReducedMotion());
  const wideEnough = useIsAtLeast(DESKTOP_MIN_WIDTH);

  /* Mounted gate. The server has no scroll position and framer attaches its
     observer in a microtask, so a real progress value can reach a transform
     while React is still hydrating — a mismatch on any load that starts
     part-way down the page. */
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const items = allItems.slice(0, MAX_STAYS);
  if (items.length === 0) return null;

  const canShowcase = mounted && !reduced && wideEnough;

  if (!canShowcase) {
    /* The stacked presentation owns its own gutter and top padding. The
       pinned and single-stay ones must NOT inherit any, because their first
       child is the sticky wrapper or the full-height band — padding above it
       would leave a strip of empty navy and shift where the stage pins. */
    return (
      <div className="mx-auto w-full max-w-[1440px] px-6 pt-16 sm:px-8">
        <StaysHeading className="mb-10" />
        <StaysStack items={items} reduced={reduced} />
        {moreHref && moreLabel && (
          <MoreButton href={moreHref} label={moreLabel} />
        )}
      </div>
    );
  }

  if (items.length === 1) {
    return (
      <SingleStay item={items[0]} moreHref={moreHref} moreLabel={moreLabel} />
    );
  }

  return <PinnedStays items={items} moreHref={moreHref} moreLabel={moreLabel} />;
}
