"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SRI_LANKA_OUTLINE_PATH, projectMercator } from "@/lib/geo/sriLankaOutline";
import { TOWN_COORDS, townMapPoint } from "@/lib/geo/sriLankaTowns";
import { VIBES, type VibeAnswer } from "@/lib/tripQuiz/matching";
import { QUIZ_IMAGES } from "@/components/home/quizImages";

/**
 * The right-hand "stage": Sri Lanka's own coastline (src/lib/geo/
 * sriLankaOutline.ts, traced once from Natural Earth data) filled with a
 * crossfading photo per vibe via an SVG clipPath, a thin gold outline, and
 * real-place pins (dot + ring + name label) for whichever vibe is being
 * previewed or already selected — and nothing else. Sits directly on the
 * section's navy (no background box of its own). Animates transform and
 * opacity only.
 *
 * ISLAND_BOX is the path's own bounding box (computed once from the raw
 * coordinates, +60 units padding on every side — enough room that the
 * glow/pins/labels never bump into the svg's own viewBox edge) — used as
 * the SVG viewBox, and reused to convert a map point into a 0-100% position
 * for the HTML label overlaid on top of the svg. Nothing in this stage (not
 * the svg, not this component's own root) clips with overflow:hidden; the
 * page's one clip boundary is the quiz section itself (TripQuiz.tsx).
 *
 * RESULTS MODE (the `results` prop, QuizStageResults below): the same
 * component, same photo/outline/glow — only the pins change. Instead of the
 * quiz's vibe-driven set, every town src/lib/geo/sriLankaTowns.ts knows a
 * position for is drawn, dimmed, except the selected package's own stops,
 * which light up one by one (staggered) and get a drawn-on route line
 * between them. `results` is null for every quiz step, which renders
 * exactly as it always has.
 */

/** Exported so TripQuiz's own background photo layer (same crossfade, same
 *  image list) can reuse this instead of duplicating it. */
export const VIBE_IMAGE_KEYS: Record<VibeAnswer, keyof typeof QUIZ_IMAGES> = {
  Beaches: "beaches",
  "Culture & history": "culture",
  "Tea country & trains": "tea",
  Wildlife: "wildlife",
  Adventure: "adventure",
  Relaxation: "relaxation",
};

/** Flat fallback fill — never a gradient scene — for a missing/failed photo.
 *  A touch lighter than the section's own navy so the island still reads
 *  against the background glow behind it. */
const FALLBACK_FILL = "#102340";

const PIN_GLOW_RADIUS = 160;
const PIN_GLOW_MAX_OPACITY = 0.18;

/** The island path's own bounding box (raw coordinates: x 239.231-760.769,
 *  y 40-960), padded by 60 units on every side per the brief. */
const ISLAND_BOX = { minX: 179, minY: -20, width: 642, height: 1040 };
const ISLAND_VIEWBOX = `${ISLAND_BOX.minX} ${ISLAND_BOX.minY} ${ISLAND_BOX.width} ${ISLAND_BOX.height}`;

/** Exported so the column that sizes QuizStage (TripQuiz.tsx) can give it a
 *  box with the matching aspect ratio instead of guessing/duplicating it. */
export const ISLAND_ASPECT_RATIO = `${ISLAND_BOX.width} / ${ISLAND_BOX.height}`;

/** A map point (in the same 1000-unit space the island path/projectMercator
 *  use) to a 0-100 percentage position within ISLAND_BOX, for HTML overlays
 *  on top of the svg. */
function pointToPercent([x, y]: [number, number]) {
  return {
    leftPct: ((x - ISLAND_BOX.minX) / ISLAND_BOX.width) * 100,
    topPct: ((y - ISLAND_BOX.minY) / ISLAND_BOX.height) * 100,
  };
}

/** Real places per vibe — (lat, lon), projected with the SAME Mercator
 *  projection (same scale/translate) the island path itself was traced
 *  with, via projectMercator (src/lib/geo/sriLankaOutline.ts). Never a
 *  category word: these are the only labels the stage ever shows. */
