"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  type AnimationPlaybackControls,
} from "framer-motion";
import { useHydratedReducedMotion } from "@/components/motion/Reveal";
import { ArrowLeft, ArrowRight, Clock, MapPin } from "lucide-react";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import { packagePriceLabel, type PackageCardView } from "@/lib/mappers/packages";
import {
  cardItemStage,
  STAGE,
  useShowcaseReveal,
  useStage,
} from "@/components/home/ShowcaseReveal";

/**
 * Immersive browser for a handful of featured packages: one large cover photo
 * at a time, a pill tab row to jump straight to any of them, prev/next arrows,
 * and a glass info card over the bottom-left corner. It advances on its own and
 * yields to the visitor the moment they touch it.
 *
 * Palette is the site's own — navy glass, gold active state, cream text.
 *
 * ONE CLOCK DRIVES EVERYTHING. The auto-advance and the progress bar are not
 * two timers kept roughly in step; they are a single framer animation on
 * `progress` (0 -> 1) whose onComplete advances the slide. That is what makes
 * hover-pause exact: pausing the animation freezes the bar mid-fill AND stops
 * the clock, and resuming continues from the same instant rather than
 * restarting or double-firing. A setTimeout plus a CSS bar cannot do this — a
 * timeout has no notion of elapsed time, so any pause would either drift out of
 * sync with the bar or force a restart from zero.
 */

/** How many highlight pills the info card shows before truncating. */
const MAX_HIGHLIGHT_PILLS = 3;

/** Slide distance for the image crossfade, in px. Small on purpose: the
 *  transition should read as a dissolve with a nudge, not a carousel throw. */
const SLIDE_DISTANCE = 48;

/** Seconds a slide holds before auto-advancing. */
const AUTOPLAY_SECONDS = 5.5;

/** Seconds a slide holds after the visitor navigated to it by hand. Longer than
 *  AUTOPLAY_SECONDS so a deliberate choice is not snatched away a moment later.
 *  This is also what "resume after a few seconds of no interaction" means here:
 *  the clock restarts on the chosen slide and simply runs longer. */
const RESUME_SECONDS = 8;

/**
 * ONE EASING AND ONE CLOCK FOR THE WHOLE SWITCH.
 *
 * Every part of a package change — image, tab highlight, card contents, the
 * panel's height — runs on this curve, so the switch reads as a single
 * unhurried movement rather than several things arriving at different speeds.
 *
 * It is a symmetric ease-in-out on purpose. The site's other entrances use a
 * sharp ease-out ([0.22, 1, 0.36, 1]), which puts ~80% of the travel in the
 * first fifth of the duration: perfect for something appearing once, but on a
 * crossfade it reads as a snap-cut no matter how long the duration is. Easing
 * in AND out is what makes the dissolve feel gradual.
 */
const EASE_SWITCH = [0.65, 0, 0.35, 1] as const;

/** Image crossfade length. The outgoing and incoming layers overlap for all of
 *  it — AnimatePresence's default sync mode keeps both mounted — so there is
 *  never a blank frame between packages. */
const IMAGE_SECONDS = 0.75;

/** Tab highlight glide. Shorter than the image so the control you clicked
 *  acknowledges you first, but on the same curve so it belongs to the same
 *  movement. */
const TAB_SECONDS = 0.45;

/** How long the card contents wait before starting. Deliberately NOT zero and
 *  not IMAGE_SECONDS: the text begins while the image is still dissolving, a
 *  fifth of the way in, so the two overlap into one motion instead of running
 *  back to back. */
const CARD_LEAD_IN = 0.18;

/** A package name clipped to its first few words rather than mid-word. */
function shortName(pkg: PackageCardView): string {
  const words = pkg.name.trim().split(/\s+/);
  return words.length <= 3 ? pkg.name : `${words.slice(0, 3).join(" ")}…`;
}

