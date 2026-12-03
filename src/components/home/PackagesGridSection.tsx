"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Playfair_Display } from "next/font/google";
import { ArrowRight } from "lucide-react";
import { getClientPackages } from "@/lib/api/services";
import { useReadySignal } from "@/context/SplashContext";
import {
  packageToCardView,
  packagePriceLabel,
  type PackageCardView,
} from "@/lib/mappers/packages";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/scroll/gsapSetup";
import { cn } from "@/components/ui/utils";
import { useDirectionalFill } from "@/lib/ui/useDirectionalFill";

/**
 * Packages — a GSAP-pinned horizontal scroll on desktop (1024px+, 4+
 * packages, no prefers-reduced-motion), an equal-column grid for fewer than
 * 4, and a native horizontal-scroll strip on mobile/tablet or under
 * reduced-motion. Same data layer as before (fetchPackages/
 * getClientPackages, packageToCardView, packagePriceLabel) — this pass only
 * replaces the presentation and the scroll engine (now GSAP + ScrollTrigger
 * instead of a handwritten rAF loop; src/lib/scroll/useScrollProgress.ts and
 * the hero's own engine are untouched).
 *
 * The desktop-pinned and mobile-native trees are BOTH always rendered; CSS
 * (`hidden lg:block` / `lg:hidden`, plus `motion-reduce:` variants) picks
 * exactly one. gsap.matchMedia() (inside PinnedPackagesTrack) independently
 * makes sure the ScrollTrigger/pin itself is only ever created for that same
 * "1024px+ and no-preference" condition, and is cleanly reverted the moment
 * either stops matching (a live resize, not just the initial render).
 */

const GRID_COUNT = 6;
const CARD_HEIGHT = "min(62dvh, 520px)";
const CARD_WIDTH = "clamp(320px, 30vw, 440px)";
const TRACK_RIGHT_PADDING = 56;
/** Same left-edge math ScrollHero.tsx already uses to line a full-bleed
 *  element up with the site's own max-w-[1440px] content grid. */
const CONTENT_LEFT_PAD = "max(1rem, calc((100vw - 1440px) / 2 + 2rem))";

/** Display serif, SCOPED TO THIS SECTION ONLY — same next/font technique as
 *  every other display heading on the site (ScrollHero.tsx, TripQuiz.tsx,
 *  TravelerReviews.tsx), not a new font. */
const displayFont = Playfair_Display({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-playfair",
});
const displayFontStyle = { fontFamily: "var(--font-playfair), Georgia, 'Times New Roman', serif" } as const;

/** Literal, complete class-name strings — Tailwind's scanner needs the
 *  whole class text to appear somewhere in the source, which a
 *  runtime-built string like `lg:grid-cols-${n}` would not satisfy. Mobile
 *  stays 1 column and tablet 2 regardless of count; only the desktop column
 *  count matches the package count exactly, so 1-2 packages never leave
 *  empty columns beside them. */
function getGridColsClassName(count: 1 | 2 | 3): string {
  if (count === 1) return "grid-cols-1";
  if (count === 2) return "grid-cols-1 md:grid-cols-2 lg:grid-cols-2";
  return "grid-cols-1 md:grid-cols-2 lg:grid-cols-3";
}

function PackagesHeader({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end", className)}>
      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.22em]" style={{ color: "#7a5f22" }}>
          Packages
        </p>
        <h2
          className={cn(displayFont.variable, "font-normal text-[color:var(--navy-dark)]")}
          style={{ ...displayFontStyle, fontSize: "clamp(36px, 4.4vw, 60px)" }}
        >
          Journeys, <span style={{ fontStyle: "italic" }}>ready to go.</span>
        </h2>
      </div>
      <Link
        href="/packages"
        className="group inline-flex shrink-0 items-center gap-2 text-sm font-bold text-[color:var(--navy-dark)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--gold)] focus-visible:ring-offset-[3px] focus-visible:ring-offset-[color:var(--cream)]"
      >
        <span className="border-b-[1.5px] border-[color:var(--navy-dark)] pb-0.5">View all packages</span>
        <ArrowRight className="h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
      </Link>
    </div>
  );
}

/** Fills its parent — every layout (track/grid/mobile strip) wraps this in
 *  its own sized container, so the card itself only ever needs h-full
 *  w-full. `imageRef` is only given by the pinned track (its per-card
 *  parallax); everywhere else it's undefined and simply unused. */
