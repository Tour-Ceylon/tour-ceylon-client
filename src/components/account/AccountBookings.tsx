"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronDown,
  Hash,
  MapPin,
  MessageSquare,
  Users,
} from "lucide-react";
import { motion } from "framer-motion";

import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/components/ui/utils";
import { EmptyState, ErrorState } from "@/components/states";
import { AccountCardSkeletonList } from "@/components/account/AccountPageSkeleton";
import { BookingStatusPill } from "@/components/account/BookingStatusPill";
import { ApiError } from "@/lib/api/client";
import { paymentStatusLabel } from "@/lib/inquiryStatus";
import { getMyBookings } from "@/lib/api/services";
import { formatCurrency } from "@/lib/mappers/listings";
import type { BookingItemResponse, BookingResponse } from "@/lib/api/types";
import {
  bucketForBooking,
  formatBookingDate,
  formatBookingTotal,
  sortByMostRecent,
  travellerCount,
  travelWindow,
  type BookingBucket,
} from "@/lib/account/bookingGrouping";

/* ── booking card ───────────────────────────────────────────────────────── */

/**
 * Detail lives in an inline expand rather than a /account/bookings/[id]
 * sub-route: GET /bookings/me already returns the complete record (items and
 * travellers included), so a sub-route would mean a second request for data
 * the page is already holding.
 */
