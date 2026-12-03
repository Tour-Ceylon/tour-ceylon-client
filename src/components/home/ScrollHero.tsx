"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Playfair_Display } from "next/font/google";
import { useReducedMotion } from "framer-motion";
import type { DateRange } from "react-day-picker";
import { format } from "date-fns";
import {
  MapPin,
  Calendar as CalendarIcon,
  Clock,
  Users,
  Minus,
  Plus,
  Search,
} from "lucide-react";
import { Calendar as CalendarPicker } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/components/ui/utils";
import { useDirectionalFill } from "@/lib/ui/useDirectionalFill";
import { useReadySignal } from "@/context/SplashContext";
import { HERO_VIDEO_SRC, HERO_POSTER_SRC } from "@/components/home/heroImages";
import { windowProgress, clamp01 } from "@/lib/scroll/useScrollProgress";
import {
  packageSearchHref,
  SEARCH_DATE_FORMAT,
  getPackageDestinations,
  suggestDestinations,
  type PackageSearchCriteria,
} from "@/lib/search/packageSearch";
import {
  transferSearchHref,
  TRANSFER_DATE_FORMAT,
  type TransferSearchCriteria,
} from "@/lib/search/transferSearch";

/**
 * THE HOME HERO — a pinned, scroll-scrubbed "short film".
 *
 * A 700vh (600vh on phones) wrapper holds a `position: sticky` stage. While
 * the wrapper scrolls through the viewport, one rAF loop (the scrub-engine
 * effect below, gated by an IntersectionObserver on the wrapper) turns that
 * scroll distance into a single 0-1 `progress` number, eases a separate seek
 * target off it for the video, and mutates the video's currentTime, a photo
 * reveal's clip-path, and a handful of transform/opacity styles directly
 * through refs — no React state, no re-renders. Every video seek is
 * throttled to ~30/sec and deduped against the last written time; every
 * other style write is deduped against the last string written. See the
 * PROGRESS MAP / SCRUB_* constants above for the exact ranges.
 *
 * REUSED FROM THE PREVIOUS HERO: the category search's actual contracts —
 * packageSearchHref/PackageSearchCriteria (Packages), transferSearchHref/
 * TransferSearchCriteria (Transfers), and the same `/browse?tab=...` params
 * BrowsePage already reads for Stays/Safari/Experiences. Only the hero's own
 * layout and motion changed; no route or query param name is new.
 *
 * NOT CARRIED OVER: the old hero's parallax background drift (useParallaxY)
 * and its URL-reseeding of the search fields (useSearchParams) — both were
 * specific to the previous "plain scrolling section" design and conflict
 * with a pinned/scrubbed stage; the trip quiz turn's wiring is confirmed
 * unaffected since neither was shared code.
 */

/** The reveal photo — Sigiriya, the one the clip-path window grows into once
 *  the video has finished scrubbing. res.cloudinary.com is already an
 *  allowed next/image remote pattern (next.config.ts). Cloudinary's own
 *  e_improve/e_sharpen:80 clean up the haze/softness in the source photo
 *  (no CSS filter/blur on our end — the brief is explicit that none is
 *  allowed on this image). */
const HERO_REVEAL_SRC =
  "https://res.cloudinary.com/dzpcned7u/image/upload/f_auto,q_auto:good,w_2400,e_improve,e_sharpen:80/v1784006593/SIGIRIYA_2_ku7x29.jpg";

/** Playfair Display, SCOPED TO THIS SECTION ONLY — same technique as
 *  TravelerReviews.tsx (next/font exposes a CSS variable rather than a class
 *  on <body>), reusing the site's one existing display/serif font rather
 *  than introducing a new one. Weight 400 is the main headline; 600 is
 *  "Where to next?" in the reveal. */
const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "600"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-playfair",
});

/* ── Scrims — pure black only (no navy/blue tint, no blend modes, no blur):
   a fixed-height top band (the transparent header's legibility), a bottom
   band (the headline/pill over whatever is in the last frame), and one flat
   wash over the whole video. Static CSS, not scroll-animated. */
const scrimBlack = (alpha: number) => `rgba(0, 0, 0, ${alpha})`;
const HERO_TOP_SCRIM_HEIGHT_PX = 220;
const HERO_TOP_SCRIM_BACKGROUND = `linear-gradient(to bottom, ${scrimBlack(0.45)} 0%, ${scrimBlack(0)} 100%)`;
const HERO_BOTTOM_SCRIM_HEIGHT_PCT = "55%";
const HERO_BOTTOM_SCRIM_BACKGROUND = `linear-gradient(to top, ${scrimBlack(0.6)} 0%, ${scrimBlack(0)} 100%)`;
const HERO_FLAT_TINT_BACKGROUND = scrimBlack(0.12);

/* ── Reveal photo tint — the Sigiriya photo reads hazy/low-contrast on its
   own, so on top of the flat wash it gets a bottom band (where the heading/
   tabs/pill sit), a lighter top band, and a soft radial vignette. No
   blur(), no CSS filter — all of this is flat colour layered over the img. */
const REVEAL_FLAT_TINT_BACKGROUND = scrimBlack(0.48);
const REVEAL_BOTTOM_TINT_HEIGHT_PCT = "55%";
const REVEAL_BOTTOM_TINT_BACKGROUND = `linear-gradient(to top, ${scrimBlack(0.65)} 0%, ${scrimBlack(0)} 100%)`;
const REVEAL_TOP_TINT_HEIGHT_PCT = "30%";
const REVEAL_TOP_TINT_BACKGROUND = `linear-gradient(to bottom, ${scrimBlack(0.35)} 0%, ${scrimBlack(0)} 100%)`;
const REVEAL_VIGNETTE_BACKGROUND = `radial-gradient(ellipse at 50% 50%, transparent 50%, ${scrimBlack(0.4)} 100%)`;

const HERO_TEXT_SHADOW = "0 2px 12px rgba(0, 0, 0, 0.45), 0 1px 2px rgba(0, 0, 0, 0.5)";
const REVEAL_HEADING_TEXT_SHADOW = "0 2px 24px rgba(0, 0, 0, 0.55)";

const HEADLINE_TEXT = "Ayubowan! Welcome to Travel Ready Tours.";
const HEADLINE_WORDS = HEADLINE_TEXT.split(" ");
/** Index of the first word of "Travel Ready Tours." — that whole trailing
 *  phrase renders in italic gold instead of the default cream; everything
 *  before it (just "Ayubowan! Welcome to") stays cream. */
const HEADLINE_GOLD_ITALIC_START = HEADLINE_WORDS.indexOf("Travel");
/** Index of the last word of line 1 ("Ayubowan!") — a <br/> goes right
 *  after it so the headline always reads as two lines, per the brief. */
const HEADLINE_LINE_BREAK_AFTER = 0;

