"use client";

import { useEffect, useState } from "react";
import {
  motion,
  useTransform,
  useMotionTemplate,
  AnimatePresence,
  type MotionStyle,
} from "framer-motion";
import Link from "next/link";
import { Globe, Calendar, Users, Search } from "lucide-react";
import {
  useHeroScrollProgress,
  useNavbarMetrics,
} from "@/components/hero/HeroScrollContext";

/* pillStickyTop at scroll progress 0, reduced by hand: the at-rest navbar total
   plus a full --hero-image-height. Rendered until hydration completes so the
   server and the first client render agree — see HeroScrollContext. */
const HERO_PILL_TOP_AT_REST =
  "calc(var(--navbar-top-expanded) + var(--navbar-cat-expanded) + var(--hero-image-height))";

// Reuse images that look like packages (safari, beach, etc.)
const FALLBACK_IMAGES = [
  "https://images.unsplash.com/photo-1586339277861-8c94c164a117?w=1600&h=900&fit=crop&q=80",
  "https://images.unsplash.com/photo-1549318993-218c4c0d2694?w=1600&h=900&fit=crop&q=80",
  "https://images.unsplash.com/photo-1564498947595-b5b6d6b6bb66?w=1600&h=900&fit=crop&q=80",
  "https://images.unsplash.com/photo-1580674285054-bed31e145f59?w=1600&h=900&fit=crop&q=80",
];

function HeroCarousel({ images }: { images: string[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (images.length < 2) return;
    const interval = setInterval(() => {
      setIndex((prev) => (prev + 1) % images.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [images.length]);

  return (
    /* rounded-[inherit] re-applies the card's radius here so the cross-fading
       images are clipped by their own container too. AnimatePresence animates
       their opacity, which promotes them to separate compositing layers, and a
       composited child can escape an ancestor's border-radius clip. */
    <div className="absolute inset-0 w-full h-full overflow-hidden rounded-[inherit]">
      <AnimatePresence mode="sync">
        <motion.img
          key={index}
          src={images[index]}
          alt="Sri Lanka destination"
          className="absolute inset-0 w-full h-full object-cover"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8, ease: "easeInOut" }}
        />
      </AnimatePresence>
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-primary/70 to-transparent pointer-events-none z-10" />
      {/* Phone-only scrim. Added alongside the one above rather than replacing
          it so the desktop treatment is byte-identical; below sm the headline
          sits over far more of the frame and needs darkness behind all of it. */}
      <div className="sm:hidden absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/10 pointer-events-none z-10" />
    </div>
  );
}

/**
 * Scroll-collapsing hero.
 *
 * This component renders a FRAGMENT on purpose. Both children therefore become
 * direct children of HomePage's root `<div className="min-h-screen relative
 * overflow-x-clip">`, which wraps the hero AND every section below it. That div
 * is the search pill's sticky containing block, which is what lets the pill stay
 * docked under the navbar for the rest of the page. If the pill were nested
 * inside the hero track instead, it could never stay pinned past the hero,
 * because a sticky element is released at its containing block's bottom edge.
 *
 * Layout (every metric lives in globals.css, so the navbar is measured once):
 *
 *   search pill   FIRST in flow, so its static position is the top of the page
 *                 wrapper and it is pinned from the very first pixel of scroll.
 *                 position: sticky
 *                 top = <live navbar height> + (--hero-image-height * progress)
 *                 The navbar height is scroll-driven now, so the dock offset
 *                 reads the SAME shared value the navbar sizes itself from
 *                 (HeroScrollContext) — a static --navbar-height here would gap
 *                 or overlap at every point except the two endpoints.
 *                 margin-bottom = -(--hero-search-height)  → consumes no flow
 *   track         height = --hero-scroll-distance + --hero-pill-compact-height
 *                 - --navbar-shrink (the navbar gives that height back)
 *     ruler       absolute; the element useScroll measures. Pulled up by
 *                 --navbar-height so progress 0 lands exactly where the pane
 *                 pins, and its height is the animation's scroll distance.
 *     sticky pane top = --navbar-height, padding-top = --hero-search-overlap
 *       image     motion height: --hero-image-height -> 0  (the ONE value)
 *
 * Because the pill is always pinned, its position is purely a function of the
 * animated `top`: at progress 0 that is --navbar-height + the full image height,
 * which places it exactly half over the image's bottom edge; at progress 1 the
 * image term is 0, so it sits flush under the navbar and simply stays there as
 * the page scrolls on. Scrolling back up runs the same value in reverse, so the
 * pill rides back down with the image — no docking or undocking logic anywhere.
 */
/**
 * Is the scroll choreography on?
 *
 * The whole collapse — shrinking image, docking pill, fading headline — is a
 * desktop composition. Below lg the pill is a stacked column that cannot
 * usefully contract, and the navbar it docks under does not shrink either
 * (--navbar-top-collapsed equals --navbar-top-expanded there), so the motion
 * had nothing to coordinate with and simply made the hero restless on a phone.
 * Mirrors ui/use-mobile.ts, at the lg breakpoint the hero CSS already uses.
 */
function useHeroCollapseEnabled() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const mql = window.matchMedia("(min-width: 1024px)");
    const sync = () => setEnabled(mql.matches);
    sync();
    mql.addEventListener("change", sync);
    return () => mql.removeEventListener("change", sync);
  }, []);

  return enabled;
}