const PIN_SOURCE: Record<VibeAnswer, { name: string; lat: number; lon: number }[]> = {
  Beaches: [
    { name: "Mirissa", lat: 5.948, lon: 80.457 },
    { name: "Unawatuna", lat: 6.01, lon: 80.25 },
    { name: "Hikkaduwa", lat: 6.14, lon: 80.1 },
    { name: "Bentota", lat: 6.427, lon: 79.995 },
    { name: "Arugam Bay", lat: 6.84, lon: 81.836 },
    { name: "Trincomalee", lat: 8.571, lon: 81.233 },
  ],
  "Tea country & trains": [
    { name: "Nuwara Eliya", lat: 6.949, lon: 80.789 },
    { name: "Ella", lat: 6.867, lon: 81.046 },
    { name: "Haputale", lat: 6.768, lon: 80.959 },
    { name: "Kandy", lat: 7.291, lon: 80.633 },
  ],
  "Culture & history": [
    { name: "Sigiriya", lat: 7.957, lon: 80.76 },
    { name: "Anuradhapura", lat: 8.311, lon: 80.404 },
    { name: "Polonnaruwa", lat: 7.94, lon: 81.0 },
    { name: "Dambulla", lat: 7.857, lon: 80.652 },
    { name: "Kandy", lat: 7.294, lon: 80.641 },
    { name: "Galle Fort", lat: 6.028, lon: 80.217 },
  ],
  Wildlife: [
    { name: "Yala", lat: 6.372, lon: 81.517 },
    { name: "Udawalawe", lat: 6.47, lon: 80.9 },
    { name: "Minneriya", lat: 8.03, lon: 80.9 },
    { name: "Wilpattu", lat: 8.46, lon: 80.0 },
  ],
  Adventure: [
    { name: "Ella Rock", lat: 6.85, lon: 81.06 },
    { name: "Kitulgala", lat: 6.989, lon: 80.417 },
    { name: "Adam's Peak", lat: 6.809, lon: 80.499 },
    { name: "Arugam Bay", lat: 6.84, lon: 81.836 },
    { name: "Knuckles Range", lat: 7.46, lon: 80.8 },
  ],
  Relaxation: [
    { name: "Bentota", lat: 6.427, lon: 79.995 },
    { name: "Weligama", lat: 5.975, lon: 80.43 },
    { name: "Tangalle", lat: 6.024, lon: 80.797 },
    { name: "Unawatuna", lat: 6.01, lon: 80.25 },
    { name: "Pasikuda", lat: 7.924, lon: 81.563 },
  ],
};

/** Projected once at module scope — PIN_SOURCE never changes at runtime.
 *  Just the raw points; side/label-nudging is computed per render (below),
 *  since it depends on whichever pins are actually visible together. */
const PIN_POINTS: Record<VibeAnswer, { name: string; point: [number, number] }[]> = Object.fromEntries(
  VIBES.map((vibe) => [vibe, PIN_SOURCE[vibe].map((p) => ({ name: p.name, point: projectMercator(p.lon, p.lat) }))])
) as Record<VibeAnswer, { name: string; point: [number, number] }[]>;

/** Approximate label-collision thresholds, in map units rather than real
 *  CSS px (the stage is rendered at a different pixel size per viewport, so
 *  true px-based collision isn't available from this static layout pass) —
 *  roughly the brief's 80px/18px/16px at the island's typical rendered size. */
const LABEL_COLLISION_X_UNITS = 130;
const LABEL_COLLISION_Y_UNITS = 30;
const LABEL_NUDGE_Y_UNITS = 26;

/** The brief's exact collision rule, applied across every pin visible at
 *  once (not just one vibe's own): sort by y, alternate side by index
 *  (even = right, odd = left), then nudge any label that still lands close
 *  to an earlier one straight down. Only the LABEL moves — the dot/ring
 *  stay at the real point. */
function layoutLabels<T extends { point: [number, number] }>(
  pins: T[]
): (T & { side: "left" | "right"; labelPoint: [number, number] })[] {
  const sorted = [...pins].sort((a, b) => a.point[1] - b.point[1]);
  const placed: { x: number; y: number }[] = [];
  return sorted.map((pin, index) => {
    const side: "left" | "right" = index % 2 === 0 ? "right" : "left";
    let labelY = pin.point[1];
    for (const p of placed) {
      if (Math.abs(p.x - pin.point[0]) < LABEL_COLLISION_X_UNITS && Math.abs(p.y - labelY) < LABEL_COLLISION_Y_UNITS) {
        labelY += LABEL_NUDGE_Y_UNITS;
      }
    }
    placed.push({ x: pin.point[0], y: labelY });
    return { ...pin, side, labelPoint: [pin.point[0], labelY] as [number, number] };
  });
}

function centroid(points: [number, number][]): [number, number] {
  const sumX = points.reduce((acc, [x]) => acc + x, 0);
  const sumY = points.reduce((acc, [, y]) => acc + y, 0);
  return [sumX / points.length, sumY / points.length];
}

