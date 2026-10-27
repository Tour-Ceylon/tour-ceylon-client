"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import {
  MapPin,
  Calendar as CalendarIcon,
  Users,
  Search,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
  type Transition,
  type Variants,
} from "framer-motion";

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
 * THE VEHICLES ARE NOT IN HERE ANY MORE — they are scroll-scrubbed, not timed;
 * see VEHICLE_SCROLL_OFFSET. These are the time-based, play-once entrances that
 * remain, and their delays are unchanged from before.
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
 * ["start 0.9", "start 0.25"]: progress 0 when the section's top edge is 90%
 * of the way down the viewport (the section is just appearing from below), and
 * 1 when it is 25% down. That is ~65vh of scroll, which at 1080p puts the
 * search card in the lower-middle of the screen as the vehicles finish — they
 * arrive while the card they flank is clearly visible, rather than completing
 * off the bottom of the fold or still crawling in at the top.
 *
 * Because `x` is a pure function of this progress rather than a triggered
 * animation, scrolling back up runs the whole thing backwards and the vehicles
 * drive back out. That reversal needs no code of its own.
 */
const VEHICLE_SCROLL_OFFSET = ["start 0.9", "start 0.25"] as const;

/**
 * Where in that window each vehicle travels. The van's sub-range starts later
 * and finishes last, so the two do not arrive in lockstep — but both are still
 * mapped straight off scroll progress, so both reverse.
 */
const CAR_PROGRESS = [0, 0.85] as const;
const VAN_PROGRESS = [0.15, 1] as const;

/** How far off-screen the vehicles start, in vw — so the travel reads the same
 *  on any monitor and they are genuinely past the viewport edge at every width.
 *  The section clips its overflow, so nothing of them paints before they move. */
const VEHICLE_TRAVEL_VW = 45;

/**
 * The vehicles' grounding shadow.
 *
 * `drop-shadow`, NOT `box-shadow`: these are PNGs with transparent surrounds, and
 * a box-shadow would trace the rectangular element rather than the vehicle,
 * printing a hard slab behind them. drop-shadow follows the alpha channel. Two
 * layers — a tight contact shadow and a soft ambient one — so they sit on the
 * navy rather than floating over it.
 *
 * STATIC. It is never animated and lives on the <Image>, while the motion lives
 * on the wrapper, so no frame of the drive-in recomputes a filter.
 */
const VEHICLE_SHADOW =
  "drop-shadow(0 10px 8px rgba(0,0,0,0.30)) drop-shadow(0 26px 20px rgba(0,0,0,0.22))";

/**
 * car.png and van.png are 2400x1601 — their true pixel dimensions, passed to
 * next/image so the reserved box has the exact native aspect ratio (1.4991) and
 * nothing shifts as they load. The painted size comes from the wrapper's width
 * classes plus `h-auto` on the image, so the ratio is never forced and the
 * vehicles cannot stretch.
 */
const VEHICLE_NATURAL_W = 2400;
const VEHICLE_NATURAL_H = 1601;

/** What the optimiser should actually fetch. Without this, `width={2400}` would
 *  have it build a srcset for a 2400px-wide slot and ship a multi-megabyte
 *  source for a 280px vehicle. */
const VEHICLE_SIZES = "(min-width: 1440px) 330px, (min-width: 1280px) 320px, 0px";

/**
 * THE VEHICLES' RESTING GEOMETRY — anchored to the CARD's own box.
 *
 * WHY THIS IS INLINE STYLE AND NOT TAILWIND CLASSES. It used to be
 * `-left-[238px]` / `-right-[238px]`, and Tailwind v4 emits NOTHING for those:
 * the `-` prefix is no longer how you write a negative arbitrary value (the sign
 * goes inside the brackets). The classes silently did not exist, `left`/`right`
 * fell back to `auto`, and both vehicles dropped to their static position at the
 * card's left content edge — which, pulled up by the centring translate, is how
 * the van ended up over the subtitle and across the Pickup field. Geometry this
 * load-bearing should not depend on a class scanner noticing a string, so it is
 * now written straight into `style`, where it cannot be dropped.
 *
 * THE CONTAINING BLOCK IS THE CARD. The wrapper these are absolutely positioned
 * against holds nothing but the card, and the vehicles themselves are absolute,
 * so the wrapper's box IS the card's box. `left: 0` is therefore the card's left
 * edge, `top: 50%` its vertical centre — the vehicles are pinned to the card and
 * cannot drift onto the copy above it, whatever the heading block does.
 *
 *   car:  right edge at  cardLeft  + 70px   ->  left  = 70px - width
 *   van:  left  edge at  cardRight - 70px   ->  right = 70px - width
 *   both: own centre at  cardCentreY + 20px ->  top = calc(50% + 20px),
 *                                               translate: 0 -50%
 */

