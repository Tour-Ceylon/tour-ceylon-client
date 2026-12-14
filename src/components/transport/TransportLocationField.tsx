"use client";

import * as React from "react";
import { Loader2, MapPin } from "lucide-react";
import { searchTransportLocations } from "@/lib/api/services";
import type { TransportLocationSuggestion } from "@/lib/api/types";

/**
 * THE ONE PICKUP/DESTINATION FIELD.
 *
 * WHY THIS FILE EXISTS. There used to be two location autocompletes and neither
 * could be used by the other: the transfers one lived inside TransportPage as a
 * local `LocationField` and knew how to fetch suggestions but had no keyboard
 * model at all (Escape and nothing else), while the packages hero's
 * `HeroLocationField` had the full ARIA combobox keyboard model but suggests
 * package route cities, which are not places a car can be sent to. The homepage
 * Private Transfers card needed both halves, so both halves now live here and
 * both transfer surfaces import them:
 *
 *   - the suggestion SOURCE  -- useTransportLocationSuggestions
 *   - the LIST + KEYBOARD    -- TransportLocationField
 *
 * The visual skin is entirely props (`inputClassName` and friends), because the
 * two callers sit on different backgrounds -- the Transport page's `bg-card`
 * form and the homepage card's `bg-input` fields -- and neither should have to
 * compromise. The defaults are the Transport page's, so that page reads exactly
 * as it did before the extraction.
 */

/**
 * The fallback suggestions, shown when the API returns nothing (or has not been
 * asked yet, i.e. fewer than MIN_QUERY characters typed). These are the places
 * a transfer is actually booked to and from, which is why they are a curated
 * list rather than anything derived from listing data.
 */
export const POPULAR_TRANSPORT_LOCATIONS = [
  "Colombo Bandaranaike Airport (CMB)",
  "Colombo Fort / City Centre",
  "Kandy City",
  "Galle Fort / Beach",
  "Ella Town",
  "Negombo Beach / City",
  "Bentota Beach Resort",
  "Hikkaduwa Beach",
  "Mirissa Beach",
  "Weligama Bay",
  "Sigiriya Rock / Dambulla",
  "Nuwara Eliya Town",
  "Yala National Park",
];

/** Below this the API is not called: one or two letters match most of Sri Lanka
 *  and the request is wasted. The curated list still filters, so the dropdown is
 *  never empty while the first letters are being typed. */
const MIN_QUERY = 2;

/** Debounce on the keystroke, not the request -- a fetch per character would
 *  queue four responses for "Kand" and let them land out of order. */
const SEARCH_DEBOUNCE_MS = 300;

/** A curated name dressed as an API suggestion, so the list renders one shape.
 *  A lat/lng of 0 is the signal that this entry carries NO coordinates and the
 *  quote must be priced from the label alone -- see coordinatesOf. */
export function savedLocationSuggestion(
  label: string
): TransportLocationSuggestion {
  return {
    label,
    lat: 0,
    lng: 0,
    place_id: null,
    city: null,
    district: null,
    country: "Sri Lanka",
  };
}

/**
 * The coordinates to price a route with, or null.
 *
 * Null in two cases that look different but mean the same thing: the user typed
 * over their pick (so the label no longer describes the selection), or the pick
 * came from the curated list and has no real lat/lng. Either way the server has
 * to resolve the label itself.
 */
export function coordinatesOf(
  selection: TransportLocationSuggestion | null,
  currentValue: string
): TransportLocationSuggestion | null {
  if (!selection) return null;
  if (selection.label !== currentValue) return null;
  if (selection.lat === 0 && selection.lng === 0) return null;
  return selection;
}

/**
 * The suggestion source, shared by both callers.
 *
 * `picked` is passed in so that choosing an option does not immediately fire a
 * search for the text that option just wrote into the field -- without it every
 * selection costs one pointless round trip and briefly reopens the list.
 *
 * `exclude` is the other field's current value: offering "Kandy City" as a
 * destination when it is already the pickup is never useful.
 */
