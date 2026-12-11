"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValueEvent,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import Link from "next/link";
import { Binoculars, MapPin } from "lucide-react";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import { clamp01, lerp, smooth, STICKY_TOP } from "@/components/motion/pin";
import { RevealGroup, RevealItem, useHydratedReducedMotion } from "@/components/motion/Reveal";
import { useHeadingEntrance } from "@/components/motion/useHeadingEntrance";
import { useParallaxY, parallaxOverscanScale } from "@/components/ui/use-parallax";
import type { UiListing } from "@/lib/mappers/listings";

/**
 * A subtle extra drift on SlidePhoto's photo layer, on top of (not instead
 * of) the pin/scrub transform/opacity/borderRadius already on its wrapper.
 *
 * NOT useParallaxY: a slide inside this pinned stage doesn't meaningfully
 * "cross the viewport" the way an ordinary scrolling image does — it's
 * reparented between fixed slots by the stage's own scrub. What DOES move
 * continuously is `distance` (index - pos), already computed in SlidePhoto,
 * so the drift is a second useTransform off that SAME value — no new scroll
 * observer, and the existing transform/borderRadius/opacity are untouched.
 * PinnedSequence never mounts under reduced motion (see the gate in
 * SafariSequence), so unlike StaysShowcase's equivalent this needs no
 * `reduced` branch of its own.
 */
const SAFARI_PHOTO_PARALLAX_STRENGTH = 5;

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
 * its dependencies changes afterwards. PinnedSequence is ALWAYS mounted
 * whenever there are 2+ safaris (see SafariSequence below) rather than being
 * swapped in by a `mounted`/breakpoint/reduced-motion flag: a flag like that
 * flips from a client-only effect, so the element carrying `target` would not
 * exist on PinnedSequence's own first render, and depending on how much else
 * on the page is scheduling its own scroll observers in the same tick, framer
 * can end up throwing "Target ref is defined but not hydrated" instead of the
 * quieter failure this comment used to describe. Mounting it unconditionally
 * means its wrapper is already in the tree the instant useScroll's layout
 * effect runs, full stop. SafariStack is ALSO always mounted alongside it now
 * — CSS (`hidden md:block motion-reduce:md:hidden` here, the inverse on
 * SafariStack) picks exactly one, the same mechanism StaysShowcase.tsx uses
 * for its own pinned-vs-list split.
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
 * SELF-CONTAINED. Its own ref, its own useScroll. It shares no state with the
 * hero, the navbar or any other section.
 */

/**
 * The section's gold for small text: the park line and the "Safari Highlights"
 * caption, both 11-12px.
 *
 * A token in globals.css next to --gold, which is untouched — on cream the
 * brand --gold reaches only 2.0:1, while small text needs 4.5:1, which is what
 * --gold-deep-text is cut to.
 *
 * Its sibling --gold-deep (#a8873a, 3.0:1, for LARGE gold text) no longer has a
 * consumer here: it dressed the eyebrow and its underline rule, and the section
 * now carries a single navy heading instead. The token is left in the palette
 * rather than removed, since it is the documented value to reach for the next
 * time large gold text lands on cream.
 */
const GOLD_DEEP_TEXT = "text-[color:var(--gold-deep-text)]";

/**
 * The copy block's entrance.
 *
 * Plays when the section first settles on a slide and REPLAYS every time the
 * active safari changes — it is driven by `isActive` rather than a React key,
 * because each SlideCopy renders one fixed safari for the life of the section,
 * so a key on the safari's id would never change and never re-fire.
 *
 * Completely separate from the scroll maths. The outer SlideCopy element keeps
 * its `pos`-derived opacity and its own centring transform; these variants live
 * on nested elements, so the two never write the same property.
 *
 * Under reduced motion the x offsets collapse to 0 and only opacity animates.
 */
const ENTRANCE_DURATION = 0.6;
const ENTRANCE_X_TITLE = 48;
const ENTRANCE_X_SUPPORTING = 24;

/*
 * The section heading's arrival is SCROLL-LINKED rather than timed: it is a
 * pure function of scroll position over the window between the section's top
 * entering the viewport and the stage being pinned with the first slide
 * settled, so it tracks the wheel exactly and runs backwards when you scroll
 * back.
 *
 * The throw and the fade themselves now live in motion/useHeadingEntrance,
 * shared with the Stays showcase so the two headings arrive identically. The
 * scroll WINDOW is still this section's own — see headingProgress below.
 */

