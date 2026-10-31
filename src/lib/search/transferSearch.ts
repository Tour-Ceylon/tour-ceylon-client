import { format, isValid, parse } from "date-fns";

/**
 * THE TRANSFER SEARCH CONTRACT.
 *
 * The homepage's Private Transfers card writes it, the Transport page reads it,
 * and both go through this file so the two can never drift apart. Exactly the
 * arrangement `lib/search/packageSearch` already gives the hero pill and the
 * Packages page.
 *
 * THE PARAM NAMES ARE NOT NEW. `tab`, `pickup`, `destination`, `date`, `time`,
 * `passengers` and `luggage` are the names the Transport page was already
 * reading out of the URL for its initial form state; this file only gives them
 * one owner, one parser and one set of bounds. A link that worked before still
 * works.
 *
 * `tab=Transport` is part of the contract because the transfers UI is not a
 * route of its own: /browse switches to <TransportPage /> on that param.
 *
 * WHAT ACTUALLY SEARCHES, AND WHERE.
 *
 *   pickup / destination / date / time
 *       The route quote. These four are what POST /transport/quote is priced
 *       from, so a complete pair of locations is a real server-side search for
 *       distance and per-vehicle fares -- which is why `isTransferSearchComplete`
 *       exists and why the Transport page runs the quote on arrival rather than
 *       only prefilling the fields.
 *
 *   passengers / luggage
 *       Filtered client-side against each quoted vehicle's own
 *       passenger_capacity / luggage_capacity, on the estimates the page has
 *       already fetched -- the same shape as matchesLocation in packageSearch.
 *       See `vehicleFitsParty`.
 */

export interface TransferSearchCriteria {
  /** Free text, or a label taken from the location autocomplete. */
  pickup: string;
  destination: string;
  /** yyyy-MM-dd, or null. */
  date: string | null;
  /** HH:mm, or null. */
  time: string | null;
  /** Party size. Clamped, never rejected. */
  passengers: number | null;
  luggage: number | null;
}

export const EMPTY_TRANSFER_SEARCH: TransferSearchCriteria = {
  pickup: "",
  destination: "",
  date: null,
  time: null,
  passengers: null,
  luggage: null,
};

/** The wire format for the date param. Locale-neutral and sortable -- never a
 *  US mm/dd/yyyy. Shared with packageSearch's choice for the same reason. */
export const TRANSFER_DATE_FORMAT = "yyyy-MM-dd";

/** The time the Transport page falls back to when none is given. */
export const DEFAULT_TRANSFER_TIME = "12:00";

/** The tab value that makes /browse render the transfers UI. */
export const TRANSFER_TAB = "Transport";

/* Bounds taken from the controls themselves: the Transport page's passenger
   counter runs 1-15 and its bag counter 0-10, so a hand-edited URL is clamped to
   what the UI can actually represent rather than silently disagreeing with it. */
const PASSENGERS_MIN = 1;
const PASSENGERS_MAX = 15;
const LUGGAGE_MIN = 0;
const LUGGAGE_MAX = 10;

/** Only what a URLSearchParams and Next's ReadonlyURLSearchParams share, so this
 *  file needs no import from next/navigation. */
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

/** Kept only if it is a real yyyy-MM-dd date. Anything else is dropped
 *  silently -- a malformed URL should degrade to a broader search, not an error
 *  page. */
function readDate(raw: string | null): string | null {
  if (!raw) return null;
  const parsed = parse(raw.trim(), TRANSFER_DATE_FORMAT, new Date());
  return isValid(parsed) ? format(parsed, TRANSFER_DATE_FORMAT) : null;
}

/** HH:mm on a 24-hour clock, which is what <input type="time"> emits. A value
 *  with seconds ("09:30:00") is accepted and truncated, since that is what some
 *  back ends hand back. */
function readTime(raw: string | null): string | null {
  if (!raw) return null;
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(raw.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function parseTransferSearch(
  params: ReadableParams | null | undefined
): TransferSearchCriteria {
  if (!params) return EMPTY_TRANSFER_SEARCH;

  return {
    pickup: (params.get("pickup") ?? "").trim(),
    destination: (params.get("destination") ?? "").trim(),
    date: readDate(params.get("date")),
    time: readTime(params.get("time")),
    passengers: clampCount(
      params.get("passengers"),
      PASSENGERS_MIN,
      PASSENGERS_MAX
    ),
    luggage: clampCount(params.get("luggage"), LUGGAGE_MIN, LUGGAGE_MAX),
  };
}

/** Empty values are omitted entirely, so a bare search does not produce a URL
 *  full of blanks. `tab` is always written: without it /browse shows Stays. */
export function toTransferSearchQuery(
  criteria: TransferSearchCriteria
): URLSearchParams {
  const params = new URLSearchParams();
  params.set("tab", TRANSFER_TAB);
  if (criteria.pickup.trim()) params.set("pickup", criteria.pickup.trim());
  if (criteria.destination.trim()) {
    params.set("destination", criteria.destination.trim());
  }
  if (criteria.date) params.set("date", criteria.date);
  if (criteria.time) params.set("time", criteria.time);
  if (criteria.passengers !== null) {
    params.set("passengers", String(criteria.passengers));
  }
  if (criteria.luggage !== null) {
    params.set("luggage", String(criteria.luggage));
  }
  return params;
}

/** The transfers URL for a set of criteria. An empty search is allowed and
 *  yields the bare transfers tab. */
export function transferSearchHref(criteria: TransferSearchCriteria): string {
  return `/browse?${toTransferSearchQuery(criteria).toString()}`;
}

export function hasAnyTransferCriteria(
  criteria: TransferSearchCriteria
): boolean {
  return Boolean(
    criteria.pickup.trim() ||
      criteria.destination.trim() ||
      criteria.date ||
      criteria.time ||
      criteria.passengers !== null ||
      criteria.luggage !== null
  );
}

/**
 * Whether there is enough here to price a route. Both ends are required because
 * a quote is a distance between two points -- a pickup alone has no fare.
 */
export function isTransferSearchComplete(
  criteria: TransferSearchCriteria
): boolean {
  return Boolean(criteria.pickup.trim() && criteria.destination.trim());
}

/**
 * The party-size predicate, client-side over the estimates already fetched.
 *
 * Absent criteria pass: a URL that carried no party size should not hide
 * vehicles. Shared so the Transport page's "too small" marker and any other
 * caller ask the question exactly once.
 */
export function vehicleFitsParty(
  vehicle: { passenger_capacity: number; luggage_capacity: number },
  passengers: number | null,
  luggage: number | null
): boolean {
  if (passengers !== null && passengers > vehicle.passenger_capacity) {
    return false;
  }
  if (luggage !== null && luggage > vehicle.luggage_capacity) return false;
  return true;
}
