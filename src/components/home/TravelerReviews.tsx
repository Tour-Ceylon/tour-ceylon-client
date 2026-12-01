"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useHydratedReducedMotion } from "@/components/motion/Reveal";
import { Playfair_Display } from "next/font/google";
import { Star } from "lucide-react";
import { REVIEWS, initialsOf, type Review } from "@/components/home/reviewsData";
import {
  ENTRANCE_VIEWPORT,
  STAGGER_S,
  fadeRise,
} from "@/components/motion/easings";

/**
 * Playfair Display, SCOPED TO THIS SECTION.
 *
 * next/font exposes it as a CSS variable rather than a class on <body>, and the
 * variable is attached to this section's own wrapper — so the display serif
 * reaches the heading and the quotes and nothing else on the site changes font.
 * The names, countries and tag lines deliberately stay on the site's Inter.
 *
 * 400 and 500 cover the quote and the heading; italic is loaded because the
 * quote is set in it and a browser-synthesised oblique of a serif looks wrong.
 */
const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-playfair",
});

/* ═══════════════════════════════════════════════════════════════════════════
   TUNING CONSTANTS

   These are emitted as CSS custom properties on the section wrapper, because
   the marquee itself has to be CSS: a keyframe animation is the only way to get
   a seamless infinite scroll that the compositor can run on its own, without a
   requestAnimationFrame loop. The rules that consume them live in globals.css
   under "TRAVELLER REVIEWS MARQUEE".
   ═══════════════════════════════════════════════════════════════════════════ */

/** Which way each row travels. Swap either one and the row reverses — the two
 *  keyframes are mirror images, so nothing else needs to change. */
const ROW_DIRECTIONS: Array<"left" | "right"> = ["left", "right"];

/** Seconds for one complete loop. Slower is calmer; these are deliberately
 *  different so the two rows drift out of phase with each other over time. */
const ROW_SPEEDS_S = [70, 85];

/**
 * A negative delay on row 2, in seconds, so it starts part-way through its own
 * loop. Together with ROW_OFFSET_ROTATE below this is what stops the two rows
 * ever showing the same card at the same x.
 */
const ROW_2_DELAY_S = -22;

/** How far row 2's list is rotated before rendering, so the two rows do not
 *  even start from the same review. */
const ROW_OFFSET_ROTATE = 1;

/**
 * Copies of the review list inside ONE half of a track.
 *
 * Each track renders its half twice back to back and animates by exactly -50%,
 * which is seamless only if the two halves are identical. One half must also be
 * wider than the viewport or a gap would appear at the turn: three reviews at
 * the 540px ceiling is only about 1.7k, not enough for a 1920px screen, so the
 * list is doubled inside each half — six cards, 2.5k to 3.4k depending on
 * width, which clears a 2560px monitor.
 */
const REPEATS_PER_HALF = 2;

/**
 * Card geometry. The desktop width is a clamp; tablet and mobile are single
 * values. All five are consumed by the media queries in globals.css.
 *
 * Narrowed from 40vw / 520-780px: two rows of 765px cards came to about 770px
 * of height on their own, which pushed the heading and the second row off a
 * 740px-tall viewport. A narrower card is also a shorter one, because the quote
 * reflows to the same three lines at a smaller size.
 */
const CARD_MIN_PX = 400;
const CARD_VW = 27;
const CARD_MAX_PX = 540;
const CARD_W_TABLET = "46vw";
const CARD_W_MOBILE = "82vw";

/**
 * EVERYTHING INSIDE A CARD, and the section's own rhythm.
 *
 * The vertical values are vh-based clamps rather than fixed pixels, so the
 * whole section contracts on a short screen instead of overflowing it: at
 * 1920x1080 the padding is at its 24px ceiling, at 1366x768 it has come down to
 * about 17px, and the quote, the margins and the divider shrink with it. The
 * horizontal values and the type sizes that must stay legible (the tag line,
 * the name, the country) are fixed.
 *
 * The quote's size is min(vw, vh) inside the clamp — it has to answer to BOTH,
 * since a wide-but-short window is exactly the case that was breaking.
 */