/**
 * THE SECTION ENTRANCE — the whole first slide arriving as one choreographed
 * move, not just the heading.
 *
 * It rides the SAME scroll reading the heading does (`headingProgress`, the
 * window between the section's top entering the viewport and the stage pinning)
 * and the same smoothing, so everything is one gesture and all of it reverses
 * when you scroll back up.
 *
 * WHY THIS CANNOT COLLIDE WITH THE SLIDE MACHINERY, which is the whole trick:
 *
 *   1. SEPARATE SCROLL WINDOW. The sequence's own useScroll is
 *      ["start start", "end end"] and reads 0 for the entire time the entrance
 *      is running — the stage has not pinned yet. The entrance's window is
 *      ["start end", "start start"] and reads 1 for the entire time the stage
 *      is pinned. The two are never both moving.
 *   2. SEPARATE ELEMENTS. Every entrance lives on a wrapper of its own, never
 *      on an element that already animates. The photo layers keep their
 *      translate/scale/radius, the copy block keeps its pos-driven opacity and
 *      nudge, and the per-slide variant cascade keeps its own wrapper.
 *      Nesting composes the transforms and multiplies the opacities, so no two
 *      systems ever write the same property.
 *   3. INSIDE THE MEASURED BOX. The photo entrance wrapper sits INSIDE
 *      centreSlotRef, not around it. The geometry effect reads that element's
 *      getBoundingClientRect once on mount; a transform on an ancestor of it
 *      would be captured in that measurement and every dx/dy for the rest of
 *      the section would be wrong.
 *
 * ORDER, as step indices. Each step starts ENTRANCE_STAGGER later than the one
 * before and runs for ENTRANCE_SPAN, so the last of them is finished by 0.85 —
 * comfortably before the stage pins at 1.0.
 */
const ENTRANCE_STAGGER = 0.05;
const ENTRANCE_SPAN = 0.5;

const STEP_IMAGE = 1;
const STEP_LABEL = 2;
const STEP_TITLE = 3;
const STEP_DESC = 4;
const STEP_META = 5;
const STEP_CTA = 6;
/** The corner thumbnails and the caption, last and quietest. */
const STEP_FURNITURE = 7;

/** The image comes from the left, the copy from the right, the furniture only
 *  lifts. */
const ENTRANCE_IMAGE_X = -80;
const ENTRANCE_IMAGE_SCALE_FROM = 0.96;
const ENTRANCE_COPY_X = 60;
const ENTRANCE_FURNITURE_Y = 16;

/**
 * Heading size in the pinned sequence.
 *
 * It is ALLOWED to run past the text column's right-hand edge — the column is
 * sized for the body copy, and holding the heading to it would have capped the
 * heading at about 3.4vw. What actually bounds the ramp is the next-slide
 * thumbnail in the bottom-right corner: the string is about 8.6em wide, and at
 * 3.8vw it clears that thumbnail by 21px at 1024 and 96px at 1920.
 *
 * The 4.5rem ceiling is reached at 1184px and above, so 72px is the largest it
 * is ever set — 4vw would exceed the ceiling from 1125px up and so would make
 * no difference above that.
 */
const HEADING_FONT_SEQUENCE = "clamp(2rem, 3.8vw, 4.5rem)";

/**
 * Heading size everywhere else — the stacked mobile presentation and the
 * section's loading and empty states. Those have the full column width to
 * themselves, so this is sized for readability on a phone instead of being
 * bounded by a neighbour.
 */
const HEADING_FONT_STACK = "clamp(2rem, 6vw, 2.75rem)";

/** Painted corner radii, px — the centre photo and a thumbnail. */
const RADIUS_CENTRE = 16;
const RADIUS_THUMB = 10;

/** Thumbnail slot size, px. The painted thumbnail is the centre photo scaled to
 *  this width — about 0.19 at 1920 and nearer 0.26 at common laptop widths,
 *  since the centre photo is sized from the viewport while this is a constant —
 *  and at 4:5 that is the ~110x138 the design calls for. Raised from 90 when
 *  the centre card grew, which would otherwise have left the corners reading as
 *  specks against it. */
const THUMB_WIDTH = 110;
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

/**
 * The centre photograph's ceiling.
 *
 * Its real height is usually whatever the stage has left after the heading — it
 * fills the row it sits in — so on most viewports this is not the binding
 * constraint at all. The two halves guard different failures:
 *
 *   38vw  stops the card group outgrowing the 1200px content column on a wide
 *         monitor. Dropping it is not an option: at 768x1024 the leftover row
 *         height alone would make the group 860px wide inside a 691px column.
 *   70vh  stops it outgrowing a short viewport.
 *
 * Width follows from the 4:5 ratio, so there is nothing to keep in sync. Raised
 * from a flat 30vw, which capped the card well below the space available.
 */
const CENTRE_MAX_HEIGHT = "min(70vh, 38vw)";

/**
 * THE SECTION'S ONE CONTENT COLUMN.
 *
 * Everything on the stage is positioned from this single inset: the heading,
 * the centre card group, the two thumbnail marker slots and the "Safari
 * Highlights" caption. That is the whole point of it — the caption and the
 * thumbnails are absolutely positioned against the stage while the heading and
 * the card group sit in normal flow, and before this each used its own gutter
 * (5vw and 6vw), so the caption sat hard against the viewport's left edge and
 * the thumbnail against its right while the card group floated somewhere in
 * between. The section read as three unrelated pieces rather than one
 * composition.
 *
 * A 1200px column, centred, degrading to a 5vw gutter once the viewport is
 * narrower than that — which is the gutter the thumbnails already used, so
 * nothing below 1200px moves at all.
 *
 * Written as a viewport calc rather than a `max-width` + `mx-auto` wrapper
 * because the absolutely-positioned furniture has to share these exact edges,
 * and an auto-margin box cannot hand its edges to an absolute sibling.
 */
