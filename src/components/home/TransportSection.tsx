"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  Calendar as CalendarIcon,
  Users,
  Search,
  AlertCircle,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  motion,
  useScroll,
  useTransform,
  type MotionValue,
  type Transition,
  type Variants,
} from "framer-motion";
import { useHydratedReducedMotion } from "@/components/motion/Reveal";
import {
  TransportLocationField,
  useTransportLocationSuggestions,
} from "@/components/transport/TransportLocationField";
import type { TransportLocationSuggestion } from "@/lib/api/types";
import {
  DEFAULT_TRANSFER_TIME,
  transferSearchHref,
  type TransferSearchCriteria,
} from "@/lib/search/transferSearch";

/* ═══════════════════════════════════════════════════════════════════════════
   TUNING CONSTANTS
   ═══════════════════════════════════════════════════════════════════════════ */

/**
 * ONE INTERSECTION DRIVES THE WHOLE SECTION.
 *
 * Every piece below is a named variant on a child of one trigger element, so
 * the entrance fires off a single observation and each element's place in the
 * sequence is its own `delay`. Giving each element its own `whileInView` would
 * mean the eyebrow firing while the button is still a screen away, and the
 * choreography would come apart at different viewport heights.
 */
const VIEWPORT = { once: true, amount: 0.35 } as const;

/** Expo-out: decelerates hard at the end. Chosen for the vehicles — it reads as
 *  pulling up and braking rather than gliding — and reused by everything else so
 *  the group shares one feel. */
const EASE_OUT = [0.16, 1, 0.3, 1] as const;

/**
 * THE COPY AND CARD TIMELINE, in seconds from the single whileInView trigger.
 *
 * THE VEHICLES ARE NOT IN HERE — they are scroll-scrubbed, not timed; see
 * VEHICLE_SCROLL_OFFSET. These are the time-based, play-once entrances that
 * remain.
 *
 *   0.00  eyebrow          ──┐
 *   0.10  heading            │ the copy settles
 *   0.20  subtitle         ──┘
 *   0.30  card
 *   0.80  fields, 0.05 apart
 *   1.00  button
 */
const T = {
  eyebrow: { delay: 0, duration: 0.5, y: 24 },
  heading: { delay: 0.1, duration: 0.6, y: 32 },
  subtitle: { delay: 0.2, duration: 0.5, y: 20 },
  card: { delay: 0.3, duration: 0.7, y: 24, scale: 0.96 },
  field: { start: 0.8, step: 0.05, duration: 0.4, y: 12 },
  button: { delay: 1.0, duration: 0.45, scale: 0.96 },
} as const;

/**
 * THE VEHICLES' SCROLL WINDOW — what makes their arrival reversible.
 *
 * MEASURED AGAINST THE CARD, NOT THE SECTION, and that is the fix for them
 * arriving early. The window used to be ["start 0.9", "start 0.25"] against
 * the <section>, so it both began and ENDED relative to the section's TOP
 * edge — but the vehicles are anchored to the card's BOTTOM (see VEHICLE_TOP),
 * which sits roughly 600px further down: ~145px of section padding at xl, plus
 * ~220px of eyebrow/heading/subtitle, plus the card's own height. Progress
 * therefore hit 1 while the card was still at or below the fold on any viewport
 * shorter than ~1080px, so the vehicles finished their glide entirely unseen
 * and were already parked by the time the card scrolled into view.
 *
 * Targeting the card's own box removes the guesswork: the window is now
 * expressed against the element the vehicles are attached to.
 *
 * ["start 0.95", "center 0.55"]: progress 0 when the card's top edge is 95% of
 * the way down the viewport — the card is a sliver at the very bottom and the
 * vehicles are still fully off-screen — and 1 when the card's CENTRE reaches
 * 55% of the viewport, i.e. the card is sitting just above the middle of the
 * screen, unambiguously in view and readable. That is ~40vh plus half the
 * card's height of scrolling, about 590px at 1080p, so the glide is a
 * deliberate half-screen movement rather than a twitch.
 *
 * The end edge is `center` rather than `start` on purpose: `start` says nothing
 * about how much of the card is on screen, which is precisely how the old
 * window went wrong.
 *
 * Because `x` is a pure function of this progress rather than a triggered
 * animation, scrolling back up runs the whole thing backwards and the vehicles
 * drive back out. That reversal needs no code of its own.
 *
 * ONE WINDOW, BOTH VEHICLES. There is deliberately no second range and no
 * per-vehicle sub-range: the car used to travel over 0 → 0.85 of this window
 * and the van over 0.15 → 1, which meant that at any given scroll position the
 * two were at different fractions of their own journey and never arrived
 * together. Both now map the SAME progress 0 → 1 straight onto
 * off-screen → resting, so they move in lockstep in both directions. If a
 * stagger is ever wanted again it belongs here, as two named ranges, not as a
 * delay — a delay would be time-based and would break the reversal.
 */