/** Opacity for one vibe's whole pin set, or null to not render it at all —
 *  see the brief's exact rules for the vibe step vs. every later step. */
function pinOpacityFor(
  vibe: VibeAnswer,
  previewedVibe: VibeAnswer,
  selectedVibes: VibeAnswer[],
  isVibeStep: boolean
): number | null {
  if (isVibeStep) {
    if (vibe === previewedVibe) return 1;
    if (selectedVibes.includes(vibe)) return 0.55;
    return null;
  }
  return selectedVibes.includes(vibe) ? 0.7 : null;
}

/** One clipped layer per vibe, crossfading on opacity only (~600ms). Tries
 *  the real photo first; falls back to a flat fill if the URL is empty or
 *  the image 404s. */
function StageLayer({ vibe, active, reduced }: { vibe: VibeAnswer; active: boolean; reduced: boolean }) {
  const src = QUIZ_IMAGES[VIBE_IMAGE_KEYS[vibe]];
  const [failed, setFailed] = useState(!src);
  const { minX, minY, width, height } = ISLAND_BOX;

  return (
    <motion.g
      initial={false}
      animate={{ opacity: active ? 1 : 0 }}
      transition={{ duration: reduced ? 0 : 0.6, ease: "easeInOut" }}
      aria-hidden={!active}
    >
      {!failed ? (
        // A plain SVG <image> (not next/image — it needs to live inside the
        // clipPath group); decorative, aria-hidden is set on the parent <g>.
        <image
          href={src}
          x={minX}
          y={minY}
          width={width}
          height={height}
          preserveAspectRatio="xMidYMid slice"
          onError={() => setFailed(true)}
        />
      ) : (
        <rect x={minX} y={minY} width={width} height={height} fill={FALLBACK_FILL} />
      )}
    </motion.g>
  );
}

/** One pin: a 5px gold dot plus a 1px gold ring that pulses once (scale
 *  overshoot, no opacity animation of its own) when it mounts. The group's
 *  own opacity (fade-in, staggered 60ms per pin) is the only opacity this
 *  touches — nesting a second independently-animated opacity on the ring
 *  would multiply the two together instead of landing on the intended
 *  value. */
function Pin({ point, opacity, staggerIndex, reduced }: { point: [number, number]; opacity: number; staggerIndex: number; reduced: boolean }) {
  const delay = reduced ? 0 : staggerIndex * 0.06;
  const origin = `${point[0]}px ${point[1]}px`;
  return (
    <motion.g
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity }}
      transition={{ duration: reduced ? 0 : 0.3, delay }}
    >
      <motion.circle
        cx={point[0]}
        cy={point[1]}
        r={9}
        fill="none"
        stroke="var(--gold)"
        strokeWidth={1}
        initial={reduced ? false : { scale: 0.6 }}
        animate={{ scale: [0.6, 1.35, 1] }}
        transition={{ duration: reduced ? 0 : 0.6, delay, times: [0, 0.55, 1], ease: "easeOut" }}
        style={{ transformOrigin: origin }}
      />
      <motion.circle
        cx={point[0]}
        cy={point[1]}
        r={5}
        fill="var(--gold)"
        initial={reduced ? false : { scale: 0.6 }}
        animate={{ scale: 1 }}
        transition={{ duration: reduced ? 0 : 0.3, delay }}
        style={{ transformOrigin: origin }}
      />
    </motion.g>
  );
}

/** The label next to one pin — plain HTML so its 13px text stays crisp
 *  regardless of how the svg is scaled. Positioned from labelPoint (the
 *  dot's own point, nudged down if layoutLabels found a collision), side
 *  from the same pass; only opacity animates (fade in, same stagger as the
 *  pin). */
function PinLabel({
  name,
  labelPoint,
  side,
  opacity,
  staggerIndex,
  reduced,
}: {
  name: string;
  labelPoint: [number, number];
  side: "left" | "right";
  opacity: number;
  staggerIndex: number;
  reduced: boolean;
}) {
  const { leftPct, topPct } = pointToPercent(labelPoint);
  const horizontal = side === "right" ? "translate(0, -50%) translateX(10px)" : "translate(-100%, -50%) translateX(-10px)";
  return (
    <div
      className="pointer-events-none absolute z-10 whitespace-nowrap"
      style={{ left: `${leftPct}%`, top: `${topPct}%`, transform: horizontal }}
    >
      <motion.span
        className="text-[13px] font-semibold"
        style={{ color: "rgba(245, 241, 232, 0.9)", textShadow: "0 1px 8px rgba(0, 0, 0, 0.7)" }}
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity }}
        transition={{ duration: reduced ? 0 : 0.3, delay: reduced ? 0 : staggerIndex * 0.06 }}
      >
        {name}
      </motion.span>
    </div>
  );
}

