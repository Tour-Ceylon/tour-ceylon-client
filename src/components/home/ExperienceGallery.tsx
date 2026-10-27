"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  motion,
  useMotionTemplate,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { clamp01, lerp, smooth } from "@/components/motion/pin";
import { useIsAtLeast } from "@/components/motion/useIsAtLeast";
import {
  EXPERIENCE_GALLERY_ICONS,
  EXPERIENCE_GALLERY_ITEMS,
  type ExperienceGalleryIcon,
  type ExperienceGalleryItem,
} from "@/components/home/experienceGalleryData";

/* ═══════════════════════════════════════════════════════════════════════════
   TUNING CONSTANTS

   Every number you would want to turn is in this block. Nothing below it
   contains a tunable value.
   ═══════════════════════════════════════════════════════════════════════════ */

/* ── The stage ──────────────────────────────────────────────────────────── */

/** How much scroll the whole scene gets. Taller = slower; the sticky stage
 *  inside is always exactly one viewport. */
const WRAPPER_VH_DESKTOP = 350;
const WRAPPER_VH_MOBILE = 260;

/** Breathing room after the stage releases. Small on purpose: every card has
 *  left the screen by then, so anything more is a visible empty gap before the
 *  next section's heading. The section below is the same navy, so this reads as
 *  spacing rather than as a band. */
const SECTION_BOTTOM_PAD_VH = 8;

/** The camera. Smaller = stronger perspective and more distortion on the
 *  raked plane. */
const PERSPECTIVE_PX = 1200;

/**
 * THE ONE TILT, on the whole scene rather than per card.
 *
 * This is what makes the cards read as drifting through a space instead of
 * sliding up a flat pane: the plane they travel on is raked away from the
 * camera, so a card low on the screen is also further away and a card high on
 * it is nearer.
 *
 * KNOWN CONSEQUENCE, and the reason this is a knob: because the plane is raked,
 * a card's apparent size grows as it rises — roughly 0.87x at the bottom to
 * 1.20x at the top at 9 degrees. That is perspective rather than a zoom, and it
 * is inherent to having a tilt at all. Lower the angle to flatten it out.
 */
const STAGE_TILT_DEG = 9;
const STAGE_TILT_DEG_MOBILE = 5;

/* ── Card travel: bottom to top ─────────────────────────────────────────── */

/**
 * Where a card's journey starts and ends, in vh measured from the STAGE'S
 * CENTRE. So +85 is 85vh below the middle of the screen — 35vh below the bottom
 * edge — and -105 is 55vh above the top edge.
 *
 * Only a short run of each journey is off-screen — just enough that a card is
 * already fading in as it crosses the bottom edge, so nothing is seen to appear
 * out of nothing. This was +110/-130, which spent 38% of every journey out of
 * sight: cards burned their whole fade window where nobody could see it, and so
 * few were on screen at once that the scene read as sparse. Lengthen these if
 * you want cards fully solid before they enter; shorten them for a fuller
 * screen.
 */
const CARD_START_VH = 85;
const CARD_END_VH = -105;

/**
 * PARALLAX. A layer's speed multiplies how fast it crosses, so its duration is
 * BASE_TRAVEL_DURATION / speed — a far card at 0.75x takes a third again as
 * long to make the same trip, which is what reads as distance.
 *
 * `scale` is a small depth scale on top of the tilt's own foreshortening and
 * `widthVw` is the painted width, so a far card stays visibly smaller than a
 * near one without anything zooming.
 */
const LAYER_SPEED = { far: 0.75, mid: 1.0, near: 1.3 } as const;
const LAYER_SCALE = { far: 0.85, mid: 1.0, near: 1.15 } as const;
const LAYER_WIDTH_VW = { far: 18, mid: 22, near: 26 } as const;

type DepthLayer = keyof typeof LAYER_SPEED;

/**
 * How long a MID card's whole journey takes, in units of scroll progress.
 *
 * This is the central trade-off in the whole scene, so it is worth stating:
 * raising it keeps each card on screen longer (a fuller screen) but lowers the
 * latest offset a card can be given (`1 - duration`), which crowds every wave
 * toward the start. Lowering it frees the offsets to spread across the section
 * but thins the screen out. 0.46 is where the two balance at twelve cards.
 */
const BASE_TRAVEL_DURATION = 0.46;