/**
 * Labels for the whole tab row at once, rather than one per package in
 * isolation. A full package name is far too long for a pill, so the category is
 * the natural label — but two featured packages sharing a category would then
 * produce two identical tabs with no way to tell them apart. So a category is
 * only used when it is unique across the row; everything else falls back to the
 * clipped name.
 */
function buildTabLabels(packages: PackageCardView[]): string[] {
  const categoryCounts = new Map<string, number>();
  for (const pkg of packages) {
    if (pkg.categoryLabel) {
      categoryCounts.set(
        pkg.categoryLabel,
        (categoryCounts.get(pkg.categoryLabel) ?? 0) + 1
      );
    }
  }
  return packages.map((pkg) =>
    pkg.categoryLabel && categoryCounts.get(pkg.categoryLabel) === 1
      ? pkg.categoryLabel
      : shortName(pkg)
  );
}

/**
 * The pills under the package name. Real itinerary highlights are the best
 * copy; destinations and then inclusions are the fallbacks, so a package with
 * sparse data still gets a populated row instead of an empty gap.
 */
function highlightPills(pkg: PackageCardView): string[] {
  const source = [pkg.highlights, pkg.destinationNames, pkg.includes].find(
    (list) => list?.some((entry) => entry?.trim())
  );
  return (source ?? [])
    .map((entry) => entry?.trim())
    .filter((entry): entry is string => Boolean(entry))
    .slice(0, MAX_HIGHLIGHT_PILLS);
}

type Slide = {
  index: number;
  /** +1 leaves to the left, -1 to the right. */
  direction: number;
  /** Whether the visitor navigated here by hand, which buys the slide the
   *  longer RESUME_SECONDS hold. */
  manual: boolean;
};

