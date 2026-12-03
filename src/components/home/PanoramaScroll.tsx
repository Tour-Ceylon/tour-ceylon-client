"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Playfair_Display } from "next/font/google";
import { useReducedMotion } from "framer-motion";
import { useScrollProgress } from "@/lib/scroll/useScrollProgress";
import { useIsAtLeast } from "@/components/motion/useIsAtLeast";
import { useDirectionalFill } from "@/lib/ui/useDirectionalFill";

/**
 * PANORAMA — one very wide line-art illustration that pans sideways as the
 * page scrolls, sitting directly before the Footer.
 *
 * Desktop (>=1024px, no reduced motion): a tall wrapper with a sticky 100dvh
 * stage inside. useScrollProgress's onFrame writes translateX straight to the
 * image row's ref every frame (never React state) — see PanoramaScene. The
 * artwork (public/images/panorama.webp — gold lines on a transparent
 * background) is never drawn as an <img>: it is a CSS mask shared by two
 * stacked, independently-coloured layers — a muted cream layer and a gold
 * layer — so the pan can "colour in" the drawing as it goes. The gold layer
 * sits inside a sweep wrapper whose own mask is a soft-edged linear-gradient
 * driven by a `--edge` custom property, written directly on that ref from the
 * same onFrame (no React state). The box both layers fill is sized by height
 * first (min(62dvh, 620px)), width following the artwork's own aspect ratio —
 * widened back out to viewportWidth * 1.3 on very wide screens so there is
 * always a real side-scroll even when the height cap would otherwise make it
 * narrower than the viewport. Travel is that width minus the stage's real
 * clientWidth, recomputed on resize. Wrapper height is exactly 100dvh +
 * travel: the pin engages with nothing to scroll before the pan starts and
 * releases the instant the drawing's right edge reaches the viewport's right
 * edge.
 *
 * Mobile/tablet and reduced motion share one plain-flow treatment: no pin, no
 * pan, no muted state — just the gold layer, fully visible, reachable by an
 * ordinary horizontal scroll strip.
 *
 * The mask image is preloaded once (`new Image().src`) so neither layer pops
 * in empty on first paint. If the file is ever missing, a mask that fails to
 * load simply masks its element to nothing — no broken-image icon, no extra
 * JS needed.
 */

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
  variable: "--font-playfair",
});

const DESKTOP_BREAKPOINT = 1024;

const NAVY = "#0a1628";
const GOLD = "#c9a961";
const CREAM = "#f5f1e8";

const PANORAMA_SRC = "/images/panorama.webp";
const PANORAMA_WIDTH = 3864;
const PANORAMA_HEIGHT = 1080;
const PANORAMA_ALT =
  "Line illustration of Sri Lanka: temples, Sigiriya, wildlife, beaches and the Nine Arch Bridge";

/** Desktop display size: capped by height first (min(62dvh, 620px)), widened
 *  back out to viewportWidth * 1.3 on very wide screens so there is always a
 *  real side-scroll even when that height cap would otherwise make the image
 *  narrower than the viewport. */
const DISPLAY_HEIGHT_VH_FRACTION = 0.62;
const DISPLAY_HEIGHT_MAX_PX = 620;
const MIN_WIDTH_VIEWPORT_FRACTION = 1.3;

const PLAYFAIR_FONT = "var(--font-playfair), Georgia, 'Times New Roman', serif";

/** Same page container every other section aligns to. */
const containerClass = "max-w-7xl mx-auto px-4 sm:px-6";

const CONTACT_ROUTE = "/contact";

/** Behind the CTA text only (not the whole stage) — a soft navy scrim so the
 *  heading/button stay readable once the panning drawing's lines pass behind
 *  them. Sized via inset rather than a measured height: top/bottom -30px
 *  against a `position: relative` wrapper exactly as tall as the CTA content
 *  adds the "plus 60px" the brief asks for without a resize observer. */
const CTA_SCRIM_WIDTH_PX = 640;
const CTA_SCRIM_INSET_PX = 30;
const ctaScrimStyle: CSSProperties = {
  position: "absolute",
  top: -CTA_SCRIM_INSET_PX,
  bottom: -CTA_SCRIM_INSET_PX,
  left: 0,
  width: CTA_SCRIM_WIDTH_PX,
  background: "linear-gradient(90deg, rgba(10,22,40,0.92), rgba(10,22,40,0))",
  pointerEvents: "none",
  zIndex: 0,
};

const ctaEyebrowStyle: CSSProperties = {
  margin: "0 0 12px",
  fontSize: 12,
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: "0.2em",
  color: GOLD,
};

const ctaHeadingStyle: CSSProperties = {
  margin: 0,
  fontFamily: PLAYFAIR_FONT,
  fontWeight: 400,
  fontSize: "clamp(34px, 4.2vw, 64px)",
  lineHeight: 1.12,
  color: CREAM,
};

