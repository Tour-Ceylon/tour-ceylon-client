import { clamp01, lerp, smooth } from "@/components/motion/pin";
import {
  EXPERIENCE_GALLERY_ICONS,
  EXPERIENCE_GALLERY_ITEMS,
} from "@/components/home/experienceGalleryData";

/**
 * THE EXPERIENCE GALLERY'S LAYOUT AND SCHEDULE.
 *
 * Every tuning constant for the section lives here, and so does the pure
 * function that turns them into placed items. Nothing in this file touches the
 * DOM, React, or framer-motion — which is the point: the whole layout can be
 * checked by sampling `layoutGallery` and `itemRectAt` in a script, with no
 * browser involved.
 *
 * WHY LANES. Giving every card its own x position and its own speed means two
 * cards can be in the same place at the same time — and they were: a gold card
 * sat on top of the red and orange ones and hid their captions. Overlap cannot
 * be fixed by nudging numbers, because any two items with different speeds will
 * eventually cross. So the geometry makes it impossible:
 *
 *   1. The viewport is divided into fixed vertical LANES with clear gutters.
 *      Every item belongs to exactly one lane and is centred in it, and its
 *      TILTED width is held inside the lane's corridor (lane + gutter). Items in
 *      different lanes therefore cannot overlap horizontally, ever.
 *   2. Speed is a property of the LANE, not of the item. Every item in a lane
 *      moves at the same rate, so their vertical separation is CONSTANT — two
 *      items in the same lane can never catch each other up.
 *
 * Those two facts together mean no pair can overlap at any scroll position, at
 * any viewport size. The verification script proves it rather than assuming it.
 *
 * THREE CUTS. Four wide lanes on a desktop, three on a tablet, two on a phone.
 * Five narrow lanes was the previous shape and it was the wrong trade: cards
 * came out 12-15vw (230-290px at 1920), which read as small and left the screen
 * sparse. Fewer, wider lanes is what buys card size.
 */

/* ═══════════════════════════════════════════════════════════════════════════
   TUNING CONSTANTS — the whole section's knobs, in one place
   ═══════════════════════════════════════════════════════════════════════════ */

/** Which set of lanes is in play. */
export type Cut = "desktop" | "tablet" | "mobile";

/* ── The stage ──────────────────────────────────────────────────────────── */

/**
 * How much scroll the scene gets. Taller = slower.
 *
 * NOTE, because it is a natural assumption and it is wrong: raising this does
 * NOT make more room for items. Every offset, duration and gap below is in
 * PROGRESS units and every size is in vh, so the packing is identical at 350vh
 * and at 400vh — the only thing that changes is how much wheel it takes. The
 * levers that actually create room are BASE_TRAVEL_DURATION and the lane item
 * counts.
 */
export const WRAPPER_VH_DESKTOP = 400;
export const WRAPPER_VH_TABLET = 320;
export const WRAPPER_VH_MOBILE = 260;

/**
 * Space after the stage releases, now occupied by the closing call to action
 * rather than left blank.
 *
 * The CTA sits in NORMAL FLOW below the pinned wrapper, not inside the stage.
 * That is deliberate and it is what makes "must not overlap any card"
 * structural rather than something to tune: the stage is a separate box that
 * has already been released by the time this is on screen, so no card can be
 * anywhere near it. It also means the button IS the gap — the section no longer
 * carries its own bottom padding — so there is nothing empty between the
 * gallery and the Safari section below.
 */
export const CTA_PAD_TOP_VH = 4;
export const CTA_PAD_BOTTOM_VH = 7;

/** Where the closing button goes. The same URL the old "More Experiences"
 *  button on the removed strip section used. */
export const CTA_HREF = "/browse?tab=Experiences";
export const CTA_LABEL = "Explore All Experiences";

/** The camera. Smaller = stronger perspective and more distortion on the raked
 *  plane. */
export const PERSPECTIVE_PX = 1200;

/**
 * THE ONE TILT, on the whole scene rather than per item, so the plane the items
 * travel on is raked away from the camera.
 *
 * KNOWN CONSEQUENCE: because the plane is raked, an item's apparent size grows
 * as it rises — about 0.89x at the bottom to 1.17x at the top at 9 degrees.
 * That is perspective rather than a zoom, and it is inherent to having a tilt.
 */