const VEHICLE_SCROLL_OFFSET = ["start 0.95", "center 0.55"] as const;

/** The whole window, for both vehicles. 0 is fully off-screen, 1 is parked. */
const VEHICLE_PROGRESS = [0, 1] as const;

/** How far off-screen the vehicles start, in vw — so the travel reads the same
 *  on any monitor and they are genuinely past the viewport edge at every width.
 *  The section clips its overflow, so nothing of them paints before they move.
 *
 *  Raised with the vehicles' own size: at 440px wide a vehicle whose near edge
 *  laps 70px onto a 1024px card centred in a 1920px viewport starts its travel
 *  about 38vw out, so 50vw keeps a margin at every width rather than letting a
 *  nose peek in at rest-minus-one-pixel. */
const VEHICLE_TRAVEL_VW = 50;

/**
 * The shadow the vehicles cast — now onto the CARD, not just the navy.
 *
 * `drop-shadow`, NOT `box-shadow`, and this is exactly the case that proves it:
 * these are PNGs with transparent surrounds, so a box-shadow would trace the
 * rectangular element and print a hard slab across the card's white corner.
 * drop-shadow follows the alpha channel, so what falls on the card is the shape
 * of the bonnet. Nor does it need a hand-drawn ellipse underneath — the filter
 * already produces exactly that, in the right shape, for free.
 *
 * THREE LAYERS, shortest first, which is what makes the vehicle read as resting
 * ON the surface rather than floating in front of it:
 *
 *   0  4px /  4px blur, 0.38 — the contact shadow. Tight and relatively dark;
 *                              this is the one that lands on the white card and
 *                              does the "sitting on it" work.
 *   0 12px / 10px blur, 0.28 — the near shadow, giving the body some lift.
 *   0 30px / 24px blur, 0.22 — the ambient one, grounding it on the navy.
 *
 * STATIC. It is never animated and lives on the <Image>, while the motion lives
 * on the wrapper, so no frame of the drive-in recomputes a filter.
 */
const VEHICLE_SHADOW = [
  "drop-shadow(0 4px 4px rgba(0,0,0,0.38))",
  "drop-shadow(0 12px 10px rgba(0,0,0,0.28))",
  "drop-shadow(0 30px 24px rgba(0,0,0,0.22))",
].join(" ");

/**
 * car.png and van.png are 2400x1601 — their true pixel dimensions, passed to
 * next/image so the reserved box has the exact native aspect ratio (1.4991) and
 * nothing shifts as they load. The painted size comes from the wrapper's width
 * plus `h-auto` on the image, so the ratio is never forced and the vehicles
 * cannot stretch.
 */
const VEHICLE_NATURAL_W = 2400;
const VEHICLE_NATURAL_H = 1601;

/** What the optimiser should actually fetch. Without this, `width={2400}` would
 *  have it build a srcset for a 2400px-wide slot and ship a multi-megabyte
 *  source for a 500px vehicle. One value, the widest the vehicle ever paints, so
 *  the fetched source is never smaller than the box at any width in the taper. */
const VEHICLE_SIZES = "(min-width: 1280px) 650px, 0px";

/**
 * THE VEHICLES' RESTING GEOMETRY — anchored to the CARD's own box.
 *
 * WHY THIS IS INLINE STYLE AND NOT TAILWIND CLASSES. It used to be
 * `-left-[238px]` / `-right-[238px]`, and Tailwind v4 emits NOTHING for those:
 * the `-` prefix is no longer how you write a negative arbitrary value (the sign
 * goes inside the brackets). The classes silently did not exist, `left`/`right`
 * fell back to `auto`, and both vehicles dropped to their static position at the
 * card's left content edge. Geometry this load-bearing should not depend on a
 * class scanner noticing a string, so it is written straight into `style`, where
 * it cannot be dropped.
 *
 * THE CONTAINING BLOCK IS THE CARD'S BOX. The wrapper these are absolutely
 * positioned against holds the card surface and the card content and nothing
 * else, so its box IS the card's box: `left: 0` is the card's left edge and
 * `top: 100%` its bottom edge.
 *
 *   car:  right edge at  cardLeft  + 160px  ->  left  = 160px - width
 *   van:  left  edge at  cardRight - 160px  ->  right = 160px - width
 *   both: frame top so the nose lands in the card's bottom padding strip
 *                                           ->  top = see VEHICLE_TOP
 */

