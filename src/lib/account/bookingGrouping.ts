import type { BookingResponse } from "@/lib/api/types";

/**
 * Pure grouping + formatting helpers for the account page's booking list.
 *
 * Kept free of React and of any module import beyond a type so the grouping
 * rules can be exercised directly, without rendering a component.
 *
 * Buckets are derived from status first and travel date second:
 *
 *   cancelled — status cancelled | expired | refunded. Terminated bookings,
 *               regardless of date: a cancelled trip whose dates are still in
 *               the future is not "Upcoming", it is cancelled.
 *   past      — status completed, or every travel date has already passed.
 *   upcoming  — everything else (pending / confirmed still ahead of today).
 *
 * The date compared is the LATEST travel_date across booking_items, so a
 * multi-leg booking stays Upcoming until its final leg is behind us. A booking
 * with no items, or with no parseable date, falls through to Upcoming rather
 * than being hidden — better to show a traveller something odd than to lose it.
 */
export type BookingBucket = "upcoming" | "past" | "cancelled";

const TERMINATED = new Set(["cancelled", "expired", "refunded"]);

export function startOfToday(now: Date = new Date()): Date {
  const start = new Date(now.getTime());
  start.setHours(0, 0, 0, 0);
  return start;
}

export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function latestTravelDate(booking: BookingResponse): Date | null {
  const times = (booking.booking_items ?? [])
    .map((item) => parseDate(item.travel_date))
    .filter((d): d is Date => d !== null)
    .map((d) => d.getTime());
  return times.length ? new Date(Math.max(...times)) : null;
}

export function bucketForBooking(
  booking: BookingResponse,
  now: Date = new Date()
): BookingBucket {
  const status = (booking.status ?? "").toLowerCase();
  if (TERMINATED.has(status)) return "cancelled";
  if (status === "completed") return "past";

  const last = latestTravelDate(booking);
  if (last && last < startOfToday(now)) return "past";
  return "upcoming";
}

export function formatBookingDate(
  value: string | null | undefined
): string | null {
  const parsed = parseDate(value);
  if (!parsed) return null;
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * `total_amount` arrives as a JSON string because the column is a SQL Decimal.
 * Render with the booking's own currency code rather than assuming USD, and
 * fall back to "CODE 123.00" for anything Intl does not recognise.
 */
export function formatBookingTotal(booking: BookingResponse): string {
  const amount =
    typeof booking.total_amount === "number"
      ? booking.total_amount
      : Number.parseFloat(booking.total_amount ?? "0");
  const safe = Number.isFinite(amount) ? amount : 0;
  const currency = String(booking.currency || "USD");
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
    }).format(safe);
  } catch {
    return `${currency} ${safe.toFixed(2)}`;
  }
}

/** First–last travel date across all items, collapsed when they're the same. */
export function travelWindow(booking: BookingResponse): string | null {
  const dates = (booking.booking_items ?? [])
    .map((item) => parseDate(item.travel_date))
    .filter((d): d is Date => d !== null)
    .sort((a, b) => a.getTime() - b.getTime());

  if (!dates.length) return null;
  const first = formatBookingDate(dates[0].toISOString());
  if (dates.length === 1) return first;
  const last = formatBookingDate(dates[dates.length - 1].toISOString());
  return first === last ? first : `${first} – ${last}`;
}

export function travellerCount(booking: BookingResponse): number {
  return (booking.booking_items ?? []).reduce(
    (sum, item) => sum + (item.travelers?.length ?? 0),
    0
  );
}

/** Most recent first, by the booking's own timestamp. */
export function sortByMostRecent(
  bookings: BookingResponse[]
): BookingResponse[] {
  return [...bookings].sort((a, b) => {
    const at = parseDate(a.booked_at ?? a.created_at)?.getTime() ?? 0;
    const bt = parseDate(b.booked_at ?? b.created_at)?.getTime() ?? 0;
    return bt - at;
  });
}
