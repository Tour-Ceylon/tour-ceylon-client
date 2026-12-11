"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import Link from "next/link";
import { Reveal, useHydratedReducedMotion } from "@/components/motion/Reveal";
import { useIsAtLeast } from "@/components/motion/useIsAtLeast";
import { useScrollProgress } from "@/lib/scroll/useScrollProgress";
import {
  EXPERIENCE_GALLERY_ICONS,
  EXPERIENCE_GALLERY_ITEMS,
  type ExperienceGalleryIcon,
  type ExperienceGalleryItem,
} from "@/components/home/experienceGalleryData";
import {
  BG_TEXT_OPACITY,
  BG_TEXT_VW,
  BG_TEXT_VW_MOBILE,
  CARD_FADE_IN_END,
  CARD_FADE_OUT_START,
  CARD_WIDTH_CSS,
  CARD_WIDTH_CSS_MOBILE,
  CARD_HEIGHT_PX,
  CARD_WIDTH_PX,
  CARD_HEIGHT_PX_MOBILE,
  CARD_WIDTH_PX_MOBILE,
  CTA_HREF,
  CTA_LABEL,
  CTA_PAD_BOTTOM_VH,
  CTA_PAD_TOP_VH,
  EMOJI_GLOW,
  EMOJI_WOBBLE_DEG,
  EMOJI_WOBBLE_SCALE,
  EMOJI_WOBBLE_SECONDS,
  EXPERIENCE_BREAKPOINT,
  EYEBROW_FADE_IN_END,
  EYEBROW_OPACITY,
  MAX_CARDS,
  PLACEHOLDER_GRADIENTS,
  STAGE_GLOW,
  TEXT_FADE_IN_END,
  TEXT_FADE_OUT_START,
  TEXT_RISE_PX,
  TEXT_SCALE_FROM,
  WRAPPER_HEIGHT_PX,
  layoutBubbles,
  layoutCards,
  type Cut,
  type PlacedBubble,
  type PlacedCard,
} from "@/components/home/experienceGalleryLayout";
import { useParallaxY, parallaxOverscanScale } from "@/components/ui/use-parallax";

/**
 * EXPERIENCE GALLERY — up to five photographs flying bottom-to-top through a
 * pinned stage, behind a giant faded watermark, with up to four emoji bubbles
 * drifting slowly in the gaps between them.
 *
 * ALL TUNING CONSTANTS AND THE WHOLE LAYOUT LIVE IN
 * experienceGalleryLayout.ts, which is pure and has no DOM dependency. This
 * file is only the rendering: it asks that module where every card/bubble
 * goes, then — same engine as the home hero and StaysShowcase.tsx —
 * useScrollProgress's rAF loop turns scroll distance into a single 0-1
 * `progress` number and writes transform/opacity straight onto each element
 * through a ref, every frame. No React state and no framer-motion
 * MotionValue is touched per frame.
 *
 * NOT framer-motion's useScroll/useTransform ANY MORE. That combination
 * requires its `target` ref to already be attached to a DOM node by the time
 * its internal effect runs; this scene's wrapper and sticky stage are now
 * ALWAYS part of the tree (see ALWAYS MOUNTED below), which is exactly the
 * condition that used to trip it up — on some loads `wrapperRef.current` was
 * still null when `useScroll`'s effect fired, throwing "Target ref is
 * defined but not hydrated". useScrollProgress has no such requirement: its
 * own effect reads `wrapperRef.current` lazily, inside the IntersectionObserver
 * callback it sets up, by which point the ref is always attached.
 *
 * THE SHAPE. Five fixed columns (desktop) or two (mobile), one straight-line
 * journey per card from its own start Y to its own end Y as the section's
 * progress runs 0 -> 1, at whatever speed that implies — no shared duration,
 * no per-item scheduling. Every start/end Y sits well past the stage's own
 * half-height, so a card is always fully off-stage at progress 0 and 1; see
 * the layout module's own comment for the full argument.
 *
 * ALWAYS MOUNTED. Unlike the previous pass, the pinned scene's wrapper and
 * sticky stage are no longer conditionally mounted once the client knows its
 * viewport width or whether motion is reduced — they render on the very
 * first pass, server included, exactly like StaysShowcase.tsx's
 * PinnedStayStage. The static grid (GalleryStatic) is ALSO always in the
 * tree, right beside it; a `motion-reduce:` CSS pair picks exactly one, the
 * same mechanism StaysShowcase.tsx uses for its own pinned-vs-list split.
 * Nothing about "which cut mounts" ever disagrees between server and client
 * render, because cut selection no longer decides whether the scene mounts —
 * only which (always-present) card/bubble data it fills in, off
 * useIsAtLeast's own hydration-safe false-until-measured default.
 */