export const STAGE_TILT_DEG = 9;
export const STAGE_TILT_DEG_TABLET = 7;
export const STAGE_TILT_DEG_MOBILE = 5;

/* ── Travel ─────────────────────────────────────────────────────────────── */

/**
 * Where a journey starts and ends, in vh from the stage's CENTRE. +78 is 28vh
 * below the bottom edge; -98 is 48vh above the top edge. The short off-screen
 * run is what lets an item be already fading as it crosses the edge.
 *
 * SHORTENED from 85/-105. The off-screen run is dead time: it costs duration
 * without putting anything on screen, so trimming it raises how much of the
 * section each item is actually VISIBLE for — about a fifth more presence per
 * item, which is most of what makes the scene feel full.
 */
export const ITEM_START_VH = 78;
export const ITEM_END_VH = -98;

/**
 * How long a journey takes at speed 1.0, in units of scroll progress.
 *
 * The central trade-off: raising it keeps each item on screen longer (a fuller
 * screen) but lowers the latest offset an item can be given (`1 - duration`),
 * which crowds the schedule toward the start. 0.345 against the shortened
 * travel above lands the desktop cut on about six items at a time, with the
 * peak held to eight.
 */
export const BASE_TRAVEL_DURATION = 0.345;

/** The narrower cuts show fewer items, so each stays in flight longer or the
 *  screen empties out. */
export const TABLET_DURATION_SCALE = 1.3;
export const MOBILE_DURATION_SCALE = 1.75;

/** Fade in over the first slice of an item's own 0..1 journey, out over the
 *  last. */
export const CARD_FADE_IN = 0.11;
export const CARD_FADE_OUT = 0.11;
export const EMOJI_FADE_IN = 0.12;
export const EMOJI_FADE_OUT = 0.12;

/* ── Lanes ──────────────────────────────────────────────────────────────── */

/**
 * LANE WIDTHS, in vw. Four on desktop, three on tablet, two on a phone.
 *
 * Slightly unequal so the scene does not read as a grid. The lanes plus their
 * gutters are centred in the viewport, which leaves an outer margin — that
 * margin is why no card is ever cropped at an edge and captions stay readable.
 *
 * Desktop: 22 + 23 + 22 + 23 = 90, plus three 2vw gutters = 96vw, centred with
 * a 2vw margin either side.
 */
export const LANE_WIDTHS_VW = [22, 23, 22, 23];
export const LANE_WIDTHS_VW_TABLET = [30, 32, 30];
export const LANE_WIDTHS_VW_MOBILE = [44, 44];

/**
 * Clear space between adjacent lanes.
 *
 * It is also the slack the tilt borrows. A card is allowed to be as wide as its
 * lane, and rotating it widens its bounding box past the lane edge — so the
 * no-overlap condition is that the tilt overflow of two neighbours together
 * stays inside one gutter. See TILT_MARGIN.
 */
export const LANE_GUTTER_VW = 2;

/** PARALLAX, per lane. An item's duration is BASE / its lane's speed, so a
 *  0.85x lane takes about a fifth longer to cross than a 1.0x one. */
export const LANE_SPEEDS = [0.85, 1.2, 0.95, 1.3];
export const LANE_SPEEDS_TABLET = [0.9, 1.25, 1.0];
export const LANE_SPEEDS_MOBILE = [0.9, 1.2];

/**
 * Where each lane's FIRST item starts.
 *
 * SLIGHTLY NEGATIVE on purpose. An item needs a tenth of its journey just to
 * climb from its start position to the bottom edge of the screen, so a positive
 * offset means nothing is actually VISIBLE for the first tenth of the section.
 * Starting each lane's opener a shade before zero means it is already climbing
 * into view as the stage pins. Staggered between lanes so the opening is not
 * four items rising in a rank.
 *
 * The LAST item in a lane is placed at that lane's latest legal offset
 * (1 - duration) and the rest are spread evenly between — see `laneOffsets`.
 */
/* Each value is at least (entry threshold x that lane's duration) before zero,
   so all four openers are across the bottom edge by the first sampled frame
   rather than a tenth of the way in. A landscape card sits lower in its own box
   than a tall portrait does, so it needs the bigger head start. */
export const LANE_FIRST_OFFSET = [-0.03, -0.05, -0.065, -0.045];
export const LANE_FIRST_OFFSET_TABLET = [-0.05, -0.04, -0.06];
export const LANE_FIRST_OFFSET_MOBILE = [-0.07, -0.05];