/** Fade in over the first slice of a card's travel and out over the last,
 *  both in units of its own 0..1 journey. */
const CARD_FADE_IN = 0.11;
const CARD_FADE_OUT = 0.11;

/* ── Waves ──────────────────────────────────────────────────────────────── */

/**
 * The cards arrive in waves rather than evenly, so the scene has a pulse.
 *
 * Four waves of three on desktop, three of two on mobile. Within a wave the
 * members are offset slightly so they do not move in lockstep.
 *
 * INVARIANT: for every card, offset + its layer's duration <= 1.0, so nothing
 * is still on screen when the stage releases. Because each layer has its own
 * duration, each has its own latest legal offset — roughly 0.39 for far, 0.54
 * for mid, 0.65 for near. THAT IS WHY THE LAYER ORDER IN THE CARD TABLE IS NOT
 * UNIFORM: the slow far cards can only ride the first two waves, and the last
 * wave has to be near cards. An earlier pass used four of each layer and a
 * small stagger, which satisfied the invariant by crowding all twelve into the
 * first third of the section — ten cards on screen at once in the middle and an
 * empty screen either side of it.
 */
const FIRST_WAVE_START = 0.04;
const WAVE_STAGGER = 0.18;
const WAVE_STAGGER_MOBILE = 0.2;
const INTRA_WAVE_STAGGER = 0.02;
const CARDS_PER_WAVE = 3;
const CARDS_PER_WAVE_MOBILE = 2;

/**
 * Mobile shows half the cards, so each one has to stay in flight longer or the
 * screen empties out. Raises every duration, which tightens the invariant above
 * — hence the gentler WAVE_STAGGER_MOBILE.
 */
const MOBILE_DURATION_SCALE = 1.5;

/* ── Background text ────────────────────────────────────────────────────── */

/** "EXPERIENCE" is the longer of the two lines at roughly 5.7em wide, so at
 *  12vw it occupies about 68% of the viewport at ANY width — the ratio is
 *  scale-free, which is why one value is safe everywhere. */
const BG_TEXT_VW = 12;
const BG_TEXT_VW_MOBILE = 13;
/** White over navy. High enough to read clearly, low enough that the
 *  photographs stay the subject. */
const BG_TEXT_OPACITY = 0.11;

/** The text's scroll-linked arrival, in units of section progress. */
const EYEBROW_FADE_IN_END = 0.06;
const TEXT_FADE_IN_END = 0.11;
const TEXT_FADE_OUT_START = 0.92;
const TEXT_RISE_PX = 24;
const TEXT_SCALE_FROM = 0.96;

/* ── Background glow ────────────────────────────────────────────────────── */

/** A static CSS wash behind the stage, never animated. Two radial tints give
 *  the flat navy somewhere to recede to. */
const GLOW_GOLD_OPACITY = 0.12;
const GLOW_TEAL_OPACITY = 0.1;
const STAGE_GLOW = [
  `radial-gradient(58% 44% at 50% 42%, rgba(201, 169, 97, ${GLOW_GOLD_OPACITY}) 0%, rgba(201, 169, 97, 0) 70%)`,
  `radial-gradient(72% 56% at 50% 64%, rgba(44, 158, 158, ${GLOW_TEAL_OPACITY}) 0%, rgba(44, 158, 158, 0) 74%)`,
].join(", ");

/* ── Markers ────────────────────────────────────────────────────────────── */

/** Markers ride the same bottom-to-top system, faster than any card, so they
 *  flick past between the waves. */
const ICON_SPEED = 1.5;
const ICON_FIRST_OFFSET = 0.02;
const ICON_STAGGER = 0.07;
const ICON_STAGGER_MOBILE = 0.13;
const ICON_FADE_IN = 0.12;
const ICON_FADE_OUT = 0.12;

/** The slow idle wobble. A time loop rather than a scroll reading, so it lives
 *  on a NESTED element and never shares a transform with the travel. */
const ICON_WOBBLE_DEG = 8;
const ICON_WOBBLE_SCALE = 0.04;
const ICON_WOBBLE_SECONDS = 6;

/** Static glow under each marker. Set once, never animated. */
const ICON_GLOW =
  "drop-shadow(0 0 18px rgba(255, 255, 255, 0.28)) drop-shadow(0 6px 22px rgba(201, 169, 97, 0.45))";

