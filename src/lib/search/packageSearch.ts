import { format, isValid, parse } from "date-fns";
import { getClientPackages } from "@/lib/api/services";

/**
 * THE PACKAGE SEARCH CONTRACT.
 *
 * The hero pill writes it, /packages reads it, and both go through this file so
 * the two can never drift apart. The URL is the single source of truth: the
 * Packages page derives its search state from the query string rather than
 * holding the criteria privately, which is what makes a search survive a
 * refresh and makes a link shareable.
 *
 * WHAT ACTUALLY FILTERS, AND WHY NOT MORE.
 *
 * Only `location` filters. The other two criteria are carried and displayed but
 * deliberately NOT applied, because the data cannot support them:
 *
 *   dates     — availability does exist (GET /bookings/availability), but it is
 *               per-listing, so filtering the catalogue would be one request
 *               per package; and every tour currently reports every night as
 *               OPEN with 1 unit, so the filter would exclude nothing anyway.
 *   travelers — tour_detail.group_size_min / group_size_max are null on every
 *               package, so there is nothing to compare a party size against.
 *
 * Note also that the listing search endpoint's own `adults` parameter returns
 * ZERO results for every value on tours, and its date parameters return zero
 * for every range including past ones. So none of these may be forwarded to the
 * server. Location is matched client-side over the one list /packages already
 * fetches (28 packages in a single request), which also keeps chip removal
 * instant instead of a round trip.
 *
 * If availability or group-size data lands later, `matchesLocation` is the
 * pattern to follow: add a predicate here and call it from matchesPackage.
 */

export interface PackageSearchCriteria {
  /** Free text, matched against title / subtitle / route / route cities. */
  location: string;
  /** Inclusive range ends as yyyy-MM-dd, or null. Carried, never filtered. */
  start: string | null;
  end: string | null;
  /** Party size. Carried, never filtered. */
  adults: number | null;
  children: number | null;
}

export const EMPTY_PACKAGE_SEARCH: PackageSearchCriteria = {
  location: "",
  start: null,
  end: null,
  adults: null,
  children: null,
};

/** The wire format for both date params. Locale-neutral and sortable. */
export const SEARCH_DATE_FORMAT = "yyyy-MM-dd";

/** Party-size bounds. Clamped rather than rejected so a hand-edited URL still
 *  lands somewhere sane instead of blanking the field. */
const ADULTS_MIN = 1;
const ADULTS_MAX = 30;
const CHILDREN_MIN = 0;
const CHILDREN_MAX = 30;

/** Only what a URLSearchParams and Next's ReadonlyURLSearchParams share, so
 *  this file needs no import from next/navigation. */
type ReadableParams = { get(name: string): string | null };

function clampCount(
  raw: string | null,
  min: number,
  max: number
): number | null {
  if (raw === null || raw.trim() === "") return null;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return null;
  return Math.min(max, Math.max(min, parsed));
}

/** A date param is kept only if it is a real yyyy-MM-dd date. Anything else is
 *  dropped silently — a malformed URL should degrade to a broader search, not
 *  an error page. */
function readDate(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const parsed = parse(trimmed, SEARCH_DATE_FORMAT, new Date());
  if (!isValid(parsed)) return null;
  return format(parsed, SEARCH_DATE_FORMAT);
}

export function parsePackageSearch(
  params: ReadableParams | null | undefined
): PackageSearchCriteria {
  if (!params) return EMPTY_PACKAGE_SEARCH;

  const start = readDate(params.get("start"));
  const end = readDate(params.get("end"));

  return {
    location: (params.get("location") ?? "").trim(),
    start,
    /* A range that arrives backwards is straightened rather than discarded. */
    end: start && end && end < start ? start : end,
    adults: clampCount(params.get("adults"), ADULTS_MIN, ADULTS_MAX),
    children: clampCount(params.get("children"), CHILDREN_MIN, CHILDREN_MAX),
  };
}

/** Empty values are omitted entirely, so an empty search produces a bare
 *  /packages rather than a URL full of blanks. */
export function toPackageSearchQuery(
  criteria: PackageSearchCriteria
): URLSearchParams {
  const params = new URLSearchParams();
  if (criteria.location.trim()) params.set("location", criteria.location.trim());
  if (criteria.start) params.set("start", criteria.start);
  if (criteria.end) params.set("end", criteria.end);
  if (criteria.adults !== null) params.set("adults", String(criteria.adults));
  if (criteria.children !== null) {
    params.set("children", String(criteria.children));
  }
  return params;
}

/** The packages URL for a set of criteria. An empty search is allowed and
 *  yields "/packages" with no query at all. */