/**
 * How much of its legal span each lane leaves UNUSED at the end.
 *
 * Without this every lane's last item lands on 1 - duration and every lane's
 * first lands near zero, so all four lanes arrive in step and the visible count
 * swings between four and ten instead of holding near six. Giving each lane a
 * different amount of trailing slack shifts its whole queue by a different
 * fraction of a step, which interleaves the arrivals.
 */
/**
 * How the slots are distributed across a lane's span: slot i lands at
 * (i / (n-1)) ** LANE_SLOT_EASE of the way along.
 *
 * 1.0 spaces them evenly. An exponent above 1 compresses the early slots and
 * stretches the late ones, which brings each lane's second item forward and
 * fills the opening.
 *
 * PER CUT, because the headroom is not the same. A lane's first gap shrinks as
 * this rises, and the gap has to stay above MIN_LANE_GAP_VH: the desktop lanes
 * have 25-30vh of slack to spend, but mobile's slow lane has a 0.70 duration
 * and only about 7vh, so 1.35 there put a card straight through a marker (82
 * overlapping samples, a -2.9vh gap). Desktop also stops short of 1.35 for a
 * different reason: it pushed the peak to ten items at once.
 */
export const LANE_SLOT_EASE = 1.2;
export const LANE_SLOT_EASE_TABLET = 1.1;
export const LANE_SLOT_EASE_MOBILE = 1.0;

export const LANE_LAST_SLACK = [0, 0.075, 0.035, 0.105];
export const LANE_LAST_SLACK_TABLET = [0, 0.05, 0.025];
export const LANE_LAST_SLACK_MOBILE = [0, 0.04];

/**
 * How much wider a tilted card is than its flat box.
 *
 * rotateZ is what does it: a w x h rectangle turned by 3 degrees spans
 * w*cos3 + h*sin3 across, which for a 4:5 portrait is about 1.065w. rotateY
 * narrows the projection rather than widening it, so this covers both. 1.07
 * carries a little margin over the arithmetic.
 *
 * THE INVARIANT: a card may be as wide as its lane, and the tilt overflow
 * (laneWidth * (TILT_MARGIN - 1), half on each side) is absorbed by the gutter.
 * Two neighbours each overflowing half a gutter still leave clear air between
 * them, which is what keeps the guarantee. At lane 23 and gutter 2 that is
 * 23 * 0.07 = 1.61vw of overflow against 2vw of gutter.
 *
 * The rotation was cut from 4 degrees to 3 to buy this room, in preference to
 * shrinking the cards.
 */
export const TILT_MARGIN = 1.07;

/** The minimum clear vertical gap between two items in the same lane, in vh.
 *  Held automatically: same-lane items share a speed, so this separation is
 *  constant for the whole journey. Reduced from 8 to pack the scene fuller. */
export const MIN_LANE_GAP_VH = 4;

/* ── Sizes ──────────────────────────────────────────────────────────────── */

/**
 * Card size classes, as a fraction of the LANE WIDTH.
 *
 * Three classes so the scene has variety, and all three much larger than the
 * previous pass: at a 23vw lane these are 17.9 / 20.7 / 22.3vw, against the
 * 12-15vw that looked too small. `large` stops a shade under the full lane so
 * the flat box is strictly inside it.
 */
export const CARD_SIZE_FRACTION = { small: 0.78, medium: 0.9, large: 0.97 };
export type CardSize = keyof typeof CARD_SIZE_FRACTION;

/** Hard ceilings, checked by the verification script. */
export const MAX_CARD_WIDTH_VW = 26;
export const MAX_CARD_HEIGHT_VH = 58;

/** Emoji marker diameters in px, before the per-cut reduction. */
export const EMOJI_SIZE_PX = { small: 72, medium: 104, large: 148 };
export type EmojiSize = keyof typeof EMOJI_SIZE_PX;
export const EMOJI_TABLET_SCALE = 0.8;
export const EMOJI_MOBILE_SCALE = 0.65;

/** How far past a viewport edge a marker may drift, as a fraction of its own
 *  size. Cards get zero tolerance; markers are decorative. */
export const EMOJI_EDGE_TOLERANCE = 0.15;

/* ── Background text ────────────────────────────────────────────────────── */