/**
 * Painted width — the vehicles, not the card, are what got bigger. Again.
 *
 * ONE CONTINUOUS TAPER ACROSS THE WHOLE DESKTOP RANGE, rather than per-breakpoint
 * steps. The middle term is a line fitted to the two ends of the target band —
 * 560px at 1920 and 480px at 1280 — which works out at 12.5vw + 320px, so the
 * measured widths are:
 *
 *   1920 -> 560px    1440 -> 500px    1366 -> 491px    1280 -> 480px
 *
 * A PLAIN `Nvw` DOES NOT WORK HERE, which is worth keeping on the record: an
 * earlier pass used `clamp(380px, 34vw, 440px)`, and 34vw passes its cap at a
 * 1294px viewport — so 1366 and 1440 both sat pinned at the maximum and there
 * was no scale-down at the narrow widths at all. The fitted line is what makes
 * the taper real, which is why this one is written the same way.
 */
/* +15%: every term of the previous clamp(480px, calc(12.5vw + 320px), 560px)
   multiplied by 1.15, so the taper keeps exactly the same shape — it still
   pins to the minimum at 1280 and to the maximum at 1920, and still ramps
   linearly between. Scaling the fitted line rather than refitting it is what
   keeps the note above true. */
const VEHICLE_WIDTH = "clamp(552px, calc(14.4vw + 368px), 644px)";

/**
 * How far each vehicle laps ONTO the card. Fixed, not a share of anything, so
 * the overlap reads identically at every width.
 *
 * This is the whole point of the current pass: at 70px the vehicles merely
 * brushed the card's outer edge, and they sat BEHIND it, so even that was
 * hidden. At 150px a real slice of each vehicle's front end is painted on the
 * white surface itself — see the z-order note on the card, which is what lets
 * that slice be visible at all.
 *
 * 150 AND NOT 180, WHICH IS COUNTER-INTUITIVE ENOUGH TO RECORD. A deeper
 * overlap paints LESS vehicle on the card, not more. Both bonnets slope down
 * toward their deep end, so the further in the frame reaches, the lower the
 * silhouette is at the point where the card's controls begin — and the further
 * down the whole vehicle has to be pushed to clear them. Sweeping the overlap
 * against the measured alpha profile, for the largest vertical lift that leaves
 * every control untouched, gives the on-card footprint as:
 *
 *   overlap   car on card   van on card
 *     140px      63x24px       81x55px
 *     150px      62x32px       83x56px   <- the tallest slice for both
 *     160px      53x28px       81x55px
 *     180px      35x26px       76x53px
 */
/* SCALED WITH THE FRAME, 150 -> 173 (x1.15). It has to be: the opaque bonnet
   begins a fixed FRACTION of the way in from the frame's edge, so a frame 15%
   wider at an unchanged 150px overlap would put 15% less vehicle on the card
   and visibly reduce the very overlap the sweep below was tuned to maximise.
   Scaling both together reproduces the measured composition at the new size:
   the on-card slices become ~71x37px (car) and ~95x64px (van). */
const VEHICLE_OVERLAP_PX = 173;

/**
 * THE CARD'S BOTTOM PLINTH — the band the vehicles actually park on, and the one
 * judgment call in this whole arrangement. It is `xl:pb-24` on the content
 * layer.
 *
 * WHY IT HAD TO EXIST. A vehicle can only be painted on the card where there is
 * nothing to click or read, and the card's fields span its full content width,
 * so the only such bands are its padding strips. The card's side and top padding
 * is 32px at these widths (`md:p-8`), and at 32px the bottom strip is far too
 * thin to show a vehicle. Sweeping every overlap from 140px
 * to 180px, fixed or proportional, against the PNGs' measured alpha and taking
 * the highest vertical position that leaves every control untouched, the best
 * on-card footprint achievable at 32px is:
 *
 *   overlap   car @1920      van @1920     worst across 1280-1920
 *     140px     0 x  0px      32 x 23px        0px tall
 *     150px     0 x  0px      31 x 23px        0px tall
 *     180px    21 x 14px      57 x 40px       12px tall
 *
 * Nothing. The car shows literally no pixels on the card at 1920, because both
 * bonnets slope away toward their deep end and the whole vehicle has to be
 * pushed below the card to clear the fields. "A visible portion sits on top of
 * the card" and "nothing a user needs to click or read may be covered" cannot
 * both hold against a 222px card with 32px strips — the second was given as
 * absolute, so the card gets the room instead:
 *
 *   bottom pad   card height   car @1920    van @1920    worst 1280-1920
 *       32px        222px        0 x  0px    31 x 23px        0px
 *       64px        254px       61 x 31px    83 x 55px       31px
 *       96px        286px      101 x 63px    95 x 87px       63px   <- chosen
 *
 * So the card is 64px taller at xl and NOTHING else about it changes: same
 * width, same `p-6 md:p-8` everywhere below xl, same fields, same button. The
 * extra band sits under the button row, and the vehicles are in it — it reads as
 * a plinth they are parked on rather than as empty space.
 *
 * If this is the wrong trade, the revert is two values: drop `xl:pb-24` from the
 * content layer and set this back to CARD_PAD_PX. The vehicles then keep every
 * other property and simply graze the card's corner instead of sitting on it.
 */
