/**
 * THE EXPERIENCE GALLERY'S LAYOUT AND SCHEDULE.
 *
 * Every tuning constant for the section lives here, and so does the pure data
 * (no DOM, no React, no framer-motion) that ExperienceGallery.tsx turns into
 * rendered cards and bubbles.
 *
 * THE SHAPE: five fixed columns, each holding exactly one card. A card's
 * vertical position is a straight (unequal-speed) line from its own start Y to
 * its own end Y as the section's scroll progress goes 0 -> 1 — no per-item
 * offset/duration scheduling, no lanes with queues, no overlap arithmetic.
 * Because every card's start and end Y sit far outside the stage (see the
 * CARD_START_Y_PX / CARD_END_Y_PX comment below), two cards can still never
 * collide in any way that matters: they are simply different straight lines
 * read off the same 0-1 input.
 *
 * Only cards are capped to five (MAX_CARDS) and placed from fixed columns; the
 * four emoji bubbles are placed by hand in the four gaps BETWEEN those five
 * columns, independent of the cards' own motion.
 */

/** Which breakpoint the gallery uses to switch its whole layout. Below it:
 *  two columns, four cards. At or above it: five columns, five cards. */
export const EXPERIENCE_BREAKPOINT = 768;

export type Cut = "desktop" | "mobile";

/** How many cards/bubbles actually render, however many the data file holds —
 *  the rest are left out of the render, not removed from the data. */
export const MAX_CARDS = 5;
export const MAX_CARDS_MOBILE = 4;
export const MAX_BUBBLES = 4;
export const MAX_BUBBLES_MOBILE = 2;

/* ── The stage ──────────────────────────────────────────────────────────── */

/** Wrapper height in px (not vh): fixed so the fly-up pacing feels the same on
 *  every screen rather than scaling with viewport height. ~1700px is about
 *  what the previous vh-based wrapper (400vh on a ~425px-tall laptop
 *  scroll-unit) worked out to, so the scroll feels unchanged. */
export const WRAPPER_HEIGHT_PX: Record<Cut, number> = {
  desktop: 1700,
  mobile: 1300,
};

/* ── Card size ──────────────────────────────────────────────────────────── */

/** Nominal card size, desktop. The box itself is sized with `aspectRatio` (not
 *  a fixed height), so clamping the width on a narrow desktop automatically
 *  keeps the 270:360 proportion. */
export const CARD_WIDTH_PX = 270;
export const CARD_HEIGHT_PX = 360;
/** What the width is allowed to shrink to before 20vw would exceed it — i.e.
 *  the narrowest desktop layouts (just above EXPERIENCE_BREAKPOINT) get a
 *  noticeably smaller card instead of one that overruns its column. */
export const CARD_MIN_WIDTH_PX = 180;
export const CARD_WIDTH_CSS = `clamp(${CARD_MIN_WIDTH_PX}px, 20vw, ${CARD_WIDTH_PX}px)`;

export const CARD_WIDTH_PX_MOBILE = 150;
export const CARD_HEIGHT_PX_MOBILE = 200;
export const CARD_MIN_WIDTH_PX_MOBILE = 120;
export const CARD_WIDTH_CSS_MOBILE = `clamp(${CARD_MIN_WIDTH_PX_MOBILE}px, 36vw, ${CARD_WIDTH_PX_MOBILE}px)`;

/* ── Card columns and travel (desktop: 5 columns, 5 cards) ────────────────
   Left edges are percentages of the STAGE width (not lane centres — a card's
   own `left` sits exactly there, per the brief). Start/end Y are px, read as
   an offset from the stage's OWN vertical centre (a card at y=0 has its centre
   exactly mid-stage); translateY(calc(-50% + {y}px)) is what turns that into
   screen position. Every value here has a magnitude comfortably past half of
   any realistic 100dvh stage height, so every card is fully above or fully
   below the visible stage at progress 0 and 1 — nothing crowds the open or
   the close. */
export const CARD_COLUMN_LEFT_PCT = [4, 23, 42, 61, 80];
export const CARD_START_Y_PX = [520, 940, 680, 1180, 820];
export const CARD_END_Y_PX = [-1230, -960, -1120, -570, -1180];
/** Constant per card — never touched by scroll, so a frame only ever writes
 *  `y` into the shared translateY/rotate template. Alternating sign, per the
 *  brief's own example. */
export const CARD_ROTATE_DEG = [-3, 2, -4, 3, -2];