/**
 * The watermark's SETTLED opacity.
 *
 * This is the value the scroll-linked fade ramps UP TO. An earlier pass ramped
 * to 1.0 and never applied this constant to the scene at all, so once the fade
 * finished the word was solid white and fought the cards.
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
 *  shares a transform with the travel. */
export const EMOJI_WOBBLE_DEG = 8;
export const EMOJI_WOBBLE_SCALE = 0.04;
export const EMOJI_WOBBLE_SECONDS = 6;

/** Static glow under each marker. Set once, never animated. */
export const EMOJI_GLOW =
  "drop-shadow(0 0 18px rgba(255, 255, 255, 0.28)) drop-shadow(0 6px 22px rgba(201, 169, 97, 0.45))";

/* ── Card rotation ──────────────────────────────────────────────────────── */

/** Per-item rotation. No rotateX anywhere: the scene's single tilt supplies all
 *  the rake, and adding more per card made flat slanted slabs. rotateZ was cut
 *  from 4 to 3 degrees to make room for wider cards — see TILT_MARGIN. */
export const CARD_ROTATE_Y_DEG = 10;
export const CARD_ROTATE_Z_DEG = 3;
export const TABLET_ROTATION_SCALE = 0.75;
export const MOBILE_ROTATION_SCALE = 0.5;

/* ── Smoothing ──────────────────────────────────────────────────────────── */

export const SPRING = {
  stiffness: 90,
  damping: 30,
  restDelta: 0.0005,
} as const;

/** Cut boundaries. */
export const TABLET_BREAKPOINT = 768;
export const DESKTOP_BREAKPOINT = 1024;

/** Bright gradients for cards whose photograph has not arrived yet. */
export const PLACEHOLDER_GRADIENTS = [
  "linear-gradient(140deg, #0e8f84 0%, #19c9b4 100%)",
  "linear-gradient(140deg, #d9472a 0%, #f6a65c 100%)",
  "linear-gradient(140deg, #3f7d32 0%, #93cf47 100%)",
  "linear-gradient(140deg, #a8761c 0%, #ecd083 100%)",
  "linear-gradient(140deg, #d93f52 0%, #ff9583 100%)",
];

/* ═══════════════════════════════════════════════════════════════════════════
   END OF TUNING CONSTANTS
   ═══════════════════════════════════════════════════════════════════════════ */

/** Everything that differs between the three cuts, resolved once. */
export function cutConfig(cut: Cut) {
  if (cut === "desktop") {
    return {
      widths: LANE_WIDTHS_VW,
      speeds: LANE_SPEEDS,
      firstOffsets: LANE_FIRST_OFFSET,
      lastSlack: LANE_LAST_SLACK,
      slotEase: LANE_SLOT_EASE,
      durationScale: 1,
      rotationScale: 1,
      emojiScale: 1,
      tiltDeg: STAGE_TILT_DEG,
      wrapperVh: WRAPPER_VH_DESKTOP,
      textVw: BG_TEXT_VW,
    };
  }
  if (cut === "tablet") {
    return {
      widths: LANE_WIDTHS_VW_TABLET,
      speeds: LANE_SPEEDS_TABLET,
      firstOffsets: LANE_FIRST_OFFSET_TABLET,
      lastSlack: LANE_LAST_SLACK_TABLET,
      slotEase: LANE_SLOT_EASE_TABLET,
      durationScale: TABLET_DURATION_SCALE,
      rotationScale: TABLET_ROTATION_SCALE,
      emojiScale: EMOJI_TABLET_SCALE,
      tiltDeg: STAGE_TILT_DEG_TABLET,
      wrapperVh: WRAPPER_VH_TABLET,
      textVw: BG_TEXT_VW,
    };
  }
  return {
    widths: LANE_WIDTHS_VW_MOBILE,
    speeds: LANE_SPEEDS_MOBILE,
    firstOffsets: LANE_FIRST_OFFSET_MOBILE,
    lastSlack: LANE_LAST_SLACK_MOBILE,
    slotEase: LANE_SLOT_EASE_MOBILE,
    durationScale: MOBILE_DURATION_SCALE,
    rotationScale: MOBILE_ROTATION_SCALE,
    emojiScale: EMOJI_MOBILE_SCALE,
    tiltDeg: STAGE_TILT_DEG_MOBILE,
    wrapperVh: WRAPPER_VH_MOBILE,
    textVw: BG_TEXT_VW_MOBILE,
  };
}