/** Every named stop a selected package resolved to (src/lib/geo/
 *  sriLankaTowns.ts, looked up by TripQuiz.tsx from the package's own
 *  destinationNames) — drawn as a route through the island and lit, one by
 *  one, over the next ~1.2s. Every OTHER town sriLankaTowns.ts knows about
 *  dims instead (see DIM_PLACES below), so the island reads as "here's
 *  where this trip goes" rather than replacing the quiz's own pin set. */
export interface QuizStageResults {
  /** Feeds the same photo crossfade the quiz steps use — the selected
   *  package's own top matched vibe (TripQuiz.tsx), so the island's photo
   *  still means something even though no quiz vibe is "selected" here. */
  vibe: VibeAnswer;
  stops: { name: string; point: [number, number] }[];
  /** Remounts the route <motion.path> (AnimatePresence below) so switching
   *  the selected package eases the old route out and draws the new one in,
   *  rather than morphing between two unrelated `d` strings. Pass the
   *  selected package's own id. */
  routeKey: string;
}

/** Every town sriLankaTowns.ts knows a position for, pre-projected once at
 *  module scope — the universe DIM_PLACES (below) dims from. */
const ALL_TOWN_PLACES: { name: string; point: [number, number] }[] = Object.keys(TOWN_COORDS)
  .map((name) => ({ name, point: townMapPoint(name) }))
  .filter((p): p is { name: string; point: [number, number] } => p.point !== null);

/** ~1.2s total across however many stops a route has (matches the brief's
 *  "pins light up one by one, ~1.2s total") — Pin/PinLabel's own stagger
 *  step is a fixed 0.06s, so results stops scale their staggerIndex up to
 *  land the LAST stop's delay at 1.2s regardless of stop count. */
const RESULTS_ROUTE_REVEAL_SECONDS = 1.2;
const PIN_STAGGER_STEP_SECONDS = 0.06;

