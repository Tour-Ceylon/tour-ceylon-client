"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  motion,
  useMotionTemplate,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import Link from "next/link";
import { Reveal, useHydratedReducedMotion } from "@/components/motion/Reveal";
import { useIsAtLeast } from "@/components/motion/useIsAtLeast";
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
  SPRING,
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
 * goes and binds the one spring-smoothed scroll reading to transform and
 * opacity — nothing else.
 *
 * THE SHAPE. Five fixed columns (desktop) or two (mobile), one straight-line
 * journey per card from its own start Y to its own end Y as the section's
 * progress runs 0 -> 1, at whatever speed that implies — no shared duration,
 * no per-item scheduling. Every start/end Y sits well past the stage's own
 * half-height, so a card is always fully off-stage at progress 0 and 1; see
 * the layout module's own comment for the full argument.
 *
 * MOUNTED GATE. The scene mounts only once the client knows its own viewport
 * width: the mobile cut and the desktop one are different trees, and choosing
 * between them during hydration would be a mismatch. Until then, and under
 * reduced motion, the static grid renders. Same gate SafariSequence uses.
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
 * the fly-up `transform`/`opacity` the card's own `motion.figure` already
 * carries.
 *
 * NOT useParallaxY: this card's screen position is driven entirely by the
 * pinned scene's own scrub, so it never "crosses the viewport" independently
 * the way an ordinary scrolling image would. What DOES move continuously is
 * the SAME shared `progress` the card's own y/opacity read — so this reads
 * off that same value a second time rather than opening a new scroll
 * observer. The pinned scene never mounts under reduced motion (see the
 * file's MOUNTED GATE note), so this needs no `reduced` branch.
 */
const EXPERIENCE_PHOTO_PARALLAX_STRENGTH = 5;

/* ── One flying card ─────────────────────────────────────────────────────── */
function FlyingCard({
  item,
  placed,
  progress,
  cut,
}: {
  item: ExperienceGalleryItem;
  placed: PlacedCard;
  progress: MotionValue<number>;
  cut: Cut;
}) {
  /* Linear, no easing — a plain two-point useTransform IS a straight line
     between its two keyframes, which is exactly what the brief asks for. */
  const y = useTransform(progress, [0, 1], [placed.startY, placed.endY]);
  const opacity = useTransform(
    progress,
    [0, CARD_FADE_IN_END, CARD_FADE_OUT_START, 1],
    [0, 1, 1, 0]
  );
  const photoParallaxY = useTransform(progress, (p) => {
    return `${(p * 2 - 1) * EXPERIENCE_PHOTO_PARALLAX_STRENGTH}%`;
  });

  /* Rotation is constant, so it is baked into the template as text and only
     `y` arrives live — a scroll frame therefore writes transform and opacity
     and touches no layout property, no filter and no shadow. */
  const transform = useMotionTemplate`translateY(calc(-50% + ${y}px)) rotate(${placed.rotateDeg}deg)`;

  const widthCss = cut === "desktop" ? CARD_WIDTH_CSS : CARD_WIDTH_CSS_MOBILE;
  const widthPx = cut === "desktop" ? CARD_WIDTH_PX : CARD_WIDTH_PX_MOBILE;
  const heightPx = cut === "desktop" ? CARD_HEIGHT_PX : CARD_HEIGHT_PX_MOBILE;

  return (
    <motion.figure
      className="absolute top-1/2 m-0 will-change-transform"
      style={{
        left: `${placed.leftPct}%`,
        width: widthCss,
        aspectRatio: `${widthPx} / ${heightPx}`,
        transform,
        opacity,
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
        <motion.div
          className="absolute inset-0 will-change-transform"
          style={{
            y: photoParallaxY,
            scale: parallaxOverscanScale(EXPERIENCE_PHOTO_PARALLAX_STRENGTH),
          }}
        >
          <CardMedia
            item={item}
            index={placed.dataIndex}
            sizes={cut === "desktop" ? "20vw" : "36vw"}
          />
        </motion.div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent pt-12">
          <figcaption className="px-3.5 pb-3 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-white sm:text-xs">
            {item.label}
          </figcaption>
        </div>
      </div>
    </motion.figure>
  );
}

/* ── One floating bubble ─────────────────────────────────────────────────── */
function FloatingBubble({
  icon,
  placed,
  progress,
}: {
  icon: ExperienceGalleryIcon;
  placed: PlacedBubble;
  progress: MotionValue<number>;
}) {
  /* Same shared progress as the cards, but a much smaller px span — a slow,
     linear drift rather than a fly-up, and visibly a different speed than any
     card. */
  const y = useTransform(progress, [0, 1], [placed.driftStartPx, placed.driftEndPx]);
  const transform = useMotionTemplate`translate(-50%, -50%) translateY(${y}px)`;

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute will-change-transform"
      style={{ left: `${placed.leftPct}%`, top: `${placed.topPct}%`, transform }}
    >
      {/* The wobble is a NESTED element on purpose: it is a time loop, not a
          scroll reading, and two animations cannot share one transform — so
          the drift owns the outer element's transform and the idle owns this
          one's. */}
      <motion.div
        animate={{
          rotate: [-EMOJI_WOBBLE_DEG, EMOJI_WOBBLE_DEG, -EMOJI_WOBBLE_DEG],
          scale: [1, 1 + EMOJI_WOBBLE_SCALE, 1],
        }}
        transition={{
          duration: EMOJI_WOBBLE_SECONDS,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        style={{ filter: EMOJI_GLOW }}
      >
        <IconMedia icon={icon} size={placed.sizePx} />
      </motion.div>
    </motion.div>
  );
}

/* ── The pinned scene ────────────────────────────────────────────────────── */
function GalleryScene({ cut }: { cut: Cut }) {
  const wrapperRef = useRef<HTMLDivElement>(null);

  /* 0 as the wrapper's top meets the viewport's top — the frame the stage pins
     on — and 1 as its bottom meets the viewport's bottom, the frame it is
     released. For a wrapper taller than one viewport holding a one-viewport
     stage that is exactly the pinned window. */
  const { scrollYProgress } = useScroll({
    target: wrapperRef,
    offset: ["start start", "end end"],
  });
  const progress = useSpring(scrollYProgress, SPRING);

  /* THE WATERMARK'S FADE RAMPS TO BG_TEXT_OPACITY, NOT TO 1 — its settled
     value is the constant, and the ramp only gets it there, so it never ends
     up solid white and fighting the cards. */
  const textOpacity = useTransform(
    progress,
    [0, TEXT_FADE_IN_END, TEXT_FADE_OUT_START, 1],
    [0, BG_TEXT_OPACITY, BG_TEXT_OPACITY, 0]
  );
  const textY = useTransform(progress, [0, TEXT_FADE_IN_END], [TEXT_RISE_PX, 0]);
  const textScale = useTransform(
    progress,
    [0, TEXT_FADE_IN_END],
    [TEXT_SCALE_FROM, 1]
  );
  const textTransform = useMotionTemplate`translate3d(0, ${textY}px, 0) scale(${textScale})`;
  /* The eyebrow is a real label rather than a watermark, so it lands just ahead
     of the word and settles brighter. */
  const eyebrowOpacity = useTransform(
    progress,
    [0, EYEBROW_FADE_IN_END, TEXT_FADE_OUT_START, 1],
    [0, EYEBROW_OPACITY, EYEBROW_OPACITY, 0]
  );

  const cards = layoutCards(cut, EXPERIENCE_GALLERY_ITEMS.length);
  const bubbles = layoutBubbles(cut, EXPERIENCE_GALLERY_ICONS.length);
  const textVw = cut === "desktop" ? BG_TEXT_VW : BG_TEXT_VW_MOBILE;

  return (
    <div ref={wrapperRef} style={{ height: `${WRAPPER_HEIGHT_PX[cut]}px` }}>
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
              fontSize: `${textVw}vw`,
              opacity: textOpacity,
            }}
          >
            <span className="block">Experience</span>
            <span className="block">Sri Lanka</span>
          </motion.div>
        </motion.div>

        {bubbles.map((placed) => (
          <FloatingBubble
            key={placed.key}
            icon={EXPERIENCE_GALLERY_ICONS[placed.dataIndex]}
            placed={placed}
            progress={progress}
          />
        ))}

        {cards.map((placed) => (
          <FlyingCard
            key={placed.key}
            item={EXPERIENCE_GALLERY_ITEMS[placed.dataIndex]}
            placed={placed}
            progress={progress}
            cut={cut}
          />
        ))}
      </div>
    </div>
  );
}

/* ── The static presentation ─────────────────────────────────────────────── */
/**
 * What reduced motion gets, and what the server renders.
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
  const reduced = useHydratedReducedMotion();
  /* False until the effect runs, which resolves to "mobile" — but the
     mounted gate below means the static grid is what renders until then, so
     the wrong cut is never painted. */
  const atLeastDesktop = useIsAtLeast(EXPERIENCE_BREAKPOINT);
  const cut: Cut = atLeastDesktop ? "desktop" : "mobile";

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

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
      {!mounted || reduced ? <GalleryStatic /> : <GalleryScene cut={cut} />}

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
