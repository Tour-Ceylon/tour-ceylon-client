"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Playfair_Display } from "next/font/google";
import { useReducedMotion } from "framer-motion";
import { useScrollProgress, windowProgress } from "@/lib/scroll/useScrollProgress";
import { useIsAtLeast } from "@/components/motion/useIsAtLeast";

/**
 * HOW IT WORKS — sits directly after Experiences.
 *
 * Desktop (>=1024px, no reduced motion): a calc(100dvh + 80vh) wrapper with a
 * sticky stage pinned at min-height:88dvh (not a full 100dvh, so a sliver of
 * the section's own cream shows above/below it while pinned — harmless,
 * since both are the same colour). useScrollProgress's onFrame writes
 * opacity/transform straight to DOM refs (never setState) so the sweep stays
 * off the React render loop. Progress 0-0.4ish sweeps the headline word by
 * word, steps reveal across ~0.45-0.81, and 0.81-1 is a short intentional
 * hold before the pin releases — not dead scroll, since the (now shorter)
 * wrapper means that hold is only ~19% of a much smaller total scroll
 * distance than before.
 *
 * Mobile/tablet and reduced motion: a plain static flow. Reduced motion
 * renders the finished state immediately with no observers attached at all.
 * Mobile (not reduced) lights the headline words on view via one
 * IntersectionObserver with a CSS transition-delay stagger, and fades each
 * step in once via its own observer — same "transform + opacity only" rule.
 */

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
  variable: "--font-playfair",
});

const DESKTOP_BREAKPOINT = 1024;

const EYEBROW_GOLD = "#7a5f22";
const DARK_GOLD = "#8a6d2b";
const GOLD_LINE = "#c9a961";
const NAVY = "#0a1628";
const NAVY_75 = "rgba(10, 22, 40, 0.75)";

const HEADLINE_WORDS = [
  { text: "Pick", gold: false },
  { text: "it.", gold: false },
  { text: "Pay", gold: false },
  { text: "securely.", gold: false },
  { text: "You're", gold: true },
  { text: "set.", gold: true },
] as const;

/* Word i starts at i/N * WORD_SWEEP_END and ramps opacity 0.15 -> 1 over
   WORD_DURATION, so the six words finish sweeping in well before the steps
   below take over at STEP_START. Everything (words + steps) now finishes by
   0.81 of progress — comfortably inside the "by 85%" budget — leaving
   0.81-1.0 as a short, deliberate hold rather than dead scroll before the
   pin releases. */
const WORD_SWEEP_END = 0.4;
const WORD_DURATION = 0.12;

/* Three steps staggered across 0.45-0.81, the last one finishing at
   STEP_START + 2*STEP_STAGGER + STEP_DURATION = 0.45 + 0.16 + 0.2 = 0.81. */
const STEP_START = 0.45;
const STEP_DURATION = 0.2;
const STEP_STAGGER = 0.08;
const STEP_RISE_PX = 24;

const STEPS = [
  {
    number: "01",
    title: "Choose",
    text: "Pick a package, stay or experience and your dates.",
  },
  {
    number: "02",
    title: "Pay securely",
    text: "Pay online at checkout through our secure payment page.",
  },
  {
    number: "03",
    title: "Get confirmed",
    text: "Your booking confirmation and details arrive by email.",
  },
] as const;

const PLAYFAIR_FONT =
  "var(--font-playfair), Georgia, 'Times New Roman', serif";

const sectionStyle: CSSProperties = {
  backgroundColor: "#f5f1e8",
  paddingTop: "clamp(72px, 10vw, 140px)",
  paddingBottom: "clamp(24px, 3vw, 48px)",
};

const containerStyle: CSSProperties = {
  maxWidth: 1100,
  margin: "0 auto",
  paddingLeft: 24,
  paddingRight: 24,
};

const eyebrowStyle: CSSProperties = {
  margin: "0 0 20px",
  fontSize: 12,
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: "0.2em",
  color: EYEBROW_GOLD,
};

const headlineBaseStyle: CSSProperties = {
  margin: 0,
  fontFamily: PLAYFAIR_FONT,
  fontWeight: 400,
  fontSize: "clamp(40px, 6vw, 88px)",
  lineHeight: 1.08,
};

const stepNumberStyle: CSSProperties = {
  margin: 0,
  fontFamily: PLAYFAIR_FONT,
  fontWeight: 400,
  fontSize: 14,
  letterSpacing: "0.05em",
  color: GOLD_LINE,
};

const stepTitleStyle: CSSProperties = {
  margin: "8px 0 10px",
  fontFamily: PLAYFAIR_FONT,
  fontWeight: 400,
  fontSize: 22,
  color: NAVY,
};

const stepTextStyle: CSSProperties = {
  margin: 0,
  fontSize: 16,
  lineHeight: 1.5,
  color: NAVY_75,
};

const lineBaseStyle: CSSProperties = {
  display: "block",
  height: 1,
  width: "100%",
  backgroundColor: GOLD_LINE,
  transformOrigin: "left",
  marginBottom: 20,
};

function HeadlineWord({
  word,
  style,
  setRef,
}: {
  word: (typeof HEADLINE_WORDS)[number];
  style?: CSSProperties;
  setRef?: (el: HTMLSpanElement | null) => void;
}) {
  return (
    <span
      ref={setRef}
      style={{
        display: "inline-block",
        marginRight: "0.28em",
        fontStyle: word.gold ? "italic" : "normal",
        color: word.gold ? DARK_GOLD : NAVY,
        ...style,
      }}
    >
      {word.text}
    </span>
  );
}