/* ── Card columns and travel (mobile: 2 columns, 4 cards) ──────────────────
   Two cards share each column, offset in time by using different start/end Y
   pairs — same "straight line, own speed" idea, just two per column instead
   of one. Magnitudes are scaled down with the smaller card/stage. */
export const CARD_COLUMN_LEFT_PCT_MOBILE = [14, 56];
/** Which of the two columns each of the four mobile cards rides. */
export const CARD_LANE_MOBILE = [0, 1, 0, 1];
export const CARD_START_Y_PX_MOBILE = [420, 640, 540, 760];
export const CARD_END_Y_PX_MOBILE = [-820, -660, -760, -560];
export const CARD_ROTATE_DEG_MOBILE = [-3, 2, -3, 2];

export interface PlacedCard {
  key: string;
  /** Index into EXPERIENCE_GALLERY_ITEMS. */
  dataIndex: number;
  leftPct: number;
  startY: number;
  endY: number;
  rotateDeg: number;
}

/** Pure: which cards render and where, for a given cut and however many
 *  items the data file actually holds (capped at MAX_CARDS / MAX_CARDS_MOBILE
 *  either way). */
export function layoutCards(cut: Cut, itemCount: number): PlacedCard[] {
  const isDesktop = cut === "desktop";
  const n = Math.min(itemCount, isDesktop ? MAX_CARDS : MAX_CARDS_MOBILE);
  const lefts = isDesktop ? CARD_COLUMN_LEFT_PCT : CARD_COLUMN_LEFT_PCT_MOBILE;
  const lane = isDesktop ? null : CARD_LANE_MOBILE;
  const startYs = isDesktop ? CARD_START_Y_PX : CARD_START_Y_PX_MOBILE;
  const endYs = isDesktop ? CARD_END_Y_PX : CARD_END_Y_PX_MOBILE;
  const rotations = isDesktop ? CARD_ROTATE_DEG : CARD_ROTATE_DEG_MOBILE;

  return Array.from({ length: n }, (_, i) => ({
    key: `card-${i}`,
    dataIndex: i,
    leftPct: lane ? lefts[lane[i]] : lefts[i],
    startY: startYs[i],
    endY: endYs[i],
    rotateDeg: rotations[i],
  }));
}

/* ── Emoji bubbles ──────────────────────────────────────────────────────────
   Placed in the four gaps BETWEEN the five desktop columns (the midpoint of
   each pair of adjacent CARD_COLUMN_LEFT_PCT entries) — which is also exactly
   why there are at most four of them: one per gap. Vertical placement stays
   within the 12%-80% band the brief gives, split two-near-top / two-near-
   bottom so none of the four sit across the ghost title's own vertical
   centre (~35%-65% of the stage). */
export const BUBBLE_GAP_LEFT_PCT = [13.5, 32.5, 51.5, 70.5];
export const BUBBLE_TOP_PCT = [16, 74, 22, 80];
/** Slow parallax drift, px, start -> end over the SAME 0-1 progress the cards
 *  use — a much smaller span and therefore a different (slower) apparent
 *  speed than any card. Alternating direction so neighbouring bubbles don't
 *  read as one rigid row sliding together. */
export const BUBBLE_DRIFT_PX = [45, -55, 40, -50];
export const BUBBLE_SIZE_PX = [88, 112, 96, 116];

export const BUBBLE_GAP_LEFT_PCT_MOBILE = [35, 65];
export const BUBBLE_TOP_PCT_MOBILE = [14, 82];
export const BUBBLE_DRIFT_PX_MOBILE = [30, -32];
export const BUBBLE_SIZE_PX_MOBILE = [56, 64];

export interface PlacedBubble {
  key: string;
  /** Index into EXPERIENCE_GALLERY_ICONS. */
  dataIndex: number;
  leftPct: number;
  topPct: number;
  driftStartPx: number;
  driftEndPx: number;
  sizePx: number;
}

export function layoutBubbles(cut: Cut, iconCount: number): PlacedBubble[] {
  const isDesktop = cut === "desktop";
  const n = Math.min(iconCount, isDesktop ? MAX_BUBBLES : MAX_BUBBLES_MOBILE);
  const lefts = isDesktop ? BUBBLE_GAP_LEFT_PCT : BUBBLE_GAP_LEFT_PCT_MOBILE;
  const tops = isDesktop ? BUBBLE_TOP_PCT : BUBBLE_TOP_PCT_MOBILE;
  const drifts = isDesktop ? BUBBLE_DRIFT_PX : BUBBLE_DRIFT_PX_MOBILE;
  const sizes = isDesktop ? BUBBLE_SIZE_PX : BUBBLE_SIZE_PX_MOBILE;

  return Array.from({ length: n }, (_, i) => ({
    key: `bubble-${i}`,
    dataIndex: i,
    leftPct: lefts[i],
    topPct: tops[i],
    driftStartPx: drifts[i],
    driftEndPx: -drifts[i],
    sizePx: sizes[i],
  }));
}