export function FeaturedShowcase({ packages }: { packages: PackageCardView[] }) {
  const reduced = useHydratedReducedMotion();

  /* The section's ONE scroll progress, from <ShowcaseReveal>. Each piece of
     furniture below derives its own fade-and-rise from it with useTransform —
     arithmetic on a shared motion value, not a scroll listener per element.
     Outside that wrapper `revealActive` is false and everything renders in its
     finished state, which is also what the server and reduced motion get. */
  const {
    progress: revealProgress,
    photoScaleX,
    active: revealActive,
  } = useShowcaseReveal();
  const pillsStage = useStage(revealProgress, STAGE.pills);
  const cardStage = useStage(revealProgress, STAGE.card);
  const navStage = useStage(revealProgress, STAGE.nav);
  /* One per item in the glass card, in the order they arrive. Fixed count:
     hooks cannot be called from a loop whose length depends on the data. */
  const item0 = useStage(revealProgress, cardItemStage(0));
  const item1 = useStage(revealProgress, cardItemStage(1));
  const item2 = useStage(revealProgress, cardItemStage(2));
  const item3 = useStage(revealProgress, cardItemStage(3));
  const item4 = useStage(revealProgress, cardItemStage(4));
  const reveal = (stage: ReturnType<typeof useStage>) =>
    revealActive ? { opacity: stage.opacity, y: stage.y } : undefined;
  const [slide, setSlide] = useState<Slide>({
    index: 0,
    direction: 1,
    manual: false,
  });
  /** Hover or keyboard focus anywhere in the showcase. */
  const [paused, setPaused] = useState(false);

  const progress = useMotionValue(0);
  const clockRef = useRef<AnimationPlaybackControls | null>(null);
  const tabsRowRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef<HTMLButtonElement>(null);

  const count = packages.length;
  const safeIndex = count > 0 ? Math.min(slide.index, count - 1) : 0;

  const step = useCallback(
    (delta: number, manual: boolean) =>
      setSlide((current) => ({
        index: (current.index + delta + count) % count,
        direction: delta,
        manual,
      })),
    [count]
  );

  const goTo = useCallback(
    (next: number) =>
      setSlide((current) => ({
        index: next,
        direction: next >= current.index ? 1 : -1,
        manual: true,
      })),
    []
  );

  /* The clock, restarted from zero on every slide change — which is exactly the
     "manual navigation resets the timer" requirement, since a tab or an arrow
     changes the slide. Reduced motion opts out of auto-advance entirely:
     content that moves on its own is precisely what that setting asks us not to
     do, so there the showcase is manual-only. */
  useEffect(() => {
    if (reduced || count < 2) return;
    progress.set(0);
    const controls = animate(progress, 1, {
      duration: slide.manual ? RESUME_SECONDS : AUTOPLAY_SECONDS,
      ease: "linear",
      onComplete: () => step(1, false),
    });
    clockRef.current = controls;
    return () => {
      controls.stop();
      clockRef.current = null;
    };
  }, [slide, reduced, count, progress, step]);

  /* Declared AFTER the clock effect so that on a slide change React runs this
     one second: a slide arriving while the pointer is already inside the
     showcase is paused immediately rather than getting one free tick. */
  useEffect(() => {
    const controls = clockRef.current;
    if (!controls) return;
    if (paused) controls.pause();
    else controls.play();
  }, [paused, slide]);

  /**
   * Keeps the selected tab centred once the row is narrow enough to scroll.
   *
   * Scrolls the ROW, never the page. scrollIntoView() walks up the ancestor
   * chain and moves the document with it, which would fight the section's own
   * pin; scrollTo on the row itself cannot. offsetLeft/offsetWidth are layout
   * values rather than painted ones, so the arithmetic is unaffected by the
   * reveal's scale — the row is `relative` so those offsets are measured
   * against it.
   */
  useEffect(() => {
    const row = tabsRowRef.current;
    const tab = activeTabRef.current;
    if (!row || !tab) return;
    if (row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({
      left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2,
      behavior: reduced ? "auto" : "smooth",
    });
  }, [safeIndex, reduced]);

  if (count === 0) return null;

  const active = packages[safeIndex];
  const labels = buildTabLabels(packages);
  const pills = highlightPills(active);

  const imageTransition = reduced
    ? { duration: 0 }
    : { duration: IMAGE_SECONDS, ease: EASE_SWITCH };

  /* Direction-aware, so these must be VARIANTS rather than inline initial/exit
     objects: `custom` is only fed to variant functions. Under reduced motion
     the layers still swap, they just dissolve without travelling. */
  const imageVariants = reduced
    ? {
        enter: { opacity: 0, x: 0, scale: 1 },
        center: { opacity: 1, x: 0, scale: 1 },
        exit: { opacity: 0, x: 0, scale: 1 },
      }
    : {
        enter: (dir: number) => ({
          opacity: 0,
          x: dir > 0 ? SLIDE_DISTANCE : -SLIDE_DISTANCE,
          scale: 1.05,
        }),
        center: { opacity: 1, x: 0, scale: 1 },
        exit: (dir: number) => ({
          opacity: 0,
          x: dir > 0 ? -SLIDE_DISTANCE : SLIDE_DISTANCE,
          scale: 1.05,
        }),
      };

  /* Contents of the glass card. The container staggers its children, so the
     title, meta row, pills and price arrive in sequence rather than as one
     block. Under reduced motion every child starts settled. */
  const contentGroup = {
    hidden: {},
    visible: {
      transition: reduced
        ? { duration: 0 }
        : { staggerChildren: 0.075, delayChildren: CARD_LEAD_IN },
    },
    exit: {
      transition: reduced
        ? { duration: 0 }
        : { staggerChildren: 0.035, staggerDirection: -1 },
    },
  };

  const contentItem = reduced
    ? {
        hidden: { opacity: 1, y: 0 },
        visible: { opacity: 1, y: 0, transition: { duration: 0 } },
        exit: { opacity: 0, y: 0, transition: { duration: 0 } },
      }
    : {
        hidden: { opacity: 0, y: 14 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.45, ease: EASE_SWITCH },
        },
        exit: {
          opacity: 0,
          y: -8,
          transition: { duration: 0.28, ease: EASE_SWITCH },
        },
      };

  return (
    <div
      className="relative h-[460px] overflow-hidden bg-primary sm:h-[540px] lg:h-[620px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      /* Capture-phase focus so tabbing into ANY control in here pauses the
         rotation — a keyboard user reading the card should not have it swapped
         out from under them. */
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {/* ── Image layers ──────────────────────────────────────────────────
          Outgoing and incoming photo are both absolutely positioned on the same
          box, so they overlap and genuinely cross-fade instead of the container
          collapsing between them. */}
      <motion.div
        className="absolute inset-0"
        style={revealActive ? { scaleX: photoScaleX } : undefined}
      >
      <AnimatePresence initial={false} custom={slide.direction}>
        <motion.div
          key={safeIndex}
          custom={slide.direction}
          variants={imageVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={imageTransition}
          className="absolute inset-0"
        >
          <ImageWithFallback
            src={active.image}
            alt={active.imageAlt || active.name}
            className="h-full w-full object-cover"
          />
        </motion.div>
      </AnimatePresence>
      </motion.div>

      {/* Scrim. Dark at the bottom so the glass card holds contrast over a
          bright photo, plus a lighter wash up top for the tabs. */}
      <motion.div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0a1628]/85 via-[#0a1628]/25 to-[#0a1628]/45"
        style={revealActive ? { opacity: pillsStage.opacity } : undefined}
      />

      {/* ── Tabs + autoplay bar ───────────────────────────────────────────
          Capped in width and horizontally scrollable so a long row never runs
          under the arrow cluster in the opposite corner. */}
      <motion.div
        className="pointer-events-none absolute inset-x-0 top-5 flex flex-col items-center gap-2 px-[3.75rem] lg:px-32"
        style={reveal(pillsStage)}
      >
        <div
          ref={tabsRowRef}
          role="group"
          aria-label="Featured packages"
          className="pointer-events-auto relative flex max-w-full gap-1.5 overflow-x-auto rounded-full border border-white/15 bg-[#0a1628]/55 p-1.5 backdrop-blur-xl"
        >
          {packages.map((pkg, i) => {
            const selected = i === safeIndex;
            return (
              <button
                key={pkg.id || i}
                ref={selected ? activeTabRef : null}
                type="button"
                aria-current={selected ? "true" : undefined}
                onClick={() => goTo(i)}
                className="relative whitespace-nowrap rounded-full px-4 py-2 text-[11px] font-bold uppercase tracking-wider"
              >
                {/* ONE shared element moved between tabs by layoutId, rather
                    than a highlight per tab faded in and out. That is what
                    makes the gold pill glide to the tab you picked. */}
                {selected && (
                  <motion.span
                    layoutId="showcase-tab-highlight"
                    className="absolute inset-0 rounded-full bg-accent"
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { duration: TAB_SECONDS, ease: EASE_SWITCH }
                    }
                  />
                )}
                <span
                  className={`relative z-10 transition-colors duration-300 ease-out ${
                    selected ? "text-primary" : "text-white/75 hover:text-white"
                  }`}
                >
                  {labels[i]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Autoplay fill. Driven by the same motion value as the clock, so it is
            a readout of the real remaining time — it freezes exactly where it
            was when the pointer enters and carries on from there. */}
        {!reduced && count > 1 && (
          <div className="pointer-events-auto h-[2px] w-full max-w-[220px] overflow-hidden rounded-full bg-white/20">
            <motion.div
              className="h-full origin-left rounded-full bg-accent"
              style={{ scaleX: progress }}
            />
          </div>
        )}
      </motion.div>

      {/* ── Arrows ────────────────────────────────────────────────────────
          Top-right on small screens, where the info card spans the full width
          of the bottom edge; bottom-right from lg up, beside the card. */}
      <motion.div
        className="absolute right-5 top-5 flex items-center gap-3 lg:bottom-10 lg:right-10 lg:top-auto"
        style={reveal(navStage)}
      >
        <span className="hidden text-xs font-bold tabular-nums text-white/70 lg:inline">
          {safeIndex + 1} / {count}
        </span>
        <button
          type="button"
          onClick={() => step(-1, true)}
          aria-label="Previous package"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-[#0a1628]/55 text-white backdrop-blur-xl transition-colors duration-300 ease-out hover:bg-accent hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => step(1, true)}
          aria-label="Next package"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-[#0a1628]/55 text-white backdrop-blur-xl transition-colors duration-300 ease-out hover:bg-accent hover:text-primary"
        >
          <ArrowRight className="h-4 w-4" />
        </button>
      </motion.div>

      {/* ── Glass info card ───────────────────────────────────────────────
          The PANEL persists and only its contents swap, so the glass never
          blinks out between packages. `layout` lets its height glide between
          packages of different title length and pill count, and popLayout takes
          the outgoing contents out of flow immediately so the incoming ones can
          lay out at once — with mode="wait" the panel would collapse to its
          padding during the gap and snap back open. */}
      <motion.div
        className="absolute bottom-5 left-5 right-5 lg:bottom-10 lg:left-10 lg:right-auto lg:w-[28rem]"
        style={reveal(cardStage)}
      >
      <motion.div
        layout={!reduced}
        transition={
          reduced ? { duration: 0 } : { duration: 0.55, ease: EASE_SWITCH }
        }
        className="rounded-2xl border border-white/15 bg-[#0a1628]/70 p-6 backdrop-blur-xl lg:p-7"
      >
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={safeIndex}
            variants={contentGroup}
            initial="hidden"
            animate="visible"
            exit="exit"
            aria-live="polite"
          >
            {active.categoryLabel && (
              <motion.div style={reveal(item0)}>
                <motion.p
                  variants={contentItem}
                  className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-accent"
                >
                  {active.categoryLabel}
                </motion.p>
              </motion.div>
            )}

            <motion.div style={reveal(item1)}>
              <motion.h3
                variants={contentItem}
                className="mb-3 text-2xl font-bold leading-tight text-white lg:text-3xl"
              >
                {active.name}
              </motion.h3>
            </motion.div>

            <motion.div style={reveal(item2)}>
            <motion.div
              variants={contentItem}
              className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-white/75"
            >
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                {active.durationLabel}
                {active.nightsLabel && ` / ${active.nightsLabel}`}
              </span>
              {active.route && (
                <span className="flex min-w-0 items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{active.route}</span>
                </span>
              )}
            </motion.div>
            </motion.div>

            {pills.length > 0 && (
              <motion.div style={reveal(item3)}>
              <motion.div
                variants={contentItem}
                className="mb-5 flex flex-wrap gap-2"
              >
                {pills.map((pill) => (
                  <span
                    key={pill}
                    className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-white/85"
                  >
                    {pill}
                  </span>
                ))}
              </motion.div>
              </motion.div>
            )}

            <motion.div style={reveal(item4)}>
            <motion.div
              variants={contentItem}
              className="flex flex-wrap items-end justify-between gap-4 border-t border-white/15 pt-4"
            >
              <div>
                <p className="mb-0.5 text-[10px] font-bold uppercase tracking-wider text-white/60">
                  From
                </p>
                <p className="text-2xl font-extrabold leading-none text-white">
                  {packagePriceLabel(active.basePrice, active.currency)}
                </p>
              </div>
              <Link
                href={`/detail/${active.id}`}
                className="shrink-0 rounded-full bg-accent px-6 py-3 text-xs font-bold uppercase tracking-wider text-primary transition-[background-color,transform] duration-300 ease-out hover:-translate-y-0.5 hover:bg-accent/90 motion-reduce:transform-none"
              >
                View Details
              </Link>
            </motion.div>
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </motion.div>
      </motion.div>
    </div>
  );
}