export function packageSearchHref(criteria: PackageSearchCriteria): string {
  const query = toPackageSearchQuery(criteria).toString();
  return query ? `/packages?${query}` : "/packages";
}

export function hasAnyPackageCriteria(
  criteria: PackageSearchCriteria
): boolean {
  return Boolean(
    criteria.location.trim() ||
      criteria.start ||
      criteria.end ||
      criteria.adults !== null ||
      criteria.children !== null
  );
}

/**
 * THE ONE LOCATION PREDICATE, shared by the Packages page's filter and by
 * anything else that needs to ask the question.
 *
 * Partial and case-insensitive by design — "kand" has to find Kandy.
 *
 * `destination` is matched through `route` and `signatureDestinations`, which is
 * where the real place names live: every package's own `destination.name` is
 * currently the same single value, so matching that field directly would return
 * either the whole catalogue or nothing. `route_summary` by contrast is richly
 * populated ("Negombo • Sigiriya • Matale • Kandy • ...") and is what a traveller
 * is actually searching for.
 */
export function matchesLocation(pkg: unknown, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;

  const record = (pkg ?? {}) as Record<string, unknown>;
  const haystacks: string[] = [];

  for (const key of ["title", "name", "subtitle", "route", "categoryName"]) {
    const value = record[key];
    if (typeof value === "string") haystacks.push(value);
  }

  const destinations = record.signatureDestinations;
  if (Array.isArray(destinations)) {
    for (const entry of destinations) {
      if (typeof entry === "string") haystacks.push(entry);
    }
  }

  return haystacks.some((text) => text.toLowerCase().includes(needle));
}

/**
 * Destination suggestions for the location field.
 *
 * NO NEW ENDPOINT: the cities are extracted from the route summaries of the
 * packages the existing listing search already returns. Memoised on the
 * promise, not the result, so simultaneous callers during one page load share a
 * single in-flight request and a failure is not cached forever.
 */
let destinationsPromise: Promise<string[]> | null = null;

export function getPackageDestinations(): Promise<string[]> {
  if (!destinationsPromise) {
    destinationsPromise = getClientPackages()
      .then((packages) => {
        /* Keyed by the lowercased name so "Yala" and "yala" collapse, but the
           first-seen casing is what gets shown. */
        const seen = new Map<string, string>();
        for (const pkg of packages) {
          const cities = (pkg as { signatureDestinations?: unknown })
            .signatureDestinations;
          if (!Array.isArray(cities)) continue;
          for (const city of cities) {
            if (typeof city !== "string") continue;
            /* Route summaries are split on " • " and some end with a trailing
               separator, so blanks have to be dropped here. */
            const name = city.trim();
            if (!name) continue;
            const key = name.toLowerCase();
            if (!seen.has(key)) seen.set(key, name);
          }
        }
        return [...seen.values()].sort((a, b) => a.localeCompare(b));
      })
      .catch(() => {
        /* Suggestions are a convenience; a failure must leave the field a
           perfectly usable plain text input. Clearing the cache lets a later
           mount try again. */
        destinationsPromise = null;
        return [];
      });
  }
  return destinationsPromise;
}

/** Up to `limit` destinations containing the query, best (prefix) matches
 *  first. */
export function suggestDestinations(
  destinations: string[],
  query: string,
  limit = 6
): string[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const prefix: string[] = [];
  const contains: string[] = [];
  for (const name of destinations) {
    const lower = name.toLowerCase();
    if (lower === needle) continue;
    if (lower.startsWith(needle)) prefix.push(name);
    else if (lower.includes(needle)) contains.push(name);
  }
  return [...prefix, ...contains].slice(0, limit);
}

/* ── Labels ─────────────────────────────────────────────────────────────────
   Shared so a chip on /packages and the hero field it came from read the same.
   Day-first and month-by-name throughout: never a US mm/dd/yyyy. */

function formatDay(iso: string): string {
  const parsed = parse(iso, SEARCH_DATE_FORMAT, new Date());
  return isValid(parsed) ? format(parsed, "d MMM") : iso;
}

export function formatDateRangeLabel(
  start: string | null,
  end: string | null
): string | null {
  if (!start && !end) return null;
  if (start && end) {
    return start === end ? formatDay(start) : `${formatDay(start)} – ${formatDay(end)}`;
  }
  const single = start ?? end;
  return single ? `From ${formatDay(single)}` : null;
}

export function formatTravelersLabel(
  adults: number | null,
  children: number | null
): string | null {
  const parts: string[] = [];
  if (adults !== null) {
    parts.push(`${adults} adult${adults === 1 ? "" : "s"}`);
  }
  if (children !== null && children > 0) {
    parts.push(`${children} child${children === 1 ? "" : "ren"}`);
  }
  return parts.length > 0 ? parts.join(", ") : null;
}