export function QuizStage({
  hoveredVibe,
  selectedVibes,
  isVibeStep,
  reduced,
  results = null,
}: {
  hoveredVibe: VibeAnswer | null;
  selectedVibes: VibeAnswer[];
  /** True only on the vibe-picking step — governs whether pins follow hover
   *  preview (full opacity) + dimmed-selected (55%), vs. every later step's
   *  simpler "selected vibes only, at 70%". Ignored once `results` is set. */
  isVibeStep: boolean;
  reduced: boolean;
  /** Results mode — see QuizStageResults. Everything else here (the photo
   *  clip, the thin gold outline, the glow, the label styling) is shared
   *  with the quiz-step rendering below; only which pins show, and the
   *  route line, differ. null/omitted (every quiz step) renders exactly as
   *  before this prop existed. */
  results?: QuizStageResults | null;
}) {
  // First selected vibe (not last) once nothing's being hovered — e.g. once
  // the quiz has moved past the vibe step, the stage keeps showing whichever
  // vibe was picked first, per the brief. In results mode this is simply the
  // selected package's own vibe instead.
  const displayedVibe: VibeAnswer = results
    ? results.vibe
    : hoveredVibe ?? selectedVibes[0] ?? VIBES[0];

  const visiblePins = results
    ? layoutLabels(
        results.stops.map((stop, index) => ({
          ...stop,
          vibe: results.vibe,
          opacity: 1,
          staggerIndex:
            results.stops.length > 1
              ? (index * (RESULTS_ROUTE_REVEAL_SECONDS / PIN_STAGGER_STEP_SECONDS)) / (results.stops.length - 1)
              : 0,
        }))
      )
    : layoutLabels(
        VIBES.flatMap((vibe) => {
          const opacity = pinOpacityFor(vibe, displayedVibe, selectedVibes, isVibeStep);
          if (opacity === null) return [];
          return PIN_POINTS[vibe].map((pin, index) => ({ ...pin, vibe, opacity, staggerIndex: index }));
        })
      );

  // Every known town NOT part of the selected package's own route — dimmed,
  // unlabeled dots, so the island still reads as "the rest of the island is
  // there too" without competing with the lit route.
  const dimPlaces = results
    ? ALL_TOWN_PLACES.filter((place) => !results.stops.some((stop) => stop.name === place.name))
    : [];

  const routeD =
    results && results.stops.length >= 2
      ? `M ${results.stops.map((stop) => `${stop.point[0]} ${stop.point[1]}`).join(" L ")}`
      : null;

  const glowCenter = results
    ? results.stops.length > 0
      ? centroid(results.stops.map((p) => p.point))
      : [ISLAND_BOX.minX + ISLAND_BOX.width / 2, ISLAND_BOX.minY + ISLAND_BOX.height / 2]
    : centroid(PIN_POINTS[displayedVibe].map((p) => p.point));

  return (
    <div className="relative h-full w-full">
      <svg viewBox={ISLAND_VIEWBOX} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <clipPath id="quizIslandClip">
            <path d={SRI_LANKA_OUTLINE_PATH} />
          </clipPath>
          <radialGradient id="quizPinGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--gold)" stopOpacity={PIN_GLOW_MAX_OPACITY} />
            <stop offset="100%" stopColor="var(--gold)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Soft gold glow, centred on the previewed vibe's pins — drawn
            BEHIND the island (before its clipped group, below in paint
            order) and outside the clip, so it's never cut off by it. */}
        <circle cx={glowCenter[0]} cy={glowCenter[1]} r={PIN_GLOW_RADIUS} fill="url(#quizPinGlow)" />

        {/* Photos (or their flat fallback), one per vibe, crossfading inside
            the island's own shape via clipPath. Fixed 1.12 scale (a static
            SVG transform attribute, never animated) — no scroll-linked
            parallax any more: the map must not move at all while scrolling,
            so this fill now only ever animates opacity (see StageLayer). */}
        <g clipPath="url(#quizIslandClip)">
          <g transform={`translate(${ISLAND_BOX.minX + ISLAND_BOX.width / 2} ${ISLAND_BOX.minY + ISLAND_BOX.height / 2}) scale(1.12) translate(${-(ISLAND_BOX.minX + ISLAND_BOX.width / 2)} ${-(ISLAND_BOX.minY + ISLAND_BOX.height / 2)})`}>
            {VIBES.map((vibe) => (
              <StageLayer key={vibe} vibe={vibe} active={vibe === displayedVibe} reduced={reduced} />
            ))}
          </g>
          {/* Flat tint over the photos so the outline reads — outside the
              scale wrapper, so it stays put. */}
          <rect
            x={ISLAND_BOX.minX}
            y={ISLAND_BOX.minY}
            width={ISLAND_BOX.width}
            height={ISLAND_BOX.height}
            fill="rgba(0, 0, 0, 0.28)"
          />
        </g>

        {/* Thin, quiet outline. */}
        <path
          d={SRI_LANKA_OUTLINE_PATH}
          fill="none"
          stroke="var(--gold)"
          strokeOpacity={0.7}
          strokeWidth={1}
          strokeLinejoin="round"
        />

        {/* Results mode only: every known town NOT on the selected
            package's route — small, unlabeled, dim dots, drawn once (no
            stagger, they're not part of the "reveal"). */}
        {results &&
          dimPlaces.map((place) => (
            <circle key={`dim-${place.name}`} cx={place.point[0]} cy={place.point[1]} r={3} fill="var(--gold)" opacity={0.2} />
          ))}

        {/* Results mode only: the selected package's own route, drawn on
            with pathLength (framer-motion maps 0-1 straight onto
            stroke-dashoffset) — keyed by routeKey so AnimatePresence eases
            the previous selection's line out and draws the new one in
            rather than morphing between two unrelated point sets. */}
        <AnimatePresence mode="wait">
          {routeD && (
            <motion.path
              key={results!.routeKey}
              d={routeD}
              fill="none"
              stroke="var(--gold)"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduced ? false : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              exit={reduced ? undefined : { opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.9, ease: "easeInOut" }}
            />
          )}
        </AnimatePresence>

        {/* Pins: in the quiz, the previewed/selected vibe(s)' real places;
            in results, the selected package's own route stops, lit one by
            one — never a category word (see PinLabel, rendered as an HTML
            overlay below). */}
        {visiblePins.map((pin) => (
          <Pin
            key={`${pin.vibe}::${pin.name}`}
            point={pin.point}
            opacity={pin.opacity}
            staggerIndex={pin.staggerIndex}
            reduced={reduced}
          />
        ))}
      </svg>

      {visiblePins.map((pin) => (
        <PinLabel
          key={`${pin.vibe}::${pin.name}`}
          name={pin.name}
          labelPoint={pin.labelPoint}
          side={pin.side}
          opacity={pin.opacity}
          staggerIndex={pin.staggerIndex}
          reduced={reduced}
        />
      ))}
    </div>
  );
}