const SECTION_PAD_Y = "clamp(28px, 6vh, 64px)";

const HEADING_MB = "clamp(20px, 3.6vh, 42px)";

const CARD_PAD = "clamp(16px, 2.2vh, 24px)";
const STAR_PX = 14;
const STARS_MB = "clamp(8px, 1.1vh, 12px)";
const QUOTE_SIZE = "clamp(0.875rem, min(1.05vw, 2.05vh), 1.0625rem)";
const QUOTE_SIZE_MOBILE = "0.9375rem";
const QUOTE_LINE_HEIGHT = 1.55;
/** Three lines is what the real quotes come to at every width checked; this is
 *  the safety valve that stops a longer one from growing the card. */
const QUOTE_MAX_LINES = 4;
const TAG_SIZE = "0.6875rem";
const TAG_MT = "clamp(7px, 0.95vh, 10px)";
const DIVIDER_MY = "clamp(9px, 1.3vh, 14px)";
const AVATAR_PX = 36;
const NAME_SIZE = "0.875rem";
const COUNTRY_SIZE = "0.78125rem";

/**
 * Space between cards, applied as padding on each card's own outer box rather
 * than as flex `gap`.
 *
 * That is not a style preference, it is what makes the loop seamless. With
 * `gap: G` and 2N cards a track measures 2N*cardW + (2N-1)*G, so half of it is
 * half a gap short of where the second copy actually starts and the seam jumps
 * by G/2 every loop. Giving each card its own trailing padding makes every
 * card's outer box exactly cardW + G, so -50% lands precisely on the second
 * copy's first card.
 */
const CARD_GAP_PX = 20;

/** Space between the two rows. */
const ROW_GAP_PX = 20;

/** The display heading's size ramp. */
const HEADING_SIZE = "clamp(2rem, 2.8vw, 3rem)";

/* ═══════════════════════════════════════════════════════════════════════════
   END OF TUNING CONSTANTS
   ═══════════════════════════════════════════════════════════════════════════ */

/** Rotate a list without mutating it. */
function rotate<T>(items: T[], by: number): T[] {
  if (items.length === 0) return items;
  const n = ((by % items.length) + items.length) % items.length;
  return [...items.slice(n), ...items.slice(0, n)];
}

/** One half of a track: the review list, repeated. */
function halfOf(reviews: Review[]): Review[] {
  return Array.from({ length: REPEATS_PER_HALF }, () => reviews).flat();
}

