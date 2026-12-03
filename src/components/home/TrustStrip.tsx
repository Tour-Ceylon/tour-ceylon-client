"use client";

import { useRef } from "react";
import { Playfair_Display } from "next/font/google";
import { useReducedMotion } from "framer-motion";
import { Star, ShieldCheck, LayoutGrid, MapPin, ArrowRight } from "lucide-react";
import { useScrollProgress, clamp01, windowProgress } from "@/lib/scroll/useScrollProgress";
import { TRIPADVISOR } from "@/components/home/trustData";

/**
 * TRUST STRIP — sits directly under the hero, overlapping its last 36px.
 *
 * Motion is entirely direct DOM writes off one scroll-derived 0-1 "strip
 * progress" (this section's top travelling from the bottom of the viewport
 * to 60% of the viewport height), computed inside useScrollProgress's own
 * rAF/IntersectionObserver engine rather than that hook's own pin-scrub
 * formula — see the onFrame below. No React state is touched per frame.
 *
 * The hero's sticky stage (ScrollHero.tsx) exposes `#hero-stage` and
 * `#hero-dim-overlay` for exactly this section to drive — see the dim/scale
 * write at the bottom of onFrame. That coupling is intentional (the brief
 * for this strip), not a dependency either file manages via props/context.
 */

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
  variable: "--font-playfair",
});

const RISE_PX = 60;
/** The strip's own progress reaches 1 once its top hits 60% of the viewport
 *  height (it starts counting the instant its top reaches the bottom). */
const RISE_END_VH_FRACTION = 0.6;

const COLUMN_RISE_PX = 28;
const COLUMN_STAGGER = 0.08;
const COLUMN_DURATION = 0.55;
const STAR_STAGGER = 0.025;
const STAR_DURATION = 0.5;

/** Below this, columns/stars stop staggering and the hero no longer dims —
 *  matches the brief's "Mobile/tablet ... skip the hero dimming and the
 *  stagger" (the rise itself stays at every width). */
const DESKTOP_BREAKPOINT_PX = 1000;

const HERO_DIM_MAX_OPACITY = 0.35;
const HERO_SCALE_MAX = 1.04;

const GOLD_LINE = "#b8913a";
const EYEBROW_GOLD = "#7a5f22";
const BODY_NAVY_74 = "rgba(10, 22, 40, 0.74)";