export function useTransportLocationSuggestions({
  value,
  picked,
  exclude,
}: {
  value: string;
  picked: TransportLocationSuggestion | null;
  exclude?: string;
}) {
  const [remote, setRemote] = React.useState<TransportLocationSuggestion[]>([]);
  const [isSearching, setIsSearching] = React.useState(false);

  React.useEffect(() => {
    const query = value.trim();
    if (picked?.label === value || query.length < MIN_QUERY) {
      setRemote([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    const timeoutId = window.setTimeout(async () => {
      try {
        const results = await searchTransportLocations(query);
        if (!cancelled) setRemote(results);
      } catch {
        /* Suggestions are a convenience. A failed lookup must leave a perfectly
           usable plain text input, not an error. */
        if (!cancelled) setRemote([]);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [value, picked]);

  const curated = React.useMemo(() => {
    const needle = value.trim().toLowerCase();
    return POPULAR_TRANSPORT_LOCATIONS.filter(
      (loc) => loc.toLowerCase().includes(needle) && loc !== exclude
    ).map(savedLocationSuggestion);
  }, [value, exclude]);

  /* The API wins whenever it has anything to say; the curated list is the floor. */
  const options = remote.length > 0 ? remote : curated;

  return { options, isSearching };
}

/** The Transport page's own skin, and therefore the default. */
const DEFAULT_INPUT_CLASS =
  "h-12 w-full rounded-[var(--radius-control)] border border-input bg-card px-4 text-sm font-medium text-foreground placeholder:text-muted-foreground/70 transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40";
const DEFAULT_LABEL_CLASS =
  "flex items-center gap-1.5 text-sm font-semibold text-foreground";
const DEFAULT_LIST_CLASS =
  "absolute left-0 right-0 top-full z-30 mt-2 max-h-60 overflow-y-auto rounded-2xl border border-border bg-popover p-1.5 shadow-xl";

/** How long the list survives a blur, so a click on an option lands before the
 *  list unmounts from under the pointer. */
const BLUR_GRACE_MS = 120;

export function TransportLocationField({
  id,
  label,
  placeholder,
  value,
  options,
  isSearching,
  onType,
  onPick,
  onSubmit,
  className,
  labelClassName = DEFAULT_LABEL_CLASS,
  inputClassName = DEFAULT_INPUT_CLASS,
  listClassName = DEFAULT_LIST_CLASS,
  iconClassName = "h-4 w-4 text-primary",
  required = false,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  options: TransportLocationSuggestion[];
  isSearching: boolean;
  /** Free typing: the caller clears its stored selection here. */
  onType: (value: string) => void;
  /** An option was taken, by click or by Enter. */
  onPick: (location: TransportLocationSuggestion) => void;
  /**
   * Enter with NOTHING highlighted. Optional: when omitted, Enter is left alone
   * and the surrounding form submits it, which is what both callers want.
   */
  onSubmit?: () => void;
  className?: string;
  labelClassName?: string;
  inputClassName?: string;
  listClassName?: string;
  iconClassName?: string;
  required?: boolean;
}) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const blurTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (blurTimer.current) clearTimeout(blurTimer.current);
    };
  }, []);

  const listId = `${id}-options`;
  const showList = isOpen && (options.length > 0 || isSearching);
  /* The highlight can outlive the list it pointed into -- the options change on
     every keystroke. Clamping here rather than resetting on every change keeps
     the arrow keys usable while results stream in. */
  const activeOption =
    activeIndex >= 0 && activeIndex < options.length
      ? options[activeIndex]
      : null;

  const take = (loc: TransportLocationSuggestion) => {
    onPick(loc);
    setIsOpen(false);
    setActiveIndex(-1);
  };

  /** ArrowDown/ArrowUp wrap, Enter takes the highlight, Escape closes without
   *  touching the text. Identical to the packages hero's model, which is the one
   *  users of this app have already met. */
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (event.key === "ArrowDown" && showList && options.length > 0) {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % options.length);
      return;
    }
    if (event.key === "ArrowUp" && showList && options.length > 0) {
      event.preventDefault();
      setActiveIndex((current) =>
        current <= 0 ? options.length - 1 : current - 1
      );
      return;
    }
    if (event.key === "Enter") {
      if (showList && activeOption) {
        /* Only HERE is Enter swallowed: taking a suggestion must not also submit
           the search in the same keypress. */
        event.preventDefault();
        take(activeOption);
        return;
      }
      setIsOpen(false);
      setActiveIndex(-1);
      if (onSubmit) {
        event.preventDefault();
        onSubmit();
      }
      /* Otherwise Enter falls through to the form, which submits. */
    }
  };

  return (
    <div className={className ?? "relative space-y-1.5"}>
      <label htmlFor={id} className={labelClassName}>
        <MapPin className={iconClassName} aria-hidden /> {label}
      </label>
      <input
        id={id}
        name={id}
        type="text"
        required={required}
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          showList && activeOption ? `${id}-option-${activeIndex}` : undefined
        }
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onType(e.target.value);
          setIsOpen(true);
          setActiveIndex(-1);
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={() => {
          blurTimer.current = setTimeout(() => {
            setIsOpen(false);
            setActiveIndex(-1);
          }, BLUR_GRACE_MS);
        }}
        onKeyDown={handleKeyDown}
        className={inputClassName}
      />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className={listClassName}
        >
          {isSearching && (
            <li
              className="flex items-center gap-2 p-3 text-sm text-muted-foreground"
              role="presentation"
            >
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Searching
              Sri Lanka locations...
            </li>
          )}
          {options.map((loc, index) => (
            <li
              key={`${loc.label}-${loc.place_id || "saved"}`}
              id={`${id}-option-${index}`}
              role="option"
              aria-selected={index === activeIndex}
            >
              <button
                type="button"
                tabIndex={-1}
                /* The input must keep focus through the click, or the blur timer
                   races the selection. */
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => take(loc)}
                onMouseEnter={() => setActiveIndex(index)}
                className={`block w-full rounded-xl p-3 text-left text-sm transition-colors ${
                  index === activeIndex ? "bg-muted" : "bg-transparent"
                }`}
              >
                <span className="block font-semibold leading-snug text-foreground">
                  {loc.label}
                </span>
                {loc.city || loc.district ? (
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {[loc.city, loc.district].filter(Boolean).join(", ")}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
