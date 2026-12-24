import type {
  BookingInquiryPublicView,
  InquiryStatus,
  MyBookingInquiry,
  MyTransportBooking,
  PaymentMethodValue,
} from "@/lib/api/types";
import {
  INQUIRY_STATUS_STYLES,
  PAYMENT_METHOD_LABELS,
  canCancelTransfer,
  canCustomerCancel,
  resolveGuestBookingBadge,
} from "@/lib/inquiryStatus";

/** One row of "My requests": a booking request or a transfer, in the same shape. */
export interface RequestRow {
  kind: "inquiry" | "transfer";
  reference: string;
  title: string;
  date?: string;
  total: number;
  currency: string;
  statusLabel: string;
  statusNote?: string;
  statusStyle: { background: string; color: string };
  paymentLabel?: string;
  cancellable: boolean;
  cancelled: boolean;
  createdAt?: string;
  email?: string;
}

type InquiryLike = Pick<
  MyBookingInquiry,
  "reference" | "status" | "cartItems" | "total" | "currency" | "paymentMethod" | "payment_status"
> & { created_at?: string; email?: string };

export function inquiryRow(inquiry: InquiryLike | BookingInquiryPublicView): RequestRow {
  const status = inquiry.status as InquiryStatus;
  const first = inquiry.cartItems[0];
  const extra = inquiry.cartItems.length - 1;
  const rawDate = (first?.travelDate || "").trim();
  const rangeParts = rawDate.includes(" to ") ? rawDate.split(" to ").map((p) => p.trim()) : null;
  const startDate = (rangeParts ? rangeParts[0] : rawDate).split("T")[0] || undefined;
  const endDate =
    ((first?.travelDateEnd || (rangeParts ? rangeParts[1] : startDate) || "") as string).split("T")[0] ||
    startDate;
  const badge = resolveGuestBookingBadge(status, inquiry.paymentMethod, inquiry.payment_status, endDate);
  const isCompleted = badge.label === "Completed";
  return {
    kind: "inquiry",
    reference: inquiry.reference,
    title: first ? `${first.title}${extra > 0 ? ` + ${extra} more` : ""}` : "Booking",
    date: startDate,
    total: Number(inquiry.total),
    currency: inquiry.currency,
    statusLabel: badge.label,
    statusNote: badge.note,
    statusStyle: badge.style,
    paymentLabel: inquiry.paymentMethod ? PAYMENT_METHOD_LABELS[inquiry.paymentMethod as PaymentMethodValue] : undefined,
    cancellable: !isCompleted && canCustomerCancel(status),
    cancelled: status === "cancelled",
    createdAt: inquiry.created_at,
    email: "email" in inquiry && typeof inquiry.email === "string" ? inquiry.email : undefined,
  };
}

const TRANSFER_LABELS: Record<string, string> = {
  pending: "Pending Confirmation",
  confirmed: "Confirmed",
  in_progress: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function transferRow(transfer: MyTransportBooking): RequestRow {
  const status = (transfer.booking_status || "pending").toLowerCase();
  const styleKey: InquiryStatus =
    status === "cancelled" ? "cancelled" : status === "pending" ? "pending_contact" : "converted_to_booking";
  return {
    kind: "transfer",
    reference: transfer.booking_reference,
    title: `Transfer: ${transfer.pickup_location} to ${transfer.destination_location}`,
    date: `${transfer.travel_date} ${(transfer.pickup_time || "").slice(0, 5)}`.trim(),
    total: Number(transfer.total_price),
    currency: transfer.currency,
    statusLabel: TRANSFER_LABELS[status] ?? status,
    statusStyle: INQUIRY_STATUS_STYLES[styleKey],
    cancellable: canCancelTransfer(status, transfer.assignment_status),
    cancelled: status === "cancelled",
    email: transfer.customer_email,
  };
}