/* ── Smoothing ──────────────────────────────────────────────────────────── */

/** The same figures the Safari section's pins were tuned around. Stiff enough
 *  to stay attached to the wheel; restDelta stops it settling forever on a
 *  sub-pixel. */
const SPRING = { stiffness: 90, damping: 30, restDelta: 0.0005 } as const;

/** Below this the mobile cut is used. Mirrors the other homepage sections. */
const MOBILE_BREAKPOINT = 768;

/**
 * THE CARD TABLE — one row per photograph, in the same order as
 * experienceGalleryData.ts.
 *
 * Hand-picked, never random: a random layout cannot be server-rendered without
 * a hydration mismatch, and a layout you cannot read is a layout you cannot
 * tune.
 *
 *   x         the lane it rises in, in per cent of the stage width. The card is
 *             centred on it, so 4 and 96 are deliberately half off the edge —
 *             that is what makes the scene read edge-to-edge rather than as a
 *             tidy column of cards.
 *   layer     which LAYER_* entry it rides
 *   portrait  4:5 when true, 3:2 when false
 *   ry, rz    per-card rotation in degrees. NO rotateX anywhere: the scene's
 *             one tilt supplies all the rake there is, and adding more per card
 *             is what turned the first version into flat slanted slabs.
 *   mobile    kept in the six-card mobile cut
 *
 * Wave membership is NOT a column: it comes from the row's position in the
 * active list, so dropping a card from the mobile cut re-waves the rest
 * automatically. The LAYER COLUMN therefore carries the schedule — read down it
 * and you get the waves, which is why it runs far/mid-heavy early and entirely
 * near late. See the invariant above for why it has to.
 */
type CardPlacement = {
  x: number;
  layer: DepthLayer;
  portrait: boolean;
  ry: number;
  rz: number;
  mobile: boolean;
};

const CARD_LAYOUT: CardPlacement[] = [
  /* wave 0 — opens with a near card so something is on screen almost at once */
  { x: 18, layer: "near", portrait: true,  ry: -11, rz: -3, mobile: true },
  { x: 62, layer: "far",  portrait: false, ry:  10, rz:  4, mobile: false },
  { x: 90, layer: "mid",  portrait: true,  ry:  -9, rz:  3, mobile: true },
  /* wave 1 */
  { x:  6, layer: "far",  portrait: false, ry:  12, rz: -4, mobile: false },
  { x: 44, layer: "mid",  portrait: true,  ry: -10, rz:  3, mobile: true },
  { x: 78, layer: "near", portrait: false, ry:   9, rz: -3, mobile: true },
  /* wave 2 */
  { x: 28, layer: "mid",  portrait: false, ry:  11, rz:  4, mobile: false },
  { x: 96, layer: "mid",  portrait: true,  ry: -12, rz: -3, mobile: false },
  { x: 54, layer: "near", portrait: true,  ry:   8, rz:  3, mobile: false },
  /* wave 3 — near only; nothing slower can start this late and still clear */
  { x: 14, layer: "near", portrait: false, ry: -10, rz: -4, mobile: true },
  { x: 72, layer: "near", portrait: true,  ry:  11, rz:  3, mobile: false },
  { x: 40, layer: "near", portrait: false, ry:  -9, rz: -3, mobile: true },
];

/**
 * THE MARKER TABLE — ten rows, in the same order as EXPERIENCE_GALLERY_ICONS.
 *
 * `size` is the diameter in px before the mobile reduction. Offsets are not a
 * column here either: they come from the row's index in the active list times
 * ICON_STAGGER, so the markers thread evenly between the card waves.
 */
type IconPlacement = { x: number; size: number; mobile: boolean };

const ICON_LAYOUT: IconPlacement[] = [
  { x: 30, size: 104, mobile: true },
  { x: 68, size: 78, mobile: false },
  { x: 16, size: 92, mobile: true },
  { x: 90, size: 86, mobile: false },
  { x: 44, size: 118, mobile: true },
  { x: 76, size: 74, mobile: false },
  { x: 6, size: 96, mobile: true },
  { x: 56, size: 82, mobile: false },
  { x: 94, size: 110, mobile: true },
  { x: 36, size: 72, mobile: false },
];