function Stars() {
  return (
    <div
      className="flex items-center gap-1"
      style={{ marginBottom: STARS_MB }}
      role="img"
      aria-label="5 out of 5 stars"
    >
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className="fill-accent text-accent"
          style={{ width: STAR_PX, height: STAR_PX }}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

function Avatar({ review }: { review: Review }) {
  if (review.avatar) {
    return (
      /* Decorative: the name sits beside it in text, so the photograph adds
         nothing for a screen reader.
         eslint-disable-next-line @next/next/no-img-element */
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={review.avatar}
        alt=""
        aria-hidden="true"
        width={AVATAR_PX}
        height={AVATAR_PX}
        loading="lazy"
        decoding="async"
        className="shrink-0 rounded-full object-cover"
        style={{ width: AVATAR_PX, height: AVATAR_PX }}
      />
    );
  }
  return (
    <div
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full bg-primary text-[0.65rem] font-bold tracking-wide text-accent"
      style={{ width: AVATAR_PX, height: AVATAR_PX }}
    >
      {initialsOf(review.name)}
    </div>
  );
}

function ReviewCard({ review }: { review: Review }) {
  return (
    <figure className="rv-card m-0">
      <div
        className="flex h-full flex-col rounded-xl border border-primary/[0.08] bg-card"
        style={{ padding: CARD_PAD }}
      >
        <Stars />

        {/* The quote: Playfair italic, picked up from the section's font
            variable. blockquote rather than a plain p so the markup says what
            this is.

            THE LINE CLAMP IS WHAT CLOSED THE GAP. The empty band between the
            divider and the name row was never padding — it was `mt-auto`
            doing its job on a card whose quote happened to be shorter than its
            neighbour's, in a flex row where every card stretches to the tallest.
            Capping the quote means all three come to the same three lines at
            every width checked, so the cards are naturally equal and mt-auto
            has nothing left to push. It stays because it is what keeps the name
            rows aligned across a row if a quote is ever edited longer, and it
            is NOT a min-height: a card is only ever as tall as the tallest
            content in its row. */}
        <blockquote
          className="rv-serif rv-quote m-0 italic text-primary"
          style={{
            fontSize: QUOTE_SIZE,
            lineHeight: QUOTE_LINE_HEIGHT,
            WebkitLineClamp: QUOTE_MAX_LINES,
          }}
        >
          {review.quote}
        </blockquote>

        <p
          className="font-semibold uppercase tracking-[0.18em] text-[color:var(--gold-deep-text)]"
          style={{ marginTop: TAG_MT, fontSize: TAG_SIZE }}
        >
          {review.tour}
        </p>

        <hr
          className="h-px border-0 bg-primary/[0.08]"
          style={{ marginTop: DIVIDER_MY, marginBottom: DIVIDER_MY }}
        />

        <figcaption className="mt-auto flex items-center gap-3">
          <Avatar review={review} />
          <div className="min-w-0">
            <p
              className="truncate font-medium text-primary"
              style={{ fontSize: NAME_SIZE }}
            >
              {review.name}
            </p>
            <p
              className="truncate text-muted-foreground"
              style={{ fontSize: COUNTRY_SIZE }}
            >
              {review.country}
            </p>
          </div>
        </figcaption>
      </div>
    </figure>
  );
}

/**
 * One marquee row.
 *
 * The track holds the same half twice. The animation moves it by exactly -50%,
 * so the moment the first half has scrolled out the second is in precisely the
 * position the first started from and the loop is invisible. Under reduced
 * motion the CSS turns the row into an ordinary horizontal scroller and hides
 * the duplicate half — see globals.css.
 */
function ReviewRow({
  reviews,
  direction,
  speedS,
  delayS,
}: {
  reviews: Review[];
  direction: "left" | "right";
  speedS: number;
  delayS: number;
}) {
  const half = halfOf(reviews);

  return (
    <div className="rv-row">
      <div
        className="rv-track"
        style={{
          animationName:
            direction === "left" ? "rv-marquee-left" : "rv-marquee-right",
          animationDuration: `${speedS}s`,
          animationDelay: `${delayS}s`,
        }}
      >
        {half.map((review, index) => (
          <ReviewCard key={`a-${review.id}-${index}`} review={review} />
        ))}
        {/* The second half is the same content again, so it must not be read
            out or counted twice. */}
        <div className="rv-dup contents" aria-hidden="true">
          {half.map((review, index) => (
            <ReviewCard key={`b-${review.id}-${index}`} review={review} />
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * TRAVELLER REVIEWS — two rows of wide quote cards sliding in opposite
 * directions, behind a serif display heading.
 *
 * NO JAVASCRIPT ANIMATION. The movement is a CSS keyframe on each track, which
 * means the compositor owns it: no rAF loop, no work on the main thread, and it
 * keeps running smoothly while React is busy elsewhere. The only JS here is an
 * IntersectionObserver that adds a class when the section leaves the viewport,
 * so the animation is not burning cycles on a part of the page nobody is
 * looking at.
 *
 * Pausing is CSS too — :hover, :focus-within and :active on the rows wrapper
 * all set animation-play-state: paused. Because that property only freezes the
 * timeline rather than resetting it, the pause is instant and the resume
 * carries on from exactly where it stopped, with no jump.
 */
export function TravelerReviews() {
  const reduced = Boolean(useHydratedReducedMotion());
  const sectionRef = useRef<HTMLElement>(null);
  const [onScreen, setOnScreen] = useState(true);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setOnScreen(entry.isIntersecting),
      /* A generous margin so the rows are already moving by the time the
         section is actually looked at, rather than starting from a standstill
         in view. */
      { rootMargin: "200px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="testimonials"
      aria-label="Traveler reviews"
      /* The font variable is attached HERE, not on <body>: that is what keeps
         Playfair scoped to this section. bg-background is the same cream token
         its light neighbours use, and py-20 the same vertical rhythm, so there
         is no border, shadow or stripe at either edge — just a change of
         ground. */
      className={`${playfair.variable} relative overflow-hidden bg-background`}
      style={
        {
          paddingTop: SECTION_PAD_Y,
          paddingBottom: SECTION_PAD_Y,
          "--rv-gap": `${CARD_GAP_PX}px`,
          "--rv-row-gap": `${ROW_GAP_PX}px`,
          "--rv-card-min": `${CARD_MIN_PX}px`,
          "--rv-card-vw": `${CARD_VW}vw`,
          "--rv-card-max": `${CARD_MAX_PX}px`,
          "--rv-card-tablet": CARD_W_TABLET,
          "--rv-card-mobile": CARD_W_MOBILE,
          "--rv-quote-mobile": QUOTE_SIZE_MOBILE,
        } as React.CSSProperties
      }
    >
      {/* No max-width: at this size the line is about 580px wide, so capping it
          at 18ch was the only reason it ever wrapped to two lines — and two
          lines of display serif was 55px of height the section could not
          spare. */}
      {/* The heading arrives first, then the rows behind it — so the section
          introduces itself instead of appearing already mid-marquee. Both use
          the shared curve and the shared stagger; nothing about the sideways
          scroll, its speed, or its hover/focus pause is touched. */}
      <motion.h2
        className="rv-serif px-6 text-center font-medium leading-[1.15] text-primary"
        style={{ fontSize: HEADING_SIZE, marginBottom: HEADING_MB }}
        variants={fadeRise(reduced, { y: 28 })}
        initial="hidden"
        whileInView="visible"
        viewport={ENTRANCE_VIEWPORT}
      >
        What Our Travelers Say...
      </motion.h2>
      <p className="px-6 -mt-2 mb-6 text-center text-xs uppercase tracking-widest text-muted-foreground">
        Sample reviews shown for illustration. Reviews from real guests will appear here.
      </p>

      {/* Hovering, tabbing into, or pressing anywhere in here pauses both rows.
          `rv-offscreen` is the IntersectionObserver's doing. */}
      <motion.div
        className={`rv-rows ${onScreen ? "" : "rv-offscreen"}`}
        /* motion goes on the EXISTING .rv-rows element rather than a new
           wrapper: the pause rules in globals.css are
           `.rv-rows:hover .rv-track` and friends, and splitting the class off
           onto a child would leave hover pausing nothing. Framer clears the
           transform once settled, so the marquee runs on an untransformed
           parent exactly as before. */
        variants={fadeRise(reduced, { y: 16, delay: STAGGER_S * 2 })}
        initial="hidden"
        whileInView="visible"
        viewport={ENTRANCE_VIEWPORT}
      >
        <ReviewRow
          reviews={REVIEWS}
          direction={ROW_DIRECTIONS[0]}
          speedS={ROW_SPEEDS_S[0]}
          delayS={0}
        />
        <ReviewRow
          /* Rotated as well as delayed, so the two rows never line up. */
          reviews={rotate(REVIEWS, ROW_OFFSET_ROTATE)}
          direction={ROW_DIRECTIONS[1]}
          speedS={ROW_SPEEDS_S[1]}
          delayS={ROW_2_DELAY_S}
        />
      </motion.div>
    </section>
  );
}