const CARD_PAD_BOTTOM_PX = 96;

/** Pushed this much lower than the computed limit. The limit is the exact
 *  boundary at which a bonnet would touch a label, found by binary search
 *  against the alpha profile, and sub-pixel rounding at a fractional device
 *  ratio should not be what decides whether a label is clipped. */
const VEHICLE_SAFETY_PX = 6;

/**
 * WHERE THE OPAQUE PIXELS ACTUALLY ARE — measured, not guessed.
 *
 * Both PNGs are mostly transparent margin: for the whole frame, opaque spans
 * 0.196 .. 0.818 of the frame height for car.png and 0.175 .. 0.829 for van.png.
 * So each frame carries ~80px of empty space above the vehicle and ~70px below
 * it at these sizes, and the frame's own edges say nothing about where the
 * vehicle is.
 *
 * Each vehicle FACES the card, so the part that crosses the card's edge is only
 * its bonnet — and the bonnet slopes, from ~0.25 of the frame height at the
 * card's outer edge down to ~0.48 at its deepest point.
 *
 * THIS IS A FIXED PX INSET, NOT A FRACTION OF THE WIDTH, and that is deliberate.
 * A fraction was tried first and it fails: the control boundary is a fixed 32px
 * in from the card's edge while the frame scales, so the binding bonnet column
 * MOVES with width. A fraction fitted at 560px put the van 2-3px over the Search
 * Transfers button at 1366 and 1280 — caught by the alpha test, not by eye. A
 * single px inset, solved against all four widths at once, clears every control
 * at every width with ~8px to spare at the tightest (1280).
 */
/* SCALED WITH THE FRAME, 96 -> 110 (x1.15). This inset is a painted-pixel
   distance from the frame's top edge down to the bonnet, so it is the one
   number here that MUST move when the frame grows — left at 96 the whole
   vehicle would ride 14px higher relative to the card and eat into the
   control clearance the measurement below was solved for. */
const VEHICLE_BONNET_INSET_PX = 110;

/**
 * THE VERTICAL PLACEMENT: the vehicles sit on the card's bottom plinth.
 *
 * As high as they can go while every opaque pixel over the control band stays
 * inside the bottom padding strip. The slice painted on the white surface is the
 * card's BOTTOM-LEFT corner (car) and BOTTOM-RIGHT corner (van), deepest at the
 * card's outer edge where there is no control above it. The button row sits
 * entirely above the plinth and is never reached.
 *
 * `top: 100%` is the card's bottom edge, so this is written against it directly
 * rather than against the card's centre: the placement then holds whatever
 * height the card turns out to have, which a centre-plus-offset did not.
 */
const VEHICLE_TOP = `calc(100% - ${CARD_PAD_BOTTOM_PX - VEHICLE_SAFETY_PX}px - ${VEHICLE_BONNET_INSET_PX}px)`;

/** The near-edge offset both vehicles use, mirrored. */
const VEHICLE_EDGE_OFFSET = `calc(${VEHICLE_OVERLAP_PX}px - ${VEHICLE_WIDTH})`;

/* The homepage card's own skin for the two location fields, handed to the shared
   TransportLocationField. The component's defaults are the Transport page's
   `bg-card` form; this card's fields are `bg-input` with a small caps label, and
   its dropdown has to read against a light card rather than the page. */
const FIELD_LABEL_CLASS =
  "flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-muted-foreground";
const FIELD_INPUT_CLASS =
  "h-12 w-full rounded-xl border border-border bg-input px-4 text-sm font-bold text-foreground transition-all placeholder:text-muted-foreground focus:border-[#051f36]/40 focus:bg-input focus:outline-none";