/* ── Background text ────────────────────────────────────────────────────── */

/**
 * The watermark's SETTLED opacity — the value the scroll-linked fade ramps UP
 * TO, not 1 (a ramp to 1 would leave the word solid white once settled,
 * fighting the cards).
 */
export const BG_TEXT_OPACITY = 0.11;
export const BG_TEXT_VW = 12;
export const BG_TEXT_VW_MOBILE = 13;

/** The text's scroll-linked arrival, in units of section progress. */
export const EYEBROW_FADE_IN_END = 0.06;
export const TEXT_FADE_IN_END = 0.11;
export const TEXT_FADE_OUT_START = 0.92;
export const TEXT_RISE_PX = 24;
export const TEXT_SCALE_FROM = 0.96;

/** The eyebrow is a real label rather than a watermark, so it settles brighter
 *  than the word behind it. */
export const EYEBROW_OPACITY = 0.9;

/* ── Background glow ────────────────────────────────────────────────────── */

/** A static CSS wash behind the stage, never animated. */
export const GLOW_GOLD_OPACITY = 0.12;
export const GLOW_TEAL_OPACITY = 0.1;
export const STAGE_GLOW = [
  `radial-gradient(58% 44% at 50% 42%, rgba(201, 169, 97, ${GLOW_GOLD_OPACITY}) 0%, rgba(201, 169, 97, 0) 70%)`,
  `radial-gradient(72% 56% at 50% 64%, rgba(44, 158, 158, ${GLOW_TEAL_OPACITY}) 0%, rgba(44, 158, 158, 0) 74%)`,
].join(", ");

/* ── Markers' idle wobble ───────────────────────────────────────────────── */

/** A time loop, not a scroll reading, so it lives on a nested element and never
 *  shares a transform with the drift. */
export const EMOJI_WOBBLE_DEG = 8;
export const EMOJI_WOBBLE_SCALE = 0.04;
export const EMOJI_WOBBLE_SECONDS = 6;

/** Static glow under each marker. Set once, never animated. */
export const EMOJI_GLOW =
  "drop-shadow(0 0 18px rgba(255, 255, 255, 0.28)) drop-shadow(0 6px 22px rgba(201, 169, 97, 0.45))";

/* ── Card entrance/exit fade ────────────────────────────────────────────── */

/** A small shared opacity fade at the very edges of section progress, so a
 *  card never visibly snaps in/out even though its position alone already
 *  keeps it off-stage there. */
export const CARD_FADE_IN_END = 0.05;
export const CARD_FADE_OUT_START = 0.95;

/* ── CTA ────────────────────────────────────────────────────────────────── */

/** Space after the stage releases, now occupied by the closing call to action
 *  rather than left blank — the CTA sits in NORMAL FLOW below the pinned
 *  wrapper, not inside the stage, so "must not overlap any card" is
 *  structural: the stage has already been released by the time this is on
 *  screen. */
export const CTA_PAD_TOP_VH = 4;
export const CTA_PAD_BOTTOM_VH = 7;
export const CTA_HREF = "/browse?tab=Experiences";
export const CTA_LABEL = "Explore All Experiences";

/** Bright gradients for cards whose photograph has not arrived yet. */
export const PLACEHOLDER_GRADIENTS = [
  "linear-gradient(140deg, #0e8f84 0%, #19c9b4 100%)",
  "linear-gradient(140deg, #d9472a 0%, #f6a65c 100%)",
  "linear-gradient(140deg, #3f7d32 0%, #93cf47 100%)",
  "linear-gradient(140deg, #a8761c 0%, #ecd083 100%)",
  "linear-gradient(140deg, #d93f52 0%, #ff9583 100%)",
];

/* ── Smoothing ──────────────────────────────────────────────────────────── */

/** Smooths the raw scroll reading only — the per-card Y and bubble-drift
 *  mappings off that smoothed value are still a plain two-point
 *  useTransform, i.e. linear with no easing curve of their own, per the
 *  brief. */
export const SPRING = {
  stiffness: 90,
  damping: 30,
  restDelta: 0.0005,
} as const;