/**
 * Bright gradients for the cards whose photograph has not arrived yet.
 *
 * Deliberately loud — teal, sunset, tea green, gold, coral. The first version
 * used navy panels on a navy ground, which made the cards invisible and the
 * motion impossible to judge. These are placeholders you can actually read the
 * choreography through.
 */
const PLACEHOLDER_GRADIENTS = [
  "linear-gradient(140deg, #0e8f84 0%, #19c9b4 100%)",
  "linear-gradient(140deg, #d9472a 0%, #f6a65c 100%)",
  "linear-gradient(140deg, #3f7d32 0%, #93cf47 100%)",
  "linear-gradient(140deg, #a8761c 0%, #ecd083 100%)",
  "linear-gradient(140deg, #d93f52 0%, #ff9583 100%)",
];

/* ═══════════════════════════════════════════════════════════════════════════
   END OF TUNING CONSTANTS
   ═══════════════════════════════════════════════════════════════════════════ */

/** A traveller's own 0..1 journey from the section's 0..1 progress. */
function journeyOf(progress: number, offset: number, duration: number) {
  return clamp01((progress - offset) / duration);
}

/** 0 before it starts and after it ends; eased up over the first slice and down
 *  over the last. */
function fadeOf(t: number, fadeIn: number, fadeOut: number) {
  if (t <= 0 || t >= 1) return 0;
  if (t < fadeIn) return smooth(t / fadeIn);
  if (t > 1 - fadeOut) return smooth((1 - t) / fadeOut);
  return 1;
}

/** Wave arithmetic: where traveller `index` in the active list begins. */
function waveOffsetOf(index: number, perWave: number, waveStagger: number) {
  const wave = Math.floor(index / perWave);
  const withinWave = index % perWave;
  return FIRST_WAVE_START + wave * waveStagger + withinWave * INTRA_WAVE_STAGGER;
}

/* ── Card media ────────────────────────────────────────────────────────────
   The photographs are placeholders that do not exist yet, so the fallback is
   the DEFAULT state rather than an edge case. The error flag is React state,
   which is fine: it flips at most once per card, on a load error, and nothing
   here runs per scroll frame. */
function CardMedia({
  item,
  index,
  sizes,
}: {
  item: ExperienceGalleryItem;
  index: number;
  sizes: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className="absolute inset-0"
        style={{
          background:
            PLACEHOLDER_GRADIENTS[index % PLACEHOLDER_GRADIENTS.length],
        }}
        role="img"
        aria-label={item.alt}
      />
    );
  }

  return (
    <Image
      src={item.src}
      alt={item.alt}
      fill
      sizes={sizes}
      quality={75}
      loading="lazy"
      onError={() => setFailed(true)}
      className="object-cover"
    />
  );
}

/* ── One rising card ─────────────────────────────────────────────────────── */
function GalleryCard({
  item,
  index,
  place,
  offset,
  progress,
  mobile,
}: {
  item: ExperienceGalleryItem;
  index: number;
  place: CardPlacement;
  offset: number;
  progress: MotionValue<number>;
  mobile: boolean;
}) {
  const duration =
    (BASE_TRAVEL_DURATION / LAYER_SPEED[place.layer]) *
    (mobile ? MOBILE_DURATION_SCALE : 1);

  /* Two motion values and nothing else, both from the one spring-smoothed
     progress. A scroll frame writes transform and opacity and touches no layout
     property, no filter and no shadow. */
  const y = useTransform(progress, (p) =>
    lerp(CARD_START_VH, CARD_END_VH, journeyOf(p, offset, duration))
  );
  const opacity = useTransform(progress, (p) =>
    fadeOf(journeyOf(p, offset, duration), CARD_FADE_IN, CARD_FADE_OUT)
  );

  /* Rotation and the depth scale are constants, so they are baked into the
     template as text and only `y` arrives live. */
  const ry = mobile ? place.ry / 2 : place.ry;
  const rz = mobile ? place.rz / 2 : place.rz;
  const fixed = `scale(${LAYER_SCALE[place.layer]}) rotateY(${ry}deg) rotateZ(${rz}deg)`;
  const transform = useMotionTemplate`translate(-50%, -50%) translateY(${y}vh) ${fixed}`;

  const width = mobile
    ? LAYER_WIDTH_VW[place.layer] * 2
    : LAYER_WIDTH_VW[place.layer];

  return (
    <motion.figure
      className="absolute top-1/2 m-0 will-change-transform"
      style={{
        left: `${place.x}%`,
        width: `${width}vw`,
        transform,
        opacity,
      }}
    >
      {/* The aspect ratio is on the box, so the card reserves its space before
          the photograph arrives and nothing shifts when it does. The faint
          outer glow is what lifts it off the navy; it is a static shadow and is
          never animated. */}
      <div
        className="relative overflow-hidden rounded-[18px] border border-white/15"
        style={{
          aspectRatio: place.portrait ? "4 / 5" : "3 / 2",
          boxShadow:
            "0 26px 60px -18px rgba(0, 0, 0, 0.8), 0 0 36px -10px rgba(255, 255, 255, 0.16)",
        }}
      >
        <CardMedia item={item} index={index} sizes={`${Math.round(width)}vw`} />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent pt-12">
          <figcaption className="px-3.5 pb-3 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-white sm:text-xs">
            {item.label}
          </figcaption>
        </div>
      </div>
    </motion.figure>
  );
}

