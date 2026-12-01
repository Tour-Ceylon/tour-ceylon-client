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
  CTA_HREF,
  CTA_LABEL,
  CTA_PAD_BOTTOM_VH,
  CTA_PAD_TOP_VH,
  EMOJI_GLOW,
  EMOJI_SIZE_PX,
  EMOJI_WOBBLE_DEG,
  EMOJI_WOBBLE_SCALE,
  EMOJI_WOBBLE_SECONDS,
  EYEBROW_FADE_IN_END,
  EYEBROW_OPACITY,
  DESKTOP_BREAKPOINT,
  ITEM_END_VH,
  ITEM_START_VH,
  PERSPECTIVE_PX,
  PLACEHOLDER_GRADIENTS,
  SPRING,
  STAGE_GLOW,
  TABLET_BREAKPOINT,
  TEXT_FADE_IN_END,
  TEXT_FADE_OUT_START,
  TEXT_RISE_PX,
  TEXT_SCALE_FROM,
  cutConfig,
  fadeOf,
  journeyOf,
  layoutGallery,
  type Cut,
  type PlacedItem,
} from "@/components/home/experienceGalleryLayout";

/**
 * EXPERIENCE GALLERY — photographs and glossy markers rising bottom-to-top
 * through a raked 3D scene, behind a giant faded watermark.
 *
 * ALL TUNING CONSTANTS AND THE WHOLE LAYOUT LIVE IN
 * experienceGalleryLayout.ts, which is pure and has no DOM dependency. This
 * file is only the rendering: it asks that module where everything goes and
 * then binds the one spring-smoothed scroll reading to transform and opacity.
 *
 * NO OVERLAP, BY CONSTRUCTION. Items ride fixed vertical lanes, each item's
 * tilted width fits inside its lane, and speed is a property of the lane rather
 * than of the item — so items in different lanes cannot meet horizontally and
 * items in the same lane hold a constant vertical separation. See that module's
 * header for the full argument.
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

/* ── Shared travel binding ─────────────────────────────────────────────────
   Both renderers need the same two motion values off the same placed item, so
   the derivation lives in one place. */
function useTravel(item: PlacedItem, progress: MotionValue<number>) {
  const y = useTransform(progress, (p) => {
    const t = journeyOf(p, item.offset, item.duration);
    return ITEM_START_VH + (ITEM_END_VH - ITEM_START_VH) * t;
  });
  const opacity = useTransform(progress, (p) =>
    fadeOf(
      journeyOf(p, item.offset, item.duration),
      item.fadeIn,
      item.fadeOut
    )
  );
  return { y, opacity };
}

/* ── One rising card ─────────────────────────────────────────────────────── */
function GalleryCard({
  item,
  placed,
  progress,
}: {
  item: ExperienceGalleryItem;
  placed: PlacedItem;
  progress: MotionValue<number>;
}) {
  const { y, opacity } = useTravel(placed, progress);

  /* Rotation is constant, so it is baked into the template as text and only
     `y` arrives live. A scroll frame therefore writes transform and opacity and
     touches no layout property, no filter and no shadow. */
  const fixed = `rotateY(${placed.rotateYDeg}deg) rotateZ(${placed.rotateZDeg}deg)`;
  const transform = useMotionTemplate`translate(-50%, -50%) translateY(${y}vh) ${fixed}`;

  return (
    <motion.figure
      className="absolute top-1/2 m-0 will-change-transform"
      style={{
        left: `${placed.xPct}%`,
        width: `${placed.widthVw}vw`,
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
          aspectRatio: `${placed.widthVw} / ${placed.heightVw}`,
          boxShadow:
            "0 26px 60px -18px rgba(0, 0, 0, 0.8), 0 0 36px -10px rgba(255, 255, 255, 0.16)",
        }}
      >
        <CardMedia
          item={item}
          index={placed.dataIndex}
          sizes={`${Math.round(placed.widthVw)}vw`}
        />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent pt-12">
          <figcaption className="px-3.5 pb-3 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-white sm:text-xs">
            {item.label}
          </figcaption>
        </div>
      </div>
    </motion.figure>
  );
}