/** Painted width. One continuous clamp rather than per-breakpoint steps, so the
 *  scale-down below 1440 is proportional: 330px at 1440 and above, ~321px at
 *  1366, ~301px at 1280. */
const VEHICLE_WIDTH = "clamp(280px, 23.5vw, 330px)";

/** How far each vehicle laps over the card's near edge. Fixed, not a share of
 *  anything, so the overlap reads identically at every width.
 *
 *  IT MUST STAY UNDER THE CARD'S SIDE PADDING (96px from xl up — see the card's
 *  `xl:px-24`), because the vehicles paint ABOVE the card and anything they lap
 *  over they hide. 70px against 96px leaves the outermost controls 26px clear.
 *  That is also why these now render from xl rather than lg: below 1280 the card
 *  keeps its original 32px padding, which a 70px overlap would eat straight
 *  through into the Pickup field. */
const VEHICLE_OVERLAP_PX = 70;

/** How far BELOW the card's vertical centre each vehicle's own centre sits, so
 *  the wheels sit low and it reads as parked rather than hovering. Small on
 *  purpose: the vehicle is about the card's own height, so a large drop would
 *  hang it off the card's bottom edge. */
const VEHICLE_DROP_PX = 20;

/** The near-edge offset both vehicles use, mirrored. */
const VEHICLE_EDGE_OFFSET = `calc(${VEHICLE_OVERLAP_PX}px - ${VEHICLE_WIDTH})`;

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
 * `z-20` against the card's `z-10`, so the overlap paints in front of the card.
 * `pointer-events-none` so that even over the card's padding it never
 * intercepts a click meant for the form.
 *
 * `hidden xl:block`: below 1280px these do not render their layout at all — see
 * VEHICLE_OVERLAP_PX for why that breakpoint and not lg.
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
      className="pointer-events-none absolute z-20 hidden xl:block"
      style={{
        width: VEHICLE_WIDTH,
        /* Only the near edge is pinned; the far edge is left to the width, so
           the vehicle extends off the card rather than being stretched across
           it. */
        left: side === "left" ? VEHICLE_EDGE_OFFSET : undefined,
        right: side === "right" ? VEHICLE_EDGE_OFFSET : undefined,
        /* The card's vertical centre, dropped by VEHICLE_DROP_PX. Relative, so
           it re-centres itself on whatever height the card actually has. */
        top: `calc(50% + ${VEHICLE_DROP_PX}px)`,
        /* The standalone `translate` property, not `transform` — so it cannot
           collide with anything framer writes. */
        translate: "0 -50%",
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
  const reduced = Boolean(useReducedMotion());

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
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: [...VEHICLE_SCROLL_OFFSET],
  });

  /* x as a pure function of scroll progress — which is the whole mechanism for
     the reversal. No spring: a spring would lag the wheel and overshoot on
     reversal, and the point here is that the vehicles track the scroll exactly
     in both directions. */
  const carX = useTransform(scrollYProgress, [...CAR_PROGRESS], [
    `${-VEHICLE_TRAVEL_VW}vw`,
    "0vw",
  ]);
  const vanX = useTransform(scrollYProgress, [...VAN_PROGRESS], [
    `${VEHICLE_TRAVEL_VW}vw`,
    "0vw",
  ]);

  const [pickup, setPickup] = useState("");
  const [destination, setDestination] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("12:00");
  const [passengers, setPassengers] = useState(2);
  const [luggage, setLuggage] = useState(2);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickup || !destination) return;

    const params = new URLSearchParams();
    params.set("tab", "Transport");
    params.set("pickup", pickup);
    params.set("destination", destination);
    if (date) params.set("date", date);
    if (time) params.set("time", time);
    params.set("passengers", passengers.toString());
    params.set("luggage", luggage.toString());

    router.push(`/browse?${params.toString()}`);
  };

  return (
    /* `overflow-hidden` is load-bearing: the vehicles start 40vw outside the
       viewport, and this is what guarantees that travel can never produce a
       horizontal scrollbar, independently of HomePage's own overflow-x-clip.
       Safe here — this section has no sticky descendant for an overflow to
       break.

       The extra vertical padding at lg is the room the vehicles need beside the
       card; below lg they are not rendered, so the padding stays as it was. */
    <section
      ref={sectionRef}
      className="relative overflow-hidden bg-primary px-8 py-20 lg:py-[calc(5rem+6vh)]"
    >
      <motion.div
        /* `xl:max-w-6xl` is paid for by the card's `xl:px-24` below: the card
           grows by 128px and its side padding by 2x64px, so the grid inside it
           keeps exactly the 960px it has today and no field gets narrower. */
        className="relative mx-auto max-w-5xl xl:max-w-6xl"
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

        {/* The card and its two vehicles share this positioning context, so the
            vehicles centre on the CARD's height rather than the section's and
            their overlap is measured from the card's own edges. */}
        <div className="relative">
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

          {/* z-10 against the vehicles' z-0, and an opaque `bg-card`, so where
              a vehicle laps over an edge it tucks BEHIND the card. That is what
              lets a narrow desktop keep the card at full width instead of
              squeezing the fields to make room. */}
          <motion.div
            variants={cardVariants(reduced)}
            /* `xl:px-24` is the empty inner margin the vehicles lap over — see
               VEHICLE_OVERLAP_PX. It is NOT cosmetic: the vehicles paint above
               this card, so this 96px of padding is what keeps a 70px overlap
               off every form control. It starts at the same breakpoint the
               vehicles do, and is paid for by `xl:max-w-6xl` on the wrapper, so
               the grid inside keeps exactly the 960px it had before. */
            className="relative z-10 rounded-3xl border border-[#051f36]/10 bg-card p-6 shadow-xl md:p-8 xl:px-24"
          >
            <form onSubmit={handleSearch} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                {/* Pickup Location */}
                <motion.div
                  variants={fieldVariants(reduced, 0)}
                  className="relative space-y-1.5"
                >
                  <label className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 text-primary" /> Pickup
                    Location
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="E.g. Airport, Colombo City..."
                    value={pickup}
                    onChange={(e) => setPickup(e.target.value)}
                    className="h-12 w-full rounded-xl border border-border bg-input px-4 text-sm font-bold text-foreground transition-all placeholder:text-muted-foreground focus:border-[#051f36]/40 focus:bg-input focus:outline-none"
                  />
                </motion.div>

                {/* Destination Location */}
                <motion.div
                  variants={fieldVariants(reduced, 1)}
                  className="relative space-y-1.5"
                >
                  <label className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 text-primary" /> Destination
                    Location
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="E.g. Hotel name, Kandy Fort..."
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    className="h-12 w-full rounded-xl border border-border bg-input px-4 text-sm font-bold text-foreground transition-all placeholder:text-muted-foreground focus:border-[#051f36]/40 focus:bg-input focus:outline-none"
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
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      min={new Date().toISOString().split("T")[0]}
                      className="h-12 rounded-xl border border-border bg-input px-2 text-[11px] font-bold text-foreground transition-all focus:border-[#051f36]/40 focus:bg-input focus:outline-none"
                    />
                    <input
                      type="time"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="h-12 rounded-xl border border-border bg-input px-2 text-[11px] font-bold text-foreground transition-all focus:border-[#051f36]/40 focus:bg-input focus:outline-none"
                    />
                  </div>
                </motion.div>

                {/* Passengers & Luggage */}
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
                      value={passengers}
                      onChange={(e) => setPassengers(Number(e.target.value))}
                      className="h-12 rounded-xl border border-border bg-input px-3 text-xs font-bold text-foreground transition-all focus:border-[#051f36]/40 focus:bg-input focus:outline-none"
                    />
                    <input
                      type="number"
                      min="0"
                      max="15"
                      value={luggage}
                      onChange={(e) => setLuggage(Number(e.target.value))}
                      className="h-12 rounded-xl border border-border bg-input px-3 text-xs font-bold text-foreground transition-all focus:border-[#051f36]/40 focus:bg-input focus:outline-none"
                    />
                  </div>
                </motion.div>
              </div>

              <div className="flex justify-end border-t border-slate-100 pt-4">
                <motion.button
                  variants={buttonVariants(reduced)}
                  type="submit"
                  className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-10 text-xs font-black uppercase tracking-widest text-white shadow-xl shadow-[#051f36]/20 transition-[background-color,box-shadow,scale] duration-300 ease-out hover:bg-secondary hover:shadow-2xl active:scale-[0.98] motion-reduce:transition-none md:w-auto"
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