export interface Viewport {
  vw: number;
  vh: number;
}

export interface PlacedItem {
  key: string;
  kind: "card" | "emoji";
  /** Index into EXPERIENCE_GALLERY_ITEMS or EXPERIENCE_GALLERY_ICONS. */
  dataIndex: number;
  lane: number;
  /** Position in the lane's queue, so the integrity of the hand-assigned data
   *  (0..n-1, no gaps, no repeats) can be checked. */
  slot: number;
  /** Lane centre, as a percentage of the stage's width. */
  xPct: number;
  /** Painted width, in vw. Markers are square and sized in px instead. */
  widthVw: number;
  /** Painted height, in vw — so the ratio is viewport-independent. */
  heightVw: number;
  /** Markers only. */
  sizePx: number;
  rotateYDeg: number;
  rotateZDeg: number;
  speed: number;
  duration: number;
  offset: number;
  fadeIn: number;
  fadeOut: number;
}

/** Lane geometry: the centre of each lane, as a percentage of stage width. The
 *  lane block is centred, so the leftover becomes an equal outer margin. */
export function laneCentres(widths: number[], gutter: number): number[] {
  const block =
    widths.reduce((sum, w) => sum + w, 0) + gutter * (widths.length - 1);
  let cursor = (100 - block) / 2;
  return widths.map((w) => {
    const centre = cursor + w / 2;
    cursor += w + gutter;
    return centre;
  });
}

/**
 * Where each item in a lane starts.
 *
 * The first sits at the lane's own first offset and the last at the latest
 * offset that still lets it finish by progress 1.0; the rest are spread evenly
 * between. So a lane automatically fills its whole legal span, however many
 * items it holds — which keeps items arriving right up to the end of the
 * section rather than bunching at the start.
 */
export function laneOffsets(
  count: number,
  firstOffset: number,
  duration: number,
  lastSlack = 0,
  slotEase = 1
): number[] {
  const last = 1 - duration - lastSlack;
  if (count <= 1) return [firstOffset];
  const span = last - firstOffset;
  return Array.from(
    { length: count },
    (_, i) => firstOffset + span * (i / (count - 1)) ** slotEase
  );
}

/**
 * THE LAYOUT. Pure: data in, placed items out, no DOM and no viewport needed —
 * every size is in vw or px and every time is in progress units.
 */
export function layoutGallery(cut: Cut): PlacedItem[] {
  const cfg = cutConfig(cut);
  const centres = laneCentres(cfg.widths, LANE_GUTTER_VW);

  type Pending = {
    key: string;
    kind: "card" | "emoji";
    dataIndex: number;
    lane: number;
    slot: number;
    widthVw: number;
    heightVw: number;
    sizePx: number;
    fadeIn: number;
    fadeOut: number;
  };

  const pending: Pending[] = [];

  EXPERIENCE_GALLERY_ITEMS.forEach((item, dataIndex) => {
    const place = item.layout[cut];
    if (!place) return;
    const widthVw =
      cfg.widths[place.lane] * CARD_SIZE_FRACTION[item.layout.size];
    pending.push({
      key: item.id,
      kind: "card",
      dataIndex,
      lane: place.lane,
      slot: place.slot,
      widthVw,
      heightVw: widthVw * (item.layout.portrait ? 1.25 : 2 / 3),
      sizePx: 0,
      fadeIn: CARD_FADE_IN,
      fadeOut: CARD_FADE_OUT,
    });
  });

  EXPERIENCE_GALLERY_ICONS.forEach((icon, dataIndex) => {
    const place = icon.layout[cut];
    if (!place) return;
    pending.push({
      key: icon.id,
      kind: "emoji",
      dataIndex,
      lane: place.lane,
      slot: place.slot,
      /* Markers are sized in px, so their vw width depends on the viewport and
         is resolved by itemRectAt. */
      widthVw: 0,
      heightVw: 0,
      sizePx: Math.round(EMOJI_SIZE_PX[icon.layout.size] * cfg.emojiScale),
      fadeIn: EMOJI_FADE_IN,
      fadeOut: EMOJI_FADE_OUT,
    });
  });

  /* One offset table per lane, sized to however many items landed in it. */
  const offsetsByLane = cfg.widths.map((_, lane) => {
    const duration =
      (BASE_TRAVEL_DURATION / cfg.speeds[lane]) * cfg.durationScale;
    const count = pending.filter((p) => p.lane === lane).length;
    return laneOffsets(
      count,
      cfg.firstOffsets[lane],
      duration,
      cfg.lastSlack[lane],
      cfg.slotEase
    );
  });

  return pending.map((p) => {
    const duration =
      (BASE_TRAVEL_DURATION / cfg.speeds[p.lane]) * cfg.durationScale;
    /* Alternate the lean by slot, so neighbours in a lane do not tip the same
       way. */
    const lean = p.slot % 2 === 0 ? 1 : -1;
    return {
      key: p.key,
      kind: p.kind,
      dataIndex: p.dataIndex,
      lane: p.lane,
      slot: p.slot,
      xPct: centres[p.lane],
      widthVw: p.widthVw,
      heightVw: p.heightVw,
      sizePx: p.sizePx,
      rotateYDeg:
        p.kind === "card" ? CARD_ROTATE_Y_DEG * lean * cfg.rotationScale : 0,
      rotateZDeg:
        p.kind === "card" ? CARD_ROTATE_Z_DEG * lean * cfg.rotationScale : 0,
      speed: cfg.speeds[p.lane],
      duration,
      offset: offsetsByLane[p.lane][p.slot],
      fadeIn: p.fadeIn,
      fadeOut: p.fadeOut,
    };
  });
}