const FOCUS_RING_CLASS =
  "rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a961] focus-visible:ring-offset-[3px] focus-visible:ring-offset-[#0a1628]";

function PanoramaCta() {
  const fill = useDirectionalFill();
  return (
    <div>
      <p style={ctaEyebrowStyle}>AYUBOWAN &middot; MAY YOU LIVE LONG</p>
      <h2
        style={ctaHeadingStyle}
        className="whitespace-normal min-[900px]:whitespace-nowrap"
      >
        Your Sri Lanka{" "}
        <span style={{ fontStyle: "italic", color: GOLD }}>starts here.</span>
      </h2>
      <div className="flex flex-wrap items-center" style={{ gap: 20, marginTop: 28 }}>
        <a
          href="#plan"
          {...fill}
          className={`btn-fill btn-fill--gold-on-dark transition-colors inline-flex items-center justify-center rounded-full bg-[#c9a961] font-bold uppercase text-[#0a1628] ${FOCUS_RING_CLASS}`}
          style={{
            minHeight: 56,
            padding: "0 32px",
            letterSpacing: "0.08em",
            fontSize: 14,
          }}
        >
          Plan my trip
        </a>
        <a
          href={CONTACT_ROUTE}
          className={`inline-flex items-center ${FOCUS_RING_CLASS}`}
          style={{ color: CREAM, fontSize: 16, minHeight: 44, borderBottom: `2px solid ${GOLD}` }}
        >
          or chat with us
        </a>
      </div>
    </div>
  );
}

/**
 * The artwork is never rendered as an <img> — only ever as a CSS mask, so the
 * "muted" and "gold" treatments can be two independently-coloured layers of
 * the exact same shape. If the file is missing, a mask that fails to load
 * simply masks its element to nothing: no broken-image icon, no extra JS.
 */
const MASK_IMAGE_URL = `url(${PANORAMA_SRC})`;

/** Just the mask properties — position is added by each caller, since the
 *  scene's layers are absolutely stacked but the mobile layer sits in flow. */
const maskImageProps: CSSProperties = {
  WebkitMaskImage: MASK_IMAGE_URL,
  maskImage: MASK_IMAGE_URL,
  WebkitMaskSize: "100% 100%",
  maskSize: "100% 100%",
  WebkitMaskRepeat: "no-repeat",
  maskRepeat: "no-repeat",
};

const maskLayerStyle: CSSProperties = {
  position: "absolute",
  inset: 0,
  ...maskImageProps,
};

const MUTED_FILL = "rgba(245, 241, 232, 0.3)";

/** How soft the sweep's leading edge is, in px either side of --edge. */
const SWEEP_SOFT_EDGE_PX = 120;

const sweepMaskImage = `linear-gradient(90deg, #000 0, #000 calc(var(--edge) - ${SWEEP_SOFT_EDGE_PX}px), transparent var(--edge))`;

/** Desktop: the muted layer plus the sweeping gold layer, both masked by the
 *  same artwork, stacked inside a parent the caller sizes/pans explicitly. */
function PanoramaMaskStack({
  rowRef,
  sweepRef,
}: {
  rowRef: (el: HTMLDivElement | null) => void;
  sweepRef: (el: HTMLDivElement | null) => void;
}) {
  return (
    <div
      ref={rowRef}
      role="img"
      aria-label={PANORAMA_ALT}
      className="pointer-events-none"
      style={{ position: "relative", transform: "translateX(0px)" }}
    >
      <div aria-hidden="true" style={{ ...maskLayerStyle, backgroundColor: MUTED_FILL }} />
      <div
        ref={sweepRef}
        aria-hidden="true"
        style={
          {
            position: "absolute",
            inset: 0,
            WebkitMaskImage: sweepMaskImage,
            maskImage: sweepMaskImage,
            "--edge": "0px",
          } as CSSProperties
        }
      >
        <div aria-hidden="true" style={{ ...maskLayerStyle, backgroundColor: GOLD }} />
      </div>
    </div>
  );
}

/** Mobile/tablet + reduced motion: the gold layer only, fully visible, sized
 *  by height with the artwork's own aspect ratio (there is no <img> to size
 *  it from, so the ratio is supplied explicitly). */
function PanoramaMaskGold({ style }: { style?: CSSProperties }) {
  return (
    <div
      role="img"
      aria-label={PANORAMA_ALT}
      style={{
        ...maskImageProps,
        display: "block",
        pointerEvents: "none",
        flexShrink: 0,
        backgroundColor: GOLD,
        aspectRatio: `${PANORAMA_WIDTH} / ${PANORAMA_HEIGHT}`,
        ...style,
      }}
    />
  );
}

