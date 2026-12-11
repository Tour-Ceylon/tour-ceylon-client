"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useTrip } from "@/context/TripContext";
import { CheckCircle, Headphones, FileQuestion, Loader2 } from "lucide-react";
import { EmptyState, SuccessState } from "@/components/states";
import { formatCurrency } from "@/lib/mappers/listings";
import { ApiError } from "@/lib/api/client";
import { getInquiryByReference, getTransportBookingByReference } from "@/lib/api/services";
import { cartItemDisplayTotal } from "@/lib/pricing/bookingTotals";
import {
  INQUIRY_STATUS_LABELS,
  INQUIRY_STATUS_STYLES,
  PAYMENT_METHOD_LABELS,
  paymentStatusLabel,
} from "@/lib/inquiryStatus";
import type { BookingInquiryPublicView, InquiryStatus, PaymentMethodValue } from "@/lib/api/types";

interface ConfirmationView {
  reference: string;
  rawStatus?: InquiryStatus;
  statusLabel: string;
  statusStyle: { background: string; color: string };
  items: Array<{ title: string; date?: string; amount: number }>;
  subtotal: number;
  taxes: number;
  total: number;
  currency: string;
  paymentMethod?: PaymentMethodValue | null;
  paymentStatus?: string | null;
}

/** One cart line's amount, from the same formula the cart used (price x nights, or x travelers). */
function lineAmount(line: BookingInquiryPublicView["cartItems"][number]): number {
  const [start, end] = (line.travelDate || "").split(" to ").map((part) => part.trim());
  const isStay = Boolean(line.selectedRooms?.length) || Boolean(line.travelDateEnd);
  return cartItemDisplayTotal({
    price: line.price,
    travelCount: line.travelCount,
    selectedRooms: line.selectedRooms ?? undefined,
    checkInDate: isStay ? start : undefined,
    checkOutDate: isStay ? (line.travelDateEnd || end || "").slice(0, 10) : undefined,
  });
}

function fromInquiry(inquiry: BookingInquiryPublicView): ConfirmationView {
  const status = inquiry.status as InquiryStatus;
  return {
    reference: inquiry.reference,
    rawStatus: status,
    statusLabel: INQUIRY_STATUS_LABELS[status] ?? status,
    statusStyle: INQUIRY_STATUS_STYLES[status] ?? INQUIRY_STATUS_STYLES.pending_contact,
    items: inquiry.cartItems.map((line) => ({
      title: line.title,
      date: (line.travelDate || "").split("T")[0],
      amount: lineAmount(line),
    })),
    // The server's figures, not a recalculation.
    subtotal: inquiry.subtotal,
    taxes: inquiry.taxes,
    total: inquiry.total,
    currency: inquiry.currency,
    paymentMethod: inquiry.paymentMethod,
    paymentStatus: inquiry.payment_status,
  };
}