/* ── Card media ────────────────────────────────────────────────────────────
   The photographs are placeholders that do not exist yet, so the bright
   gradient is the DEFAULT state rather than an edge case. The error flag is
   React state, which is fine: it flips at most once per card, on a load error,
   and nothing here runs per scroll frame. */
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

/**
 * A subtle extra drift on the card's photo layer, on top of (not instead of)
 * the fly-up transform/opacity the card's own figure already carries.
 *
 * NOT useParallaxY: this card's screen position is driven entirely by the
 * pinned scene's own scrub, so it never "crosses the viewport" independently
 * the way an ordinary scrolling image would. What DOES move continuously is
 * the SAME shared progress number the card's own y/opacity read — so this is
 * derived from that same value a second time in computeSceneFrame below,
 * rather than opening a new scroll observer. The scale half of the pairing
 * (parallaxOverscanScale) is a constant — it only depends on the strength,
 * never on progress — so it is computed once at module scope and baked into
 * PARALLAX_SCALE rather than recomputed every frame.
 */
const EXPERIENCE_PHOTO_PARALLAX_STRENGTH = 5;
const PARALLAX_SCALE = parallaxOverscanScale(EXPERIENCE_PHOTO_PARALLAX_STRENGTH);

/** Linear interpolation, unclamped — callers already know `t` is 0-1. */
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Piecewise-linear interpolation, the plain-number equivalent of
 * framer-motion's `useTransform(value, input, output)` — reads a single
 * progress number against an ascending list of breakpoints and returns the
 * matching interpolated output, clamped to the first/last output outside the
 * given range. Every scroll-driven value in this file (card/bubble position,
 * opacity, the watermark's fade/rise/scale) is one call to this.
 */
function mapRange(
  x: number,
  input: readonly number[],
  output: readonly number[]
): number {
  if (x <= input[0]) return output[0];
  const last = input.length - 1;
  if (x >= input[last]) return output[last];
  for (let i = 0; i < last; i++) {
    if (x >= input[i] && x <= input[i + 1]) {
      const t = (x - input[i]) / (input[i + 1] - input[i]);
      return lerp(output[i], output[i + 1], t);
    }
  }
  return output[last];
}

/** Every scroll-driven style value for one frame, for every card/bubble plus
 *  the watermark — computed once per rAF tick (and once more, at progress 0,
 *  for the elements' initial inline style) and written straight onto refs by
 *  the caller. Pure: no DOM read, no DOM write, so it is exactly as safe to
 *  call during render (for the progress-0 frame) as from the scroll loop. */
interface SceneFrame {
  cardTransform: string[];
  cardOpacity: number;
  cardPhotoTransform: string[];
  bubbleTransform: string[];
  textTransform: string;
  textOpacity: number;
  eyebrowOpacity: number;
}

function computeSceneFrame(
  progress: number,
  cards: PlacedCard[],
  bubbles: PlacedBubble[]
): SceneFrame {
  /* The entrance/exit fade is the SAME breakpoints and output for every
     card — one shared value, not recomputed per card. */
  const cardOpacity = mapRange(
    progress,
    [0, CARD_FADE_IN_END, CARD_FADE_OUT_START, 1],
    [0, 1, 1, 0]
  );
  const photoParallaxPct = (progress * 2 - 1) * EXPERIENCE_PHOTO_PARALLAX_STRENGTH;
  const photoTransform = `translateY(${photoParallaxPct}%) scale(${PARALLAX_SCALE})`;

  const cardTransform = cards.map((card) => {
    const y = lerp(card.startY, card.endY, progress);
    /* Rotation is constant per card, so it is baked into the template as
       text and only `y` arrives live — a scroll frame therefore writes
       transform and opacity and touches no layout property, no filter and
       no shadow. */
    return `translateY(calc(-50% + ${y}px)) rotate(${card.rotateDeg}deg)`;
  });
  const cardPhotoTransform = cards.map(() => photoTransform);

  const bubbleTransform = bubbles.map((bubble) => {
    const y = lerp(bubble.driftStartPx, bubble.driftEndPx, progress);
    return `translate(-50%, -50%) translateY(${y}px)`;
  });

  /* THE WATERMARK'S FADE RAMPS TO BG_TEXT_OPACITY, NOT TO 1 — its settled
     value is the constant, and the ramp only gets it there, so it never ends
     up solid white and fighting the cards. */
  const textOpacity = mapRange(
    progress,
    [0, TEXT_FADE_IN_END, TEXT_FADE_OUT_START, 1],
    [0, BG_TEXT_OPACITY, BG_TEXT_OPACITY, 0]
  );
  const textY = mapRange(progress, [0, TEXT_FADE_IN_END], [TEXT_RISE_PX, 0]);
  const textScale = mapRange(progress, [0, TEXT_FADE_IN_END], [TEXT_SCALE_FROM, 1]);
  const textTransform = `translate3d(0, ${textY}px, 0) scale(${textScale})`;
  /* The eyebrow is a real label rather than a watermark, so it lands just
     ahead of the word and settles brighter. */
  const eyebrowOpacity = mapRange(
    progress,
    [0, EYEBROW_FADE_IN_END, TEXT_FADE_OUT_START, 1],
    [0, EYEBROW_OPACITY, EYEBROW_OPACITY, 0]
  );

  return {
    cardTransform,
    cardOpacity,
    cardPhotoTransform,
    bubbleTransform,
    textTransform,
    textOpacity,
    eyebrowOpacity,
  };
}

/* ── One flying card ─────────────────────────────────────────────────────── */
function FlyingCard({
  item,
  placed,
  cut,
  initialTransform,
  initialOpacity,
  initialPhotoTransform,
  rootRef,
  photoRef,
}: {
  item: ExperienceGalleryItem;
  placed: PlacedCard;
  cut: Cut;
  initialTransform: string;
  initialOpacity: number;
  initialPhotoTransform: string;
  rootRef: (el: HTMLElement | null) => void;
  photoRef: (el: HTMLElement | null) => void;
}) {
  const widthCss = cut === "desktop" ? CARD_WIDTH_CSS : CARD_WIDTH_CSS_MOBILE;
  const widthPx = cut === "desktop" ? CARD_WIDTH_PX : CARD_WIDTH_PX_MOBILE;
  const heightPx = cut === "desktop" ? CARD_HEIGHT_PX : CARD_HEIGHT_PX_MOBILE;

  return (
    <figure
      ref={rootRef}
      className="absolute top-1/2 m-0 will-change-transform"
      style={{
        left: `${placed.leftPct}%`,
        width: widthCss,
        aspectRatio: `${widthPx} / ${heightPx}`,
        transform: initialTransform,
        opacity: initialOpacity,
      }}
    >
      {/* The faint outer glow is what lifts it off the navy; it is a static
          shadow and is never animated. */}
      <div
        className="relative h-full w-full overflow-hidden rounded-[18px] border border-white/15"
        style={{
          boxShadow:
            "0 26px 60px -18px rgba(0, 0, 0, 0.8), 0 0 36px -10px rgba(255, 255, 255, 0.16)",
        }}
      >
        <div
          ref={photoRef}
          className="absolute inset-0 will-change-transform"
          style={{ transform: initialPhotoTransform }}
        >
          <CardMedia
            item={item}
            index={placed.dataIndex}
            sizes={cut === "desktop" ? "20vw" : "36vw"}
          />
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent pt-12">
          <figcaption className="px-3.5 pb-3 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-white sm:text-xs">
            {item.label}
          </figcaption>
        </div>
      </div>
    </figure>
  );
}

/* ── One floating bubble ─────────────────────────────────────────────────── */
function FloatingBubble({
  icon,
  placed,
  initialTransform,
  rootRef,
}: {
  icon: ExperienceGalleryIcon;
  placed: PlacedBubble;
  initialTransform: string;
  rootRef: (el: HTMLElement | null) => void;
}) {
  /* The wobble is framer-motion's own declarative `animate` (a time loop, not
     a scroll reading — see the nested-element note below), which does not
     know about prefers-reduced-motion on its own, so it is gated here rather
     than left to spin forever off-screen once the scene stopped being the
     thing that reduced motion unmounted. */
  const reduced = useHydratedReducedMotion();

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none absolute will-change-transform"
      style={{ left: `${placed.leftPct}%`, top: `${placed.topPct}%`, transform: initialTransform }}
    >
      {/* The wobble is a NESTED element on purpose: it is a time loop, not a
          scroll reading, and two animations cannot share one transform — so
          the drift owns the outer element's transform and the idle owns this
          one's. */}
      <motion.div
        animate={
          reduced
            ? undefined
            : {
                rotate: [-EMOJI_WOBBLE_DEG, EMOJI_WOBBLE_DEG, -EMOJI_WOBBLE_DEG],
                scale: [1, 1 + EMOJI_WOBBLE_SCALE, 1],
              }
        }
        transition={{
          duration: EMOJI_WOBBLE_SECONDS,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        style={{ filter: EMOJI_GLOW }}
      >
        <IconMedia icon={icon} size={placed.sizePx} />
      </motion.div>
    </div>
  );
}

/* ── The pinned scene ────────────────────────────────────────────────────── */
function GalleryScene({ cut }: { cut: Cut }) {
  /* Cards/bubbles and the progress-0 frame together, recomputed only when
     the cut actually changes — not the ever-changing per-render identity
     `layoutCards`/`layoutBubbles` would otherwise produce. The progress-0
     frame matches every ref's initial inline style below to what the scroll
     loop would write at progress 0, so first paint already agrees with it —
     same discipline as StaysShowcase.tsx's own `initialFrame`. */
  const { cards, bubbles, initial } = useMemo(() => {
    const cards = layoutCards(cut, EXPERIENCE_GALLERY_ITEMS.length);
    const bubbles = layoutBubbles(cut, EXPERIENCE_GALLERY_ICONS.length);
    return { cards, bubbles, initial: computeSceneFrame(0, cards, bubbles) };
  }, [cut]);

  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const cardPhotoRefs = useRef<(HTMLElement | null)[]>([]);
  const bubbleRefs = useRef<(HTMLElement | null)[]>([]);
  const textRef = useRef<HTMLDivElement>(null);
  const eyebrowRef = useRef<HTMLParagraphElement>(null);

  /* 0 as the wrapper's top meets the viewport's top — the frame the stage pins
     on — and 1 as its bottom meets the viewport's bottom, the frame it is
     released. For a wrapper taller than one viewport holding a one-viewport
     stage that is exactly the pinned window. Same engine as the home hero and
     StaysShowcase.tsx: no React state per frame, every write goes straight
     onto a DOM node through a ref. */
  const { wrapperRef } = useScrollProgress<HTMLDivElement>({
    onFrame: (progress) => {
      const frame = computeSceneFrame(progress, cards, bubbles);

      cards.forEach((_, i) => {
        const card = cardRefs.current[i];
        if (card) {
          card.style.transform = frame.cardTransform[i];
          card.style.opacity = String(frame.cardOpacity);
        }
        const photo = cardPhotoRefs.current[i];
        if (photo) photo.style.transform = frame.cardPhotoTransform[i];
      });

      bubbles.forEach((_, i) => {
        const bubble = bubbleRefs.current[i];
        if (bubble) bubble.style.transform = frame.bubbleTransform[i];
      });

      if (textRef.current) {
        textRef.current.style.transform = frame.textTransform;
        textRef.current.style.opacity = String(frame.textOpacity);
      }
      if (eyebrowRef.current) {
        eyebrowRef.current.style.opacity = String(frame.eyebrowOpacity);
      }
    },
  });

  const textVw = cut === "desktop" ? BG_TEXT_VW : BG_TEXT_VW_MOBILE;

  return (
    <div
      ref={wrapperRef}
      className="motion-reduce:hidden"
      style={{ height: `${WRAPPER_HEIGHT_PX[cut]}px` }}
    >
      {/* isolate keeps every layer below in its own stacking context, so a
          card can never paint over the site header — which is z-50 in an
          ancestor and must stay reachable. */}
      <div className="sticky top-0 isolate h-screen overflow-hidden">
        {/* Static wash. Gives the flat navy somewhere to recede to, and is
            never animated. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: STAGE_GLOW }}
        />

        {/* The watermark, behind the cards. aria-hidden: it is architecture,
            and the section's own aria-label already names the region. */}
        <div
          ref={textRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
          style={{ transform: initial.textTransform, opacity: initial.textOpacity }}
        >
          <p
            ref={eyebrowRef}
            className="mb-[2vh] text-[0.7rem] font-bold uppercase tracking-[0.35em] text-accent sm:text-xs"
            style={{ opacity: initial.eyebrowOpacity }}
          >
            Experiences
          </p>
          <div
            className="text-center font-black leading-[0.82] tracking-tight text-white"
            style={{ fontSize: `${textVw}vw` }}
          >
            <span className="block">Experience</span>
            <span className="block">Sri Lanka</span>
          </div>
        </div>

        {bubbles.map((placed, i) => (
          <FloatingBubble
            key={placed.key}
            icon={EXPERIENCE_GALLERY_ICONS[placed.dataIndex]}
            placed={placed}
            initialTransform={initial.bubbleTransform[i]}
            rootRef={(el) => {
              bubbleRefs.current[i] = el;
            }}
          />
        ))}

        {cards.map((placed, i) => (
          <FlyingCard
            key={placed.key}
            item={EXPERIENCE_GALLERY_ITEMS[placed.dataIndex]}
            placed={placed}
            cut={cut}
            initialTransform={initial.cardTransform[i]}
            initialOpacity={initial.cardOpacity}
            initialPhotoTransform={initial.cardPhotoTransform[i]}
            rootRef={(el) => {
              cardRefs.current[i] = el;
            }}
            photoRef={(el) => {
              cardPhotoRefs.current[i] = el;
            }}
          />
        ))}
      </div>
    </div>
  );
}

/* ── The static presentation ─────────────────────────────────────────────── */
/**
 * What reduced motion gets, shown via CSS alongside GalleryScene rather than
 * swapped in for it (see the file's ALWAYS MOUNTED note) — and so also what
 * the server and the first client paint render before prefers-reduced-motion
 * is known, since the media query that picks between the two never disagrees
 * with itself the way a React state read could.
 *
 * Not a degraded scene — a different, complete one: the same giant word held
 * still, the markers as a decorative row, then the same at-most-five
 * photographs as an ordinary responsive grid with their captions. Nothing
 * here moves, pins, or reads the scroll position.
 */
/**
 * One card in the static (non-pinned) grid — its own component, not inlined
 * in GalleryStatic's `.map()`, because it needs its own ref and its own
 * useParallaxY call, and calling hooks from inside a `.map()` callback is not
 * something to rely on even when the list happens to be a fixed length.
 *
 * This grid is NOT pinned/scrubbed (see GalleryStatic above it), so unlike
 * FlyingCard this one genuinely crosses the viewport in normal scroll — the
 * ordinary useParallaxY range applies, and reduced motion is handled by the
 * hook itself rather than needing its own branch here.
 */
function StaticGalleryCard({
  item,
  index,
  sizes,
}: {
  item: ExperienceGalleryItem;
  index: number;
  sizes: string;
}) {
  const photoRef = useRef<HTMLDivElement>(null);
  const photoParallaxY = useParallaxY(photoRef, {
    strength: EXPERIENCE_PHOTO_PARALLAX_STRENGTH,
  });

  return (
    <li>
      <figure className="m-0">
        <div
          ref={photoRef}
          className="relative overflow-hidden rounded-[18px] border border-white/15"
          style={{
            aspectRatio: item.layout.portrait ? "4 / 5" : "3 / 2",
          }}
        >
          <motion.div
            className="absolute inset-0 will-change-transform"
            style={{
              y: photoParallaxY,
              scale: parallaxOverscanScale(EXPERIENCE_PHOTO_PARALLAX_STRENGTH),
            }}
          >
            <CardMedia item={item} index={index} sizes={sizes} />
          </motion.div>
        </div>
        <figcaption className="mt-2.5 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-white/80 sm:text-xs">
          {item.label}
        </figcaption>
      </figure>
    </li>
  );
}

/** The same cap the pinned scene uses — "at most five" is a property of the
 *  section, not of one presentation of it. */
const STATIC_GRID_ITEMS = EXPERIENCE_GALLERY_ITEMS.slice(0, MAX_CARDS);

function GalleryStatic() {
  return (
    <div className="relative hidden px-6 py-20 motion-reduce:block md:py-28">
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
        <p
          className="mb-4 text-[0.7rem] font-bold uppercase tracking-[0.35em] text-accent sm:text-xs"
          style={{ opacity: EYEBROW_OPACITY }}
        >
          Experiences
        </p>
        <div
          className="font-black leading-[0.85] tracking-tight text-white"
          style={{
            fontSize: `${BG_TEXT_VW}vw`,
            opacity: BG_TEXT_OPACITY,
          }}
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
          <div key={icon.id} title={icon.label} style={{ filter: EMOJI_GLOW }}>
            <IconMedia icon={icon} size={72} />
          </div>
        ))}
      </div>

      <ul className="relative mx-auto grid max-w-[1400px] list-none grid-cols-2 gap-4 p-0 md:grid-cols-3 md:gap-6">
        {STATIC_GRID_ITEMS.map((item, index) => (
          <StaticGalleryCard
            key={item.id}
            item={item}
            index={index}
            sizes="(min-width: 768px) 30vw, 46vw"
          />
        ))}
      </ul>
    </div>
  );
}