/* ── Desktop: sticky scroll-scrubbed stage ───────────────────────────────── */
function HowItWorksScene() {
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);
  const lineRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const { wrapperRef } = useScrollProgress<HTMLDivElement>({
    onFrame: (progress) => {
      wordRefs.current.forEach((el, i) => {
        if (!el) return;
        const start = (i / HEADLINE_WORDS.length) * WORD_SWEEP_END;
        const local = windowProgress(progress, start, WORD_DURATION);
        el.style.opacity = String(0.15 + 0.85 * local);
      });

      stepRefs.current.forEach((el, i) => {
        if (!el) return;
        const start = STEP_START + i * STEP_STAGGER;
        const local = windowProgress(progress, start, STEP_DURATION);
        el.style.opacity = String(local);
        el.style.transform = `translateY(${(1 - local) * STEP_RISE_PX}px)`;
      });

      lineRefs.current.forEach((el, i) => {
        if (!el) return;
        const start = STEP_START + i * STEP_STAGGER;
        const local = windowProgress(progress, start, STEP_DURATION);
        el.style.transform = `scaleX(${local})`;
      });
    },
  });

  return (
    <div ref={wrapperRef} style={{ height: "calc(100dvh + 80vh)" }}>
      <div
        className="sticky top-0 flex flex-col items-center justify-center"
        style={{ minHeight: "88dvh" }}
      >
        <p style={eyebrowStyle}>HOW IT WORKS</p>

        <h2 style={{ ...headlineBaseStyle, textAlign: "center", maxWidth: 1000 }}>
          {HEADLINE_WORDS.map((word, i) => (
            <HeadlineWord
              key={word.text}
              word={word}
              style={{ opacity: 0.15 }}
              setRef={(el) => {
                wordRefs.current[i] = el;
              }}
            />
          ))}
        </h2>

        <div
          className="mt-16 grid w-full grid-cols-3 gap-10"
          style={{ maxWidth: 1100 }}
        >
          {STEPS.map((step, i) => (
            <div
              key={step.number}
              ref={(el) => {
                stepRefs.current[i] = el;
              }}
              style={{ opacity: 0, transform: `translateY(${STEP_RISE_PX}px)` }}
            >
              <span
                ref={(el) => {
                  lineRefs.current[i] = el;
                }}
                aria-hidden="true"
                style={{ ...lineBaseStyle, transform: "scaleX(0)" }}
              />
              <p style={stepNumberStyle}>{step.number}</p>
              <h3 style={stepTitleStyle}>{step.title}</h3>
              <p style={stepTextStyle}>{step.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Mobile/tablet + reduced-motion fallback: plain static flow ─────────── */
function StaticStep({
  step,
  animated,
}: {
  step: (typeof STEPS)[number];
  animated: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(!animated);

  useEffect(() => {
    if (!animated) return;
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [animated]);

  return (
    <div
      ref={ref}
      style={{
        opacity: shown ? 1 : 0,
        transform: shown ? "translateY(0)" : `translateY(${STEP_RISE_PX}px)`,
        transition: animated
          ? "opacity 0.5s ease-out, transform 0.5s ease-out"
          : "none",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          ...lineBaseStyle,
          transform: shown ? "scaleX(1)" : "scaleX(0)",
          transition: animated ? "transform 0.5s ease-out" : "none",
        }}
      />
      <p style={stepNumberStyle}>{step.number}</p>
      <h3 style={stepTitleStyle}>{step.title}</h3>
      <p style={stepTextStyle}>{step.text}</p>
    </div>
  );
}

function HowItWorksStatic({ animated }: { animated: boolean }) {
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const [lit, setLit] = useState(!animated);

  useEffect(() => {
    if (!animated) return;
    const el = headlineRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setLit(true);
          observer.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [animated]);

  return (
    <div>
      <p style={eyebrowStyle}>HOW IT WORKS</p>

      <h2 ref={headlineRef} style={{ ...headlineBaseStyle, textAlign: "left" }}>
        {HEADLINE_WORDS.map((word, i) => (
          <HeadlineWord
            key={word.text}
            word={word}
            style={{
              opacity: lit ? 1 : 0.15,
              transition: animated
                ? `opacity 0.5s ease-out ${i * 60}ms`
                : "none",
            }}
          />
        ))}
      </h2>

      <div className="mt-12 flex flex-col gap-10">
        {STEPS.map((step) => (
          <StaticStep key={step.number} step={step} animated={animated} />
        ))}
      </div>
    </div>
  );
}

export function HowItWorks() {
  const reducedMotion = Boolean(useReducedMotion());
  const isDesktop = useIsAtLeast(DESKTOP_BREAKPOINT);

  /* Starts false so the server (and the first client paint) commits to the
     static layout — matching the mobile-first default useIsAtLeast already
     resolves into — and only flips to the sticky scene once the client knows
     it is actually desktop and motion is not reduced. */
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const useSticky = mounted && isDesktop && !reducedMotion;

  return (
    <section
      id="how-it-works"
      aria-label="How it works"
      className={playfairDisplay.variable}
      style={sectionStyle}
    >
      <div style={containerStyle}>
        {useSticky ? (
          <HowItWorksScene />
        ) : (
          <HowItWorksStatic animated={!reducedMotion} />
        )}
      </div>
    </section>
  );
}