export function ScrollHero() {
  /* The scroll progress now lives in HeroScrollProvider so the navbar can read
     the identical value. This component supplies the element being measured and
     consumes the result — it must NOT open its own useScroll. */
  const {
    rulerRef: scrollRulerRef,
    registerHero,
    scrollYProgress,
  } = useHeroScrollProgress();

  /* Same gate as the navbar, owned by this component — see HeroScrollContext.
     navLiveHeight arrives already gated; `mounted` gates this file's own
     scroll-derived styles through atRest() below. */
  const { navLiveHeight, mounted } = useNavbarMetrics();

  /* Tells the provider a hero is mounted, so the navbar follows the hero
     collapse here instead of the plain-scroll fallback used on other pages. */
  useEffect(() => registerHero(), [registerHero]);

  // Vertical: layout height animates --hero-image-height -> 0. This is the one
  // that matters structurally — it is what makes the search pill (which sits in
  // normal flow right after the card) ride up and dock under the navbar.
  const imageScale = useTransform(scrollYProgress, [0, 1], [1, 0]);
  const imageHeight = useMotionTemplate`calc(var(--hero-image-height) * ${imageScale})`;

  // Horizontal: a paint-only scaleX on the same element, so the card narrows
  // from both sides at once instead of flattening at full width. transform-origin
  // defaults to center, so both edges move inward equally and the card stays
  // centered. Being a transform it takes no part in layout, so it cannot
  // disturb the height-driven docking above.
  const imageScaleX = useTransform(scrollYProgress, [0, 1], [1, 0.55]);

  // The pill is permanently pinned; this animated sticky `top` is what moves it.
  // At progress 0 it sits --hero-image-height below the navbar, i.e. exactly half
  // over the image's bottom edge. At progress 1 the image term is 0, so it rests
  // flush under the navbar and stays there for the remainder of the page.
  const pillStickyTop = useMotionTemplate`calc(${navLiveHeight} + var(--hero-image-height) * ${imageScale})`;

  // Headline fades out early so it never looks cramped in a shrinking frame.
  const contentOpacity = useTransform(scrollYProgress, [0, 0.4], [1, 0]);

  // Search-field labels and inputs fade EARLY — finished by 0.35, well before
  // the pill's physical contraction (--pill-expand, [0.3, 0.6]) gets going. That
  // keeps the text out of the way while the pill is still resizing, instead of
  // fading and repositioning at the same time.
  const fieldTextOpacity = useTransform(scrollYProgress, [0.15, 0.35], [1, 0]);

  // One derived value per faded element. A single MotionValue can legitimately
  // drive several `style` props, but this was the only binding in the file doing
  // that, so each element now gets its own value with a single subscriber —
  // cheap, and it removes sharing as a possible explanation for the text not
  // fading. All four still track the one scrollYProgress above.
  const locationTextOpacity = useTransform(fieldTextOpacity, (v) => v);
  const whenTextOpacity = useTransform(fieldTextOpacity, (v) => v);
  const travelersTextOpacity = useTransform(fieldTextOpacity, (v) => v);
  const searchLabelOpacity = useTransform(fieldTextOpacity, (v) => v);

  /* The pill's physical contraction. 1 = expanded, 0 = compact, over the same
     [0.3, 0.6] window as the text fade so the ink and the space it occupies
     disappear together. Published as a CSS custom property on the pill root;
     the .hero-pill-* rules in globals.css blend every width, padding and gap
     off this single number. Doing it in CSS rather than inline styles is what
     lets the collapse be desktop-only — inline styles cannot be scoped to a
     breakpoint, and below lg the pill is a stacked column that must keep its
     full width. */
  const pillExpand = useTransform(scrollYProgress, [0.3, 0.6], [1, 0]);

  /* framer-motion writes custom properties from `style` at runtime, but its
     MotionStyle type does not declare `--*` keys, so this narrow cast is needed
     to hand it a live MotionValue for the variable. */
  const collapseEnabled = useHeroCollapseEnabled();
  /* Both gates in one flag: not until hydration (see the MOUNTED GATE note),
     and not below lg at all. */
  const animated = mounted && collapseEnabled;

  const pillExpandVar = {
    "--pill-expand": animated ? pillExpand : 1,
  } as unknown as MotionStyle;

  /* Same mounted gate as the navbar — see the MOUNTED GATE note in
     HeroScrollContext. Every style below is derived from the shared scroll
     progress, so before hydration finishes they must each render the literal
     at-rest value (progress 0: full-size image, everything opaque) that the
     server emitted, not whatever the browser's restored scroll position says. */
  const atRest = <T,>(live: T, still: number | string) =>
    animated ? live : still;

  return (
    <>
      {/* ── Dock container ───────────────────────────────
          BOUNDS THE PILL'S STICKY RANGE. Without it the pill's containing block
          is the whole page wrapper, so once docked it stayed pinned under the
          navbar for every section below and the sections scrolled underneath it
          -- the search icons ended up sitting on top of the Tour Packages cards.
          A sticky box can never leave its containing block, so putting one
          around the pill and the hero track means the pill rides down with the
          hero the moment the collapse finishes and can never reach the section
          below.

          It is `flex flex-col` for a reason: the pill's negative bottom margin
          and the track's negative top margin are adjacent sibling margins, and
          in normal flow they would COLLAPSE to the single most-negative value
          instead of summing, dropping the hero track by the difference. Flex
          containers do not collapse margins, so both apply and cancel exactly.

          Flow arithmetic, all in existing tokens (lg values in brackets):
            pill   height --hero-search-height [88]
                   + margin-bottom (compact - search) [-30]  = compact [58]
            track  margin-top -compact [-58]
            net                                              = 0

          So the track still starts at the container's top, the ruler and the
          hero pane sit exactly where they did, and the container's bottom is
          unchanged -- the next section begins in the same place as before. What
          changes is only the sticky constraint: the pill's MARGIN box is now
          --hero-pill-compact-height tall, its docked visible height, so it
          unpins precisely when its bottom edge meets the container's bottom --
          the same pixel the hero collapse finishes on. */}
      <div className="relative flex w-full flex-col">
      {/* ── Search pill ──────────────────────────────────────────────────
          Deliberately FIRST in flow: that puts its static position at the top
          of the dock container, so it is pinned from the first scrolled pixel
          and its placement is driven entirely by the animated `top` above. Its
          margin-bottom leaves exactly --hero-pill-compact-height of flow space,
          which the track's margin-top takes straight back -- see above.
          z-40 keeps it over the hero image but under the z-50 navbar. */}
      <motion.div
        data-hero-pill
        /* order-2 puts the pill AFTER the hero track on phones — it is first
           in the DOM because the desktop dock needs its static position at the
           top of the container. `relative` instead of `sticky` there too, so
           it simply flows below the photograph with real spacing instead of
           riding over its bottom edge. */
        className="hero-pill-wrapper order-2 lg:order-none static lg:sticky w-full px-4 sm:px-6 lg:px-8 z-40 mt-6 lg:mt-0"
        style={{
          top: atRest(pillStickyTop, HERO_PILL_TOP_AT_REST),
          marginBottom:
            "calc(var(--hero-pill-compact-height) - var(--hero-search-height))",
          ...pillExpandVar,
        }}
      >
        <div
          data-hero-pill-box
          className="hero-pill-box bg-white rounded-[2rem] lg:rounded-full"
        >
          <div className="hero-pill-row flex flex-col lg:flex-row lg:items-center">
            <div className="hero-pill-field flex-1 flex items-center w-full lg:w-auto">
              <Globe className="w-5 h-5 text-primary shrink-0" />
              <motion.div
                data-hero-field
                className="hero-pill-text flex-1 min-w-0"
                style={{ opacity: atRest(locationTextOpacity, 1) }}
              >
                <label className="block text-[11px] uppercase tracking-wider text-muted-foreground font-bold mb-1">
                  Location
                </label>
                <input
                  type="text"
                  placeholder="Search destinations..."
                  className="bg-transparent border-none outline-none text-sm font-bold text-foreground placeholder:text-muted-foreground w-full"
                />
              </motion.div>
            </div>

            <div className="hero-pill-divider hidden lg:block w-px bg-border shrink-0" />

            <div className="hero-pill-field flex-1 flex items-center w-full lg:w-auto">
              <Calendar className="w-5 h-5 text-primary shrink-0" />
              <motion.div
                data-hero-field
                className="hero-pill-text flex-1 min-w-0"
                style={{ opacity: atRest(whenTextOpacity, 1) }}
              >
                <label className="block text-[11px] uppercase tracking-wider text-muted-foreground font-bold mb-1">
                  When
                </label>
                <input
                  type="text"
                  placeholder="Select dates"
                  className="bg-transparent border-none outline-none text-sm font-bold text-foreground placeholder:text-muted-foreground w-full"
                />
              </motion.div>
            </div>

            <div className="hero-pill-divider hidden lg:block w-px bg-border shrink-0" />

            <div className="hero-pill-field flex-1 flex items-center w-full lg:w-auto">
              <Users className="w-5 h-5 text-primary shrink-0" />
              <motion.div
                data-hero-field
                className="hero-pill-text flex-1 min-w-0"
                style={{ opacity: atRest(travelersTextOpacity, 1) }}
              >
                <label className="block text-[11px] uppercase tracking-wider text-muted-foreground font-bold mb-1">
                  Travelers
                </label>
                <input
                  type="text"
                  placeholder="2 adults"
                  className="bg-transparent border-none outline-none text-sm font-bold text-foreground placeholder:text-muted-foreground w-full"
                />
              </motion.div>
            </div>

            <Link
              href="/packages"
              data-hero-pill-btn
              className="hero-pill-btn w-full lg:w-auto bg-primary text-primary-foreground rounded-full flex items-center justify-center hover:bg-primary/90 transition-colors shrink-0 font-bold text-sm uppercase tracking-widest"
            >
              <Search className="w-5 h-5" />
              {/* The button's own label is text too, so it fades on the same
                  value — Checkpoint C wants the magnifier icon and no words. */}
              <motion.span
                data-hero-field
                className="hero-pill-btn-label"
                style={{ opacity: atRest(searchLabelOpacity, 1) }}
              >
                Search
              </motion.span>
            </Link>
          </div>
        </div>
      </motion.div>

      <div
        className="order-1 lg:order-none relative w-full"
        style={{
          /* Cancels the compact height the pill reserves above — but only at
             lg, where the pill is docked over the hero. On a phone the pill is
             a section below this one, so both tokens are 0 and the track keeps
             its own flow. See the dock container's flow arithmetic. */
          marginTop: "var(--hero-track-pullback)",
          height: "var(--hero-track-height)",
        }}
      >
      {/* Invisible scroll ruler — defines the exact range over which the
          sticky pane is pinned. Not rendered, never interactive. */}
      <div
        ref={scrollRulerRef}
        aria-hidden
        className="pointer-events-none absolute inset-x-0"
        style={{
          top: "calc(-1 * var(--navbar-height))",
          height: "var(--hero-scroll-distance)",
        }}
      />

      {/* Sticky pane, pinned directly below the navbar. */}
      <motion.div
        className="sticky w-full"
        style={{
          top: navLiveHeight,
          paddingTop: "var(--hero-search-overlap)",
        }}
      >
        {/* 1. Image container — the only scroll-linked size in the hero.
               The inset (mx-*), the rounding and the clip all live on this
               same element as the animated height, so the card only ever
               changes height: it can never widen to full-bleed. `isolate`
               forces a stacking context so the cross-fading images stay
               inside the rounded clip while their opacity animates. */}
        <motion.div
          data-hero-image
          className="relative isolate mx-4 md:mx-6 overflow-hidden rounded-3xl"
          style={{
            height: atRest(imageHeight, "var(--hero-image-height)"),
            scaleX: atRest(imageScaleX, 1),
          }}
        >
          <HeroCarousel images={FALLBACK_IMAGES} />

          {/* Fading overlay content inside the image */}
          <motion.div
            className="absolute inset-0 flex flex-col justify-end pb-8 sm:pb-12 md:pb-16 px-5 sm:px-6 md:px-12 z-20 text-center sm:text-left"
            style={{ opacity: atRest(contentOpacity, 1) }}
          >
            <div className="max-w-7xl mx-auto w-full">
              <p className="text-[11px] sm:text-sm uppercase tracking-[0.2em] sm:tracking-[0.25em] text-accent font-bold mb-2 sm:mb-4 drop-shadow-md">
                Discover Sri Lanka
              </p>
              <h1
                className="text-primary-foreground mb-2 sm:mb-4 drop-shadow-lg"
                style={{
                  /* The floor was 2.5rem, so at 375px this still rendered at
                     40px and two lines of it swallowed the photograph. The
                     ceiling and the 5vw ramp are unchanged, so the desktop
                     size is exactly what it was. */
                  fontSize: "clamp(1.625rem, 5vw, 4.5rem)",
                  fontWeight: 900,
                  lineHeight: 1.1,
                }}
              >
                Ayubowan! Welcome to
                <br />
                <span className="text-accent">Travel Ready Tours.</span>
              </h1>
              <p className="text-primary-foreground/90 text-sm sm:text-lg md:text-xl font-medium max-w-2xl mx-auto sm:mx-0 drop-shadow-md">
                Plan unforgettable Sri Lankan journeys with trusted local
                experts.
              </p>
            </div>
          </motion.div>
        </motion.div>

        </motion.div>
      </div>
      </div>

    </>
  );
}