export function ConfirmationPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { bookingConfirmation } = useTrip();
  const reference = searchParams.get("ref") || bookingConfirmation?.reference || "";

  const [view, setView] = useState<ConfirmationView | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(reference));
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!reference) return;
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setLoadError(null);
      try {
        let next: ConfirmationView;
        try {
          next = fromInquiry(await getInquiryByReference(reference));
        } catch (error) {
          if (!(error instanceof ApiError) || error.status !== 404) throw error;
          // Not a booking request: it may be a transfer.
          const transfer = await getTransportBookingByReference(reference);
          const amount = Number(transfer.total_price);
          next = {
            reference: transfer.booking_reference,
            statusLabel: transfer.booking_status === "cancelled" ? "Cancelled" : "Transfer received",
            statusStyle: INQUIRY_STATUS_STYLES[transfer.booking_status === "cancelled" ? "cancelled" : "pending_contact"],
            items: [{
              title: `${transfer.pickup_location} to ${transfer.destination_location}`,
              date: `${transfer.travel_date} ${transfer.pickup_time?.slice(0, 5) ?? ""}`.trim(),
              amount,
            }],
            subtotal: amount,
            taxes: 0,
            total: amount,
            currency: transfer.currency,
          };
        }
        if (!cancelled) setView(next);
      } catch (error) {
        // Fall back to what this browser remembers from checkout, if anything.
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : "We couldn't load this booking.");
          if (bookingConfirmation && bookingConfirmation.reference === reference) {
            const items = bookingConfirmation.items.map((item) => ({
              title: item.title,
              date: item.travelDate,
              amount: item.totalPriceMinor / 100,
            }));
            const total = items.reduce((sum, item) => sum + item.amount, 0);
            setView({
              reference,
              statusLabel: "Received",
              statusStyle: INQUIRY_STATUS_STYLES.pending_contact,
              items,
              subtotal: total,
              taxes: 0,
              total,
              currency: bookingConfirmation.items[0]?.currency ?? "USD",
            });
          }
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [reference, bookingConfirmation]);

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 flex justify-center text-muted-foreground">
        <Loader2 className="w-6 h-6 animate-spin" aria-label="Loading your booking" />
      </div>
    );
  }

  if (!view) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 md:py-16">
        <EmptyState
          icon={FileQuestion}
          title={reference ? "We couldn't find that booking" : "No booking confirmation found"}
          description={
            reference
              ? loadError || "Check the reference and try again, or contact support."
              : "Complete checkout to create a booking, or look up an existing request."
          }
          actions={
            <div className="flex gap-3">
              <button
                onClick={() => router.push("/requests")}
                className="px-8 py-3 rounded-2xl border border-border font-semibold hover:bg-muted transition-colors"
              >
                Find my request
              </button>
              <button
                onClick={() => router.push("/")}
                className="px-8 py-3 rounded-2xl bg-primary text-primary-foreground font-semibold hover:bg-secondary transition-all"
              >
                Go home
              </button>
            </div>
          }
        />
      </div>
    );
  }

  const isConfirmed = view.rawStatus === "quoted" || view.rawStatus === "converted_to_booking";
  const isCancelled = view.rawStatus === "cancelled";
  const isPaid = (view.paymentStatus || "").toLowerCase() === "succeeded";
  const isHeld = (view.paymentStatus || "").toLowerCase() === "authorized";

  const headingTitle = isCancelled
    ? "Booking cancelled"
    : isConfirmed
      ? "Booking confirmed"
      : isHeld
        ? "Booking request received — card hold placed"
        : "Booking request received";

  const headingDescription = isCancelled
    ? "This booking request has been cancelled."
    : isConfirmed
      ? isPaid
        ? "Your booking is confirmed and your card payment has been completed."
        : "Your booking has been approved and confirmed by our partner."
      : isHeld
        ? "Your card is held (not charged yet) while our partner confirms availability within 48 hours."
        : "Our team will contact you shortly to confirm availability and next steps.";

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 md:py-16">
      <div className="mb-10">
        <SuccessState
          variant="inline"
          icon={CheckCircle}
          title={headingTitle}
          description={headingDescription}
        >
          <div className="inline-block mt-6 px-4 py-2 bg-muted rounded-xl">
            <span className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>
              Reference:{" "}
            </span>
            <span className="font-mono font-bold" style={{ fontSize: "0.8125rem" }}>
              {view.reference}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <span
              className="inline-block px-3 py-1 rounded-full text-xs font-semibold"
              style={view.statusStyle}
            >
              {view.statusLabel}
            </span>
            {view.paymentStatus && (
              <span
                className="inline-block px-3 py-1 rounded-full text-xs font-semibold"
                style={
                  isPaid
                    ? { background: "rgba(16, 185, 129, 0.14)", color: "#047857" }
                    : isHeld
                      ? { background: "rgba(14, 165, 233, 0.14)", color: "#0369a1" }
                      : { background: "rgba(100, 116, 139, 0.12)", color: "#475569" }
                }
              >
                {paymentStatusLabel(view.paymentStatus)}
              </span>
            )}
            {view.paymentMethod && (
              <span className="text-xs text-muted-foreground">
                {PAYMENT_METHOD_LABELS[view.paymentMethod]}
              </span>
            )}
          </div>
        </SuccessState>
      </div>

      <div className="p-6 bg-card border border-border rounded-2xl mb-8">
        <h2 className="mb-4" style={{ fontSize: "1.0625rem", fontWeight: 700 }}>
          Items requested
        </h2>
        <div className="space-y-3">
          {view.items.map((item, index) => (
            <div
              key={index}
              className="flex items-center justify-between py-2 border-b border-border/40 last:border-0"
            >
              <div>
                <p style={{ fontSize: "0.875rem", fontWeight: 600 }}>{item.title}</p>
                {item.date && (
                  <p className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>
                    {item.date}
                  </p>
                )}
              </div>
              <p style={{ fontSize: "0.8125rem", fontWeight: 600 }}>
                {formatCurrency(item.amount, view.currency)}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-4 pt-4 border-t border-border space-y-1 text-sm">
          <div className="flex justify-between text-muted-foreground">
            <span>Subtotal</span>
            <span>{formatCurrency(view.subtotal, view.currency)}</span>
          </div>
          {view.taxes > 0 && (
            <div className="flex justify-between text-muted-foreground">
              <span>Taxes &amp; fees (12%)</span>
              <span>{formatCurrency(view.taxes, view.currency)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold">
            <span>Total</span>
            <span>{formatCurrency(view.total, view.currency)}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <Link
          href={`/requests?ref=${encodeURIComponent(view.reference)}`}
          className="flex-1 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-secondary transition-colors text-center"
        >
          Track or cancel this request
        </Link>
        <button
          onClick={() => router.push("/browse")}
          className="flex-1 py-3 rounded-xl border border-border hover:bg-muted font-semibold transition-colors"
        >
          Explore More Tours
        </button>
        <a
          href={`mailto:support@travelreadytours.com?subject=Inquiry%20Support%20-%20${encodeURIComponent(view.reference)}`}
          className="flex-1 py-3 rounded-xl border border-border hover:bg-muted flex items-center justify-center gap-2 font-semibold text-slate-800 transition-colors"
        >
          <Headphones className="w-4 h-4 text-cyan-700" /> Contact Support
        </a>
      </div>
    </div>
  );
}