function BookingCard({ booking }: { booking: BookingResponse }) {
  const [open, setOpen] = useState(false);
  const items = booking.booking_items ?? [];
  const tripWindow = travelWindow(booking);
  const travellers = travellerCount(booking);
  const panelId = `booking-detail-${booking.id}`;

  return (
    <div
      className={cn(
        "group bg-card rounded-[var(--radius-card)] border border-border overflow-hidden",
        // Same lift-on-hover the package/stay cards use, at half the
        // distance: this is a dense list, not a showcase grid.
        "transition-[transform,box-shadow,border-color] duration-300 ease-out",
        "hover:-translate-y-[3px] hover:shadow-xl hover:border-[color:var(--gold-deep)]/35",
        "motion-reduce:transform-none motion-reduce:transition-none",
        open && "shadow-xl border-[color:var(--gold-deep)]/35"
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="w-full text-left p-5 sm:p-6 flex items-start gap-4 cursor-pointer"
      >
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5 mb-3">
            <BookingStatusPill status={String(booking.status)} />
            {booking.booking_reference && (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted/70 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground leading-none">
                <Hash className="size-3" />
                {booking.booking_reference}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
            {tripWindow && (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-4 shrink-0" />
                {tripWindow}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4 shrink-0" />
              {items.length} {items.length === 1 ? "item" : "items"}
            </span>
            {travellers > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <Users className="size-4 shrink-0" />
                {travellers} {travellers === 1 ? "traveller" : "travellers"}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground mb-0.5">
              Total
            </p>
            <p className="text-xl font-bold text-primary tabular-nums leading-none">
              {formatBookingTotal(booking)}
            </p>
          </div>
          <ChevronDown
            className={cn(
              "size-5 text-muted-foreground transition-transform duration-300",
              "group-hover:text-primary",
              open && "rotate-180"
            )}
          />
        </div>
      </button>

      {open && (
        <motion.div
          id={panelId}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="border-t border-primary/10 bg-background/60 overflow-hidden"
        >
          <div className="p-5 sm:p-6 space-y-5">
            {items.map((item, index) => (
              <BookingItemRow key={item.id ?? index} item={item} index={index} currency={booking.currency} />
            ))}

            {booking.special_requests && (
              <div className="pt-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1.5">
                  <MessageSquare className="size-3 inline mr-1" />
                  Special requests
                </p>
                <p className="text-sm text-foreground">
                  {booking.special_requests}
                </p>
              </div>
            )}

            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-primary/10">
              <Detail label="Booked on" value={formatBookingDate(booking.booked_at ?? booking.created_at)} />
              <Detail label="Payment" value={String(booking.payment_method ?? "").replace(/_/g, " ")} />
              <Detail label="Payment status" value={paymentStatusLabel(booking.payment_status)} />
              <Detail label="Guest" value={booking.guest_name} />
            </dl>
          </div>
        </motion.div>
      )}
    </div>
  );
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">
        {label}
      </dt>
      <dd className="text-sm text-foreground capitalize">{value}</dd>
    </div>
  );
}

function BookingItemRow({
  item,
  index,
  currency,
}: {
  item: BookingItemResponse;
  index: number;
  currency?: string | null;
}) {
  const date = formatBookingDate(item.travel_date);
  const unitPriceNum =
    typeof item.unit_price === "number"
      ? item.unit_price
      : Number.parseFloat(String(item.unit_price ?? "0"));
  const formattedUnitPrice = Number.isFinite(unitPriceNum)
    ? formatCurrency(unitPriceNum, currency || "LKR")
    : String(item.unit_price ?? "");
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 [&:not(:first-child)]:pt-5 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-primary/10">
      <div className="min-w-0">
        <p className="text-sm font-bold text-primary">
          Item {index + 1}
          {date && (
            <span className="font-normal text-muted-foreground"> · {date}</span>
          )}
        </p>
        <p className="text-xs text-muted-foreground mt-0.5">
          Qty {item.quantity} · {formattedUnitPrice} each
        </p>

        {!!item.travelers?.length && (
          <ul className="mt-2 space-y-0.5">
            {item.travelers.map((t) => (
              <li key={t.id} className="text-xs text-muted-foreground">
                {t.first_name} {t.last_name}
                {t.age ? `, ${t.age}` : ""}
                {t.nationality ? ` · ${t.nationality}` : ""}
              </li>
            ))}
          </ul>
        )}
      </div>

      <Link
        href={`/detail/${item.listing_id}`}
        className="text-[11px] font-bold uppercase tracking-widest text-[color:var(--gold-deep-text)] hover:text-primary underline-offset-4 hover:underline transition-colors shrink-0 no-underline"
      >
        View listing
      </Link>
    </div>
  );
}

/* ── section ────────────────────────────────────────────────────────────── */

const TABS: { value: BookingBucket | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
  { value: "cancelled", label: "Cancelled" },
];

export function AccountBookings() {
  const [bookings, setBookings] = useState<BookingResponse[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<BookingBucket | "all">("all");

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await getMyBookings();
      setBookings(Array.isArray(result) ? result : []);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "We could not load your bookings."
      );
      setBookings(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const base = { all: 0, upcoming: 0, past: 0, cancelled: 0 };
    for (const booking of bookings ?? []) {
      base.all += 1;
      base[bucketForBooking(booking)] += 1;
    }
    return base;
  }, [bookings]);

  const visible = useMemo(() => {
    const all = bookings ?? [];
    const filtered =
      tab === "all" ? all : all.filter((b) => bucketForBooking(b) === tab);
    return sortByMostRecent(filtered);
  }, [bookings, tab]);

  return (
    <section aria-labelledby="account-bookings-heading">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[color:var(--gold-deep-text)] mb-1.5">
            Your trips
          </p>
          <h2
            id="account-bookings-heading"
            className="text-2xl sm:text-3xl font-black tracking-tight text-primary"
          >
            My bookings
          </h2>
          <span className="mt-2 block h-px w-12 bg-[color:var(--gold-deep)]" />
        </div>

        {!isLoading && !error && counts.all > 0 && (
          <Tabs value={tab} onValueChange={(v) => setTab(v as BookingBucket | "all")}>
            <TabsList>
              {TABS.map(({ value, label }) => (
                <TabsTrigger key={value} value={value}>
                  {label}
                  <span className="ml-1.5 text-muted-foreground tabular-nums">
                    {counts[value]}
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        )}
      </div>

      {isLoading && <AccountCardSkeletonList rows={3} />}

      {!isLoading && error && (
        <ErrorState
          title="Could not load bookings"
          description={error}
          actions={
            <Button onClick={() => void load()} variant="outline">
              Try again
            </Button>
          }
        />
      )}

      {!isLoading && !error && counts.all === 0 && (
        <EmptyState
          icon={CalendarDays}
          title="No bookings yet"
          description="Once you book a trip it will appear here with its status and reference."
          actions={
            <Button asChild>
              <Link href="/packages">Browse packages</Link>
            </Button>
          }
        />
      )}

      {!isLoading && !error && counts.all > 0 && (
        <div className="space-y-4">
          {visible.length === 0 ? (
            <p className="rounded-[var(--radius-card)] border border-dashed border-border bg-card/60 py-10 text-center text-[11px] font-bold uppercase tracking-widest text-muted-foreground opacity-70">
              Nothing in this group
            </p>
          ) : (
            visible.map((booking) => (
              <BookingCard key={booking.id} booking={booking} />
            ))
          )}
        </div>
      )}
    </section>
  );
}
