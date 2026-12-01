import type { InquiryStatus, PaymentMethodValue } from "@/lib/api/types";

/** What the customer sees for each inquiry status. */
export const INQUIRY_STATUS_LABELS: Record<InquiryStatus, string> = {
  pending_contact: "Received",
  contacted: "Our team has been in touch",
  quoted: "Approved",
  converted_to_booking: "Confirmed booking",
  cancelled: "Cancelled",
};

export const INQUIRY_STATUS_STYLES: Record<InquiryStatus, { background: string; color: string }> = {
  pending_contact: { background: "rgba(234, 179, 8, 0.12)", color: "#a16207" },
  contacted: { background: "rgba(59, 130, 246, 0.12)", color: "#1d4ed8" },
  quoted: { background: "rgba(16, 185, 129, 0.12)", color: "#047857" },
  converted_to_booking: { background: "rgba(16, 185, 129, 0.18)", color: "#047857" },
  cancelled: { background: "rgba(239, 68, 68, 0.12)", color: "#b91c1c" },
};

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