const LINK_FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b8913a] focus-visible:ring-offset-[3px] focus-visible:ring-offset-[#f5f1e8] focus-visible:rounded-sm";

const OTHER_COLUMNS = [
  {
    icon: ShieldCheck,
    title: "Pay securely online",
    text: "Pay at checkout through our secure payment page and get your confirmation by email.",
  },
  {
    icon: LayoutGrid,
    title: "Everything in one place",
    text: "Stays, packages, safaris, experiences and transfers, all booked on one site.",
  },
  {
    icon: MapPin,
    title: "Locally run in Sri Lanka",
    text: "Planned by a team that lives here, with real people to answer your questions.",
  },
] as const;

/** Shared divider/spacing treatment: a left border + left padding once the
 *  grid is a single row (desktop); a top border + top padding once it has
 *  wrapped (tablet/mobile). The first column never gets either. */
function columnDividerClasses(index: number) {
  if (index === 0) return "";
  return "border-[rgba(10,22,40,0.14)] border-t pt-9 min-[1000px]:border-t-0 min-[1000px]:pt-0 min-[1000px]:border-l min-[1000px]:pl-9";
}

export function TrustStrip() {
  const reducedMotion = Boolean(useReducedMotion());
  const hasRating = TRIPADVISOR.rating != null && TRIPADVISOR.reviewCount != null;

  const lineRef = useRef<HTMLSpanElement | null>(null);
  const columnRefs = useRef<(HTMLDivElement | null)[]>([]);
  const starRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const { wrapperRef } = useScrollProgress<HTMLElement>({
    enabled: !reducedMotion,
    onFrame: () => {
      const el = wrapperRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const span = vh * (1 - RISE_END_VH_FRACTION);
      const progress = span > 0 ? clamp01((vh - rect.top) / span) : 1;

      el.style.transform = `translateY(${(1 - progress) * RISE_PX}px)`;

      if (lineRef.current) {
        lineRef.current.style.transform = `scaleX(${progress})`;
      }

      const isDesktop = window.innerWidth >= DESKTOP_BREAKPOINT_PX;

      columnRefs.current.forEach((colEl, i) => {
        if (!colEl) return;
        const lp = isDesktop ? windowProgress(progress, i * COLUMN_STAGGER, COLUMN_DURATION) : progress;
        colEl.style.opacity = String(lp);
        colEl.style.transform = `translateY(${(1 - lp) * COLUMN_RISE_PX}px)`;
      });

      starRefs.current.forEach((starEl, i) => {
        if (!starEl) return;
        const lp = isDesktop ? windowProgress(progress, i * STAR_STAGGER, STAR_DURATION) : progress;
        starEl.style.transform = `scale(${0.4 + 0.6 * lp})`;
      });

      const dimEl = document.getElementById("hero-dim-overlay");
      const stageEl = document.getElementById("hero-stage");
      if (isDesktop) {
        if (dimEl) dimEl.style.opacity = String(progress * HERO_DIM_MAX_OPACITY);
        if (stageEl) stageEl.style.transform = `scale(${1 + progress * (HERO_SCALE_MAX - 1)})`;
      } else {
        if (dimEl) dimEl.style.opacity = "0";
        if (stageEl) stageEl.style.transform = "scale(1)";
      }
    },
  });

  let columnIndex = 0;
  const nextColumnIndex = () => columnIndex++;

  return (
    <section
      ref={wrapperRef}
      aria-label="Why travellers trust us"
      className="relative z-[3]"
      style={{
        backgroundColor: "var(--cream)",
        color: "var(--navy-dark)",
        borderRadius: "32px 32px 0 0",
        boxShadow: "0 -24px 60px rgba(0, 0, 0, 0.35)",
        marginTop: "-36px",
        transform: reducedMotion ? "none" : `translateY(${RISE_PX}px)`,
      }}
    >
      <div className="mx-auto max-w-[1312px] px-4 sm:px-6 lg:px-8" style={{ paddingTop: 64, paddingBottom: 72 }}>
        <span
          ref={lineRef}
          aria-hidden="true"
          className="mb-10 block h-[2px] w-full max-w-[120px]"
          style={{
            backgroundColor: GOLD_LINE,
            transformOrigin: "left",
            transform: reducedMotion ? "scaleX(1)" : "scaleX(0)",
          }}
        />

        <div
          className={`grid grid-cols-1 gap-x-0 gap-y-10 min-[560px]:grid-cols-2 min-[560px]:gap-x-6 min-[1000px]:gap-x-0 ${
            hasRating ? "min-[1000px]:grid-cols-[1.25fr_1fr_1fr_1fr]" : "min-[1000px]:grid-cols-3"
          }`}
        >
          {hasRating && (
            <div
              ref={(el) => {
                columnRefs.current[nextColumnIndex()] = el;
              }}
              className={`${playfairDisplay.variable} ${columnDividerClasses(0)}`}
              style={{ opacity: reducedMotion ? 1 : 0, transform: reducedMotion ? "none" : `translateY(${COLUMN_RISE_PX}px)` }}
            >
              <p className="text-[12px] font-bold uppercase" style={{ letterSpacing: "0.2em", color: EYEBROW_GOLD }}>
                Rated by travellers
              </p>

              <div className="mt-3 flex items-end gap-3">
                <span
                  style={{
                    fontFamily: "var(--font-playfair), Georgia, 'Times New Roman', serif",
                    fontWeight: 400,
                    fontSize: 72,
                    lineHeight: 1,
                  }}
                >
                  {TRIPADVISOR.rating}
                </span>
                <div className="mb-2 flex items-center gap-0.5">
                  {Array.from({ length: 5 }, (_, i) => (
                    <span
                      key={i}
                      ref={(el) => {
                        starRefs.current[i] = el;
                      }}
                      className="inline-flex"
                      style={{ transform: reducedMotion ? "scale(1)" : "scale(0.4)" }}
                    >
                      <Star aria-hidden="true" style={{ width: 18, height: 18, color: GOLD_LINE, fill: GOLD_LINE }} />
                    </span>
                  ))}
                </div>
              </div>

              <p className="mt-2 text-[15px]" style={{ color: BODY_NAVY_74 }}>
                {TRIPADVISOR.reviewCount} reviews on TripAdvisor
              </p>

              <div className="mt-4 flex flex-col items-start gap-3">
                <a
                  href="#reviews"
                  className={`inline-flex min-h-11 items-center gap-2 text-[14px] font-bold ${LINK_FOCUS_RING}`}
                  style={{ color: "var(--navy-dark)" }}
                >
                  <span style={{ borderBottom: `2px solid ${GOLD_LINE}` }}>Read what guests say</span>
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </a>
                {TRIPADVISOR.url && (
                  <a
                    href={TRIPADVISOR.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex min-h-11 items-center gap-2 text-[14px] font-bold ${LINK_FOCUS_RING}`}
                    style={{ color: "var(--navy-dark)" }}
                  >
                    <span style={{ borderBottom: `2px solid ${GOLD_LINE}` }}>View on TripAdvisor</span>
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </a>
                )}
              </div>
            </div>
          )}

          {OTHER_COLUMNS.map((col) => {
            const index = nextColumnIndex();
            const Icon = col.icon;
            return (
              <div
                key={col.title}
                ref={(el) => {
                  columnRefs.current[index] = el;
                }}
                className={columnDividerClasses(index)}
                style={{ opacity: reducedMotion ? 1 : 0, transform: reducedMotion ? "none" : `translateY(${COLUMN_RISE_PX}px)` }}
              >
                <Icon aria-hidden="true" style={{ width: 30, height: 30, color: EYEBROW_GOLD }} />
                <h3 className="mt-4 text-[17px] font-extrabold">{col.title}</h3>
                <p className="mt-2 max-w-[260px] text-[15px]" style={{ color: BODY_NAVY_74 }}>
                  {col.text}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