/* z-30 clears the vehicles' z-0 and the card's z-10 both, so an open dropdown is
   never painted under a wing mirror. */
const FIELD_LIST_CLASS =
  "absolute left-0 right-0 top-full z-30 mt-2 max-h-60 overflow-y-auto rounded-2xl border border-border bg-card p-1.5 shadow-2xl";

/* ═══════════════════════════════════════════════════════════════════════════
   END OF TUNING CONSTANTS
   ═══════════════════════════════════════════════════════════════════════════ */

/** Under reduced motion every entrance keeps its opacity and drops every
 *  transform — the vehicles included, which simply appear in place rather than
 *  driving in from off-screen. */
function timing(reduced: boolean, delay: number, duration: number): Transition {
  return {
    duration: reduced ? 0.3 : duration,
    delay: reduced ? 0 : delay,
    ease: EASE_OUT,
  };
}

function fadeUp(
  reduced: boolean,
  { delay, duration, y }: { delay: number; duration: number; y: number }
): Variants {
  return {
    hidden: reduced ? { opacity: 0 } : { opacity: 0, y },
    visible: { opacity: 1, y: 0, transition: timing(reduced, delay, duration) },
  };
}

/** The card: fades up AND scales in, so it reads as settling into place rather
 *  than sliding. */
function cardVariants(reduced: boolean): Variants {
  const { delay, duration, y, scale } = T.card;
  return {
    hidden: reduced ? { opacity: 0 } : { opacity: 0, y, scale },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: timing(reduced, delay, duration),
    },
  };
}

/** One search field. `index` is its place in the 0.05s cascade. */
function fieldVariants(reduced: boolean, index: number): Variants {
  const { start, step, duration, y } = T.field;
  return fadeUp(reduced, { delay: start + index * step, duration, y });
}

function buttonVariants(reduced: boolean): Variants {
  const { delay, duration, scale } = T.button;
  return {
    hidden: reduced ? { opacity: 0 } : { opacity: 0, scale },
    visible: {
      opacity: 1,
      scale: 1,
      transition: timing(reduced, delay, duration),
    },
  };
}

/**
 * One flanking vehicle.
 *
 * TWO NESTED ELEMENTS ON PURPOSE. The outer one owns the resting geometry —
 * entirely in `style`, see the note above — and carries no motion. The inner one
 * is the motion element and is handed a scroll-derived `x`. Keeping them apart
 * means the centring `translate` and the scrubbed `transform` sit on different
 * elements and can never overwrite each other.
 *
 * `x` is UNDEFINED under reduced motion, and the inner element then gets no
 * style at all: the vehicle renders at its resting position, with no
 * scroll-linked movement and no fade.
 *
 * `z-0` against the card's `z-10`: the vehicles paint BEHIND the card, which is
 * what lets the card keep its original padding while the overlap stays at 70px —
 * see VEHICLE_OVERLAP_PX. `pointer-events-none` so they never intercept a click
 * meant for the form.
 *
 * `hidden xl:block`: below 1280px these do not render their layout at all. The
 * card is full width there and a vehicle beside it would have nowhere to go.
 */
function Vehicle({
  src,
  side,
  x,
}: {
  src: string;
  side: "left" | "right";
  x?: MotionValue<string>;
}) {
  return (
    <div
      aria-hidden="true"
      /* z-10: ABOVE the card surface (z-0) and therefore above its border and
         its shadow, BELOW the card content (z-20). See the layering note on the
         card itself — that split is what makes this one number mean what it
         says. */
      className="pointer-events-none absolute z-10 hidden xl:block"
      style={{
        width: VEHICLE_WIDTH,
        /* Only the near edge is pinned; the far edge is left to the width, so
           the vehicle extends off the card rather than being stretched across
           it. */
        left: side === "left" ? VEHICLE_EDGE_OFFSET : undefined,
        right: side === "right" ? VEHICLE_EDGE_OFFSET : undefined,
        /* Measured from the card's BOTTOM edge, not its centre, so the nose
           lands in the bottom padding strip whatever height the card has — see
           VEHICLE_TOP. No `translate` any more: this positions the frame's own
           top edge, so there is nothing to re-centre. */
        top: VEHICLE_TOP,
      }}
    >
      <motion.div style={x ? { x } : undefined}>
        <Image
          src={src}
          /* Decorative: the section's copy already says what these are, and the
             wrapper is aria-hidden. */
          alt=""
          width={VEHICLE_NATURAL_W}
          height={VEHICLE_NATURAL_H}
          sizes={VEHICLE_SIZES}
          loading="lazy"
          className="h-auto w-full"
          style={{ filter: VEHICLE_SHADOW }}
        />
      </motion.div>
    </div>
  );
}

