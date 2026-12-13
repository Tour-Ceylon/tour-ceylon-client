import type { InquiryStatus, PaymentMethodValue } from "@/lib/api/types";

/** Fallback customer labels for raw inquiry status. */
export const INQUIRY_STATUS_LABELS: Record<InquiryStatus, string> = {
  pending_contact: "Pending Confirmation",
  contacted: "Pending Confirmation",
  quoted: "Ready to Pay",
  converted_to_booking: "Confirmed",
  cancelled: "Cancelled",
};

export const INQUIRY_STATUS_STYLES: Record<InquiryStatus, { background: string; color: string }> = {
  pending_contact: { background: "rgba(234, 179, 8, 0.14)", color: "#a16207" },
  contacted: { background: "rgba(234, 179, 8, 0.14)", color: "#a16207" },
  quoted: { background: "rgba(59, 130, 246, 0.14)", color: "#1d4ed8" },
  converted_to_booking: { background: "rgba(16, 185, 129, 0.18)", color: "#047857" },
  cancelled: { background: "rgba(239, 68, 68, 0.12)", color: "#b91c1c" },
};

const COMPLETED_STYLE = { background: "rgba(100, 116, 139, 0.15)", color: "#475569" };

export type GuestBookingStatus =
  | "Confirmed"
  | "Pending Confirmation"
  | "Ready to Pay"
  | "Completed"
  | "Cancelled";

function isPastDate(isoDate?: string | null): boolean {
  if (!isoDate) return false;
  const clean = isoDate.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return false;
  const today = new Date().toISOString().slice(0, 10);
  return clean < today;
}

/**
 * Standard 5 OTA client-facing booking statuses (Booking.com / Agoda / GYG):
 * Confirmed · Pending Confirmation · Ready to Pay · Completed · Cancelled
 */
export function resolveGuestBookingBadge(
  status: InquiryStatus,
  paymentMethod?: PaymentMethodValue | string | null,
  paymentStatus?: string | null,
  endDate?: string | null
): { label: GuestBookingStatus; style: { background: string; color: string }; note?: string } {
  const pm = String(paymentMethod ?? "").toLowerCase();
  const pay = String(paymentStatus ?? "").toLowerCase();

  if (status === "cancelled") {
    const note =
      pay === "refunded"
        ? "Refunded"
        : pay === "partially_refunded"
          ? "Partially refunded"
          : pay === "voided"
            ? "Hold released"
            : undefined;
    return { label: "Cancelled", style: INQUIRY_STATUS_STYLES.cancelled, note };
  }

  const isConfirmedBooking =
    status === "converted_to_booking" ||
    pay === "succeeded" ||
    (status === "quoted" && pm !== "online");

  if (isConfirmedBooking) {
    if (isPastDate(endDate)) {
      return { label: "Completed", style: COMPLETED_STYLE };
    }
    return { label: "Confirmed", style: INQUIRY_STATUS_STYLES.converted_to_booking };
  }

  if (status === "quoted" && pm === "online" && pay !== "authorized") {
    return { label: "Ready to Pay", style: INQUIRY_STATUS_STYLES.quoted };
  }

  return {
    label: "Pending Confirmation",
    style: INQUIRY_STATUS_STYLES.pending_contact,
    note: pay === "authorized" ? "Card hold placed" : undefined,
  };
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethodValue, string> = {
  pay_at_property: "Pay at the property",
  bank_transfer: "Bank transfer",
  online: "Online payment",
};

/** A guest can cancel pending or confirmed bookings (triggers free hold-void or 24h/50% refund policy). */
export function canCustomerCancel(status: InquiryStatus): boolean {
  return (
    status === "pending_contact" ||
    status === "contacted" ||
    status === "quoted" ||
    status === "converted_to_booking"
  );
}

/** A transfer can be cancelled until it is under way. */
export function canCancelTransfer(bookingStatus: string, assignmentStatus?: string): boolean {
  if (!["pending", "confirmed"].includes((bookingStatus || "").toLowerCase())) return false;
  return !["en_route", "arrived", "in_progress", "completed"].includes((assignmentStatus || "").toLowerCase());
}

/** What a traveller sees for each payment state (DATA-3: covers every server value). */
export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: "Awaiting payment",
  authorized: "Card hold placed",
  succeeded: "Paid",
  voided: "Hold released",
  failed: "Payment failed",
  cancelled: "Payment cancelled",
  refunded: "Refunded",
  partially_refunded: "Partially refunded",
  not_required: "Pay at property",
};

export function paymentStatusLabel(status: string | null | undefined): string {
  const key = (status ?? "").toLowerCase();
  if (!key) return "—";
  return PAYMENT_STATUS_LABELS[key] ?? key.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