/* ── PROGRESS MAP ──────────────────────────────────────────────────────────
   Every constant below is one entry in the brief's range table — kept here,
   named, rather than inlined as magic numbers in onFrame.

   0.00-0.55  video scrub (SCRUB_PORTION, below)
   0.00-0.45  headline: words cascade out over 0.00-0.40, scale 1->1.1 over
              0.00-0.45
   0.00-0.60  video scale 1 -> 1.12
   0.45-0.90  reveal window: clip-path grows from a closed, centred inset to
              fullscreen (via a small-centred-photo midpoint at 0.55), photo
              scales 1.5 -> 1
   0.78-0.95  reveal content (heading, tabs, pill) rises in, staggered
   0.95-1.00  hold fully revealed, pin releases to the next section */
const HEADLINE_STAGGER = 0.06;
const HEADLINE_WORD_DURATION = 0.14;
const HEADLINE_DRIFT_PX = 16;
const HEADLINE_SCALE_MAX = 1.1;
const HEADLINE_SCALE_DURATION = 0.45;
const HEADLINE_GOLD_PEAK = 0.35; // fraction of a word's OWN 0-1 local fade, not of overall progress
const HEADLINE_GOLD_WIDTH = 0.25;

const VIDEO_SCALE_MAX = 1.12;
const VIDEO_SCALE_DURATION = 0.6;

/* Reveal window — clip-path inset(top right bottom left round radius), in
   percent/px, interpolated in two legs: CLOSED -> SMALL (0.45-0.55), then
   SMALL -> OPEN (0.55-0.90). Before 0.45 windowProgress clamps to 0, so the
   window renders exactly CLOSED (today's "invisible" state); after 0.90 it
   clamps to 1, so it stays exactly OPEN (fullscreen) all the way to 1.00. */
const REVEAL_START = 0.45;
const REVEAL_SMALL_AT = 0.55;
const REVEAL_END = 0.9;
const REVEAL_INSET_CLOSED: [number, number, number, number] = [50, 50, 50, 50];
const REVEAL_INSET_SMALL: [number, number, number, number] = [38, 33, 36, 33];
const REVEAL_INSET_OPEN: [number, number, number, number] = [0, 0, 0, 0];
const REVEAL_RADIUS_SMALL_PX = 26;
const REVEAL_RADIUS_OPEN_PX = 0;
const REVEAL_PHOTO_SCALE_START = 1.5;
const REVEAL_PHOTO_SCALE_END = 1;

/* Reveal content rise — heading first, tabs second, pill last, each its own
   0.10-long window inside 0.78-0.95, staggered 0.035 apart. */
const REVEAL_CONTENT_RISE_PX = 40;
const HEADING_RISE_WINDOW: [number, number] = [0.78, 0.88];
const TABS_RISE_WINDOW: [number, number] = [0.815, 0.915];
const PILL_RISE_WINDOW: [number, number] = [0.85, 0.95];

const SEARCH_INTERACTIVE_THRESHOLD = 0.6;

/* The "SRI LANKA" eyebrow fades out as soon as the user starts scrolling —
   driven directly by raw progress, not tied to the headline words' own
   fade. */
const EYEBROW_FADE_END = 0.06;
const EYEBROW_DRIFT_PX = 10;

/* ── SCRUB ENGINE — video-seek throttling ─────────────────────────────────
   A single rAF loop (see the big effect inside ScrollHero) keeps the video's
   currentTime eased toward the scroll-derived target and only ever issues a
   seek at most 30x/sec, never piling more than one seek in flight. Nothing
   here is React state — every one of these is read inside the loop via a
   plain closure variable, per frame. */
const SCRUB_PORTION = 0.55; // video finishes its scrub by 55% through the wrapper's scroll range
const SCRUB_DURATION_PAD = 0.02; // stay just shy of the last frame so a final seek never overshoots
const SCRUB_EASE = 0.2;
const SCRUB_SNAP_EPSILON = 0.002;
const SCRUB_FPS = 30;
const SCRUB_MIN_STEP = 0.5 / SCRUB_FPS;
const SCRUB_SEEK_INTERVAL_MS = 1000 / 30;
const SCRUB_SEEK_WATCHDOG_MS = 150;
const SCRUB_FALLBACK_TIMEOUT_MS = 6000;

/* ── Category search ───────────────────────────────────────────────────── */

type HeroTab = "Stays" | "Packages" | "Safari" | "Experiences" | "Transfers";
const HERO_TABS: HeroTab[] = ["Stays", "Packages", "Safari", "Experiences", "Transfers"];

const SAFARI_PARKS = [
  "Yala",
  "Udawalawe",
  "Wilpattu",
  "Minneriya",
  "Sinharaja",
  "Kumana",
  "Bundala",
];

interface HeroSearchState {
  /** "Where" (Stays/Packages) / "Place" (Experiences) / pickup (Transfers). */
  location: string;
  /** Safari's own field — a known park, not free text. */
  park: string;
  dropoff: string;
  range: DateRange | undefined;
  singleDate: Date | undefined;
  /** HH:mm, Transfers only. */
  time: string;
  adults: number;
  children: number;
  passengers: number;
}

const DEFAULT_SEARCH_STATE: HeroSearchState = {
  location: "",
  park: "",
  dropoff: "",
  range: undefined,
  singleDate: undefined,
  time: "",
  adults: 2,
  children: 0,
  passengers: 2,
};

/** Builds the href for whichever category is active, through the SAME
 *  contracts the destination pages already read — see the file banner. */
function buildHeroSearchHref(tab: HeroTab, state: HeroSearchState): string {
  if (tab === "Packages") {
    const criteria: PackageSearchCriteria = {
      location: state.location,
      start: state.range?.from ? format(state.range.from, SEARCH_DATE_FORMAT) : null,
      end: state.range?.to ? format(state.range.to, SEARCH_DATE_FORMAT) : null,
      adults: state.adults || null,
      children: state.children || null,
    };
    return packageSearchHref(criteria);
  }

  if (tab === "Transfers") {
    const criteria: TransferSearchCriteria = {
      pickup: state.location,
      destination: state.dropoff,
      date: state.singleDate ? format(state.singleDate, TRANSFER_DATE_FORMAT) : null,
      time: state.time || null,
      passengers: state.passengers || null,
      luggage: null,
    };
    return transferSearchHref(criteria);
  }

  /* Stays / Safari / Experiences all land on /browse, which reads
     location/from/to/adults/children as ISO datetime strings — the same
     param names and shapes BrowsePage's own header already writes. */
  const tabParam = tab === "Stays" ? "stays" : tab === "Safari" ? "safaris" : "experiences";
  const params = new URLSearchParams();
  params.set("tab", tabParam);
  const location = tab === "Safari" ? state.park : state.location;
  if (location.trim()) params.set("location", location.trim());
  if (tab === "Stays") {
    if (state.range?.from) params.set("from", state.range.from.toISOString());
    if (state.range?.to) params.set("to", state.range.to.toISOString());
  } else if (state.singleDate) {
    params.set("from", state.singleDate.toISOString());
  }
  if (state.adults) params.set("adults", String(state.adults));
  if (state.children) params.set("children", String(state.children));
  const query = params.toString();
  return query ? `/browse?${query}` : "/browse";
}