export function TransportSection() {
  const router = useRouter();
  const reduced = Boolean(useHydratedReducedMotion());

  /**
   * THE VEHICLES' SCROLL SOURCE.
   *
   * `useScroll` with a `target` scopes itself to this section — it measures the
   * section against the viewport and the two transforms below clamp outside the
   * window, so nothing moves while the section is away. Per frame this is two
   * number interpolations writing one `transform` each: no layout property is
   * touched, so there is nothing for the browser to reflow.
   *
   * The hooks run unconditionally, as hooks must. Under reduced motion the
   * resulting motion values are simply never handed to an element.
   */
  /* The vehicles' containing block, further down. Measuring the window
     against THIS rather than the <section> is the whole of the timing fix —
     see VEHICLE_SCROLL_OFFSET. */
  const cardRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: cardRef,
    offset: [...VEHICLE_SCROLL_OFFSET],
  });

  /* x as a pure function of scroll progress — which is the whole mechanism for
     the reversal. No spring: a spring would lag the wheel and overshoot on
     reversal, and the point here is that the vehicles track the scroll exactly
     in both directions.

     ONE INPUT RANGE, SHARED. Both read `scrollYProgress` over the identical
     VEHICLE_PROGRESS, and each maps it onto its own off-screen → 0 travel. Same
     source, same domain, same easing (none — it is linear in progress), so the
     two are at the same fraction of their journey at every scroll position and
     arrive and leave together. */
  const carX = useTransform(scrollYProgress, [...VEHICLE_PROGRESS], [
    `${-VEHICLE_TRAVEL_VW}vw`,
    "0vw",
  ]);
  const vanX = useTransform(scrollYProgress, [...VEHICLE_PROGRESS], [
    `${VEHICLE_TRAVEL_VW}vw`,
    "0vw",
  ]);

  const [pickup, setPickup] = useState("");
  const [destination, setDestination] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState(DEFAULT_TRANSFER_TIME);
  const [passengers, setPassengers] = useState(2);
  const [luggage, setLuggage] = useState(2);

  /* The picked suggestions are held only so the autocomplete can suppress a
     needless refetch of the text it just wrote. This card does not price the
     route itself — it hands the labels to the Transport page, which resolves
     them — so the coordinates on them are not used here. */
  const [pickupPick, setPickupPick] =
    useState<TransportLocationSuggestion | null>(null);
  const [destinationPick, setDestinationPick] =
    useState<TransportLocationSuggestion | null>(null);

  const pickupSuggestions = useTransportLocationSuggestions({
    value: pickup,
    picked: pickupPick,
    exclude: destination,
  });
  const destinationSuggestions = useTransportLocationSuggestions({
    value: destination,
    picked: destinationPick,
    exclude: pickup,
  });

  /**
   * A transfer needs an origin, so an empty Pickup is worth saying something
   * about — but it does not block the search. The fields carry no `required`
   * attribute for exactly that reason: the browser's own validation bubble
   * would refuse the submit, which is the blocking behaviour this is replacing.
   * The note appears on submit and clears as soon as something is typed.
   */
  const [showPickupHint, setShowPickupHint] = useState(false);

  const criteria: TransferSearchCriteria = useMemo(
    () => ({
      pickup,
      destination,
      date: date || null,
      time: time || null,
      passengers,
      luggage,
    }),
    [pickup, destination, date, time, passengers, luggage]
  );

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    /* Every field may be empty. The Transport page handles a partial search by
       prefilling what it was given and quoting only once it has both ends of a
       route, so there is nothing to gate here. */
    setShowPickupHint(!pickup.trim());
    router.push(transferSearchHref(criteria));
  };

  return (
    /* `overflow-hidden` is load-bearing: the vehicles start 50vw outside the
       viewport, and this is what guarantees that travel can never produce a
       horizontal scrollbar, independently of HomePage's own overflow-x-clip.
       Safe here — this section has no sticky descendant for an overflow to
       break.

       The extra vertical padding at lg is the room the vehicles need beside the
       card; below lg they are not rendered, so the padding stays as it was.

       THE EXTRA BOTTOM PADDING AT xl IS NOT COSMETIC. The vehicles stand on the
       card's bottom plinth, so the lower part of each body — ~124px at 560px
       wide, plus ~54px of ambient shadow — still falls below the card's bottom
       edge. `overflow-hidden` above would shear it off, so the section has to be
       deep enough to hold it. 60px over the lg value covers the worst case
       measured; it starts at xl because that is where the vehicles render, so
       nothing narrower gains a pixel of height. */
    <section
      className="relative overflow-hidden bg-primary px-8 py-20 lg:py-[calc(5rem+6vh)] xl:pb-[calc(5rem+6vh+90px)]"
    >
      {/* `max-w-5xl`, as it was. The previous pass grew this to `xl:max-w-6xl`
          with `xl:px-24` on the card to make room for the vehicles in FRONT of
          it; the vehicles now sit behind the card instead, so neither the
          wrapper nor the card has to give up anything. */}
      <motion.div
        className="relative mx-auto max-w-5xl"
        initial="hidden"
        whileInView="visible"
        viewport={VIEWPORT}
      >
        <div className="mb-10 text-center">
          <motion.p
            variants={fadeUp(reduced, T.eyebrow)}
            className="mb-3 text-xs font-black uppercase tracking-[0.2em] text-accent"
          >
            Getting Around
          </motion.p>
          <motion.h2
            variants={fadeUp(reduced, T.heading)}
            className="mb-3 font-black text-secondary-foreground"
            style={{ fontSize: "clamp(2.5rem, 4vw, 3.5rem)" }}
          >
            Private Transfers
          </motion.h2>
          <motion.p
            variants={fadeUp(reduced, T.subtitle)}
            className="mx-auto max-w-2xl text-sm font-medium text-secondary-foreground/80"
          >
            Book reliable, comfortable private vehicles with trusted local
            drivers for your journey across Sri Lanka.
          </motion.p>
        </div>

        {/* THE CARD, IN TWO LAYERS, WITH THE VEHICLES BETWEEN THEM.
            =====================================================================
            The ask is that the vehicles paint above the card's white surface and
            above its border and shadow, but below anything a user clicks or
            reads. A single card element CANNOT express that: give it a z-index
            and it becomes a stacking context, and then every one of its children
            — the form included — is painted as part of it, so no z-index on the
            form can lift it above a sibling vehicle. (framer-motion makes this
            worse, not better: the entrance writes a `transform`, which creates a
            stacking context on its own.)

            So the surface and the content are two siblings at known depths and
            the vehicles sit in the gap:

              z-0   the white surface — bg, border, rounding, shadow
              z-10  the vehicles                                 <- Vehicle()
              z-20  the form: every field, the button, the dropdowns

            Both layers carry the SAME `cardVariants`, so they fade, rise and
            scale as one and the card's entrance is unchanged. The surface is
            `absolute inset-0` of this wrapper and the content is what gives the
            wrapper its height, so the two boxes cannot drift apart.

            This wrapper is also the vehicles' containing block — it holds the
            card and nothing else, so its box IS the card's box, which is what
            lets VEHICLE_TOP be written against `100%`. */}
        {/* ...and, for the same reason, it is what the vehicles' scroll window
            is measured against: this box IS the card, so `start`/`center` in
            VEHICLE_SCROLL_OFFSET refer to the card's own edges. */}
        <div ref={cardRef} className="relative">
          <motion.div
            variants={cardVariants(reduced)}
            aria-hidden="true"
            className="absolute inset-0 z-0 rounded-3xl border border-[#051f36]/10 bg-card shadow-xl"
          />

          <Vehicle
            src="/images/car.png"
            side="left"
            x={reduced ? undefined : carX}
          />
          <Vehicle
            src="/images/van.png"
            side="right"
            x={reduced ? undefined : vanX}
          />

          {/* The content layer. It carries the card's padding — the surface has
              none, since it is only a painted box — and `p-6 md:p-8` is the
              original padding, unchanged at every width below xl.

              `xl:pb-24` IS THE PLINTH the vehicles park on, and it is the only
              thing about this card that changed: see CARD_PAD_BOTTOM_PX for the
              measurements that forced it. That constant mirrors the `pb-24`
              here, so if this padding moves, VEHICLE_TOP has to move with it. */}
          <motion.div
            variants={cardVariants(reduced)}
            className="relative z-20 p-6 md:p-8 xl:pb-24"
          >
            <form onSubmit={handleSearch} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                {/* Pickup Location — the shared transfers autocomplete, same
                    suggestion source and same keyboard model as the Transport
                    page's own fields. */}
                <motion.div variants={fieldVariants(reduced, 0)}>
                  <TransportLocationField
                    id="home-transfer-pickup"
                    label="Pickup Location"
                    placeholder="E.g. Airport, Colombo City..."
                    value={pickup}
                    options={pickupSuggestions.options}
                    isSearching={pickupSuggestions.isSearching}
                    onType={(value) => {
                      setPickup(value);
                      setPickupPick(null);
                      if (value.trim()) setShowPickupHint(false);
                    }}
                    onPick={(loc) => {
                      setPickup(loc.label);
                      setPickupPick(loc);
                      setShowPickupHint(false);
                    }}
                    labelClassName={FIELD_LABEL_CLASS}
                    inputClassName={FIELD_INPUT_CLASS}
                    listClassName={FIELD_LIST_CLASS}
                    iconClassName="h-3.5 w-3.5 text-primary"
                  />
                </motion.div>

                {/* Destination Location */}
                <motion.div variants={fieldVariants(reduced, 1)}>
                  <TransportLocationField
                    id="home-transfer-destination"
                    label="Destination Location"
                    placeholder="E.g. Hotel name, Kandy Fort..."
                    value={destination}
                    options={destinationSuggestions.options}
                    isSearching={destinationSuggestions.isSearching}
                    onType={(value) => {
                      setDestination(value);
                      setDestinationPick(null);
                    }}
                    onPick={(loc) => {
                      setDestination(loc.label);
                      setDestinationPick(loc);
                    }}
                    labelClassName={FIELD_LABEL_CLASS}
                    inputClassName={FIELD_INPUT_CLASS}
                    listClassName={FIELD_LIST_CLASS}
                    iconClassName="h-3.5 w-3.5 text-primary"
                  />
                </motion.div>

                {/* Travel Date & Time */}
                <motion.div
                  variants={fieldVariants(reduced, 2)}
                  className="space-y-1.5"
                >
                  <label className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                    <CalendarIcon className="h-3.5 w-3.5 text-primary" /> Date &
                    Time
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      aria-label="Travel date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      min={new Date().toISOString().split("T")[0]}
                      className="h-12 rounded-xl border border-border bg-input px-2 text-[11px] font-bold text-foreground transition-all focus:border-[#051f36]/40 focus:bg-input focus:outline-none"
                    />
                    <input
                      type="time"
                      aria-label="Pickup time"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="h-12 rounded-xl border border-border bg-input px-2 text-[11px] font-bold text-foreground transition-all focus:border-[#051f36]/40 focus:bg-input focus:outline-none"
                    />
                  </div>
                </motion.div>

                {/* Passengers & Luggage. The bag cap is 10 rather than 15 to
                    match the Transport page's own counter, so a search cannot
                    arrive there asking for a number its control cannot show. */}
                <motion.div
                  variants={fieldVariants(reduced, 3)}
                  className="space-y-1.5"
                >
                  <label className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                    <Users className="h-3.5 w-3.5 text-primary" /> Pax & Bags
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min="1"
                      max="15"
                      aria-label="Passengers"
                      value={passengers}
                      onChange={(e) => setPassengers(Number(e.target.value))}
                      className="h-12 rounded-xl border border-border bg-input px-3 text-xs font-bold text-foreground transition-all focus:border-[#051f36]/40 focus:bg-input focus:outline-none"
                    />
                    <input
                      type="number"
                      min="0"
                      max="10"
                      aria-label="Bags"
                      value={luggage}
                      onChange={(e) => setLuggage(Number(e.target.value))}
                      className="h-12 rounded-xl border border-border bg-input px-3 text-xs font-bold text-foreground transition-all focus:border-[#051f36]/40 focus:bg-input focus:outline-none"
                    />
                  </div>
                </motion.div>
              </div>

              <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                {/* aria-live, so the note is announced when it appears rather
                    than only outlined. It occupies no height when absent. */}
                <p aria-live="polite" className="min-w-0">
                  {showPickupHint && (
                    <span className="flex items-center gap-1.5 text-[11px] font-bold text-destructive">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      Add a pickup location to see fares for your route.
                    </span>
                  )}
                </p>
                <motion.button
                  variants={buttonVariants(reduced)}
                  type="submit"
                  className="flex h-14 w-full shrink-0 items-center justify-center gap-2 rounded-2xl bg-primary px-10 text-xs font-black uppercase tracking-widest text-white shadow-xl shadow-[#051f36]/20 transition-[background-color,box-shadow,scale] duration-300 ease-out hover:bg-secondary hover:shadow-2xl active:scale-[0.98] motion-reduce:transition-none md:w-auto"
                >
                  <Search className="h-4 w-4" />
                  Search Transfers
                </motion.button>
              </div>
            </form>
          </motion.div>
        </div>
      </motion.div>
    </section>
  );
}