/* ── Desktop: sticky scroll-scrubbed stage ───────────────────────────────── */
function PanoramaScene() {
  const stageRef = useRef<HTMLDivElement>(null);
  const imageRowRef = useRef<HTMLDivElement | null>(null);
  const sweepRef = useRef<HTMLDivElement | null>(null);
  const travelRef = useRef(0);
  const displayWidthRef = useRef(0);

  const { wrapperRef } = useScrollProgress<HTMLDivElement>({
    onFrame: (progress) => {
      if (imageRowRef.current) {
        imageRowRef.current.style.transform = `translateX(${-progress * travelRef.current}px)`;
      }
      if (sweepRef.current) {
        sweepRef.current.style.setProperty("--edge", `${progress * displayWidthRef.current}px`);
      }
    },
  });

  useLayoutEffect(() => {
    const compute = () => {
      const wrapper = wrapperRef.current;
      const stage = stageRef.current;
      const row = imageRowRef.current;
      if (!wrapper || !stage || !row) return;

      const vh = window.innerHeight;
      const vw = window.innerWidth;

      let displayHeight = Math.min(vh * DISPLAY_HEIGHT_VH_FRACTION, DISPLAY_HEIGHT_MAX_PX);
      let displayWidth = displayHeight * (PANORAMA_WIDTH / PANORAMA_HEIGHT);

      if (displayWidth < vw * MIN_WIDTH_VIEWPORT_FRACTION) {
        displayWidth = vw * MIN_WIDTH_VIEWPORT_FRACTION;
        displayHeight = displayWidth * (PANORAMA_HEIGHT / PANORAMA_WIDTH);
      }

      row.style.width = `${displayWidth}px`;
      row.style.height = `${displayHeight}px`;

      const stageWidth = stage.clientWidth;
      const travel = Math.max(displayWidth - stageWidth, 0);

      travelRef.current = travel;
      displayWidthRef.current = displayWidth;
      wrapper.style.height = `${vh + travel}px`;
    };

    compute();
    window.addEventListener("resize", compute);
    return () => window.removeEventListener("resize", compute);
  }, [wrapperRef]);

  return (
    <div ref={wrapperRef} style={{ position: "relative", height: "220vh" }}>
      <div
        ref={stageRef}
        className="sticky top-0 overflow-hidden"
        style={{ height: "100dvh", backgroundColor: NAVY }}
      >
        <div
          className="absolute inset-x-0 top-0"
          style={{ top: "calc(var(--header-offset) + 24px)", zIndex: 2, opacity: 1 }}
        >
          <div className={containerClass}>
            <div style={{ position: "relative" }}>
              <div aria-hidden="true" style={ctaScrimStyle} />
              <div style={{ position: "relative", zIndex: 1 }}>
                <PanoramaCta />
              </div>
            </div>
          </div>
        </div>

        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden"
          style={{ paddingBottom: "clamp(16px, 3dvh, 40px)" }}
        >
          <PanoramaMaskStack
            rowRef={(el) => {
              imageRowRef.current = el;
            }}
            sweepRef={(el) => {
              sweepRef.current = el;
            }}
          />
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0"
          style={{ width: 48, background: `linear-gradient(to right, ${NAVY}, transparent)`, zIndex: 1 }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0"
          style={{ width: 48, background: `linear-gradient(to left, ${NAVY}, transparent)`, zIndex: 1 }}
        />
      </div>
    </div>
  );
}

/* ── Mobile/tablet + reduced-motion fallback: plain flow, horizontal scroll ─ */
function PanoramaStatic() {
  return (
    <div style={{ backgroundColor: NAVY, padding: "56px 0" }}>
      <div className={containerClass}>
        <PanoramaCta />
      </div>

      <style>{`
        .panorama-scroll-row::-webkit-scrollbar { display: none; }
      `}</style>
      <div
        className="panorama-scroll-row mt-10 overflow-x-auto"
        tabIndex={0}
        aria-label="Scrollable panorama"
        style={{
          WebkitOverflowScrolling: "touch",
          scrollSnapType: "none",
          paddingLeft: 20,
          paddingRight: 20,
          scrollbarWidth: "none",
          msOverflowStyle: "none",
        }}
      >
        <PanoramaMaskGold style={{ height: "60dvh" }} />
      </div>
    </div>
  );
}

export function PanoramaScroll() {
  const reducedMotion = Boolean(useReducedMotion());
  const isDesktop = useIsAtLeast(DESKTOP_BREAKPOINT);

  /* Starts false so the server (and the first client paint) commit to the
     static layout, matching useIsAtLeast's own mobile-first default — only
     flips to the sticky scene once the client knows it is actually desktop
     and motion is not reduced. */
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  /* Preload the mask resource once per mount so the muted/gold layers never
     pop in empty before the browser has fetched and decoded it. */
  useEffect(() => {
    const preload = new window.Image();
    preload.src = PANORAMA_SRC;
  }, []);

  const useSticky = mounted && isDesktop && !reducedMotion;

  return (
    <section
      id="panorama"
      aria-label="Sri Lanka panorama"
      className={playfairDisplay.variable}
    >
      {useSticky ? <PanoramaScene /> : <PanoramaStatic />}
    </section>
  );
}