const CONTENT_GUTTER = "max(5vw, calc((100vw - 1200px) / 2))";

/**
 * THE OUTER COLUMN, for the furniture only: the two corner thumbnails and the
 * "Safari Highlights" caption.
 *
 * The furniture used to share CONTENT_GUTTER with the card group, which at 1920
 * put the top-left thumbnail's right edge ON the photograph. The first fix
 * overcorrected and pushed everything almost to the viewport's edges — 15px at
 * 1024 — which left the caption underneath the dev-tools badge in the corner
 * and the thumbnails looking detached from the composition.
 *
 * So this is a straight linear ramp between two measured ends rather than a
 * vw multiple or a column width: 20px at 1024, where the card group needs
 * nearly all of the slack to keep 48px off the left thumbnail, rising to 141px
 * at 1920, where the group has slack to spare. Those are the two points the
 * clearances are actually tight at; everything between them follows.
 *
 * Still always narrower than CONTENT_GUTTER, which is what keeps the furniture
 * outside the card group's column.
 */
const OUTER_GUTTER =
  "clamp(20px, calc(20px + (100vw - 1024px) * 0.135), 180px)";

/**
 * THE STAGE'S VERTICAL BUDGET, expressed as the gaps themselves.
 *
 * It used to be a single `pb-[12vh]` on the card row, with the photograph
 * centred in whatever that left over. The trouble with that is that the two
 * gaps it produces are not independent: the photo ended up 11px under the
 * navbar and 118px clear of the bottom, because the padding came off the bottom
 * only and the leftover then split evenly.
 *
 * Naming both gaps instead makes each one say what it is:
 *
 *   CAPTION_BOTTOM       where the caption and the two thumbnails sit, measured
 *                        from the viewport's bottom edge
 *   CARD_TOP_GAP         clear air between the navbar and the photograph
 *   CARD_BOTTOM_GAP      clear air between the photograph and the caption line
 *
 * The row's bottom padding is then DERIVED — caption offset, plus the caption's
 * own line box, plus the gap wanted above it — so the gap is a real number of
 * pixels at any viewport height rather than a vh fraction that drifts.
 *
 * Where the photograph is smaller than the space this leaves (it is capped by
 * CENTRE_MAX_HEIGHT), items-center splits the difference, so both gaps grow
 * together and the group reads as centred in the visible area.
 */
const CAPTION_BOTTOM = "5vh";
const CAPTION_LINE_HEIGHT = "16px";
const CARD_TOP_GAP = "clamp(28px, 5vh, 48px)";
const CARD_BOTTOM_GAP = "clamp(48px, 7vh, 68px)";

/** The row's bottom padding: everything below the photograph. */
const CARD_ROW_PADDING_BOTTOM =
  `calc(${CAPTION_BOTTOM} + ${CAPTION_LINE_HEIGHT} + ${CARD_BOTTOM_GAP})`;

/**
 * How far LEFT the card group sits from the centre of the content column.
 *
 * Applied as a transform on the group rather than as extra right-hand padding.
 * Padding would shrink the row's content box, and the text column is already
 * sized to the heading it carries — it has no width to give back. A transform
 * moves the group without resizing anything, and because the thumbnail slots
 * are positioned against the STAGE rather than against this row, they do not
 * move with it. The measuring effect reads post-transform rects, so the slide
 * geometry follows automatically.
 *
 * Scaled off the viewport so it fades out as the layout tightens: 50px at 1920,
 * about 29px at 1536, and nothing at all by 1024, where the group needs every
 * pixel of its slack to stay clear of the left thumbnail.
 *
 * Written already-negative, as the translate value itself, rather than as a
 * magnitude negated at the point of use: `calc(-1 * clamp(...))` is valid CSS
 * but an invalid inline transform is dropped silently by the browser, and a
 * silently un-nudged layout is exactly the kind of failure that is hard to
 * spot. clamp()'s bounds are in ascending order here, as it requires.
 */
const GROUP_NUDGE = "clamp(-50px, calc((100vw - 1024px) * -0.056), 0px)";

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

/** One entrance: in from the right, after `delay`. `distance` 0 for reduced
 *  motion, which leaves a plain cross-fade. */
function entranceVariants(distance: number, delay: number, reduced: boolean) {
  return {
    out: { opacity: 0, x: reduced ? 0 : distance },
    in: {
      opacity: 1,
      x: 0,
      transition: {
        duration: reduced ? 0.2 : ENTRANCE_DURATION,
        delay: reduced ? 0 : delay,
        ease: [0.16, 1, 0.3, 1] as const,
      },
    },
  };
}

