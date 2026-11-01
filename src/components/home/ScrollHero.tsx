"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HERO_IMAGES } from "@/components/home/heroImages";
import { useReadySignal } from "@/context/SplashContext";
import {
  motion,
  useTransform,
  useMotionTemplate,
  AnimatePresence,
  type MotionStyle,
} from "framer-motion";
import { useRouter, useSearchParams } from "next/navigation";
import type { DateRange } from "react-day-picker";
import { Globe, Calendar, Minus, Plus, Users, Search } from "lucide-react";
import { Calendar as CalendarPicker } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  useHeroScrollProgress,
  useNavbarMetrics,
} from "@/components/hero/HeroScrollContext";
import {
  EMPTY_PACKAGE_SEARCH,
  SEARCH_DATE_FORMAT,
  formatDateRangeLabel,
  formatTravelersLabel,
  getPackageDestinations,
  packageSearchHref,
  parsePackageSearch,
  suggestDestinations,
  type PackageSearchCriteria,
} from "@/lib/search/packageSearch";
import { format, isValid, parse } from "date-fns";

/* pillStickyTop at scroll progress 0, reduced by hand: the at-rest navbar total
   plus a full --hero-image-height. Rendered until hydration completes so the
   server and the first client render agree — see HeroScrollContext. */
const HERO_PILL_TOP_AT_REST =
  "calc(var(--navbar-top-expanded) + var(--navbar-cat-expanded) + var(--hero-image-height))";


/**
 * Hero scrim strength: the composited alpha at the BOTTOM-LEFT corner of the
 * photograph, which is exactly where the eyebrow, the headline and the
 * subheading sit. THIS IS THE ONE NUMBER TO TURN when tuning the hero's
 * readability by eye — every value below is derived from it.
 *
 * Why two gradients and not one: the design wants the darkness weighted into a
 * CORNER, and a linear gradient only has one axis. So one layer darkens toward
 * the bottom and a second darkens toward the left. Two translucent layers
 * composite to 1 - (1 - a)(1 - b), so the vertical layer takes the larger share
 * and the horizontal layer is SOLVED from it, which is what makes the corner
 * land on HERO_SCRIM_ALPHA exactly rather than approximately.
 */
const HERO_SCRIM_ALPHA = 0.57;

/** The vertical layer's share of that corner; the horizontal layer makes up the
 *  remainder. Raise it to push the darkness along the bottom edge, lower it to
 *  push the darkness up the left edge. */
const HERO_SCRIM_VERTICAL_SHARE = 0.74;

const scrimVerticalAlpha = HERO_SCRIM_ALPHA * HERO_SCRIM_VERTICAL_SHARE;
const scrimHorizontalAlpha =
  1 - (1 - HERO_SCRIM_ALPHA) / (1 - scrimVerticalAlpha);

/* The scrim's one colour, at a given alpha. Note that the transparent ends are
   written as alpha 0 of THIS colour rather than the `transparent` keyword:
   `transparent` is rgba(0,0,0,0), so interpolating to it drags the midpoints
   toward black and leaves a grey cast across the photograph. */
const scrimNavy = (alpha: number) => `rgba(8, 15, 35, ${alpha.toFixed(3)})`;

/* Bottom-weighted first, then left-weighted. Both layers are fully transparent
   well before the top and the right edges, so the bright half of the beach
   photograph is left exactly as it was. */
const HERO_SCRIM_BACKGROUND = [
  `linear-gradient(to top, ${scrimNavy(scrimVerticalAlpha)} 0%, ${scrimNavy(
    scrimVerticalAlpha * 0.52
  )} 38%, ${scrimNavy(0)} 72%)`,
  `linear-gradient(to right, ${scrimNavy(scrimHorizontalAlpha)} 0%, ${scrimNavy(
    scrimHorizontalAlpha * 0.35
  )} 55%, ${scrimNavy(0)} 85%)`,
].join(", ");

/**
 * Lifts the hero copy off the photograph. Replaces the drop-shadow-* filters
 * that used to sit on these three elements — running a blur filter and a text
 * shadow over the same glyphs just thickens them.
 */
const HERO_TEXT_SHADOW =
  "0 2px 12px rgba(0, 0, 0, 0.45), 0 1px 2px rgba(0, 0, 0, 0.5)";

/**
 * The hero's gold, a lighter one than the --accent token used in the cream
 * sections below. Against the scrimmed photograph --accent (#c9a961) measures
 * about 2.6:1, under the 3:1 that large text needs; this clears it at ~3.6:1.
 * Shared by the eyebrow and the "Travel Ready Tours." line so the two cannot
 * drift apart.
 */