function PackageCard({
  card,
  cardRef,
  imageRef,
  onFocus,
}: {
  card: PackageCardView;
  cardRef?: (el: HTMLAnchorElement | null) => void;
  imageRef?: (el: HTMLDivElement | null) => void;
  onFocus?: () => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const fill = useDirectionalFill();

  return (
    <Link
      ref={cardRef}
      href={`/packages/${card.id}`}
      onFocus={onFocus}
      className="group relative block h-full w-full overflow-hidden rounded-[24px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--gold)] focus-visible:ring-offset-[3px] focus-visible:ring-offset-[color:var(--cream)]"
    >
      {/* Lift (translateY) lives on this wrapper; the image's own hover
          scale lives one level deeper — two transforms on two elements, so
          they simply compose instead of fighting over one `transform`. */}
      <div className="absolute inset-0 h-full w-full transition-transform duration-300 ease-out group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
        <div ref={imageRef} className="absolute inset-0 h-full w-full overflow-hidden">
          <div className="absolute inset-0 h-full w-full scale-[1.12] transition-transform duration-[900ms] ease-out group-hover:scale-[1.06] motion-reduce:transition-none motion-reduce:group-hover:scale-[1.12]">
            {!imageFailed ? (
              <Image
                src={card.image}
                alt={card.imageAlt}
                fill
                sizes="(min-width: 1024px) 440px, 82vw"
                className="object-cover"
                onError={() => setImageFailed(true)}
              />
            ) : (
              <div className="absolute inset-0" style={{ background: "linear-gradient(160deg, #12284a 0%, #0a1628 100%)" }} />
            )}
          </div>
          {/* A flat wash plus a much stronger, multi-stop gradient — the
              single 0-60% gradient before this left title/price unreadable
              against a bright photo (e.g. a pale tea-field shot): this one
              is near-opaque up to 35% of the card's height, not just the
              very bottom edge. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ backgroundColor: "rgba(0, 0, 0, 0.12)" }} />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(0deg, rgba(0, 0, 0, 0.92) 0%, rgba(0, 0, 0, 0.72) 35%, rgba(0, 0, 0, 0.25) 62%, rgba(0, 0, 0, 0) 80%)",
            }}
          />
        </div>

        <span
          className="absolute left-4 top-4 z-10 rounded-full px-3 py-1 text-[12px] font-bold uppercase tracking-wide text-[color:var(--cream)]"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.65)" }}
        >
          {card.durationLabel}
        </span>

        <div className="absolute inset-x-0 bottom-0 z-10 p-6">
          <h3
            className={cn(displayFont.variable, "mb-2 font-normal text-[color:var(--cream)]")}
            style={{ ...displayFontStyle, fontSize: "28px", textShadow: "0 1px 10px rgba(0, 0, 0, 0.6)" }}
          >
            {card.name}
          </h3>
          {card.route && (
            <p
              className="mb-4 truncate text-[13px] text-[color:var(--cream)]/90"
              style={{ textShadow: "0 1px 10px rgba(0, 0, 0, 0.6)" }}
            >
              {card.route}
            </p>
          )}
          <div className="flex items-center justify-between gap-3">
            <span
              className="text-[17px] font-bold text-[color:var(--cream)]"
              style={{ textShadow: "0 1px 10px rgba(0, 0, 0, 0.6)" }}
            >
              From {packagePriceLabel(card.basePrice, card.currency)}
            </span>
            <span
              {...fill}
              className="btn-fill btn-fill--outline-on-dark transition-colors duration-300 ease-out flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[color:var(--cream)] text-[color:var(--cream)]"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function SeeAllTile() {
  const fill = useDirectionalFill();
  return (
    <Link
      href="/packages"
      className="group relative flex h-full w-full shrink-0 items-center justify-center overflow-hidden rounded-[24px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--gold)] focus-visible:ring-offset-[3px] focus-visible:ring-offset-[color:var(--cream)]"
      style={{ backgroundColor: "#0a1628" }}
    >
      <span
        {...fill}
        className="btn-fill btn-fill--outline-on-dark transition-colors inline-flex items-center gap-2 rounded-full border px-6 py-3 text-sm font-bold uppercase tracking-widest text-[color:var(--gold)]"
        style={{ borderColor: "var(--gold)" }}
      >
        See all packages
        <ArrowRight className="h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-x-1" aria-hidden="true" />
      </span>
    </Link>
  );
}

/** cream-navy/8% flat cards in the loading state — same shape as the real
 *  cards, no spinner (a plain opacity pulse is the only motion). */
function PackagesSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {Array.from({ length: 3 }).map((_, i) => (
        <div
          key={i}
          className="animate-pulse rounded-[24px]"
          style={{ height: CARD_HEIGHT, backgroundColor: "rgba(10, 22, 40, 0.08)" }}
        />
      ))}
    </div>
  );
}

/** The desktop (1024px+, no prefers-reduced-motion) pinned horizontal
 *  scroll, built with GSAP + ScrollTrigger. Hidden entirely on smaller
 *  screens and under reduced-motion (the mobile strip covers both); the
 *  gsap.matchMedia() inside useGSAP independently ensures the pin/scrub
 *  itself is only ever live under that same condition. */
function PinnedPackagesTrack({ packages }: { packages: PackageCardView[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressFillRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const imageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const scrollTriggerRef = useRef<ScrollTrigger | null>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        const stage = stageRef.current;
        const track = trackRef.current;
        if (!stage || !track) return;

        const distance = () => track.scrollWidth - window.innerWidth + TRACK_RIGHT_PADDING;

        const trackTween = gsap.to(track, {
          x: () => -distance(),
          ease: "none",
          scrollTrigger: {
            trigger: stage,
            start: "top top",
            end: () => "+=" + distance(),
            pin: true,
            pinSpacing: true,
            scrub: 0.6,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        });
        const st = trackTween.scrollTrigger ?? null;
        scrollTriggerRef.current = st;

        if (st && progressFillRef.current) {
          gsap.fromTo(progressFillRef.current, { scaleX: 0 }, { scaleX: 1, ease: "none", scrollTrigger: st });
        }

        if (st) {
          for (const img of imageRefs.current) {
            if (!img) continue;
            gsap.fromTo(img, { xPercent: 4 }, { xPercent: -4, ease: "none", scrollTrigger: st });
          }
        }

        return () => {
          scrollTriggerRef.current = null;
        };
      });

      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [packages.length] }
  );

  // A freshly-loaded set of cards can still reflow slightly as next/image
  // elements settle (intrinsic size, web fonts) — refresh once shortly
  // after this mounts, and again once everything on the page (images,
  // fonts) has fully loaded.
  useEffect(() => {
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [packages.length]);

  useEffect(() => {
    if (document.readyState === "complete") {
      ScrollTrigger.refresh();
      return;
    }
    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener("load", onLoad);
    return () => window.removeEventListener("load", onLoad);
  }, []);

  /** Keyboard focus on an off-screen card scrolls the page to the
   *  ScrollTrigger progress that brings it just inside the stage, left or
   *  right edge, whichever it's past. */
  const focusCardIntoView = (index: number) => {
    const st = scrollTriggerRef.current;
    const track = trackRef.current;
    const card = cardRefs.current[index];
    if (!st || !track || !card) return;

    const stageWidth = window.innerWidth;
    const maxTranslate = Math.max(0, track.scrollWidth - stageWidth + TRACK_RIGHT_PADDING);
    if (maxTranslate <= 0) return;

    const EDGE_PADDING = 24;
    const currentTranslate = -st.progress * maxTranslate;
    const visibleLeft = -currentTranslate;
    const visibleRight = visibleLeft + stageWidth;
    const cardLeft = card.offsetLeft;
    const cardRight = cardLeft + card.offsetWidth;

    let desiredTranslate: number | null = null;
    if (cardLeft < visibleLeft + EDGE_PADDING) {
      desiredTranslate = -(cardLeft - EDGE_PADDING);
    } else if (cardRight > visibleRight - EDGE_PADDING) {
      desiredTranslate = -(cardRight - stageWidth + EDGE_PADDING);
    }
    if (desiredTranslate === null) return;

    const desiredProgress = Math.min(1, Math.max(0, -desiredTranslate / maxTranslate));
    st.scroll(st.start + desiredProgress * (st.end - st.start));
  };

  return (
    <div ref={rootRef} className="relative hidden w-full lg:block motion-reduce:lg:hidden">
      <div
        ref={stageRef}
        className="h-dvh w-full overflow-hidden"
        style={{ backgroundColor: "var(--cream)", paddingTop: "calc(var(--header-offset) + 40px)" }}
      >
        <div className="mx-auto max-w-[1440px] px-4 pb-10 sm:px-6 lg:px-8">
          <PackagesHeader />
        </div>

        <div
          ref={trackRef}
          className="flex w-max gap-6"
          style={{ paddingLeft: CONTENT_LEFT_PAD, paddingRight: TRACK_RIGHT_PADDING }}
        >
          {packages.map((card, index) => (
            <div key={card.id} className="shrink-0" style={{ width: CARD_WIDTH, height: CARD_HEIGHT }}>
              <PackageCard
                card={card}
                cardRef={(el) => {
                  cardRefs.current[index] = el;
                }}
                imageRef={(el) => {
                  imageRefs.current[index] = el;
                }}
                onFocus={() => focusCardIntoView(index)}
              />
            </div>
          ))}
          <div className="shrink-0" style={{ width: CARD_WIDTH, height: CARD_HEIGHT }}>
            <SeeAllTile />
          </div>
        </div>

        <div className="pointer-events-none absolute bottom-12 h-[2px] rounded-full" style={{ left: 56, right: 56, backgroundColor: "rgba(10, 22, 40, 0.18)" }}>
          <div
            ref={progressFillRef}
            className="h-full w-full origin-left rounded-full"
            style={{ backgroundColor: "#7a5f22", transform: "scaleX(0)" }}
          />
        </div>
      </div>
    </div>
  );
}

/** Mobile/tablet (below 1024px) AND prefers-reduced-motion (at any width):
 *  no pin, no GSAP — just a native horizontal scroll strip with
 *  scroll-snap. */
function MobilePackagesStrip({ packages }: { packages: PackageCardView[] }) {
  return (
    <div className="lg:hidden motion-reduce:lg:block">
      <div className="mb-8 px-5">
        <PackagesHeader />
      </div>
      <div
        className="flex gap-4 overflow-x-auto pb-2 pl-5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ scrollSnapType: "x mandatory" }}
      >
        {packages.map((card) => (
          <div
            key={card.id}
            className="shrink-0"
            style={{ width: "82vw", height: CARD_HEIGHT, scrollSnapAlign: "start" }}
          >
            <PackageCard card={card} />
          </div>
        ))}
        <div className="shrink-0 pr-5" style={{ width: "82vw", height: CARD_HEIGHT, scrollSnapAlign: "start" }}>
          <SeeAllTile />
        </div>
      </div>
    </div>
  );
}

/** Fewer than 4 packages: a plain grid at every width, as many equal
 *  desktop columns as there are packages (1, 2 or 3) so the row always
 *  fills the container with no empty space on the right — a pinned
 *  horizontal scroll needs more cards than columns to make sense of, and
 *  1-3 packages already fit a single row/column cleanly. */
function PackagesGrid({ packages }: { packages: PackageCardView[] }) {
  const colsClassName = getGridColsClassName(Math.min(3, packages.length) as 1 | 2 | 3);

  return (
    <div className="mx-auto max-w-[1312px] px-4 py-24 sm:px-6 lg:px-8">
      <PackagesHeader className="mb-12" />
      <div className={cn("grid gap-6", colsClassName)}>
        {packages.map((card) => (
          <div key={card.id} style={{ height: CARD_HEIGHT }}>
            <PackageCard card={card} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function PackagesGridSection() {
  const [packages, setPackages] = useState<PackageCardView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const signalReady = useReadySignal("packagesReady");

  useEffect(() => {
    let active = true;
    async function fetchPackages() {
      try {
        const data = await getClientPackages();
        if (!active) return;
        setPackages(data.slice(0, GRID_COUNT).map((pkg) => packageToCardView(pkg)));
        setIsError(false);
      } catch (error) {
        console.error("Failed to fetch packages:", error);
        if (active) setIsError(true);
      } finally {
        if (active) setIsLoading(false);
        /* In `finally`, so a FAILED fetch reports ready too — see the
           identical note in StaysSection/PackagesSection. */
        signalReady();
      }
    }

    fetchPackages();
    return () => {
      active = false;
    };
  }, [signalReady]);

  return (
    <section id="packages" aria-label="Tour packages" className="w-full" style={{ backgroundColor: "var(--cream)" }}>
      {isLoading ? (
        <div className="mx-auto max-w-[1440px] px-4 py-24 sm:px-6 lg:px-8">
          <PackagesHeader className="mb-12" />
          <PackagesSkeleton />
        </div>
      ) : isError ? (
        <div className="mx-auto max-w-[1440px] px-4 py-24 text-center sm:px-6 lg:px-8">
          <p className="mb-4" style={{ color: "var(--navy-dark)" }}>
            Couldn&apos;t load packages right now.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="font-bold underline"
            style={{ color: "var(--navy-dark)" }}
          >
            Try refreshing the page
          </button>
        </div>
      ) : packages.length === 0 ? (
        <div className="mx-auto max-w-[1440px] px-4 py-24 text-center sm:px-6 lg:px-8">
          <PackagesHeader className="mb-12" />
          <p style={{ color: "var(--navy-dark)" }}>No packages found at the moment.</p>
        </div>
      ) : packages.length >= 4 ? (
        <>
          <PinnedPackagesTrack packages={packages} />
          <div className="py-16">
            <MobilePackagesStrip packages={packages} />
          </div>
        </>
      ) : (
        <PackagesGrid packages={packages} />
      )}
    </section>
  );
}