/* ── Marker media: PNG, falling back to the emoji on a glossy disc ───────── */
function IconMedia({
  icon,
  size,
}: {
  icon: ExperienceGalleryIcon;
  size: number;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className="flex items-center justify-center rounded-full border border-white/20 backdrop-blur-sm"
        style={{
          width: size,
          height: size,
          /* The gloss: a fixed highlight off the top-left. */
          backgroundImage:
            "radial-gradient(70% 70% at 30% 25%, rgba(255,255,255,0.32) 0%, rgba(255,255,255,0.06) 60%, rgba(255,255,255,0.02) 100%)",
        }}
      >
        <span aria-hidden="true" style={{ fontSize: size * 0.56, lineHeight: 1 }}>
          {icon.emoji}
        </span>
      </div>
    );
  }

  return (
    /* A plain img rather than next/image: these are ten small transparent PNGs
       that do not exist yet, so every one would otherwise be a failed trip
       through the image optimiser, and none of them is content. */
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={icon.src}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      style={{ width: size, height: size }}
    />
  );
}

/* ── One rising marker ───────────────────────────────────────────────────── */
function GalleryIcon({
  icon,
  place,
  offset,
  progress,
  mobile,
}: {
  icon: ExperienceGalleryIcon;
  place: IconPlacement;
  offset: number;
  progress: MotionValue<number>;
  mobile: boolean;
}) {
  const duration =
    (BASE_TRAVEL_DURATION / ICON_SPEED) * (mobile ? MOBILE_DURATION_SCALE : 1);

  const y = useTransform(progress, (p) =>
    lerp(CARD_START_VH, CARD_END_VH, journeyOf(p, offset, duration))
  );
  const opacity = useTransform(progress, (p) =>
    fadeOf(journeyOf(p, offset, duration), ICON_FADE_IN, ICON_FADE_OUT)
  );
  const transform = useMotionTemplate`translate(-50%, -50%) translateY(${y}vh)`;

  const size = mobile ? Math.round(place.size * 0.68) : place.size;

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 will-change-transform"
      style={{ left: `${place.x}%`, transform, opacity }}
    >
      {/* The wobble is a NESTED element on purpose: it is a time loop, not a
          scroll reading, and two animations cannot share one transform — so the
          travel owns the outer element's transform and the idle owns this
          one's. */}
      <motion.div
        animate={{
          rotate: [-ICON_WOBBLE_DEG, ICON_WOBBLE_DEG, -ICON_WOBBLE_DEG],
          scale: [1, 1 + ICON_WOBBLE_SCALE, 1],
        }}
        transition={{
          duration: ICON_WOBBLE_SECONDS,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        style={{ filter: ICON_GLOW }}
      >
        <IconMedia icon={icon} size={size} />
      </motion.div>
    </motion.div>
  );
}

/* ── The pinned scene ────────────────────────────────────────────────────── */
function GalleryScene({ mobile }: { mobile: boolean }) {
  const wrapperRef = useRef<HTMLDivElement>(null);

  /* 0 as the wrapper's top meets the viewport's top — the frame the stage pins
     on — and 1 as its bottom meets the viewport's bottom, the frame it is
     released. For a wrapper N viewports tall holding a one-viewport stage that
     is exactly the pinned window, so no arithmetic is needed to find it. */
  const { scrollYProgress } = useScroll({
    target: wrapperRef,
    offset: ["start start", "end end"],
  });
  const progress = useSpring(scrollYProgress, SPRING);

  /* The text's arrival: up, in and barely larger over the first tenth, then
     held, then let go right at the end. Transform and opacity only. */
  const textOpacity = useTransform(
    progress,
    [0, TEXT_FADE_IN_END, TEXT_FADE_OUT_START, 1],
    [0, 1, 1, 0]
  );
  const textY = useTransform(progress, [0, TEXT_FADE_IN_END], [TEXT_RISE_PX, 0]);
  const textScale = useTransform(
    progress,
    [0, TEXT_FADE_IN_END],
    [TEXT_SCALE_FROM, 1]
  );
  const textTransform = useMotionTemplate`translate3d(0, ${textY}px, 0) scale(${textScale})`;
  /* The eyebrow lands just ahead of the word, so the block assembles rather
     than arriving all at once. */
  const eyebrowOpacity = useTransform(
    progress,
    [0, EYEBROW_FADE_IN_END, TEXT_FADE_OUT_START, 1],
    [0, 1, 1, 0]
  );

  const perWave = mobile ? CARDS_PER_WAVE_MOBILE : CARDS_PER_WAVE;
  const waveStagger = mobile ? WAVE_STAGGER_MOBILE : WAVE_STAGGER;
  const iconStagger = mobile ? ICON_STAGGER_MOBILE : ICON_STAGGER;

  const cards = EXPERIENCE_GALLERY_ITEMS.map((item, index) => ({
    item,
    index,
    place: CARD_LAYOUT[index],
  }))
    .filter(({ place }) => !mobile || place.mobile)
    .map((entry, activeIndex) => ({
      ...entry,
      offset: waveOffsetOf(activeIndex, perWave, waveStagger),
    }));

  const icons = EXPERIENCE_GALLERY_ICONS.map((icon, index) => ({
    icon,
    place: ICON_LAYOUT[index],
  }))
    .filter(({ place }) => !mobile || place.mobile)
    .map((entry, activeIndex) => ({
      ...entry,
      offset: ICON_FIRST_OFFSET + activeIndex * iconStagger,
    }));

  return (
    <div
      ref={wrapperRef}
      style={{ height: `${mobile ? WRAPPER_VH_MOBILE : WRAPPER_VH_DESKTOP}vh` }}
    >
      {/* isolate keeps every layer below in its own stacking context, so a card
          rising on the near plane can never paint over the site header — which
          is z-50 in an ancestor and must stay reachable. */}
      <div className="sticky top-0 isolate h-screen overflow-hidden">
        {/* Static wash. Gives the flat navy somewhere to recede to, and is never
            animated. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: STAGE_GLOW }}
        />

        {/* Background text, behind the cards. aria-hidden: it is architecture,
            and the section's own aria-label already names the region. */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
          style={{ transform: textTransform }}
        >
          <motion.p
            className="mb-[2vh] text-[0.7rem] font-bold uppercase tracking-[0.35em] text-accent sm:text-xs"
            style={{ opacity: eyebrowOpacity }}
          >
            Experiences
          </motion.p>
          <motion.div
            className="text-center font-black leading-[0.82] tracking-tight text-white"
            style={{
              fontSize: `${mobile ? BG_TEXT_VW_MOBILE : BG_TEXT_VW}vw`,
              opacity: textOpacity,
            }}
          >
            <span className="block">Experience</span>
            <span className="block">Sri Lanka</span>
          </motion.div>
        </motion.div>

        {/* The raked plane. perspective sits on the stage and the tilt here, so
            every card inherits one rake rather than carrying its own. */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ perspective: `${PERSPECTIVE_PX}px` }}
        >
          <div
            className="absolute inset-0"
            style={{
              transform: `rotateX(${
                mobile ? STAGE_TILT_DEG_MOBILE : STAGE_TILT_DEG
              }deg)`,
              transformStyle: "preserve-3d",
            }}
          >
            {icons.map(({ icon, place, offset }) => (
              <GalleryIcon
                key={icon.id}
                icon={icon}
                place={place}
                offset={offset}
                progress={progress}
                mobile={mobile}
              />
            ))}

            {cards.map(({ item, index, place, offset }) => (
              <GalleryCard
                key={item.id}
                item={item}
                index={index}
                place={place}
                offset={offset}
                progress={progress}
                mobile={mobile}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── The static presentation ─────────────────────────────────────────────── */
/**
 * What reduced motion gets, and what the server renders.
 *
 * Not a degraded scene — a different, complete one: the same giant word held
 * still, the markers as a decorative row, then all twelve photographs as an
 * ordinary responsive grid with their captions. Nothing here moves, pins, or
 * reads the scroll position.
 */
function GalleryStatic() {
  return (
    <div className="relative px-6 py-20 md:py-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: STAGE_GLOW }}
      />

      {/* Full-bleed and self-clipping. The word is sized in vw, so its width is
          a constant FRACTION of the viewport — but the page padding is a fixed
          number of pixels, which eats proportionally more of a 390px screen
          than of a 1920px one. -mx-6 gives the padding back, and the clip is
          the backstop. */}
      <div
        aria-hidden="true"
        className="relative -mx-6 mb-10 overflow-hidden text-center"
      >
        <p className="mb-4 text-[0.7rem] font-bold uppercase tracking-[0.35em] text-accent sm:text-xs">
          Experiences
        </p>
        <div
          className="font-black leading-[0.85] tracking-tight text-white"
          style={{ fontSize: `${BG_TEXT_VW}vw`, opacity: BG_TEXT_OPACITY }}
        >
          <span className="block">Experience</span>
          <span className="block">Sri Lanka</span>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="relative mb-12 flex flex-wrap items-center justify-center gap-5"
      >
        {EXPERIENCE_GALLERY_ICONS.map((icon) => (
          <div key={icon.id} title={icon.label} style={{ filter: ICON_GLOW }}>
            <IconMedia icon={icon} size={56} />
          </div>
        ))}
      </div>

      <ul className="relative mx-auto grid max-w-[1400px] list-none grid-cols-2 gap-4 p-0 md:grid-cols-3 md:gap-6 xl:grid-cols-4">
        {EXPERIENCE_GALLERY_ITEMS.map((item, index) => (
          <li key={item.id}>
            <figure className="m-0">
              <div
                className="relative overflow-hidden rounded-[18px] border border-white/15"
                style={{
                  aspectRatio: CARD_LAYOUT[index].portrait ? "4 / 5" : "3 / 2",
                }}
              >
                <CardMedia
                  item={item}
                  index={index}
                  sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 46vw"
                />
              </div>
              <figcaption className="mt-2.5 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-white/80 sm:text-xs">
                {item.label}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * EXPERIENCE GALLERY — photographs rising bottom-to-top through a raked 3D
 * scene, behind a giant faded word.
 *
 * A tall wrapper holds a one-viewport sticky stage. Twelve photographs and ten
 * markers travel vertically up the raked plane in waves as the section scrolls,
 * entering through the bottom edge and leaving through the top. Every per-frame
 * value is a motion value derived from one spring-smoothed scroll reading; no
 * React state updates while scrolling, and nothing animated touches width,
 * height, top, left, a filter or a shadow.
 *
 * MOUNTED GATE. The scene is mounted only once the client knows its own
 * viewport width — the six-card mobile cut and the twelve-card desktop one are
 * different trees, and choosing between them during hydration would be a
 * mismatch. Until then, and under reduced motion, the static grid renders. This
 * is the same gate SafariSequence uses, and for the same reason.
 */
export function ExperienceGallery() {
  const reduced = useReducedMotion();
  const wideEnough = useIsAtLeast(MOBILE_BREAKPOINT);

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <section
      id="experiences"
      aria-label="Experience gallery"
      /* The same navy token the section below uses, so the bottom edge flows
         into it with no seam, and the top meets the cream section above as a
         clean edge with no border, shadow or stripe.

         DELIBERATELY NO overflow on this element: a clip or hidden on either
         axis risks making this the containing block for the sticky stage
         inside, which would unpin the whole scene. Each layer that can overflow
         clips itself instead. */
      className="relative bg-primary"
      style={{ paddingBottom: `${SECTION_BOTTOM_PAD_VH}vh` }}
    >
      {!mounted || reduced ? (
        <GalleryStatic />
      ) : (
        <GalleryScene mobile={!wideEnough} />
      )}
    </section>
  );
}