export function ExperienceGallery() {
  /* False until the effect runs, which resolves to "mobile" — the same
     hydration-safe default every other breakpoint-driven homepage section
     uses (HowItWorks.tsx, PanoramaScroll.tsx, PackagesGridSection.tsx), and
     safe here for the same reason: the scene is always in the tree, so a
     wrong first guess is just a child re-render once useIsAtLeast's effect
     runs, never a mismatch of the scene's own wrapper/stage nodes. */
  const atLeastDesktop = useIsAtLeast(EXPERIENCE_BREAKPOINT);
  const cut: Cut = atLeastDesktop ? "desktop" : "mobile";

  return (
    <section
      id="experiences"
      aria-label="Experience gallery"
      /* The same navy token the section below uses, so the bottom edge flows
         into it with no seam, and the top meets whatever is above it as a
         clean edge with no border, shadow or stripe.

         DELIBERATELY NO overflow on this element: a clip or hidden on either
         axis risks making this the containing block for the sticky stage
         inside, which would unpin the whole scene. Each layer that can overflow
         clips itself instead. */
      className="relative bg-primary"
    >
      {/* Both always mounted — see the file's ALWAYS MOUNTED note — with
          exactly one of the two actually visible, picked purely by the
          motion-reduce: CSS variant on each, the same mechanism
          StaysShowcase.tsx uses for its own pinned-vs-list split. */}
      <GalleryScene cut={cut} />
      <GalleryStatic />

      {/* The closing call to action, in normal flow BELOW the pinned wrapper.
          Being outside the stage is what makes "never overlaps a card"
          structural: by the time this scrolls into view the stage has been
          released and every card has left. It also supplies the whole gap to
          whatever section follows, so this section carries no bottom padding
          of its own and there is no dead navy band after it.

          <Reveal> is the site's own entrance primitive — whileInView, once, and
          already reduced-motion aware — so this fades up exactly like every
          other section button. */}
      <div
        className="relative flex justify-center px-6"
        style={{
          paddingTop: `${CTA_PAD_TOP_VH}vh`,
          paddingBottom: `${CTA_PAD_BOTTOM_VH}vh`,
        }}
      >
        <Reveal>
          <Link
            href={CTA_HREF}
            className="inline-block rounded-full bg-accent px-10 py-3.5 text-xs font-bold uppercase tracking-widest text-accent-foreground shadow-lg transition-[background-color,box-shadow,transform] duration-300 ease-out hover:-translate-y-0.5 hover:bg-accent/90 hover:shadow-xl hover:shadow-accent/20 active:translate-y-0 motion-reduce:transform-none sm:text-sm"
          >
            {CTA_LABEL}
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