/* ── One rising marker ───────────────────────────────────────────────────── */
function GalleryIcon({
  icon,
  placed,
  progress,
}: {
  icon: ExperienceGalleryIcon;
  placed: PlacedItem;
  progress: MotionValue<number>;
}) {
  const { y, opacity } = useTravel(placed, progress);
  const transform = useMotionTemplate`translate(-50%, -50%) translateY(${y}vh)`;

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 will-change-transform"
      style={{ left: `${placed.xPct}%`, transform, opacity }}
    >
      {/* The wobble is a NESTED element on purpose: it is a time loop, not a
          scroll reading, and two animations cannot share one transform — so the
          travel owns the outer element's transform and the idle owns this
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
  const cfg = cutConfig(cut);

  /* 0 as the wrapper's top meets the viewport's top — the frame the stage pins
     on — and 1 as its bottom meets the viewport's bottom, the frame it is
     released. For a wrapper N viewports tall holding a one-viewport stage that
     is exactly the pinned window. */
  const { scrollYProgress } = useScroll({
    target: wrapperRef,
    offset: ["start start", "end end"],
  });
  const progress = useSpring(scrollYProgress, SPRING);

  /* THE WATERMARK'S FADE RAMPS TO BG_TEXT_OPACITY, NOT TO 1.
     This is the bug that made the word read as solid white: the ramp used to
     end at 1 and the faint constant was applied only in the static layout, so
     the moment the fade finished the text was at full strength and fought the
     cards. Its settled value is now the constant, and the ramp only gets it
     there. */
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

  const placed = layoutGallery(cut);

  return (
    <div
      ref={wrapperRef}
      style={{ height: `${cfg.wrapperVh}vh` }}
    >
      {/* isolate keeps every layer below in its own stacking context, so a card
          rising on a fast lane can never paint over the site header — which is
          z-50 in an ancestor and must stay reachable. */}
      <div className="sticky top-0 isolate h-screen overflow-hidden">
        {/* Static wash. Gives the flat navy somewhere to recede to, and is never
            animated. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: STAGE_GLOW }}
        />

        {/* The watermark, behind the cards. aria-hidden: it is architecture, and
            the section's own aria-label already names the region. */}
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
              fontSize: `${cfg.textVw}vw`,
              opacity: textOpacity,
            }}
          >
            <span className="block">Experience</span>
            <span className="block">Sri Lanka</span>
          </motion.div>
        </motion.div>

        {/* The raked plane. perspective sits on the stage and the tilt here, so
            every item inherits one rake rather than carrying its own. */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ perspective: `${PERSPECTIVE_PX}px` }}
        >
          <div
            className="absolute inset-0"
            style={{
              transform: `rotateX(${cfg.tiltDeg}deg)`,
              transformStyle: "preserve-3d",
            }}
          >
            {placed.map((p) =>
              p.kind === "card" ? (
                <GalleryCard
                  key={p.key}
                  item={EXPERIENCE_GALLERY_ITEMS[p.dataIndex]}
                  placed={p}
                  progress={progress}
                />
              ) : (
                <GalleryIcon
                  key={p.key}
                  icon={EXPERIENCE_GALLERY_ICONS[p.dataIndex]}
                  placed={p}
                  progress={progress}
                />
              )
            )}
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
        <p
          className="mb-4 text-[0.7rem] font-bold uppercase tracking-[0.35em] text-accent sm:text-xs"
          style={{ opacity: EYEBROW_OPACITY }}
        >
          Experiences
        </p>
        <div
          className="font-black leading-[0.85] tracking-tight text-white"
          style={{
            fontSize: `${cutConfig("desktop").textVw}vw`,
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
            <IconMedia icon={icon} size={EMOJI_SIZE_PX.small} />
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
                  aspectRatio: item.layout.portrait ? "4 / 5" : "3 / 2",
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

export function ExperienceGallery() {
  const reduced = useHydratedReducedMotion();
  /* Three cuts, so two breakpoints. Both read false before the effects run,
     which resolves to "mobile" — but the mounted gate below means the static
     grid is what renders until then, so the wrong cut is never painted. */
  const atLeastDesktop = useIsAtLeast(DESKTOP_BREAKPOINT);
  const atLeastTablet = useIsAtLeast(TABLET_BREAKPOINT);
  const cut: Cut = atLeastDesktop
    ? "desktop"
    : atLeastTablet
      ? "tablet"
      : "mobile";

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
    >
      {!mounted || reduced ? <GalleryStatic /> : <GalleryScene cut={cut} />}

      {/* The closing call to action, in normal flow BELOW the pinned wrapper.
          Being outside the stage is what makes "never overlaps a card"
          structural: by the time this scrolls into view the stage has been
          released and every card has left. It also supplies the whole gap to
          the Safari section, so the section carries no bottom padding of its
          own and there is no dead navy band between the two.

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
