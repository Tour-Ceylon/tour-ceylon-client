"use client";

import { useEffect, useRef, useState } from "react";
import NextLink from "next/link";
import Image from "next/image";
import { Playfair_Display } from "next/font/google";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Minus,
  Plus,
  MapPin,
} from "lucide-react";
import { cn } from "@/components/ui/utils";
import { useDirectionalFill } from "@/lib/ui/useDirectionalFill";
import { lerp } from "@/components/motion/pin";
import { useScrollProgress } from "@/lib/scroll/useScrollProgress";
import { getClientPackages } from "@/lib/api/services";
import { packageToCardView, packagePriceLabel } from "@/lib/mappers/packages";
import { rankPackages, type RankedPackage } from "@/lib/quiz/rankPackages";
import { townMapPoint } from "@/lib/geo/sriLankaTowns";
import { SkeletonList, ErrorState, NoResultsState } from "@/components/states";
import { QuizStage, ISLAND_ASPECT_RATIO, VIBE_IMAGE_KEYS, type QuizStageResults } from "@/components/home/QuizStage";
import { MonthDial } from "@/components/home/MonthDial";
import { QUIZ_IMAGES } from "@/components/home/quizImages";
import {
  VIBES,
  MAX_VIBES,
  BUDGETS,
  BUDGET_THRESHOLD_LABELS,
  MIN_ADULTS,
  MAX_ADULTS,
  MIN_CHILDREN,
  MAX_CHILDREN,
  EMPTY_ANSWERS,
  type QuizAnswers,
  type LengthAnswer,
  type VibeAnswer,
} from "@/lib/tripQuiz/matching";

/**
 * "Plan my trip". The 4 quiz steps (their look, the pinned/centered stage,
 * the island's position) are UNCHANGED from the previous pass — only the
 * RESULTS screen and the step-to-results hand-off are new this turn. See
 * src/lib/quiz/rankPackages.ts for how the 3 shown packages are ranked,
 * src/lib/geo/sriLankaTowns.ts for how a selected package's destinations
 * become the island's route, and QuizStage.tsx's `results` prop for how the
 * island draws that route without changing anything about how it renders
 * during the 4 steps.
 *
 * ASSUMPTION: the trip-length slider (3-14 days) and the budget slider
 * always carry a value (there is no "unset" position for a slider thumb),
 * so — unlike month and vibe, which gate the Next button until chosen —
 * length defaults silently to 7 days ("6-9") the moment step 1 opens, and
 * budget defaults its on-screen position to "$$" but does not write to
 * answers.budget (and so does not unlock Next) until the slider is
 * actually moved once.
 */

const TOTAL_STEPS = 4;
const AUTO_ADVANCE_MS = 250;
/** Shortened to fit one line at clamp(28px,3.4vw,44px) — step order/meaning
 *  is unchanged (index 0 = StepWhen, 1 = StepTravelers, 2 = StepVibe, 3 =
 *  StepBudget), only the copy is shorter. */
const STEP_TITLES = ["When and how long?", "Who's coming?", "What's your vibe?", "Budget per day"];

/** Display serif for every heading in this section (question titles AND the
 *  new results heading, which needs the italic cut for "fit you.") — same
 *  scoped-variable technique as ScrollHero.tsx and TravelerReviews.tsx. */
const quizPlayfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-playfair",
});
const playfairStyle = { fontFamily: "var(--font-playfair), Georgia, 'Times New Roman', serif" } as const;

/* ── Stage background — four layers behind all the real content, back to
   front: base gradient, two soft glows, the active vibe's own photo
   (full-bleed, dim), and a light vignette. Every layer is a DIRECT child of
   a dedicated `absolute inset-0 overflow-hidden` wrapper inside the pinned
   stage (this component renders a Fragment, not a wrapping div) — that
   wrapper is the one clip boundary, never the stage itself, so the stage's
   OWN overflow-hidden (needed for the pin) and this background's clipping
   stay two separate concerns. Every layer is pointer-events-none and
   aria-hidden; the glow and photo layers each carry a subtle scroll-linked
   translate/scale written straight to their ref by TripQuiz's own rAF loop
   (see useScrollProgress below) — everything else here is fully static.
   The island itself still sits directly on layer 1/2 with no box of its
   own. ─────────────────────────────────────────────────────────────────── */
const BG_BASE_GRADIENT = "linear-gradient(135deg, #0a1628 0%, #0c1c35 55%, #0a1628 100%)";
const BG_GOLD_GLOW = "radial-gradient(circle, rgba(201, 169, 97, 0.16) 0%, transparent 70%)";
const BG_TEAL_GLOW = "radial-gradient(circle, rgba(42, 120, 140, 0.14) 0%, transparent 70%)";
const BG_VIGNETTE = "radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(0, 0, 0, 0.25) 100%)";
/** Keeps the left/text column clean; only the right (island) side shows
 *  the photo. */
const BG_PHOTO_MASK = "linear-gradient(to right, transparent 0%, transparent 15%, black 60%)";

/** One glow circle — positioned statically; any scroll-linked drift is
 *  applied to the shared wrapper both orbs sit in (see QuizBackground's
 *  glowLayerRef), never to this leaf itself. Soft-edged (fades to
 *  transparent well inside its own box). */
function GlowOrb({
  left,
  top,
  size,
  background,
}: {
  left: string;
  top: string;
  size: number;
  background: string;
}) {
  return (
    <div
      className="absolute"
      style={{ left, top, width: size, height: size, transform: "translate(-50%, -50%)", background }}
    />
  );
}