/**
 * "from $100" / "from LKR 500".
 *
 * Currency is printed from the record rather than assumed: the safari list
 * genuinely mixes USD and LKR, so a hardcoded "$" would misprice a listing.
 */
function formatFromPrice(
  price: number | null | undefined,
  currency: string | null | undefined
): string | null {
  if (typeof price !== "number" || price <= 0) return null;
  const amount = Math.round(price).toLocaleString();
  return currency === "USD" ? `from $${amount}` : `from ${currency} ${amount}`;
}

/**
 * The meta row under the description: only facts the record actually carries.
 *
 * Every entry is dropped when its field is null, so a sparse listing shows a
 * shorter row rather than "undefined" or an invented default. Nothing here is
 * computed or guessed.
 */
function safariMeta(safari: UiListing): string[] {
  const park = safari.park ?? safari.location;
  return [
    safari.durationLabel,
    park || null,
    formatFromPrice(safari.price, safari.baseCurrency),
    safari.groupSize ? `up to ${safari.groupSize}` : null,
  ].filter((entry): entry is string => Boolean(entry));
}

/**
 * One step of the section entrance.
 *
 * A wrapper and nothing else: it owns its own transform and opacity and leaves
 * whatever it wraps completely alone — see the note on ENTRANCE_STAGGER for why
 * that separation is what keeps it clear of the slide machinery.
 *
 * Under reduced motion the offsets and the scale collapse and only the opacity
 * moves.
 */