/** One stepper row inside a Guests/Passengers popover. */
function CounterStepper({
  label,
  hint,
  value,
  min,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-bold uppercase tracking-wide text-foreground">{label}</p>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          aria-label={`Decrease ${label.toLowerCase()}`}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border transition-colors hover:bg-muted disabled:opacity-30"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span aria-live="polite" className="w-5 text-center text-sm font-bold">
          {value}
        </span>
        <button
          type="button"
          onClick={() => onChange(value + 1)}
          aria-label={`Increase ${label.toLowerCase()}`}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border transition-colors hover:bg-muted"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function FieldShell({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof MapPin;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 items-center gap-3 px-4 py-3 lg:py-0">
      <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        {children}
      </div>
    </div>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
}) {
  return (
    <input
      id={id}
      type="text"
      autoComplete="off"
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      className="block w-full truncate bg-transparent text-[15px] font-bold text-foreground placeholder:text-muted-foreground outline-none"
    />
  );
}

/** The Packages tab's own location combobox — the one field reused almost
 *  verbatim from the previous hero (destination suggestions sourced from
 *  the packages catalogue, same keyboard handling). */
function PackageLocationField({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const [destinations, setDestinations] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    getPackageDestinations().then((list) => {
      if (active) setDestinations(list);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (blurTimer.current) clearTimeout(blurTimer.current);
    };
  }, []);

  const matches = useMemo(() => suggestDestinations(destinations, value, 6), [destinations, value]);
  const showList = isOpen && matches.length > 0;

  return (
    <div className="relative w-full">
      <input
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls="hero-package-location-list"
        autoComplete="off"
        placeholder="Search destinations..."
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => setIsOpen(true)}
        onBlur={() => {
          blurTimer.current = setTimeout(() => setIsOpen(false), 120);
        }}
        className="block w-full truncate bg-transparent text-[15px] font-bold text-foreground placeholder:text-muted-foreground outline-none"
      />
      {showList && (
        <ul
          id="hero-package-location-list"
          role="listbox"
          aria-label="Destination suggestions"
          className="absolute left-0 top-full z-50 mt-2 w-[14rem] max-w-[80vw] overflow-hidden rounded-2xl border border-border bg-white py-1 shadow-2xl"
        >
          {matches.map((name) => (
            <li key={name} role="option">
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(name);
                  setIsOpen(false);
                }}
                className="block w-full px-4 py-2 text-left text-sm font-bold text-foreground transition-colors hover:bg-muted"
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

function DateRangeField({
  label,
  range,
  onChange,
}: {
  label: string;
  range: DateRange | undefined;
  onChange: (next: DateRange | undefined) => void;
}) {
  const dateLabel =
    range?.from && range?.to
      ? `${format(range.from, "d MMM")} – ${format(range.to, "d MMM")}`
      : range?.from
      ? `From ${format(range.from, "d MMM")}`
      : null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="block w-full truncate bg-transparent text-left text-[15px] font-bold text-foreground outline-none">
          {dateLabel ?? <span className="text-muted-foreground">{label}</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={12} className="w-auto overflow-hidden rounded-[2rem] border-none p-0 shadow-2xl">
        <CalendarPicker initialFocus mode="range" selected={range} onSelect={onChange} numberOfMonths={2} className="p-4" />
      </PopoverContent>
    </Popover>
  );
}

function SingleDateField({
  label,
  date,
  onChange,
}: {
  label: string;
  date: Date | undefined;
  onChange: (next: Date | undefined) => void;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="block w-full truncate bg-transparent text-left text-[15px] font-bold text-foreground outline-none">
          {date ? format(date, "d MMM yyyy") : <span className="text-muted-foreground">{label}</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={12} className="w-auto overflow-hidden rounded-[2rem] border-none p-0 shadow-2xl">
        <CalendarPicker initialFocus mode="single" selected={date} onSelect={onChange} className="p-4" />
      </PopoverContent>
    </Popover>
  );
}

function GuestsField({
  adults,
  children,
  onAdultsChange,
  onChildrenChange,
}: {
  adults: number;
  children: number;
  onAdultsChange: (next: number) => void;
  onChildrenChange: (next: number) => void;
}) {
  const label = `${adults} adult${adults === 1 ? "" : "s"}${children > 0 ? `, ${children} child${children === 1 ? "" : "ren"}` : ""}`;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="block w-full truncate bg-transparent text-left text-[15px] font-bold text-foreground outline-none">
          {label}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={12} className="w-72 rounded-[2rem] border-none p-6 shadow-2xl">
        <div className="space-y-5">
          <CounterStepper label="Adults" hint="Ages 13+" value={adults} min={1} onChange={onAdultsChange} />
          <CounterStepper label="Children" hint="Ages 2-12" value={children} min={0} onChange={onChildrenChange} />
        </div>
      </PopoverContent>
    </Popover>
  );
}

/* ── Category tabs ─────────────────────────────────────────────────────── */
function TabsRow({ activeTab, onChange }: { activeTab: HeroTab; onChange: (tab: HeroTab) => void }) {
  const fill = useDirectionalFill();
  return (
    <div role="tablist" aria-label="Search category" className="flex gap-2 overflow-x-auto px-1 pb-1 sm:justify-center sm:overflow-visible">
      {HERO_TABS.map((tab) => {
        const active = tab === activeTab;
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab)}
            {...fill}
            className={cn(
              "btn-fill transition-colors flex min-h-11 md:min-h-[40px] shrink-0 items-center whitespace-nowrap rounded-full border px-[18px] text-[13px] font-bold uppercase tracking-wide focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--gold)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--navy-dark)]",
              active
                ? "btn-fill--gold-on-dark border-transparent bg-[color:var(--gold)] text-[color:var(--navy-dark)]"
                : "btn-fill--outline-on-dark border-[color:var(--cream)]/55 bg-[rgba(0,0,0,0.45)] text-[color:var(--cream)]"
            )}
          >
            {tab}
          </button>
        );
      })}
    </div>
  );
}

/* ── The search pill: fields change per tab, Search button is constant ──── */
function SearchPill({
  tab,
  state,
  onChange,
  onSubmit,
}: {
  tab: HeroTab;
  state: HeroSearchState;
  onChange: (patch: Partial<HeroSearchState>) => void;
  onSubmit: () => void;
}) {
  const fill = useDirectionalFill();
  let fields: React.ReactNode;

  if (tab === "Stays") {
    fields = (
      <>
        <FieldShell icon={MapPin} label="Where">
          <TextField id="hero-stays-where" label="Where" value={state.location} onChange={(v) => onChange({ location: v })} placeholder="Destination" />
        </FieldShell>
        <FieldShell icon={CalendarIcon} label="Check-in – Check-out">
          <DateRangeField label="Select dates" range={state.range} onChange={(range) => onChange({ range })} />
        </FieldShell>
        <FieldShell icon={Users} label="Guests">
          <GuestsField
            adults={state.adults}
            children={state.children}
            onAdultsChange={(adults) => onChange({ adults })}
            onChildrenChange={(children) => onChange({ children })}
          />
        </FieldShell>
      </>
    );
  } else if (tab === "Packages") {
    fields = (
      <>
        <FieldShell icon={MapPin} label="Where">
          <PackageLocationField value={state.location} onChange={(location) => onChange({ location })} />
        </FieldShell>
        <FieldShell icon={CalendarIcon} label="Month or dates">
          <DateRangeField label="Select dates" range={state.range} onChange={(range) => onChange({ range })} />
        </FieldShell>
        <FieldShell icon={Users} label="Travellers">
          <GuestsField
            adults={state.adults}
            children={state.children}
            onAdultsChange={(adults) => onChange({ adults })}
            onChildrenChange={(children) => onChange({ children })}
          />
        </FieldShell>
      </>
    );
  } else if (tab === "Safari") {
    fields = (
      <>
        <FieldShell icon={MapPin} label="Park">
          <select
            value={state.park}
            onChange={(event) => onChange({ park: event.target.value })}
            className="block w-full truncate bg-transparent text-[15px] font-bold text-foreground outline-none"
          >
            <option value="">Any park</option>
            {SAFARI_PARKS.map((park) => (
              <option key={park} value={park}>
                {park}
              </option>
            ))}
          </select>
        </FieldShell>
        <FieldShell icon={CalendarIcon} label="Date">
          <SingleDateField label="Select a date" date={state.singleDate} onChange={(singleDate) => onChange({ singleDate })} />
        </FieldShell>
        <FieldShell icon={Users} label="Guests">
          <GuestsField
            adults={state.adults}
            children={state.children}
            onAdultsChange={(adults) => onChange({ adults })}
            onChildrenChange={(children) => onChange({ children })}
          />
        </FieldShell>
      </>
    );
  } else if (tab === "Experiences") {
    fields = (
      <>
        <FieldShell icon={MapPin} label="Place">
          <TextField id="hero-experiences-place" label="Place" value={state.location} onChange={(v) => onChange({ location: v })} placeholder="Where to?" />
        </FieldShell>
        <FieldShell icon={CalendarIcon} label="Date">
          <SingleDateField label="Select a date" date={state.singleDate} onChange={(singleDate) => onChange({ singleDate })} />
        </FieldShell>
        <FieldShell icon={Users} label="Guests">
          <GuestsField
            adults={state.adults}
            children={state.children}
            onAdultsChange={(adults) => onChange({ adults })}
            onChildrenChange={(children) => onChange({ children })}
          />
        </FieldShell>
      </>
    );
  } else {
    fields = (
      <>
        <FieldShell icon={MapPin} label="Pickup">
          <TextField id="hero-transfers-pickup" label="Pickup" value={state.location} onChange={(v) => onChange({ location: v })} placeholder="Pickup location" />
        </FieldShell>
        <FieldShell icon={MapPin} label="Drop-off">
          <TextField id="hero-transfers-dropoff" label="Drop-off" value={state.dropoff} onChange={(v) => onChange({ dropoff: v })} placeholder="Drop-off location" />
        </FieldShell>
        <FieldShell icon={CalendarIcon} label="Date">
          <SingleDateField label="Select a date" date={state.singleDate} onChange={(singleDate) => onChange({ singleDate })} />
        </FieldShell>
        <FieldShell icon={Clock} label="Time">
          <input
            type="time"
            value={state.time}
            onChange={(event) => onChange({ time: event.target.value })}
            className="block w-full truncate bg-transparent text-[15px] font-bold text-foreground outline-none"
          />
        </FieldShell>
        <FieldShell icon={Users} label="Passengers">
          <Popover>
            <PopoverTrigger asChild>
              <button type="button" className="block w-full truncate bg-transparent text-left text-[15px] font-bold text-foreground outline-none">
                {state.passengers} passenger{state.passengers === 1 ? "" : "s"}
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" sideOffset={12} className="w-64 rounded-[2rem] border-none p-6 shadow-2xl">
              <CounterStepper label="Passengers" value={state.passengers} min={1} onChange={(passengers) => onChange({ passengers })} />
            </PopoverContent>
          </Popover>
        </FieldShell>
      </>
    );
  }

  return (
    <div
      className="mx-auto w-full max-w-[980px] rounded-[2rem] p-2 shadow-2xl lg:h-[72px] lg:rounded-full"
      style={{ backgroundColor: "rgba(245, 241, 232, 0.96)", color: "var(--navy-dark)" }}
    >
      <div className="flex flex-col divide-y divide-black/10 lg:h-full lg:flex-row lg:items-center lg:divide-x lg:divide-y-0">
        {fields}
        <div className="p-2 lg:pl-2">
          <button
            type="button"
            onClick={onSubmit}
            aria-label={`Search ${tab.toLowerCase()}`}
            {...fill}
            className="btn-fill btn-fill--outline-on-dark transition-colors flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[color:var(--navy-dark)] px-8 text-sm font-bold uppercase tracking-widest text-[color:var(--cream)] lg:min-h-[40px] lg:w-auto lg:px-6 lg:text-[13px]"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Search
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Reduced-motion fallback: full height, fully visible, no scrubbing ──── */
function StaticHero({
  activeTab,
  onTabChange,
  search,
  onSearchChange,
  onSubmit,
  onPosterReady,
}: {
  activeTab: HeroTab;
  onTabChange: (tab: HeroTab) => void;
  search: HeroSearchState;
  onSearchChange: (patch: Partial<HeroSearchState>) => void;
  onSubmit: () => void;
  onPosterReady: () => void;
}) {
  return (
    <>
      {/* Static poster + headline — no scrubbing, no reveal window; the
          photo/tabs/pill live in the block below instead. */}
      <section className="relative w-full overflow-hidden" style={{ height: "100dvh", backgroundColor: "var(--navy-dark)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={HERO_POSTER_SRC}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover"
          onLoad={onPosterReady}
          onError={onPosterReady}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1]" style={{ background: HERO_FLAT_TINT_BACKGROUND }} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-[1]" style={{ height: HERO_TOP_SCRIM_HEIGHT_PX, background: HERO_TOP_SCRIM_BACKGROUND }} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-[1]" style={{ height: HERO_BOTTOM_SCRIM_HEIGHT_PCT, background: HERO_BOTTOM_SCRIM_BACKGROUND }} />

        <div
          className="absolute inset-x-0 z-10 flex flex-col items-center gap-3 px-5 text-center sm:px-6 md:px-12"
          style={{ bottom: "calc(12dvh + env(safe-area-inset-bottom, 0px))" }}
        >
          <div className="flex flex-col items-center gap-2">
            <span
              style={{
                color: "rgba(245, 241, 232, 0.8)",
                fontSize: "12px",
                fontWeight: 700,
                letterSpacing: "0.28em",
                textTransform: "uppercase",
              }}
            >
              Sri Lanka
            </span>
            <span aria-hidden="true" style={{ width: 40, height: 1, backgroundColor: "var(--gold)" }} />
          </div>
          <h1
            className={cn(playfairDisplay.variable, "mx-auto w-full max-w-[900px]")}
            style={{
              fontFamily: "var(--font-playfair), Georgia, 'Times New Roman', serif",
              fontWeight: 400,
              color: "var(--cream)",
              textShadow: HERO_TEXT_SHADOW,
              fontSize: "clamp(40px, 5.4vw, 80px)",
              lineHeight: 1.04,
              letterSpacing: "-0.01em",
              textWrap: "balance",
            }}
          >
            Ayubowan!
            <br />
            Welcome to <span style={{ color: "var(--gold)", fontStyle: "italic" }}>Travel Ready Tours.</span>
          </h1>
        </div>
      </section>

      {/* Static photo block — the reveal's resting state, at normal height,
          with the heading/tabs/pill below (here: inside) it. */}
      <section className="relative w-full overflow-hidden" style={{ minHeight: "100dvh", backgroundColor: "#0a1628" }}>
        <Image
          src={HERO_REVEAL_SRC}
          alt="Sigiriya rock fortress in Sri Lanka"
          fill
          sizes="100vw"
          quality={85}
          className="object-cover"
          style={{ objectPosition: "center 40%" }}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ backgroundColor: REVEAL_FLAT_TINT_BACKGROUND }} />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0"
          style={{ height: REVEAL_TOP_TINT_HEIGHT_PCT, background: REVEAL_TOP_TINT_BACKGROUND }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0"
          style={{ height: REVEAL_BOTTOM_TINT_HEIGHT_PCT, background: REVEAL_BOTTOM_TINT_BACKGROUND }}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: REVEAL_VIGNETTE_BACKGROUND }} />

        <div
          className="relative z-10 flex min-h-[100dvh] w-full flex-col items-center justify-center gap-[28px] px-5 py-16 text-center sm:px-6 md:px-12"
          style={{ paddingBottom: "calc(4rem + env(safe-area-inset-bottom, 0px))" }}
        >
          <h2
            className={playfairDisplay.variable}
            style={{
              fontFamily: "var(--font-playfair), Georgia, 'Times New Roman', serif",
              color: "var(--cream)",
              textShadow: REVEAL_HEADING_TEXT_SHADOW,
              fontSize: "clamp(28px, 4.2vw, 56px)",
              fontWeight: 600,
            }}
          >
            Where to <span style={{ color: "var(--gold)" }}>next?</span>
          </h2>

          <div className="w-full max-w-[980px]">
            <TabsRow activeTab={activeTab} onChange={onTabChange} />
          </div>
          <div className="w-full max-w-[980px]">
            <SearchPill tab={activeTab} state={search} onChange={onSearchChange} onSubmit={onSubmit} />
          </div>
        </div>
      </section>
    </>
  );
}

export function ScrollHero() {
  const signalHeroReady = useReadySignal("heroReady");
  const reducedMotion = Boolean(useReducedMotion());
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<HeroTab>("Stays");
  const [search, setSearch] = useState<HeroSearchState>(DEFAULT_SEARCH_STATE);
  const updateSearch = useCallback((patch: Partial<HeroSearchState>) => {
    setSearch((prev) => ({ ...prev, ...patch }));
  }, []);

  /* Read exactly once, inside the handler, so the Search button never needs
     a stale closure or a ref-to-latest trick: it's a plain click handler,
     not something deferred across frames. */
  const handleSearch = useCallback(() => {
    router.push(buildHeroSearchHref(activeTab, search));
  }, [activeTab, search, router]);

  /* Readiness is decoupled from the scrub video entirely — the splash
     screen waits on the POSTER (fast, and the one thing guaranteed to
     render regardless of video support/connection speed), not on the video
     ever reaching a playable state. */
  const posterReadyRef = useRef(false);
  const markPosterReady = useCallback(() => {
    if (posterReadyRef.current) return;
    posterReadyRef.current = true;
    signalHeroReady();
  }, [signalHeroReady]);

  const [videoFailed, setVideoFailed] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const posterRef = useRef<HTMLImageElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const goldLayerRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const headlineWrapRef = useRef<HTMLDivElement>(null);
  const eyebrowRef = useRef<HTMLDivElement>(null);
  const revealContainerRef = useRef<HTMLDivElement>(null);
  const revealPhotoWrapRef = useRef<HTMLDivElement>(null);
  const revealHeadingRef = useRef<HTMLHeadingElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const searchInteractiveRef = useRef(false);

  /* PRELOAD AS BLOB — fetch the scrub video as a Blob so the browser never
     has to juggle Range-request buffering while the rAF loop below is also
     hammering it with seeks. Falls back to a plain src on fetch failure,
     and a poster stays visible (opacity only) until the video actually has
     a decodable frame, with a 6s watchdog so a slow/broken fetch can never
     leave the poster on forever. */
  useEffect(() => {
    if (reducedMotion) return;
    const video = videoRef.current;
    if (!video) return;

    let disposed = false;
    let objectUrl: string | null = null;
    let readyMarked = false;

    const markReady = () => {
      if (readyMarked) return;
      readyMarked = true;
      const poster = posterRef.current;
      if (poster) poster.style.opacity = "0";
    };

    const handleReadyCheck = () => {
      if (video.readyState >= 2) markReady();
    };

    video.addEventListener("loadeddata", handleReadyCheck);
    video.addEventListener("canplay", handleReadyCheck);
    handleReadyCheck();

    const fallbackTimer = window.setTimeout(markReady, SCRUB_FALLBACK_TIMEOUT_MS);

    fetch(HERO_VIDEO_SRC)
      .then((res) => {
        if (!res.ok) throw new Error(`hero scrub video fetch failed: ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        if (disposed) return;
        objectUrl = URL.createObjectURL(blob);
        video.src = objectUrl;
        video.load();
      })
      .catch(() => {
        if (disposed) return;
        video.src = HERO_VIDEO_SRC;
        video.load();
      });

    return () => {
      disposed = true;
      window.clearTimeout(fallbackTimer);
      video.removeEventListener("loadeddata", handleReadyCheck);
      video.removeEventListener("canplay", handleReadyCheck);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [reducedMotion]);

  /* THE SCRUB ENGINE — one rAF loop, no React state. Scroll progress and the
     video's eased seek target both live as plain closure variables; every
     DOM write is deduped against the last string written so an unchanged
     frame costs nothing. See the PROGRESS MAP constants above for the text/
     tabs/pill ranges (computed off raw progress) and the SCRUB_* constants
     above for the video's throttled-seek ranges (computed off eased time). */
  useEffect(() => {
    if (reducedMotion) return;
    const wrapper = wrapperRef.current;
    const stage = stageRef.current;
    if (!wrapper || !stage) return;

    let disposed = false;
    let inView = false;
    let rafId: number | null = null;

    let targetTime = 0;
    let easedTime = 0;
    let lastWrittenTime = -1;
    let pendingSeekTime: number | null = null;
    let seekInFlight = false;
    let seekStartedAt = 0;
    let lastSeekAt = 0;

    let lastVideoTransform = "";
    const lastWordOpacity: (string | undefined)[] = [];
    const lastWordTransform: (string | undefined)[] = [];
    const lastGoldOpacity: (string | undefined)[] = [];
    let lastHeadlineTransform = "";
    let lastEyebrowOpacity = "";
    let lastEyebrowTransform = "";
    let lastRevealClipPath = "";
    let lastRevealPhotoTransform = "";
    let lastHeadingOpacity = "";
    let lastHeadingTransform = "";
    let lastTabsOpacity = "";
    let lastTabsTransform = "";
    let lastPillOpacity = "";
    let lastPillTransform = "";

    const video = videoRef.current;
    const onSeeked = () => {
      seekInFlight = false;
    };
    video?.addEventListener("seeked", onSeeked);

    const tick = () => {
      rafId = null;
      if (disposed) return;

      const rect = wrapper.getBoundingClientRect();
      const scrollable = rect.height - stage.offsetHeight;
      const progress = scrollable > 0 ? clamp01(-rect.top / scrollable) : 0;

      // ── Video: eased seek target, throttled writes ──────────────────────
      const v = videoRef.current;
      const duration = v && Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 0;
      const scrubProgress = clamp01(progress / SCRUB_PORTION);
      targetTime = duration > 0 ? scrubProgress * Math.max(0, duration - SCRUB_DURATION_PAD) : 0;
      easedTime += (targetTime - easedTime) * SCRUB_EASE;
      if (Math.abs(targetTime - easedTime) < SCRUB_SNAP_EPSILON) easedTime = targetTime;

      if (v) {
        const now = performance.now();
        if (duration > 0 && v.readyState >= 1 && Math.abs(easedTime - lastWrittenTime) >= SCRUB_MIN_STEP) {
          pendingSeekTime = easedTime;
        }
        if (seekInFlight && now - seekStartedAt > SCRUB_SEEK_WATCHDOG_MS) {
          seekInFlight = false;
        }
        if (pendingSeekTime !== null && !seekInFlight && now - lastSeekAt >= SCRUB_SEEK_INTERVAL_MS) {
          const time = pendingSeekTime;
          pendingSeekTime = null;
          try {
            const seekable = v as HTMLVideoElement & { fastSeek?: (time: number) => void };
            if (typeof seekable.fastSeek === "function" && Math.abs(time - v.currentTime) > 0.5) {
              seekable.fastSeek(time);
            } else {
              v.currentTime = time;
            }
          } catch {
            // A seek can reject mid-flight (e.g. source swap) — next tick
            // just re-targets it, nothing to recover here.
          }
          seekInFlight = true;
          seekStartedAt = now;
          lastSeekAt = now;
          lastWrittenTime = time;
        }

        // 0.00-0.60: video scales 1 -> 1.12 (transform only).
        const videoLp = windowProgress(progress, 0, VIDEO_SCALE_DURATION);
        const videoTransform = `scale(${1 + (VIDEO_SCALE_MAX - 1) * videoLp})`;
        if (videoTransform !== lastVideoTransform) {
          v.style.transform = videoTransform;
          lastVideoTransform = videoTransform;
        }
      }

      // ── Text/reveal/tabs/pill: computed off RAW progress, deduped writes ─
      // 0.00-0.40: headline cascade — each word fades + drifts up across its
      // own 0.14-long, 0.06-staggered window, flashing gold just before it's
      // gone (a second, pre-coloured text layer whose own opacity pulses).
      const words = wordRefs.current;
      const goldLayers = goldLayerRefs.current;
      for (let i = 0; i < words.length; i += 1) {
        const el = words[i];
        if (!el) continue;
        const start = i * HEADLINE_STAGGER;
        const lp = windowProgress(progress, start, HEADLINE_WORD_DURATION);
        const opacity = String(1 - lp);
        if (lastWordOpacity[i] !== opacity) {
          el.style.opacity = opacity;
          lastWordOpacity[i] = opacity;
        }
        const transform = `translateY(${-lp * HEADLINE_DRIFT_PX}px)`;
        if (lastWordTransform[i] !== transform) {
          el.style.transform = transform;
          lastWordTransform[i] = transform;
        }
        const goldLayer = goldLayers[i];
        if (goldLayer) {
          const goldOpacity = String(clamp01(1 - Math.abs(lp - HEADLINE_GOLD_PEAK) / HEADLINE_GOLD_WIDTH));
          if (lastGoldOpacity[i] !== goldOpacity) {
            goldLayer.style.opacity = goldOpacity;
            lastGoldOpacity[i] = goldOpacity;
          }
        }
      }
      if (headlineWrapRef.current) {
        const hlp = windowProgress(progress, 0, HEADLINE_SCALE_DURATION);
        const transform = `scale(${1 + (HEADLINE_SCALE_MAX - 1) * hlp})`;
        if (transform !== lastHeadlineTransform) {
          headlineWrapRef.current.style.transform = transform;
          lastHeadlineTransform = transform;
        }
      }

      // The "SRI LANKA" eyebrow fades out the instant scrolling starts —
      // driven directly off raw progress (0-0.06), not the headline words'
      // own fade.
      if (eyebrowRef.current) {
        const elp = windowProgress(progress, 0, EYEBROW_FADE_END);
        const opacity = String(1 - elp);
        if (opacity !== lastEyebrowOpacity) {
          eyebrowRef.current.style.opacity = opacity;
          lastEyebrowOpacity = opacity;
        }
        const transform = `translateY(${-elp * EYEBROW_DRIFT_PX}px)`;
        if (transform !== lastEyebrowTransform) {
          eyebrowRef.current.style.transform = transform;
          lastEyebrowTransform = transform;
        }
      }

      // 0.45-0.90: reveal window. clip-path interpolates in two legs — a
      // closed, centred inset opening to a small centred photo by 0.55 (the
      // "photo window opens" beat), then that small window growing to a
      // borderless fullscreen one by 0.90. windowProgress's own clamping
      // means progress<0.45 renders exactly CLOSED and progress>0.90 renders
      // exactly OPEN, with no extra branching needed for those holds.
      if (revealContainerRef.current) {
        let top: number;
        let right: number;
        let bottom: number;
        let left: number;
        let radius: number;
        if (progress <= REVEAL_SMALL_AT) {
          const lp = windowProgress(progress, REVEAL_START, REVEAL_SMALL_AT - REVEAL_START);
          top = REVEAL_INSET_CLOSED[0] + (REVEAL_INSET_SMALL[0] - REVEAL_INSET_CLOSED[0]) * lp;
          right = REVEAL_INSET_CLOSED[1] + (REVEAL_INSET_SMALL[1] - REVEAL_INSET_CLOSED[1]) * lp;
          bottom = REVEAL_INSET_CLOSED[2] + (REVEAL_INSET_SMALL[2] - REVEAL_INSET_CLOSED[2]) * lp;
          left = REVEAL_INSET_CLOSED[3] + (REVEAL_INSET_SMALL[3] - REVEAL_INSET_CLOSED[3]) * lp;
          radius = REVEAL_RADIUS_SMALL_PX;
        } else {
          const lp = windowProgress(progress, REVEAL_SMALL_AT, REVEAL_END - REVEAL_SMALL_AT);
          top = REVEAL_INSET_SMALL[0] + (REVEAL_INSET_OPEN[0] - REVEAL_INSET_SMALL[0]) * lp;
          right = REVEAL_INSET_SMALL[1] + (REVEAL_INSET_OPEN[1] - REVEAL_INSET_SMALL[1]) * lp;
          bottom = REVEAL_INSET_SMALL[2] + (REVEAL_INSET_OPEN[2] - REVEAL_INSET_SMALL[2]) * lp;
          left = REVEAL_INSET_SMALL[3] + (REVEAL_INSET_OPEN[3] - REVEAL_INSET_SMALL[3]) * lp;
          radius = REVEAL_RADIUS_SMALL_PX + (REVEAL_RADIUS_OPEN_PX - REVEAL_RADIUS_SMALL_PX) * lp;
        }
        const clipPath = `inset(${top}% ${right}% ${bottom}% ${left}% round ${radius}px)`;
        if (clipPath !== lastRevealClipPath) {
          revealContainerRef.current.style.clipPath = clipPath;
          lastRevealClipPath = clipPath;
        }
      }

      // 0.45-0.90: the photo itself scales 1.5 -> 1 inside the clip window.
      if (revealPhotoWrapRef.current) {
        const lp = windowProgress(progress, REVEAL_START, REVEAL_END - REVEAL_START);
        const scale = REVEAL_PHOTO_SCALE_START + (REVEAL_PHOTO_SCALE_END - REVEAL_PHOTO_SCALE_START) * lp;
        const transform = `scale(${scale})`;
        if (transform !== lastRevealPhotoTransform) {
          revealPhotoWrapRef.current.style.transform = transform;
          lastRevealPhotoTransform = transform;
        }
      }

      // 0.78-0.95: reveal content rises in, staggered — heading, then tabs,
      // then the pill (each its own 0.10-long window, translateY+opacity).
      if (revealHeadingRef.current) {
        const lp = windowProgress(progress, HEADING_RISE_WINDOW[0], HEADING_RISE_WINDOW[1] - HEADING_RISE_WINDOW[0]);
        const opacity = String(lp);
        if (opacity !== lastHeadingOpacity) {
          revealHeadingRef.current.style.opacity = opacity;
          lastHeadingOpacity = opacity;
        }
        const transform = `translateY(${(1 - lp) * REVEAL_CONTENT_RISE_PX}px)`;
        if (transform !== lastHeadingTransform) {
          revealHeadingRef.current.style.transform = transform;
          lastHeadingTransform = transform;
        }
      }

      if (tabsRef.current) {
        const lp = windowProgress(progress, TABS_RISE_WINDOW[0], TABS_RISE_WINDOW[1] - TABS_RISE_WINDOW[0]);
        const opacity = String(lp);
        if (opacity !== lastTabsOpacity) {
          tabsRef.current.style.opacity = opacity;
          lastTabsOpacity = opacity;
        }
        const transform = `translateY(${(1 - lp) * REVEAL_CONTENT_RISE_PX}px)`;
        if (transform !== lastTabsTransform) {
          tabsRef.current.style.transform = transform;
          lastTabsTransform = transform;
        }
      }

      let pillOpacityValue = 0;
      if (pillRef.current) {
        const lp = windowProgress(progress, PILL_RISE_WINDOW[0], PILL_RISE_WINDOW[1] - PILL_RISE_WINDOW[0]);
        pillOpacityValue = lp;
        const opacity = String(pillOpacityValue);
        if (opacity !== lastPillOpacity) {
          pillRef.current.style.opacity = opacity;
          lastPillOpacity = opacity;
        }
        const transform = `translateY(${(1 - lp) * REVEAL_CONTENT_RISE_PX}px)`;
        if (transform !== lastPillTransform) {
          pillRef.current.style.transform = transform;
          lastPillTransform = transform;
        }
      }

      // Pointer-events/aria-hidden toggle — ONE check, ONE write, only when
      // the pill's own opacity actually crosses the 0.6 threshold.
      const shouldBeInteractive = pillOpacityValue >= SEARCH_INTERACTIVE_THRESHOLD;
      if (shouldBeInteractive !== searchInteractiveRef.current) {
        searchInteractiveRef.current = shouldBeInteractive;
        for (const el of [tabsRef.current, pillRef.current]) {
          if (!el) continue;
          el.style.pointerEvents = shouldBeInteractive ? "auto" : "none";
          if (shouldBeInteractive) el.removeAttribute("aria-hidden");
          else el.setAttribute("aria-hidden", "true");
        }
      }

      if (inView) {
        rafId = requestAnimationFrame(tick);
      }
    };

    // will-change on the reveal container/photo ONLY while the section is in
    // view — the one thing this scrub engine turn is allowed to add to, per
    // the brief, since nothing else here toggles will-change dynamically.
    const setRevealWillChange = (on: boolean) => {
      if (revealContainerRef.current) revealContainerRef.current.style.willChange = on ? "clip-path" : "auto";
      if (revealPhotoWrapRef.current) revealPhotoWrapRef.current.style.willChange = on ? "transform" : "auto";
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        setRevealWillChange(inView);
        if (inView && rafId === null && !disposed) {
          rafId = requestAnimationFrame(tick);
        }
      },
      { rootMargin: "200px 0px" }
    );
    observer.observe(wrapper);

    return () => {
      disposed = true;
      observer.disconnect();
      setRevealWillChange(false);
      video?.removeEventListener("seeked", onSeeked);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  if (reducedMotion) {
    return (
      <StaticHero
        activeTab={activeTab}
        onTabChange={setActiveTab}
        search={search}
        onSearchChange={updateSearch}
        onSubmit={handleSearch}
        onPosterReady={markPosterReady}
      />
    );
  }

  return (
    <div ref={wrapperRef} className="relative z-[1] w-full h-[600vh] md:h-[700vh]">
      <div
        ref={stageRef}
        id="hero-stage"
        className="sticky top-0 h-[100dvh] w-full overflow-hidden"
        style={{ backgroundColor: "var(--navy-dark)" }}
      >
        {/* Poster — always present, directly behind the video, and the only
            thing visible until the video reaches readyState >= 2 (it then
            fades out, opacity only). If the video never loads (or errors),
            this is what stays on screen; nothing else about the scroll
            choreography depends on the video at all. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={posterRef}
          src={HERO_POSTER_SRC}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover"
          style={{ opacity: 1, transition: "opacity 300ms ease" }}
          onLoad={markPosterReady}
          onError={markPosterReady}
        />

        {!videoFailed && (
          <video
            ref={videoRef}
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover"
            style={{ willChange: "transform" }}
            poster={HERO_POSTER_SRC}
            muted
            playsInline
            preload="auto"
            controls={false}
            onError={() => setVideoFailed(true)}
          />
        )}

        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1]" style={{ background: HERO_FLAT_TINT_BACKGROUND }} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-[1]" style={{ height: HERO_TOP_SCRIM_HEIGHT_PX, background: HERO_TOP_SCRIM_BACKGROUND }} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-[1]" style={{ height: HERO_BOTTOM_SCRIM_HEIGHT_PCT, background: HERO_BOTTOM_SCRIM_BACKGROUND }} />

        {/* Bottom zone — eyebrow + the headline. Leaves the top two-thirds of
            the video clear, per the brief. */}
        <div
          className="absolute inset-x-0 z-10 flex flex-col items-center gap-4 px-5 text-center sm:px-6 md:px-12"
          style={{ bottom: "calc(12dvh + env(safe-area-inset-bottom, 0px))" }}
        >
          {/* Fades out with the first word (see the tick's eyebrow write,
              right after the word loop) — same timing, not a new one. */}
          <div ref={eyebrowRef} className="flex flex-col items-center gap-2 will-change-[transform,opacity]">
            <span
              style={{
                color: "rgba(245, 241, 232, 0.8)",
                fontSize: "12px",
                fontWeight: 700,
                letterSpacing: "0.28em",
                textTransform: "uppercase",
              }}
            >
              Sri Lanka
            </span>
            <span aria-hidden="true" style={{ width: 40, height: 1, backgroundColor: "var(--gold)" }} />
          </div>

          <div
            ref={headlineWrapRef}
            className={cn(playfairDisplay.variable, "mx-auto w-full max-w-[900px] will-change-transform")}
          >
            <h1
              style={{
                fontFamily: "var(--font-playfair), Georgia, 'Times New Roman', serif",
                fontWeight: 400,
                color: "var(--cream)",
                textShadow: HERO_TEXT_SHADOW,
                fontSize: "clamp(40px, 5.4vw, 80px)",
                lineHeight: 1.04,
                letterSpacing: "-0.01em",
                textWrap: "balance",
              }}
            >
              {HEADLINE_WORDS.map((word, i) => {
                const isGoldItalic = i >= HEADLINE_GOLD_ITALIC_START;
                return (
                  <span key={i}>
                    <span
                      ref={(el) => {
                        wordRefs.current[i] = el;
                      }}
                      className="relative inline-block will-change-[transform,opacity]"
                    >
                      <span style={isGoldItalic ? { color: "var(--gold)", fontStyle: "italic" } : undefined}>
                        {word}
                      </span>
                      <span
                        ref={(el) => {
                          goldLayerRefs.current[i] = el;
                        }}
                        aria-hidden="true"
                        className="absolute inset-0 will-change-[opacity]"
                        style={{ color: "var(--gold)", fontStyle: isGoldItalic ? "italic" : "normal", opacity: 0 }}
                      >
                        {word}
                      </span>
                    </span>
                    {i < HEADLINE_WORDS.length - 1 ? " " : ""}
                    {i === HEADLINE_LINE_BREAK_AFTER ? <br /> : null}
                  </span>
                );
              })}
            </h1>
          </div>
        </div>

        {/* Reveal layer — a clip-path window (closed -> small centred photo
            -> fullscreen, progress 0.45-0.90) opening over a photo that
            itself scales 1.5 -> 1 inside it. Its own content (heading, tabs,
            pill — MOVED here from the old standalone centre zone, not
            duplicated) rises in afterwards, staggered, 0.78-0.95. Above the
            video/scrims (same z-10 as the headline above — the two never
            overlap in time, since the headline is fully faded by progress
            0.40), below the site header. will-change is applied to the
            container/photo only while the stage is in view (see the scrub
            engine's IntersectionObserver callback). */}
        <div
          ref={revealContainerRef}
          className="absolute inset-0 z-10 overflow-hidden"
          style={{ backgroundColor: "#0a1628", clipPath: "inset(50% 50% 50% 50% round 26px)" }}
        >
          <div ref={revealPhotoWrapRef} className="absolute inset-0">
            <Image
              src={HERO_REVEAL_SRC}
              alt="Sigiriya rock fortress in Sri Lanka"
              fill
              sizes="100vw"
              quality={85}
              className="object-cover"
              style={{ objectPosition: "center 40%" }}
            />
          </div>

          {/* Flat + top + bottom tint, plus a soft vignette, so the heading/
              tabs/pill stay readable over the (sharper, but still fairly
              hazy on its own) photo — no blue tint, no blur(), no CSS
              filter. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ backgroundColor: REVEAL_FLAT_TINT_BACKGROUND }} />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0"
            style={{ height: REVEAL_TOP_TINT_HEIGHT_PCT, background: REVEAL_TOP_TINT_BACKGROUND }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0"
            style={{ height: REVEAL_BOTTOM_TINT_HEIGHT_PCT, background: REVEAL_BOTTOM_TINT_BACKGROUND }}
          />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: REVEAL_VIGNETTE_BACKGROUND }} />

          <div
            className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-[28px] px-5 text-center sm:px-6 md:px-12"
            style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
          >
            <h2
              ref={revealHeadingRef}
              className={`${playfairDisplay.variable} opacity-0 will-change-[transform,opacity]`}
              style={{
                fontFamily: "var(--font-playfair), Georgia, 'Times New Roman', serif",
                color: "var(--cream)",
                textShadow: REVEAL_HEADING_TEXT_SHADOW,
                fontSize: "clamp(28px, 4.2vw, 56px)",
                fontWeight: 600,
              }}
            >
              Where to <span style={{ color: "var(--gold)" }}>next?</span>
            </h2>

            <div ref={tabsRef} className="w-full max-w-[980px] opacity-0 will-change-[transform,opacity]" style={{ pointerEvents: "none" }} aria-hidden="true">
              <TabsRow activeTab={activeTab} onChange={setActiveTab} />
            </div>
            <div ref={pillRef} className="w-full max-w-[980px] opacity-0 will-change-[transform,opacity]" style={{ pointerEvents: "none" }} aria-hidden="true">
              <SearchPill tab={activeTab} state={search} onChange={updateSearch} onSubmit={handleSearch} />
            </div>
          </div>
        </div>

        {/* Dimming overlay for the TrustStrip's entrance (see TrustStrip.tsx)
            — opacity only, written directly by that section's own scroll
            engine via this id. Stays at 0/invisible for the entire hero scrub
            and only ever moves once the strip itself starts rising, right as
            this stage is about to unpin. */}
        <div
          id="hero-dim-overlay"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20"
          style={{ backgroundColor: "#000", opacity: 0 }}
        />
      </div>
    </div>
  );
}