function QuizBackground({
  displayedVibe,
  reduced,
  photoLayerRef,
  glowLayerRef,
}: {
  displayedVibe: VibeAnswer;
  reduced: boolean;
  /** Written to directly (translateY + scale) by TripQuiz's scroll-linked
   *  rAF loop — see useScrollProgress there. Never touched by React state. */
  photoLayerRef: React.RefObject<HTMLDivElement>;
  /** Same deal, translateY only, opposite direction to the photo layer. */
  glowLayerRef: React.RefObject<HTMLDivElement>;
}) {
  return (
    <>
      {/* 1. Base gradient. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: BG_BASE_GRADIENT }} />

      {/* 2. Two soft glows — gold behind the island, cool teal lower-left.
          The wrapper (not either orb individually) carries the scroll-linked
          translateY. */}
      <div ref={glowLayerRef} aria-hidden="true" className="pointer-events-none absolute inset-0">
        <GlowOrb left="78%" top="40%" size={900} background={BG_GOLD_GLOW} />
        <GlowOrb left="8%" top="90%" size={700} background={BG_TEAL_GLOW} />
      </div>

      {/* 3. The active vibe's own photo, full-bleed (edge to edge at any
          viewport width — see the explicit width:100% below: a replaced
          element like <img> with only left/right/top/bottom insets and no
          explicit width falls back to its INTRINSIC pixel size instead of
          stretching, which is exactly why this used to stop short around
          ~1500px with bare navy past it) and dim, fading into navy on the
          left. inset:0 + width/height:100% + object-fit:cover so it always
          matches this wrapper's box exactly. Only opacity animates per-image
          (the vibe crossfade); the wrapper around all of them carries the
          scroll-linked translateY + scale — scale always stays >=1.04, which
          is enough overscan that the drift never exposes an edge against the
          stage's own clip (the overflow-hidden wrapper one level up). Empty
          URLs are skipped entirely. In results mode `displayedVibe` is the
          selected package's own top matched vibe (TripQuiz below), so this
          same crossfade still means something with no quiz vibe "selected". */}
      <div ref={photoLayerRef} aria-hidden="true" className="pointer-events-none absolute inset-0">
        {VIBES.map((vibe) => {
          const src = QUIZ_IMAGES[VIBE_IMAGE_KEYS[vibe]];
          if (!src) return null;
          return (
            <motion.img
              key={vibe}
              src={src}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              style={{
                WebkitMaskImage: BG_PHOTO_MASK,
                maskImage: BG_PHOTO_MASK,
              }}
              initial={false}
              animate={{ opacity: vibe === displayedVibe ? 0.34 : 0 }}
              transition={{ duration: reduced ? 0 : 0.7, ease: "easeInOut" }}
            />
          );
        })}
      </div>

      {/* 4. Vignette. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: BG_VIGNETTE }} />
    </>
  );
}

/** Mirrors matching.ts's own (private, unexported) day bands — kept in
 *  sync by the same 3-5 / 6-9 / 10+ boundaries, since matchTrip's scoring
 *  is off-limits to edit this turn. */
function bandForDays(days: number): LengthAnswer {
  if (days <= 5) return "3-5";
  if (days <= 9) return "6-9";
  return "10+";
}

const SLIDER_COMMIT_KEYS = [
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
  "PageUp",
  "PageDown",
];

/* ── Step transition variants: a gentle fade + 12px rise, ~300ms ease-out.
   Transform (y) and opacity only — no spring, no direction-dependent slide.
   Unchanged from before — the step-to-results hand-off overrides `initial`/
   `exit` directly on the step motion.div only for the one step (4) and one
   direction (into/out of results) that needs the horizontal slide instead;
   every other step-to-step transition still runs through this. */
function stepVariants(reduced: boolean) {
  if (reduced) {
    return {
      enter: { opacity: 0 },
      center: { opacity: 1, transition: { duration: 0.15 } },
      exit: { opacity: 0, transition: { duration: 0.15 } },
    };
  }
  return {
    enter: { opacity: 0, y: 12 },
    center: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" as const } },
    exit: { opacity: 0, y: -12, transition: { duration: 0.3, ease: "easeOut" as const } },
  };
}

/* ── Header: one small eyebrow + a thin progress line (own 12px gap; the
   20-28px rhythm between this and the rest of the column comes from the
   parent's own flex gap, not a margin here). ──────────────────────────── */
function StepHeader({ step }: { step: number }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Plan my trip</p>
      <div className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
          <div key={i} className="h-[3px] flex-1 overflow-hidden rounded-full bg-cream/20">
            <motion.div
              className="h-full bg-accent"
              style={{ transformOrigin: "left" }}
              initial={false}
              animate={{ scaleX: i < step ? 1 : 0 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Display font, light weight — one line where the (now short) title
 *  allows. No hint paragraph, no outer margin (parent gap handles spacing). */
function QuestionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3
      className={cn(quizPlayfair.variable, "font-light leading-[1.15] text-white")}
      style={{ ...playfairStyle, fontSize: "clamp(28px, 3.4vw, 44px)" }}
    >
      {children}
    </h3>
  );
}

/** A thin 2px track, one 20px gold handle (sized via the pseudo-element
 *  since accent-color alone only sets colour, not geometry). The value
 *  reads out at the right, "N days", 18px. */
const THIN_SLIDER_CLASSES =
  "h-0.5 w-full flex-1 cursor-pointer appearance-none rounded-full bg-cream/20 " +
  "[&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-0 [&::-webkit-slider-thumb]:bg-accent " +
  "[&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-accent";

/* ── Trip length: a 3-14 day slider, snapping to whole days and mapped to
   the existing 3-5 / 6-9 / 10+ bands via bandForDays. A native range input
   — not a hand-built track — so dragging, clicking the track and arrow
   keys are all free and already accessible. onCommit (pointerup, or keyup
   on a value-changing key — never a plain Tab) is the only thing that
   checks whether the step can auto-advance. */
function LengthSlider({
  days,
  onDaysChange,
  onCommit,
}: {
  days: number;
  onDaysChange: (days: number) => void;
  onCommit: () => void;
}) {
  return (
    <div className="flex items-center gap-4">
      <input
        type="range"
        min={3}
        max={14}
        step={1}
        value={days}
        onChange={(event) => onDaysChange(Number(event.target.value))}
        onPointerUp={onCommit}
        onKeyDown={(event) => {
          if (SLIDER_COMMIT_KEYS.includes(event.key)) event.stopPropagation();
        }}
        onKeyUp={(event) => {
          if (SLIDER_COMMIT_KEYS.includes(event.key)) onCommit();
        }}
        className={THIN_SLIDER_CLASSES}
        style={{ accentColor: "var(--gold)" }}
        aria-label="Trip length in days"
        aria-valuetext={`${days} days`}
      />
      <span className="shrink-0 text-[18px] font-bold text-cream">{days} days</span>
    </div>
  );
}

function BigStepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex items-center justify-between py-2">
      <p className="text-base font-bold text-cream">{label}</p>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          aria-label={`Decrease ${label.toLowerCase()}`}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-cream/25 text-cream transition-colors hover:border-cream/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-30"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span aria-live="polite" className="w-6 text-center text-lg font-bold text-cream">
          {value}
        </span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          aria-label={`Increase ${label.toLowerCase()}`}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-cream/25 text-cream transition-colors hover:border-cream/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-30"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/* ── Vibe words: a plain typographic list, no boxes/cards/borders/shadows.
   Dimming uses OPACITY on the (always-cream) label, never a color swap, so
   hover/select states are transform/opacity only. Idle sits at cream/38%;
   the one previewed (hover/focus, or the last pick when nothing's hovered)
   goes full cream with a thin gold underline; selection itself is a
   separate signal — a small gold circle with a navy check, regardless of
   which item is currently previewed. ──────────────────────────────────── */
function VibeWordRow({
  vibe,
  index,
  selected,
  isDisplayed,
  disabled,
  onToggle,
  onHoverChange,
}: {
  vibe: VibeAnswer;
  index: number;
  selected: boolean;
  isDisplayed: boolean;
  disabled: boolean;
  onToggle: () => void;
  onHoverChange: (hovering: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") onHoverChange(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") onHoverChange(false);
      }}
      onFocus={() => onHoverChange(true)}
      onBlur={() => onHoverChange(false)}
      disabled={disabled}
      aria-pressed={selected}
      className="group flex min-h-11 w-full items-center gap-1.5 py-1.5 text-left focus-visible:outline-none disabled:cursor-not-allowed"
    >
      <span className="w-6 shrink-0 text-xs text-cream/40" aria-hidden="true">
        {String(index + 1).padStart(2, "0")}
      </span>
      <span className="relative inline-block flex-1">
        <motion.span
          className={cn(quizPlayfair.variable, "font-light leading-[1.1] text-cream")}
          style={{ ...playfairStyle, fontSize: "clamp(24px, 2.8vw, 36px)" }}
          initial={false}
          animate={{ opacity: disabled ? 0.2 : isDisplayed ? 1 : 0.38 }}
          transition={{ duration: 0.25 }}
        >
          {vibe}
        </motion.span>
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-0.5 left-0 h-px w-full origin-left bg-accent"
          initial={false}
          animate={{ scaleX: isDisplayed ? 1 : 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        />
      </span>
      {selected && (
        <motion.span
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.2 }}
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent"
        >
          <Check className="h-3 w-3 text-[#0a1628]" strokeWidth={3} aria-hidden="true" />
        </motion.span>
      )}
    </button>
  );
}

/* ── Question screens ─────────────────────────────────────────────────── */
function StepWhen({
  answers,
  onChange,
  autoAdvance,
  tripLengthDays,
  onTripLengthDaysChange,
}: {
  answers: QuizAnswers;
  onChange: (next: Partial<QuizAnswers>) => void;
  autoAdvance: () => void;
  tripLengthDays: number;
  onTripLengthDaysChange: (days: number) => void;
}) {
  /* The length slider always has a value (no "unset" thumb position) — see
     the file-level ASSUMPTION comment. Runs once per mount (i.e. once per
     visit to step 1), and only if nothing was committed yet, so it never
     clobbers a choice made on an earlier visit. */
  useEffect(() => {
    if (!answers.length) onChange({ length: bandForDays(tripLengthDays) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-4">
      <MonthDial value={answers.month} onChange={(month) => onChange({ month })} onCommit={autoAdvance} />
      <LengthSlider
        days={tripLengthDays}
        onDaysChange={(days) => {
          onTripLengthDaysChange(days);
          onChange({ length: bandForDays(days) });
        }}
        onCommit={autoAdvance}
      />
    </div>
  );
}

function StepTravelers({
  answers,
  onChange,
}: {
  answers: QuizAnswers;
  onChange: (next: Partial<QuizAnswers>) => void;
}) {
  return (
    <div className="divide-y divide-cream/10">
      <BigStepper
        label="Adults"
        value={answers.adults}
        min={MIN_ADULTS}
        max={MAX_ADULTS}
        onChange={(adults) => onChange({ adults })}
      />
      <BigStepper
        label="Children"
        value={answers.children}
        min={MIN_CHILDREN}
        max={MAX_CHILDREN}
        onChange={(children) => onChange({ children })}
      />
    </div>
  );
}

function StepVibe({
  answers,
  onChange,
  hoveredVibe,
  onHoverVibe,
}: {
  answers: QuizAnswers;
  onChange: (next: Partial<QuizAnswers>) => void;
  hoveredVibe: VibeAnswer | null;
  onHoverVibe: (vibe: VibeAnswer | null) => void;
}) {
  const toggle = (vibe: VibeAnswer) => {
    const already = answers.vibes.includes(vibe);
    if (already) {
      onChange({ vibes: answers.vibes.filter((v) => v !== vibe) });
    } else if (answers.vibes.length < MAX_VIBES) {
      onChange({ vibes: [...answers.vibes, vibe] });
    }
  };

  return (
    <div>
      <div>
        {VIBES.map((vibe, index) => {
          const selected = answers.vibes.includes(vibe);
          const displayed = hoveredVibe
            ? hoveredVibe === vibe
            : selected && vibe === answers.vibes[answers.vibes.length - 1];
          return (
            <VibeWordRow
              key={vibe}
              vibe={vibe}
              index={index}
              selected={selected}
              isDisplayed={displayed}
              disabled={!selected && answers.vibes.length >= MAX_VIBES}
              onToggle={() => toggle(vibe)}
              onHoverChange={(hovering) => onHoverVibe(hovering ? vibe : null)}
            />
          );
        })}
      </div>
    </div>
  );
}

/* ── Budget: a three-stop slider (index 0-2 -> BUDGETS[index]). The live
   range label updates on every drag tick (draftIndex); answers.budget only
   actually commits — and only then does Next unlock / auto-advance fire —
   once the slider is released or moved by keyboard, same commit pattern
   as the length slider above. */
function StepBudget({
  answers,
  onChange,
  autoAdvance,
}: {
  answers: QuizAnswers;
  onChange: (next: Partial<QuizAnswers>) => void;
  autoAdvance: () => void;
}) {
  const committedIndex = answers.budget ? BUDGETS.indexOf(answers.budget) : 1;
  const [draftIndex, setDraftIndex] = useState(committedIndex);
  const draftBudget = BUDGETS[draftIndex];

  const commit = () => {
    onChange({ budget: draftBudget });
    autoAdvance();
  };

  return (
    <div>
      <input
        type="range"
        min={0}
        max={BUDGETS.length - 1}
        step={1}
        value={draftIndex}
        onChange={(event) => setDraftIndex(Number(event.target.value))}
        onPointerUp={commit}
        onKeyDown={(event) => {
          if (SLIDER_COMMIT_KEYS.includes(event.key)) event.stopPropagation();
        }}
        onKeyUp={(event) => {
          if (SLIDER_COMMIT_KEYS.includes(event.key)) commit();
        }}
        className={THIN_SLIDER_CLASSES}
        style={{ accentColor: "var(--gold)" }}
        aria-label="Daily budget"
        aria-valuetext={`${draftBudget}: ${BUDGET_THRESHOLD_LABELS[draftBudget]}`}
      />

      <div className="mt-4 flex items-end gap-3">
        <span className="text-3xl font-bold text-accent">{draftBudget}</span>
        <span className="pb-1 text-sm font-medium text-cream/70">
          {BUDGET_THRESHOLD_LABELS[draftBudget]}
        </span>
      </div>
    </div>
  );
}

/* ── Staggered reveal wrapper, reused by the results column's own entrance
   stagger (heading+chips / best match / "also a good fit" / bottom row,
   ~80ms apart — see the brief). ───────────────────────────────────────── */
function StaggerItem({
  index,
  reduced,
  children,
}: {
  index: number;
  reduced: boolean;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: reduced ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        delay: reduced ? 0 : index * 0.08,
        duration: reduced ? 0.15 : 0.4,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      {children}
    </motion.div>
  );
}

/* ── Results: answer chips ────────────────────────────────────────────── */
function AnswerChip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-cream/20 bg-white/5 px-3 py-1.5 text-xs font-semibold text-cream/80">
      {children}
    </span>
  );
}

function ResultsHeading({
  answers,
  tripLengthDays,
}: {
  answers: QuizAnswers;
  tripLengthDays: number;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Your matches</p>
        <h2
          className={cn(quizPlayfair.variable, "mt-2 font-light leading-[1.15] text-white")}
          style={{ ...playfairStyle, fontSize: "clamp(30px, 3.6vw, 46px)" }}
        >
          Three trips that <em style={{ fontStyle: "italic" }} className="text-accent">fit you.</em>
        </h2>
      </div>
      <div className="flex flex-wrap gap-2">
        {answers.vibes.map((vibe) => (
          <AnswerChip key={vibe}>{vibe}</AnswerChip>
        ))}
        {answers.month && (
          <AnswerChip>{answers.month === "Flexible" ? "Flexible dates" : answers.month}</AnswerChip>
        )}
        <AnswerChip>{tripLengthDays} days</AnswerChip>
      </div>
    </div>
  );
}

/** Shared card shell: selection (gold border), focusable role="button",
 *  Enter/Space selects. The "View package" link inside each card is the
 *  only real <a>; it stops propagation so clicking it doesn't also toggle
 *  selection (it's navigating away anyway) — but it is never nested inside
 *  another <a>, since this shell is a <div>. */
function PackageCardShell({
  selected,
  onSelect,
  heightClass,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  heightClass: string;
  children: React.ReactNode;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
      className={cn(
        "flex cursor-pointer flex-col overflow-hidden rounded-2xl border bg-white/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent lg:flex-row",
        heightClass,
        selected ? "border-accent" : "border-white/10 hover:border-white/25"
      )}
    >
      {children}
    </div>
  );
}

function BestMatchCard({
  entry,
  selected,
  onSelect,
}: {
  entry: RankedPackage;
  selected: boolean;
  onSelect: () => void;
}) {
  const fill = useDirectionalFill();
  const { pkg, matchedVibes } = entry;
  return (
    <PackageCardShell selected={selected} onSelect={onSelect} heightClass="lg:h-[216px]">
      <div className="relative h-44 w-full shrink-0 lg:h-full lg:w-[300px]">
        <Image src={pkg.image} alt={pkg.imageAlt} fill sizes="(min-width: 1024px) 300px, 100vw" className="object-cover" />
        <span className="absolute left-3 top-3 rounded-full bg-accent px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-[#0a1628]">
          Best match
        </span>
      </div>
      <div className="flex flex-1 flex-col justify-center gap-1.5 p-5">
        <h3 className="text-lg font-bold text-white">{pkg.name}</h3>
        {pkg.destinationNames.length > 0 && (
          <p className="flex items-center gap-1 text-xs text-white/60">
            <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
            {pkg.destinationNames.join(" · ")}
          </p>
        )}
        {matchedVibes.length > 0 && (
          <p className="text-[11px] font-semibold text-accent">Matches your picks: {matchedVibes.join(", ")}</p>
        )}
        <p className="mt-1 text-sm font-semibold text-white">
          From {packagePriceLabel(pkg.basePrice, pkg.currency)} per person
        </p>
        <NextLink
          href={`/packages/${pkg.id}`}
          onClick={(event) => event.stopPropagation()}
          {...fill}
          className="btn-fill btn-fill--gold-on-dark transition-colors mt-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-accent px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-[#0a1628] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          View package
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </NextLink>
      </div>
    </PackageCardShell>
  );
}

function SecondaryMatchCard({
  entry,
  rankLabel,
  selected,
  onSelect,
}: {
  entry: RankedPackage;
  rankLabel: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const { pkg } = entry;
  return (
    <PackageCardShell selected={selected} onSelect={onSelect} heightClass="lg:h-[168px]">
      <div className="relative h-32 w-full shrink-0 lg:h-full lg:w-[150px]">
        <Image src={pkg.image} alt={pkg.imageAlt} fill sizes="150px" className="object-cover" />
      </div>
      <div className="flex flex-1 flex-col justify-center gap-1 p-4">
        <p className="text-[10px] font-bold uppercase tracking-wide text-accent">{rankLabel}</p>
        <h4 className="truncate text-base font-bold text-white">{pkg.name}</h4>
        {pkg.destinationNames.length > 0 && (
          <p className="truncate text-xs text-white/60">{pkg.destinationNames.join(" · ")}</p>
        )}
        <p className="text-sm font-semibold text-white">From {packagePriceLabel(pkg.basePrice, pkg.currency)}</p>
        <NextLink
          href={`/packages/${pkg.id}`}
          onClick={(event) => event.stopPropagation()}
          className="mt-0.5 inline-flex w-fit items-center gap-1 text-xs font-bold text-accent underline decoration-accent/50 underline-offset-4 hover:decoration-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          View package
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </NextLink>
      </div>
    </PackageCardShell>
  );
}

function ResultsBottomRow({ onEdit }: { onEdit: () => void }) {
  return (
    <div className="flex flex-col items-start gap-4 border-t border-cream/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-white/60">Want something different? Change your answers or browse every package.</p>
      <div className="flex shrink-0 items-center gap-4">
        <button
          type="button"
          onClick={onEdit}
          className="text-sm font-bold text-white underline decoration-accent decoration-2 underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Edit answers
        </button>
        <NextLink
          href="/packages"
          className="inline-flex items-center rounded-full border border-cream/30 px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-cream transition-colors hover:border-cream/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          All packages
        </NextLink>
      </div>
    </div>
  );
}

/* ── Results panel: loading / error / empty / the 3 cards ─────────────── */
function ResultsPanel({
  topThree,
  selectedIndex,
  onSelect,
  isLoading,
  error,
  onRetry,
  onEdit,
  reduced,
  answers,
  tripLengthDays,
}: {
  topThree: RankedPackage[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  isLoading: boolean;
  error: boolean;
  onRetry: () => void;
  onEdit: () => void;
  reduced: boolean;
  answers: QuizAnswers;
  tripLengthDays: number;
}) {
  const fill = useDirectionalFill();

  /* StateCard (ErrorState/NoResultsState/SkeletonList) is the one shared
     "something other than content" block used across the whole site — it is
     themed for the light cards it normally sits in, so its text would be
     unreadable straight on this navy section. Rather than touch the shared
     component, it gets a light inset card here. */
  if (isLoading) {
    return (
      <div>
        <QuestionTitle>Matching you to the right trips</QuestionTitle>
        <div className="mt-4 rounded-2xl bg-card p-6">
          <SkeletonList rows={3} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-card">
        <ErrorState
          variant="inline"
          title="Couldn't match your trip"
          description="Something went wrong while looking for packages."
          actions={
            <button
              type="button"
              onClick={onRetry}
              {...fill}
              className="btn-fill btn-fill--gold-on-dark transition-colors rounded-full bg-accent px-6 py-3 text-sm font-bold uppercase tracking-widest text-[#0a1628] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Try again
            </button>
          }
        />
      </div>
    );
  }

  if (topThree.length === 0) {
    return (
      <div>
        <div className="rounded-2xl bg-card">
          <NoResultsState
            variant="inline"
            title="Nothing to suggest yet"
            description="Try browsing the full catalogue instead."
            actions={
              <NextLink
                href="/packages"
                {...fill}
                className="btn-fill btn-fill--gold-on-dark transition-colors rounded-full bg-accent px-6 py-3 text-sm font-bold uppercase tracking-widest text-[#0a1628]"
              >
                Browse all packages
              </NextLink>
            }
          />
        </div>
        <div className="mt-6">
          <button
            type="button"
            onClick={onEdit}
            className="text-sm font-bold text-white/60 underline-offset-4 hover:text-white hover:underline"
          >
            Edit answers
          </button>
        </div>
      </div>
    );
  }

  const [best, second, third] = topThree;

  return (
    <div className="flex flex-col gap-6">
      <StaggerItem index={0} reduced={reduced}>
        <ResultsHeading answers={answers} tripLengthDays={tripLengthDays} />
      </StaggerItem>

      <StaggerItem index={1} reduced={reduced}>
        <BestMatchCard entry={best} selected={selectedIndex === 0} onSelect={() => onSelect(0)} />
      </StaggerItem>

      {(second || third) && (
        <StaggerItem index={2} reduced={reduced}>
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-cream/10" />
              <span className="text-xs font-bold uppercase tracking-wide text-white/50">Also a good fit</span>
              <span className="h-px flex-1 bg-cream/10" />
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {second && (
                <SecondaryMatchCard
                  entry={second}
                  rankLabel="2nd match"
                  selected={selectedIndex === 1}
                  onSelect={() => onSelect(1)}
                />
              )}
              {third && (
                <SecondaryMatchCard
                  entry={third}
                  rankLabel="3rd match"
                  selected={selectedIndex === 2}
                  onSelect={() => onSelect(2)}
                />
              )}
            </div>
          </div>
        </StaggerItem>
      )}

      <StaggerItem index={3} reduced={reduced}>
        <ResultsBottomRow onEdit={onEdit} />
      </StaggerItem>
    </div>
  );
}

export function TripQuiz() {
  const reduced = Boolean(useReducedMotion());
  const fill = useDirectionalFill();
  const [step, setStep] = useState(1);
  const [answers, setAnswers] = useState<QuizAnswers>(EMPTY_ANSWERS);
  const [hoveredVibe, setHoveredVibe] = useState<VibeAnswer | null>(null);
  /** The trip-length slider's own live value. answers.length (the committed
      3-5/6-9/10+ band the ranking actually scores on) is still the single
      source of truth; this is presentation-only. */
  const [tripLengthDays, setTripLengthDays] = useState(7);
  const [showResults, setShowResults] = useState(false);
  const [rankedPackages, setRankedPackages] = useState<RankedPackage[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isRanking, setIsRanking] = useState(false);
  const [rankError, setRankError] = useState(false);

  const updateAnswers = (patch: Partial<QuizAnswers>) =>
    setAnswers((prev) => ({ ...prev, ...patch }));

  const canProceed =
    (step === 1 && Boolean(answers.month) && Boolean(answers.length)) ||
    step === 2 ||
    (step === 3 && answers.vibes.length > 0) ||
    (step === 4 && Boolean(answers.budget));

  const canGoBack = showResults || step > 1;

  const runRank = async () => {
    setIsRanking(true);
    setRankError(false);
    try {
      const packages = await getClientPackages();
      const cards = packages.map((pkg: unknown) => packageToCardView(pkg));
      setRankedPackages(rankPackages(cards, answers));
      setSelectedIndex(0);
    } catch (error) {
      console.error("Trip quiz package ranking failed:", error);
      setRankError(true);
    } finally {
      setIsRanking(false);
    }
  };

  /* Arming the step-to-results hand-off needs TWO renders: one where step 4
     is still on screen so its own exit prop can be set to the slide-left
     variant (AnimatePresence freezes an exiting element's props at its LAST
     render before removal — setting showResults in the same tick as this
     flag would remove step 4 before that flag ever reached its motion.div),
     then an effect flips showResults once that's committed. Returning via
     "Edit answers" has no such problem — that's a plain `initial` on the
     newly-mounted step-4, which is free to read a ref/flag at mount time. */
  const [advancingToResults, setAdvancingToResults] = useState(false);
  useEffect(() => {
    if (!advancingToResults) return;
    setShowResults(true);
    setAdvancingToResults(false);
    void runRank();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [advancingToResults]);

  const returningFromResultsRef = useRef(false);
  useEffect(() => {
    returningFromResultsRef.current = false;
  }, [step, showResults]);

  const goNext = () => {
    if (!canProceed) return;
    if (step < TOTAL_STEPS) {
      setStep((s) => s + 1);
      return;
    }
    setAdvancingToResults(true);
  };

  const goBack = () => {
    if (showResults) {
      returningFromResultsRef.current = true;
      setShowResults(false);
      return;
    }
    setStep((s) => Math.max(1, s - 1));
  };

  const topThree = rankedPackages.slice(0, 3);
  const selectedEntry = topThree[selectedIndex] ?? topThree[0];

  /* Auto-advance for single-choice questions, 250ms after the tap that
     completes them. A ref (kept current via the effect below) rather than
     calling goNext straight from the timeout closure — goNext was created
     in the render BEFORE the tap's state update lands, so invoking that
     stale copy directly would read the answers as they were before the tap. */
  const goNextRef = useRef(goNext);
  useEffect(() => {
    goNextRef.current = goNext;
  });
  const autoAdvanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
    };
  }, []);
  const triggerAutoAdvance = () => {
    if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
    autoAdvanceTimer.current = setTimeout(() => {
      goNextRef.current();
    }, AUTO_ADVANCE_MS);
  };

  /* Subtle scroll-linked motion while the stage is pinned — progress (0-1
     across the wrapper's pinned scroll distance) comes from the same hook
     the hero uses, smoothed with a lerp(current, target, 0.1) each frame so
     it never tracks the wheel 1:1. Written straight to these refs' own
     style.transform (never React state) so it stays off the render path.
     Nothing here ever runs under prefers-reduced-motion — enabled:false
     skips attaching the observer/rAF loop entirely. */
  const photoLayerRef = useRef<HTMLDivElement>(null);
  const glowLayerRef = useRef<HTMLDivElement>(null);
  const mapCardRef = useRef<HTMLDivElement>(null);
  const smoothedScrollRef = useRef(0);
  const { wrapperRef: scrollWrapperRef } = useScrollProgress<HTMLDivElement>({
    enabled: !reduced,
    onFrame: (target) => {
      smoothedScrollRef.current = lerp(smoothedScrollRef.current, target, 0.1);
      const t = smoothedScrollRef.current;

      if (photoLayerRef.current) {
        photoLayerRef.current.style.transform = `translateY(${lerp(-14, 14, t)}px) scale(${lerp(1.04, 1.08, t)})`;
      }
      if (glowLayerRef.current) {
        glowLayerRef.current.style.transform = `translateY(${lerp(20, -20, t)}px)`;
      }
      if (mapCardRef.current) {
        mapCardRef.current.style.transform = `scale(${lerp(1, 1.035, t)})`;
      }
    },
  });

  /* Results may be taller than 100dvh (a wide photo + 3 cards + bottom row
     easily exceeds one screen at smaller heights) — rather than give the
     results column its own inner scrollbar, the STAGE itself grows to fit
     it, only while pinned (lg + no-reduced-motion; below that the stage was
     never fixed-height to begin with, so there's nothing to grow). Measured
     directly off the results column's own scrollHeight via ResizeObserver,
     not guessed, so it's correct at any viewport (not just 1440x900/
     1920x1080) and shrinks back the moment results get shorter or close. */
  const [isPinned, setIsPinned] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px) and (prefers-reduced-motion: no-preference)");
    const update = () => setIsPinned(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const resultsColumnRef = useRef<HTMLDivElement>(null);
  const [resultsOverflowPx, setResultsOverflowPx] = useState(0);
  useEffect(() => {
    if (!showResults || !isPinned) {
      setResultsOverflowPx(0);
      return;
    }
    const el = resultsColumnRef.current;
    if (!el) return;
    const measure = () => {
      setResultsOverflowPx(Math.max(0, el.scrollHeight - window.innerHeight + 48));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [showResults, isPinned, isRanking, topThree.length]);

  /* The selected package's own stops (src/lib/geo/sriLankaTowns.ts — exact
     name match, silently skips anything not in that table) feed the
     island's route line; its own top matched vibe feeds the photo crossfade
     both here and in QuizBackground above, so the island still means
     something with no quiz vibe "selected". null outside results mode
     renders QuizStage exactly as it always has. */
  const resultsIslandData: QuizStageResults | null =
    showResults && selectedEntry
      ? {
          vibe: selectedEntry.matchedVibes[0] ?? answers.vibes[0] ?? VIBES[0],
          stops: selectedEntry.pkg.destinationNames
            .map((name) => ({ name, point: townMapPoint(name) }))
            .filter((stop): stop is { name: string; point: [number, number] } => stop.point !== null),
          routeKey: selectedEntry.pkg.id,
        }
      : null;

  /* Arrow-key navigation, scoped to the panel (not the whole window) via
     this onKeyDown — it only ever fires while focus is somewhere inside the
     quiz. Enter needs no handling of its own: every tile and every Back/
     Next button is a plain <button>, which already activates on Enter and
     Space natively. */
  const handlePanelKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight" && canProceed && !isRanking) {
      event.preventDefault();
      goNext();
    } else if (event.key === "ArrowLeft" && canGoBack) {
      event.preventDefault();
      goBack();
    }
  };

  /* Same derivation QuizStage uses internally for its own active-region
     marker — duplicated here (not lifted into state) purely so the
     background's photo layer can crossfade the same vibe in step. In
     results mode it's simply the selected package's own vibe instead. */
  const displayedVibe: VibeAnswer = resultsIslandData
    ? resultsIslandData.vibe
    : hoveredVibe ?? answers.vibes[0] ?? VIBES[0];

  const isVibeStep = !showResults && step === 3;

  return (
    <section id="plan-my-trip" aria-label="Plan my trip" className="relative w-full">
      {/* The wrapper — tall enough (100dvh + 120vh, plus resultsOverflowPx
         while results need more room) to give the stage below room to stay
         pinned for. Below lg, or under prefers-reduced-motion,
         `.quiz-wrapper` (globals.css) drops that extra height entirely —
         normal flow, no pin, no scroll room reserved, and resultsOverflowPx
         is always 0 there (see its effect's isPinned guard above). */}
      <div
        ref={scrollWrapperRef}
        className="quiz-wrapper"
        style={resultsOverflowPx > 0 ? { height: `calc(100dvh + 120vh + ${resultsOverflowPx}px)` } : undefined}
      >
        {/* The stage — the ONLY thing that holds the section in place:
           position: sticky; top: 0; height: 100dvh (+resultsOverflowPx);
           overflow: hidden (see `.quiz-stage` in globals.css, gated the
           same way as the wrapper). */}
        <div
          onKeyDown={handlePanelKeyDown}
          className="quiz-stage"
          style={resultsOverflowPx > 0 ? { height: `calc(100dvh + ${resultsOverflowPx}px)` } : undefined}
        >
          {/* Background layer — absolute, fills the stage, clips its own
             oversized glow circles AND the photo layer's scroll-linked
             overscan with its own overflow-hidden. This is a CHILD of the
             stage, not an ancestor, so it never interferes with the
             stage's own sticky positioning. */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <QuizBackground
              displayedVibe={displayedVibe}
              reduced={reduced}
              photoLayerRef={photoLayerRef}
              glowLayerRef={glowLayerRef}
            />
          </div>

          {/* The row — map card + left column, as one block, vertically
             (and horizontally) centered in the stage's visible area below
             the header (see `.quiz-stage-inner`, globals.css); `lg:items-
             center` also keeps the two columns centered on each other once
             they stop matching heights exactly. Row/column direction still
             switches at the lg breakpoint regardless of reduced motion —
             only the centering/height/padding below is gated to the pinned
             (lg + no-reduced-motion) case. */}
          <div className="quiz-stage-inner relative z-10 flex w-full flex-col lg:flex-row lg:items-center">
            {/* Island / "the map" — a fixed-size card, nothing more, same
               position/size/photo/outline in results as in every quiz step
               (see QuizStage's `results` prop) — hidden below lg while
               results are showing (mobile stacks: chips, cards, bottom row
               only) rather than trying to also shrink it down to fit. */}
            <div
              className={cn(
                "order-1 flex h-[34dvh] w-full shrink-0 items-center justify-center overflow-hidden lg:order-2 lg:h-[min(64dvh,600px)] lg:w-[55%]",
                showResults && "hidden lg:flex"
              )}
            >
              <div
                ref={mapCardRef}
                className="relative h-full"
                style={{ aspectRatio: ISLAND_ASPECT_RATIO, transformOrigin: "center" }}
              >
                <QuizStage
                  hoveredVibe={hoveredVibe}
                  selectedVibes={answers.vibes}
                  isVibeStep={isVibeStep}
                  reduced={reduced}
                  results={resultsIslandData}
                />
              </div>
              {resultsIslandData && (
                <p className="pointer-events-none absolute bottom-2 left-1/2 hidden -translate-x-1/2 text-[11px] font-medium uppercase tracking-wide text-white/40 lg:block">
                  Route of the selected trip
                </p>
              )}
            </div>

            <div className="order-2 flex min-h-0 w-full flex-col px-5 py-6 sm:px-8 lg:order-1 lg:w-[45%] lg:px-12 xl:px-16">
              {/* min-h at lg (steps only) reserves the tallest step's (step
                 3, the vibe list) own height, so switching to a shorter
                 step never changes this column's box height and the
                 centered row above never jumps. Results don't reserve a
                 min-height — their own height is what the stage/wrapper
                 above grow to fit (resultsOverflowPx). */}
              <div
                ref={showResults ? resultsColumnRef : undefined}
                className={cn(
                  "flex w-full min-h-0 flex-col gap-6",
                  showResults ? "max-w-none" : "max-w-[500px] lg:min-h-[520px]"
                )}
              >
                <AnimatePresence mode="wait" initial={false}>
                  {showResults ? (
                    <motion.div
                      key="results"
                      initial={reduced ? { opacity: 0 } : { opacity: 0, x: 24 }}
                      animate={{ opacity: 1, x: 0, transition: { duration: reduced ? 0.15 : 0.4, ease: "easeOut" } }}
                      exit={
                        reduced
                          ? { opacity: 0, transition: { duration: 0.15 } }
                          : { opacity: 0, x: 24, transition: { duration: 0.3, ease: "easeOut" } }
                      }
                      className="flex min-h-0 flex-col gap-6"
                    >
                      <ResultsPanel
                        topThree={topThree}
                        selectedIndex={selectedIndex}
                        onSelect={setSelectedIndex}
                        isLoading={isRanking}
                        error={rankError}
                        onRetry={runRank}
                        onEdit={goBack}
                        reduced={reduced}
                        answers={answers}
                        tripLengthDays={tripLengthDays}
                      />
                    </motion.div>
                  ) : (
                    <motion.div
                      key={`step-${step}`}
                      variants={stepVariants(reduced)}
                      initial={
                        returningFromResultsRef.current
                          ? reduced
                            ? { opacity: 0 }
                            : { opacity: 0, x: -24 }
                          : "enter"
                      }
                      animate="center"
                      exit={
                        step === TOTAL_STEPS && advancingToResults
                          ? reduced
                            ? { opacity: 0 }
                            : { opacity: 0, x: -24, transition: { duration: 0.35, ease: "easeOut" } }
                          : "exit"
                      }
                      className="flex min-h-0 flex-col gap-6"
                    >
                      <StepHeader step={step} />
                      <QuestionTitle>{STEP_TITLES[step - 1]}</QuestionTitle>

                      <div className="min-h-0">
                        {step === 1 && (
                          <StepWhen
                            answers={answers}
                            onChange={updateAnswers}
                            autoAdvance={triggerAutoAdvance}
                            tripLengthDays={tripLengthDays}
                            onTripLengthDaysChange={setTripLengthDays}
                          />
                        )}
                        {step === 2 && <StepTravelers answers={answers} onChange={updateAnswers} />}
                        {step === 3 && (
                          <StepVibe
                            answers={answers}
                            onChange={updateAnswers}
                            hoveredVibe={hoveredVibe}
                            onHoverVibe={setHoveredVibe}
                          />
                        )}
                        {step === 4 && (
                          <StepBudget answers={answers} onChange={updateAnswers} autoAdvance={triggerAutoAdvance} />
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <button
                          type="button"
                          onClick={goBack}
                          disabled={!canGoBack}
                          className="inline-flex items-center gap-1.5 py-3 text-sm font-bold text-white/60 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                          Back
                        </button>

                        <button
                          type="button"
                          onClick={goNext}
                          disabled={!canProceed}
                          {...fill}
                          className="btn-fill btn-fill--gold-on-dark transition-colors flex min-h-[52px] items-center gap-2 rounded-full bg-accent px-8 text-sm font-bold uppercase tracking-widest text-[#0a1628] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {step === TOTAL_STEPS ? "See my trip" : "Next"}
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