function Entrance({
  progress,
  step,
  x = 0,
  y = 0,
  scaleFrom = 1,
  className,
  style,
  children,
}: {
  progress: MotionValue<number>;
  step: number;
  x?: number;
  y?: number;
  scaleFrom?: number;
  className?: string;
  /** Merged UNDER the animated values, so a caller can position the wrapper
   *  without being able to clobber its transform or opacity. */
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const reduced = Boolean(useHydratedReducedMotion());

  /* smooth() is this section's own easing — the same smoothstep the heading and
     the slide journeys run through. Deliberately not a spring: a spring would
     lag the wheel and overshoot on reversal. */
  const eased = useTransform(progress, (p) =>
    smooth(clamp01((p - step * ENTRANCE_STAGGER) / ENTRANCE_SPAN))
  );

  const tx = useTransform(eased, (t) => (reduced ? 0 : (1 - t) * x));
  const ty = useTransform(eased, (t) => (reduced ? 0 : (1 - t) * y));
  const scale = useTransform(eased, (t) =>
    reduced ? 1 : lerp(scaleFrom, 1, t)
  );
  const transform = useMotionTemplate`translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;

  return (
    <motion.div
      className={className}
      style={{ ...style, opacity: eased, transform }}
    >
      {children}
    </motion.div>
  );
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
  entrance,
  geometryRef,
  eager,
}: {
  safari: UiListing;
  index: number;
  pos: MotionValue<number>;
  entrance: MotionValue<number>;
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

  /* The photo layer's own subtle parallax — see SAFARI_PHOTO_PARALLAX_STRENGTH.
     Clamped to ±1 slide-step so a slide parked well off to the side, already
     faded by `opacity` above, can never drift further than the paired
     overscan scale covers. */
  const photoParallaxY = useTransform(distance, (d) => {
    const clamped = Math.max(-1, Math.min(1, d));
    return `${clamped * SAFARI_PHOTO_PARALLAX_STRENGTH}%`;
  });

  /* Slide 0 is the centre photograph and comes in from the left; every other
     slide is parked on a corner thumbnail at this point, so it only lifts and
     fades, last of all. */
  const isCentre = index === 0;

  return (
    /* The entrance wrapper is INSIDE centreSlotRef — see the note on
       ENTRANCE_STAGGER. Putting it outside would corrupt the geometry
       measurement for the life of the section. */
    <Entrance
      progress={entrance}
      step={isCentre ? STEP_IMAGE : STEP_FURNITURE}
      x={isCentre ? ENTRANCE_IMAGE_X : 0}
      y={isCentre ? 0 : ENTRANCE_FURNITURE_Y}
      scaleFrom={isCentre ? ENTRANCE_IMAGE_SCALE_FROM : 1}
      className="absolute inset-0"
    >
    <motion.div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden will-change-transform"
      style={{ transform, borderRadius, opacity }}
    >
      {/* A listing with no photograph of its own falls back, in the mapper, to
          ONE shared stock image — so without this check several slides and both
          corner thumbnails show the same photo and the sequence looks broken
          rather than sparse. A neutral block is the honest rendering. */}
      {safari.hasImage ? (
        <motion.div
          className="absolute inset-0 will-change-transform"
          style={{
            y: photoParallaxY,
            scale: parallaxOverscanScale(SAFARI_PHOTO_PARALLAX_STRENGTH),
          }}
        >
          <ImageWithFallback
            src={safari.image}
            alt=""
            loading={eager ? undefined : "lazy"}
            className="h-full w-full object-cover"
          />
        </motion.div>
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-primary/10">
          <Binoculars
            className="h-1/4 w-1/4 text-primary/25"
            aria-hidden="true"
          />
        </div>
      )}
    </motion.div>
    </Entrance>
  );
}

/** One slide's copy block. Same reasoning as SlidePhoto for being its own
 *  component. */
function SlideCopy({
  safari,
  index,
  pos,
  entrance,
  isActive,
}: {
  safari: UiListing;
  index: number;
  pos: MotionValue<number>;
  entrance: MotionValue<number>;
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

  /* Just the entrance nudge now. The -50% that used to be folded in here is
     gone: the block no longer centres itself on the column, because the column
     centres the heading and this stack TOGETHER as one group (see the copy
     column). Every slide is placed in the same single grid cell, so they
     overlay without being taken out of flow, and the cell gives the stack a
     real height for that centring to work from. */
  const transform = useMotionTemplate`translate3d(0, ${y}px, 0)`;

  const reduced = Boolean(useHydratedReducedMotion());
  const meta = safariMeta(safari);
  /* The park, not the pickup town — see UiListing.park. Falls back to the
     listing's location when the record names no park. */
  const place = safari.park ?? safari.location;

  return (
    <motion.div
      className="min-w-0"
      style={{
        /* All slides share one cell, so the stack is as tall as the tallest of
           them and never reflows as the sequence hands over. */
        gridArea: "1 / 1",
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
      {/* THE ENTRANCE, and nothing else. This wrapper owns no position: the
          element above is still the one the scroll maths moves, and these
          children only ever animate their own x/opacity. `animate` is bound to
          isActive so the cascade replays on every hand-over. */}
      <motion.div
        initial={false}
        animate={isActive ? "in" : "out"}
        className="min-w-0"
      >
        {/* Each copy element gets its own entrance wrapper, so the
            section-entrance slide and the per-slide variant cascade sit on
            different elements and never contend for a transform. */}
        <Entrance progress={entrance} step={STEP_LABEL} x={ENTRANCE_COPY_X}>
          <motion.p
            variants={entranceVariants(ENTRANCE_X_SUPPORTING, 0.08, reduced)}
            className={`mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] ${GOLD_DEEP_TEXT}`}
          >
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            {place}
          </motion.p>
        </Entrance>

        {/* TWO LINES, always exactly two.
            line-clamp rather than the single ellipsised line this was: at this
            size one line holds about 23-26 characters, and the real titles run
            to 35 and 38, so every long one was being cut mid-word. Two lines
            hold 47-53 and nothing truncates at all.

            The min-height is the part that matters for the layout: it reserves
            BOTH lines whether or not the title needs them, so a short title and
            a long one produce the same block height. Without it the block would
            change height between slides, and since each copy block is centred
            on its own height, the description, meta row and button would sit at
            a different y on every hand-over. 2.5em is exactly two lines at
            leading-tight (1.25). */}
        <Entrance progress={entrance} step={STEP_TITLE} x={ENTRANCE_COPY_X}>
          <motion.h3
            variants={entranceVariants(ENTRANCE_X_TITLE, 0, reduced)}
            title={safari.title}
            className="mb-4 line-clamp-2 min-h-[2.5em] min-w-0 font-bold leading-tight text-primary"
            style={{ fontSize: "clamp(1.75rem, 2.2vw, 2.75rem)" }}
          >
            {safari.title}
          </motion.h3>
        </Entrance>

        <Entrance progress={entrance} step={STEP_DESC} x={ENTRANCE_COPY_X}>
          <motion.p
            variants={entranceVariants(ENTRANCE_X_SUPPORTING, 0.16, reduced)}
            className="mb-5 line-clamp-3 text-[1.0625rem] leading-relaxed text-foreground/80"
          >
            {safari.description}
          </motion.p>
        </Entrance>

        {/* Real fields only — duration, park, from-price, group size — each
            omitted when the record does not carry it. */}
        {meta.length > 0 && (
          <Entrance progress={entrance} step={STEP_META} x={ENTRANCE_COPY_X}>
          <motion.ul
            variants={entranceVariants(ENTRANCE_X_SUPPORTING, 0.16, reduced)}
            className="mb-8 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold text-foreground/70"
          >
            {meta.map((entry, index) => (
              <li key={entry} className="flex items-center gap-3">
                {index > 0 && (
                  <span aria-hidden="true" className="text-foreground/25">
                    ·
                  </span>
                )}
                {entry}
              </li>
            ))}
          </motion.ul>
          </Entrance>
        )}

        <Entrance progress={entrance} step={STEP_CTA} x={ENTRANCE_COPY_X}>
        <motion.div variants={entranceVariants(0, 0.24, reduced)}>
          <Link
            href={listingHref(safari)}
            /* A primary button now, matching "Explore More Packages" in
               geometry and type — navy fill, pill, uppercase tracking — with
               gold rather than white lettering. */
            className="inline-block rounded-full bg-primary px-11 py-[1.125rem] text-[0.9375rem] font-bold uppercase tracking-widest text-accent shadow-lg transition-[background-color,box-shadow,transform] duration-300 ease-out hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-xl active:translate-y-0 motion-reduce:transform-none"
          >
            Discover the Experience
          </Link>
        </motion.div>
        </Entrance>
      </motion.div>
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
  fontSize = HEADING_FONT_STACK,
  progress,
}: {
  className?: string;
  style?: React.CSSProperties;
  fontSize?: string;
  /**
   * Scroll progress over the heading's own arrival window, 0 to 1. Supplied by
   * the pinned sequence; omitted by the stacked, loading and empty
   * presentations, which have no such window and render the heading settled.
   */
  progress?: MotionValue<number>;
}) {
  /* The arrival itself is shared with the Stays showcase — see
     useHeadingEntrance. Only the copy and the size ramp are this section's. */
  const { transform, opacity } = useHeadingEntrance(progress);

  return (
    /* ONE heading, left-aligned, and nothing else. A gold eyebrow, a gold
       underline rule and a subtitle used to sit around it, centred over the
       page; between them they took roughly 73px out of a fixed 100vh budget
       that the photograph wanted far more than a restatement of the heading
       did. In the sequence this now sits inside the text column, so its left
       edge is the same one the park label, title and description below start
       from.

       whitespace-nowrap because the brief is that it must never wrap: the two
       font ramps above are each bounded by the width of the column they sit in,
       so the string fits with slack at every width this renders at. */
    <div className={className} style={style}>
      <motion.h2
        className="whitespace-nowrap font-bold leading-tight text-primary"
        /* Same family, weight and colour as "Why Travel Ready Tours". */
        style={{ fontSize, opacity, transform }}
      >
        Safari Experiences
      </motion.h2>
    </div>
  );
}

/**
 * The stacked presentation: one photo above its copy, in normal flow. This is
 * what mobile gets, what reduced motion gets, and what renders on the server —
 * so the section is complete and readable in every case where the sequence
 * cannot run. Always mounted alongside PinnedSequence now (see SafariSequence
 * below); its own `md:hidden motion-reduce:md:block` is the other half of the
 * CSS pair that picks exactly one of the two.
 */
/**
 * SafariStack's photo — its own component (not inlined in the `.map()`
 * below) since it needs its own ref and useParallaxY call. Not pinned/
 * scrubbed (SafariStack is the non-pinned/narrow/reduced-motion presentation
 * — see SafariSequence), so unlike SlidePhoto this genuinely crosses the
 * viewport in normal scroll and the ordinary useParallaxY range applies;
 * reduced motion is handled by the hook itself.
 */
function SafariStackPhoto({ safari }: { safari: UiListing }) {
  const photoRef = useRef<HTMLDivElement>(null);
  const photoParallaxY = useParallaxY(photoRef, {
    strength: SAFARI_PHOTO_PARALLAX_STRENGTH,
  });

  if (!safari.hasImage) {
    return (
      <div className="flex aspect-[4/5] w-full items-center justify-center bg-primary/10">
        <Binoculars className="h-16 w-16 text-primary/25" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div ref={photoRef} className="relative aspect-[4/5] w-full overflow-hidden">
      <motion.div
        className="absolute inset-0 will-change-transform"
        style={{
          y: photoParallaxY,
          scale: parallaxOverscanScale(SAFARI_PHOTO_PARALLAX_STRENGTH),
        }}
      >
        <ImageWithFallback
          src={safari.image}
          alt={safari.title}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      </motion.div>
    </div>
  );
}

function SafariStack({
  safaris,
  className = "",
}: {
  safaris: UiListing[];
  /** The `md:hidden motion-reduce:md:block` half of the CSS pair, passed by
   *  SafariSequence only when PinnedSequence is also mounted alongside this —
   *  the single-safari case below 2 items renders this alone, with no sibling
   *  for the breakpoint to pick between, so it must stay plain there. */
  className?: string;
}) {
  return (
    <div className={`mx-auto flex max-w-[560px] flex-col gap-16 px-4 sm:px-6 lg:px-8 py-16 ${className}`}>
      <SafariHeading />
      {safaris.map((safari, index) => {
        const meta = safariMeta(safari);
        return (
        <article key={safari.id || index}>
          {/* The stacked presentation gets a VIEWPORT cascade rather than the
              pinned section's scroll-linked entrance — there is no pin here to
              measure progress against. <RevealGroup> fires once on intersection
              and staggers its children; <RevealItem kind="right"> gives the copy
              the same from-the-right direction the desktop entrance uses, so the
              two read as one idea at two scales. Both are already
              reduced-motion aware. The group's stagger is the site-wide 0.1s. */}
          <RevealGroup>
            <RevealItem
              kind="up"
              distance={24}
              className="mb-6 overflow-hidden rounded-2xl"
            >
              <SafariStackPhoto safari={safari} />
            </RevealItem>

            <RevealItem
              kind="right"
              distance={28}
              className={`mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] ${GOLD_DEEP_TEXT}`}
            >
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
              {safari.park ?? safari.location}
            </RevealItem>

            {/* TWO lines here, not one: this is the narrow-viewport
                presentation, where a single ellipsised line would have to be
                set so small to fit that it stops being readable. */}
            <RevealItem kind="right" distance={28} className="mb-3">
              <h3
                className="line-clamp-2 text-2xl font-bold leading-tight text-primary"
                title={safari.title}
              >
                {safari.title}
              </h3>
            </RevealItem>

            <RevealItem
              kind="right"
              distance={28}
              className="mb-4 line-clamp-4 text-base leading-relaxed text-foreground/80"
            >
              {safari.description}
            </RevealItem>

            {meta.length > 0 && (
              <RevealItem kind="right" distance={28} className="mb-6">
                <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-foreground/70">
                  {meta.map((entry, entryIndex) => (
                    <li key={entry} className="flex items-center gap-3">
                      {entryIndex > 0 && (
                        <span aria-hidden="true" className="text-foreground/25">
                          ·
                        </span>
                      )}
                      {entry}
                    </li>
                  ))}
                </ul>
              </RevealItem>
            )}

            <RevealItem kind="right" distance={20}>
              <Link
                href={listingHref(safari)}
                className="inline-block rounded-full bg-primary px-8 py-3.5 text-sm font-bold uppercase tracking-widest text-accent shadow-lg transition-colors hover:bg-primary/90"
              >
                Discover the Experience
              </Link>
            </RevealItem>
          </RevealGroup>
        </article>
        );
      })}
    </div>
  );
}

/**
 * The pinned sequence itself.
 *
 * Always mounted (whenever there are 2+ safaris — see SafariSequence below)
 * rather than swapped in by a flag, so its wrapper exists on this component's
 * very first render; see the note at the top about useScroll and the null
 * ref. There is deliberately no early return anywhere in this component: the
 * wrapper it measures must exist unconditionally. CSS, not JS, hides it below
 * the breakpoint or under reduced motion.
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
   * A SECOND, INDEPENDENT scroll reading for the heading alone.
   *
   * Same element, a different window: 0 as the wrapper's top meets the
   * viewport's BOTTOM — the moment the section begins to appear — and 1 as its
   * top meets the viewport's top, which is the frame the stage pins on with the
   * first slide settled. That is exactly the heading's arrival.
   *
   * Its own useScroll on purpose. It produces its own MotionValue, so nothing
   * here can reach `pos`, the slide transforms or the thumbnail geometry: the
   * two readings only happen to measure the same element.
   */
  const { scrollYProgress: headingProgress } = useScroll({
    target: wrapperRef,
    offset: ["start end", "start start"],
  });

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
    /* `relative` so this paints above the section's absolutely-positioned
       backdrop. It changes nothing about the pin: a sticky element's behaviour
       depends on its scroll container and on overflow, not on whether its
       parent is positioned. */
    <div
      ref={wrapperRef}
      className="relative hidden md:block motion-reduce:md:hidden"
      style={{ height: `calc(100vh * ${count})` }}
    >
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
          {/* The heading used to be a full-width centred band here, above the
              row. It now lives inside the text column below, which is the only
              way its left edge can line up with the copy underneath it — that
              column's left edge is the photograph's width plus the gap, a
              number no static CSS value can track. Removing the band also
              handed its height back to the photograph. */}
          {/* The centre card group: the photo is the visual centre of the
              stage, the copy sits to its right, and the pair is centred
              together inside the one content column. The gap is a fixed length
              rather than the 4vw it was, which ranged from 58px to 77px across
              the desktop widths and let the pair read as two loose objects on a
              big monitor.

              THE BOTTOM PADDING IS LOAD-BEARING, not decoration: it is what
              keeps the photo's lower edge off the "Safari Highlights" caption,
              which sits at the content column's LEFT edge and therefore
              directly under the card group. The governing relation is

                  (row pb - caption bottom) * vh >= ~36px

              so this and the caption's own `bottom` have to move together. At
              12vh against the caption's 5vh that holds with room at every
              viewport height down to 625px. Lowering it further without also
              lowering the caption puts the photograph on top of the text. */}
          <div
            className="flex min-h-0 flex-1 items-center justify-center gap-12"
            style={{
              paddingLeft: CONTENT_GUTTER,
              paddingRight: CONTENT_GUTTER,
              /* Both gaps are named rather than implied — see the vertical
                 budget note above. */
              paddingTop: CARD_TOP_GAP,
              paddingBottom: CARD_ROW_PADDING_BOTTOM,
              /* Centred in the content column, then shifted left — see
                 GROUP_NUDGE for why this is a transform and not padding, and
                 why the value is already signed. */
              transform: `translateX(${GROUP_NUDGE})`,
            }}
          >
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
                entrance={headingProgress}
                geometryRef={geometryRef}
                /* The first two are wanted immediately; the rest are warmed by
                   the preload effect as the sequence approaches them. */
                eager={index < 2}
              />
            ))}
          </div>

          {/* The text column: the heading, then the slide stack, centred
              TOGETHER as one group.

              It is h-full and no longer capped to CENTRE_MAX_HEIGHT. The cap
              existed to give the row's items-center two boxes of equal height;
              with justify-center here the group centres on this column's own
              middle, and the photograph — shorter than the row and centred by
              items-center — centres on the same line. So the two agree without
              a cap, and the column can hold the heading as well without
              overflowing it.

              `shrink-0` is deliberately gone: at 1920 the photograph plus this
              column at its 34rem ceiling would be a shade wider than the
              1200px content column, and letting flexbox take those few pixels
              back from here is better than overflowing. min-w-0 keeps the
              title's line-clamp working. */}
          <div className="flex h-full w-[30vw] min-w-0 max-w-[34rem] flex-col justify-center text-left">
            {/* mb-11 is 44px of clear air between the heading and the park
                label below it. At 28px the two read as one block, which is
                wrong now the heading is half again as large. */}
            <SafariHeading
              className="mb-11"
              fontSize={HEADING_FONT_SEQUENCE}
              progress={headingProgress}
            />

            <div className="grid min-w-0">
              {safaris.map((safari, index) => (
                <SlideCopy
                  key={safari.id || index}
                  safari={safari}
                  index={index}
                  pos={pos}
                  entrance={headingProgress}
                  isActive={index === activeIndex}
                />
              ))}
            </div>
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
          className="pointer-events-none absolute"
          style={{
            /* The OUTER column's left edge, well left of the card group — this
               is the thumbnail the brief wanted off the photograph. The
               measuring effect reads this slot's live rect, so moving it needs
               no change to the geometry it feeds. */
            left: OUTER_GUTTER,
            /* There is no heading band above this any more, so the only job
               left for this offset is to keep the thumbnail off the navbar. */
            top: `calc(${NAV_INSET} + 9vh)`,
            width: THUMB_WIDTH,
            height: THUMB_HEIGHT,
          }}
        />
        <div
          ref={nextSlotRef}
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={{
            /* The outer column's right edge, mirroring the slot above. */
            right: OUTER_GUTTER,
            bottom: CAPTION_BOTTOM,
            width: THUMB_WIDTH,
            height: THUMB_HEIGHT,
          }}
        />

        {/* On the same bottom line as the next-slide thumbnail, and on the
            same left edge as the previous-slide one — so the three read as one
            frame around the card. The card row's bottom padding is derived from
            this offset, which is what guarantees the gap above the caption. */}
        <Entrance
          progress={headingProgress}
          step={STEP_FURNITURE}
          y={ENTRANCE_FURNITURE_Y}
          className="absolute flex items-center gap-3"
          style={{ left: OUTER_GUTTER, bottom: CAPTION_BOTTOM }}
        >
          <p
            className={`text-xs font-bold uppercase tracking-[0.25em] ${GOLD_DEEP_TEXT}`}
          >
            Safari Highlights
          </p>

          {/* Which slide is up, from the activeIndex the sequence already
              tracks. aria-live so it is announced on a hand-over, since the
              photographs themselves are aria-hidden. */}
          <p
            aria-live="polite"
            className="text-xs font-bold tabular-nums tracking-[0.2em] text-primary/45"
          >
            {String(activeIndex + 1).padStart(2, "0")}
            <span className="mx-1 text-primary/25">/</span>
            {String(count).padStart(2, "0")}
          </p>
        </Entrance>
      </div>
    </div>
  );
}

export function SafariSequence({ safaris }: { safaris: UiListing[] }) {
  /* A single safari has no "previous/next" to hand over, so the sequence
     never applies regardless of breakpoint or motion preference — this is
     the one case with no CSS pair to pick between, so SafariStack renders
     plain, on its own. */
  if (safaris.length < 2) {
    return <SafariStack safaris={safaris} />;
  }

  /* BOTH always mounted — neither is swapped in by a client-only
     mounted/breakpoint/reduced-motion flag any more (see PinnedSequence's own
     comment for why that used to risk a null target ref). CSS alone decides
     which one is visible: `hidden md:block motion-reduce:md:hidden` on
     PinnedSequence's wrapper, `md:hidden motion-reduce:md:block` here — the
     same mechanism StaysShowcase.tsx uses for its own pinned-vs-list split. */
  return (
    <>
      <PinnedSequence safaris={safaris} />
      <SafariStack safaris={safaris} className="md:hidden motion-reduce:md:block" />
    </>
  );
}