/** An item's own 0..1 journey at section progress `p`. */
export function journeyOf(p: number, offset: number, duration: number) {
  return clamp01((p - offset) / duration);
}

/** 0 before it starts and after it ends; eased up over the first slice and down
 *  over the last. */
export function fadeOf(t: number, fadeIn: number, fadeOut: number) {
  if (t <= 0 || t >= 1) return 0;
  if (t < fadeIn) return smooth(t / fadeIn);
  if (t > 1 - fadeOut) return smooth((1 - t) / fadeOut);
  return 1;
}

/** An item's vertical position in vh from the stage's centre, at progress p. */
export function itemYVh(item: PlacedItem, p: number) {
  return lerp(
    ITEM_START_VH,
    ITEM_END_VH,
    journeyOf(p, item.offset, item.duration)
  );
}

export interface ItemRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  opacity: number;
  /** On screen AND not transparent. */
  visible: boolean;
  /** Tilted width/height in px — what is actually painted. */
  width: number;
  height: number;
  /** Untilted width in px, for the "wider than its lane" check. */
  flatWidth: number;
}

/**
 * An item's painted bounding box in px at a given progress and viewport.
 *
 * Includes TILT_MARGIN on both axes, so this is the box the no-overlap check
 * runs against directly. Pure — no DOM.
 */
export function itemRectAt(
  item: PlacedItem,
  p: number,
  vp: Viewport
): ItemRect {
  const flatWidth =
    item.kind === "emoji" ? item.sizePx : (item.widthVw / 100) * vp.vw;
  const flatHeight =
    item.kind === "emoji" ? item.sizePx : (item.heightVw / 100) * vp.vw;

  /* Markers are not rotated, so they take no tilt margin. */
  const margin = item.kind === "card" ? TILT_MARGIN : 1;
  const width = flatWidth * margin;
  const height = flatHeight * margin;

  const cx = (item.xPct / 100) * vp.vw;
  const cy = vp.vh / 2 + (itemYVh(item, p) / 100) * vp.vh;
  const opacity = fadeOf(
    journeyOf(p, item.offset, item.duration),
    item.fadeIn,
    item.fadeOut
  );

  const x0 = cx - width / 2;
  const y0 = cy - height / 2;

  return {
    x0,
    y0,
    x1: x0 + width,
    y1: y0 + height,
    width,
    height,
    flatWidth,
    opacity,
    visible: opacity > 0.05 && y0 + height > 0 && y0 < vp.vh,
  };
}

/** The lane's own width in px. */
export function laneWidthPx(lane: number, cut: Cut, vp: Viewport) {
  return (cutConfig(cut).widths[lane] / 100) * vp.vw;
}

/** The lane's exclusive CORRIDOR in px: its width plus one gutter. A tilted
 *  card must stay inside this, which is the condition that makes two
 *  neighbouring lanes unable to collide. */
export function laneCorridorPx(lane: number, cut: Cut, vp: Viewport) {
  return (
    ((cutConfig(cut).widths[lane] + LANE_GUTTER_VW) / 100) * vp.vw
  );
}