const HERO_GOLD = "#E6C877";

function HeroCarousel({
  images,
  onReady,
}: {
  images: readonly string[];
  onReady?: () => void;
}) {
  const [index, setIndex] = useState(0);

  /* The splash screen waits on this image, so "loaded" has to be detected in
     all three ways it can happen:
       - onLoad, the normal case;
       - a `complete` check in the ref callback, because the <link rel="preload">
         in the root layout means the image can already be decoded by the time
         React attaches onLoad, and that event then never fires at all;
       - onError, so a dead CDN costs the splash its 700ms handoff rather than
         the full 7s timeout cap.
     Only the FIRST slide reports; by the time the carousel rotates, the splash
     is long gone. */
  const reportFirst = index === 0 ? onReady : undefined;

  const checkComplete = useCallback(
    (el: HTMLImageElement | null) => {
      if (el?.complete) reportFirst?.();
    },
    [reportFirst]
  );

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
          ref={checkComplete}
          onLoad={reportFirst}
          onError={reportFirst}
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

/** Default party size offered when the user has never touched the field. Kept
 *  here rather than in the criteria so that an untouched Travelers field stays
 *  absent from the URL — only a deliberate choice is carried. */
const DEFAULT_ADULTS = 2;

/** Suggestions stay a short list: this is a nudge toward a known destination,
 *  not a browsable index. */
const MAX_SUGGESTIONS = 6;

function isoToDate(iso: string | null): Date | undefined {
  if (!iso) return undefined;
  const parsed = parse(iso, SEARCH_DATE_FORMAT, new Date());
  return isValid(parsed) ? parsed : undefined;
}

/**
 * The hero search pill's behaviour, kept out of the layout below.
 *
 * It holds the three fields, pre-fills them from the URL (so coming back to the
 * homepage from a search shows what was searched for), and turns Search into a
 * real navigation to /packages carrying the criteria in the query string. An
 * empty search is allowed and navigates to a bare /packages.
 *
 * Nothing in here touches the scroll choreography: the collapse is driven
 * entirely by the motion values in ScrollHero and this hook shares no state
 * with them.
 */
function useHeroSearch() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const fromUrl = useMemo(
    () => parsePackageSearch(searchParams),
    [searchParams]
  );

  const [location, setLocation] = useState(fromUrl.location);
  const [range, setRange] = useState<DateRange | undefined>(() =>
    fromUrl.start || fromUrl.end
      ? { from: isoToDate(fromUrl.start), to: isoToDate(fromUrl.end) }
      : undefined
  );
  const [adults, setAdults] = useState<number | null>(fromUrl.adults);
  const [children, setChildren] = useState<number | null>(fromUrl.children);

  /* Re-sync when the URL changes under us — e.g. the browser's back button
     returning to the homepage with different params. */
  useEffect(() => {
    setLocation(fromUrl.location);
    setRange(
      fromUrl.start || fromUrl.end
        ? { from: isoToDate(fromUrl.start), to: isoToDate(fromUrl.end) }
        : undefined
    );
    setAdults(fromUrl.adults);
    setChildren(fromUrl.children);
  }, [fromUrl]);

  /* Destination suggestions, derived from the route summaries of the packages
     the listing search already returns — see getPackageDestinations. */
  const [destinations, setDestinations] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    getPackageDestinations().then((list) => {
      if (active) setDestinations(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const criteria: PackageSearchCriteria = useMemo(
    () => ({
      ...EMPTY_PACKAGE_SEARCH,
      location,
      start: range?.from ? format(range.from, SEARCH_DATE_FORMAT) : null,
      end: range?.to ? format(range.to, SEARCH_DATE_FORMAT) : null,
      adults,
      children,
    }),
    [location, range, adults, children]
  );

  const submit = useCallback(() => {
    router.push(packageSearchHref(criteria));
  }, [criteria, router]);

  return {
    location,
    setLocation,
    range,
    setRange,
    adults,
    setAdults,
    children,
    setChildren,
    destinations,
    criteria,
    submit,
  };
}

/**
 * The location field: a text input with a small suggestion listbox.
 *
 * Keyboard-complete on purpose — ArrowDown/ArrowUp move the active option,
 * Enter takes it (or submits the search when nothing is highlighted), Escape
 * closes the list without changing the text. The wiring is the ARIA combobox
 * pattern so the active option is announced rather than only outlined.
 */
function HeroLocationField({
  value,
  onChange,
  destinations,
  onSubmit,
}: {
  value: string;
  onChange: (next: string) => void;
  destinations: string[];
  onSubmit: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const matches = useMemo(
    () => suggestDestinations(destinations, value, MAX_SUGGESTIONS),
    [destinations, value]
  );
  const showList = isOpen && matches.length > 0;

  useEffect(() => {
    return () => {
      if (blurTimer.current) clearTimeout(blurTimer.current);
    };
  }, []);

  const take = (name: string) => {
    onChange(name);
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (event.key === "ArrowDown" && showList) {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % matches.length);
      return;
    }
    if (event.key === "ArrowUp" && showList) {
      event.preventDefault();
      setActiveIndex((current) =>
        current <= 0 ? matches.length - 1 : current - 1
      );
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (showList && activeIndex >= 0) {
        take(matches[activeIndex]);
        return;
      }
      setIsOpen(false);
      onSubmit();
    }
  };

  return (
    /* The listbox is absolutely positioned against this wrapper, which is the
       only thing `relative` is for — it adds no size, so the pill's own width
       arithmetic is untouched. */
    <div className="relative w-full">
      <label
        htmlFor="hero-search-location"
        className="block text-[11px] uppercase tracking-wider text-muted-foreground font-bold mb-1"
      >
        Location
      </label>
      <input
        id="hero-search-location"
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls="hero-search-location-list"
        aria-autocomplete="list"
        aria-activedescendant={
          showList && activeIndex >= 0
            ? `hero-search-location-option-${activeIndex}`
            : undefined
        }
        autoComplete="off"
        placeholder="Search destinations..."
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setIsOpen(true);
          setActiveIndex(-1);
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={() => {
          /* Deferred so a click on an option lands before the list unmounts. */
          blurTimer.current = setTimeout(() => setIsOpen(false), 120);
        }}
        onKeyDown={handleKeyDown}
        className="bg-transparent border-none outline-none text-sm font-bold text-foreground placeholder:text-muted-foreground w-full"
      />

      {showList && (
        <ul
          id="hero-search-location-list"
          role="listbox"
          aria-label="Destination suggestions"
          className="absolute left-0 top-full z-50 mt-2 w-[14rem] max-w-[80vw] overflow-hidden rounded-2xl border border-border bg-white py-1 shadow-2xl"
        >
          {matches.map((name, index) => (
            <li
              key={name}
              id={`hero-search-location-option-${index}`}
              role="option"
              aria-selected={index === activeIndex}
            >
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => take(name)}
                onMouseEnter={() => setActiveIndex(index)}
                className={`block w-full px-4 py-2 text-left text-sm font-bold text-foreground transition-colors ${
                  index === activeIndex ? "bg-muted" : "bg-transparent"
                }`}
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** One stepper row in the Travelers popover. */
function TravelerStepper({
  label,
  hint,
  value,
  min,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  min: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <p className="font-bold text-sm text-foreground uppercase tracking-wide">
          {label}
        </p>
        <p className="text-xs text-muted-foreground mt-1">{hint}</p>
      </div>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          aria-label={`Decrease ${label.toLowerCase()}`}
          className="h-10 w-10 rounded-2xl border border-border flex items-center justify-center hover:bg-muted transition-colors disabled:opacity-30"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span aria-live="polite" className="w-5 text-center font-bold text-sm">
          {value}
        </span>
        <button
          type="button"
          onClick={() => onChange(value + 1)}
          aria-label={`Increase ${label.toLowerCase()}`}
          className="h-10 w-10 rounded-2xl border border-border flex items-center justify-center hover:bg-muted transition-colors"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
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

  /* Reports the "heroReady" key the homepage declared, once the first hero
     photograph is actually on screen. Passed down to HeroCarousel, which owns
     the <img> and therefore the only honest signal. */
  const signalHeroReady = useReadySignal("heroReady");

  /* The search pill's behaviour. Entirely independent of the motion values
     below — see useHeroSearch. */
  const search = useHeroSearch();
  const dateLabel = formatDateRangeLabel(
    search.criteria.start,
    search.criteria.end
  );
  const travelersLabel = formatTravelersLabel(search.adults, search.children);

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
                <HeroLocationField
                  value={search.location}
                  onChange={search.setLocation}
                  destinations={search.destinations}
                  onSubmit={search.submit}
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
                <span className="block text-[11px] uppercase tracking-wider text-muted-foreground font-bold mb-1">
                  When
                </span>
                {/* A range picker rather than the free-text input this used to
                    be. The panel is PORTALLED by Popover, so it adds nothing to
                    the pill's own box and the hand-computed
                    --hero-pill-compact-width is untouched. */}
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="block w-full truncate bg-transparent border-none outline-none text-left text-sm font-bold text-foreground"
                    >
                      {dateLabel ?? (
                        <span className="text-muted-foreground">
                          Select dates
                        </span>
                      )}
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="start"
                    sideOffset={12}
                    className="w-auto overflow-hidden rounded-[2rem] border-none p-0 shadow-2xl"
                  >
                    <CalendarPicker
                      initialFocus
                      mode="range"
                      selected={search.range}
                      onSelect={search.setRange}
                      numberOfMonths={2}
                      className="p-4"
                    />
                  </PopoverContent>
                </Popover>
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
                <span className="block text-[11px] uppercase tracking-wider text-muted-foreground font-bold mb-1">
                  Travelers
                </span>
                {/* Steppers rather than free text: "2 adults" typed into an
                    input is not something a URL contract can rely on parsing.
                    Portalled like the calendar above, for the same reason. */}
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className="block w-full truncate bg-transparent border-none outline-none text-left text-sm font-bold text-foreground"
                    >
                      {travelersLabel ?? (
                        <span className="text-muted-foreground">2 adults</span>
                      )}
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="start"
                    sideOffset={12}
                    className="w-80 rounded-[2rem] border-none p-6 shadow-2xl"
                  >
                    <div className="space-y-6">
                      <TravelerStepper
                        label="Adults"
                        hint="Ages 13+"
                        value={search.adults ?? DEFAULT_ADULTS}
                        min={1}
                        onChange={search.setAdults}
                      />
                      <TravelerStepper
                        label="Children"
                        hint="Ages 2–12"
                        value={search.children ?? 0}
                        min={0}
                        onChange={search.setChildren}
                      />
                    </div>
                  </PopoverContent>
                </Popover>
              </motion.div>
            </div>

            {/* A button now, not a Link: the destination depends on what the
                fields hold, so it is built at click time. Same element name,
                same data attribute and the same .hero-pill-btn class, so the
                pill's collapse CSS is unaffected. */}
            <button
              type="button"
              onClick={search.submit}
              aria-label="Search packages"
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
            </button>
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
          <HeroCarousel images={HERO_IMAGES} onReady={signalHeroReady} />

          {/* Fading overlay content inside the image */}
          <motion.div
            className="absolute inset-0 flex flex-col justify-end pb-8 sm:pb-12 md:pb-16 px-5 sm:px-6 md:px-12 z-20 text-center sm:text-left"
            style={{ opacity: atRest(contentOpacity, 1) }}
          >
            {/* Readability scrim. It lives INSIDE this element on purpose: the
                parent is the one already driven by contentOpacity, so the
                darkness fades out on the very same motion value as the words it
                exists for and no dark rectangle can be left behind when the
                hero shrinks.

                It paints UNDER the copy by document order, not by z-index — the
                content wrapper below is `relative` so that both are positioned
                and the later one wins. A negative z-index here would be wrong:
                at opacity 1 this parent establishes no stacking context, so the
                scrim would escape it and fall behind the carousel's own z-10
                gradients.

                sm:block keeps phones untouched — HeroCarousel already carries a
                deliberate sm:hidden full-frame scrim for that case, and
                stacking this on top of it would crush the photograph. */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 hidden sm:block"
              style={{ background: HERO_SCRIM_BACKGROUND }}
            />
            <div className="relative max-w-7xl mx-auto w-full">
              <p
                className="text-[11px] sm:text-sm uppercase tracking-[0.2em] sm:tracking-[0.25em] font-semibold mb-2 sm:mb-4"
                style={{ color: HERO_GOLD, textShadow: HERO_TEXT_SHADOW }}
              >
                Discover Sri Lanka
              </p>
              <h1
                className="text-primary-foreground mb-2 sm:mb-4"
                style={{
                  textShadow: HERO_TEXT_SHADOW,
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
                <span style={{ color: HERO_GOLD }}>Travel Ready Tours.</span>
              </h1>
              <p
                className="text-primary-foreground/90 text-sm sm:text-lg md:text-xl font-medium max-w-2xl mx-auto sm:mx-0"
                style={{ textShadow: HERO_TEXT_SHADOW }}
              >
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
