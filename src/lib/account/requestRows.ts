import type {
  BookingInquiryPublicView,
  InquiryStatus,
  MyBookingInquiry,
  MyTransportBooking,
  PaymentMethodValue,
} from "@/lib/api/types";
import {
  INQUIRY_STATUS_LABELS,
  INQUIRY_STATUS_STYLES,
  PAYMENT_METHOD_LABELS,
  canCancelTransfer,
  canCustomerCancel,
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
  statusStyle: { background: string; color: string };
  paymentLabel?: string;
  cancellable: boolean;
  cancelled: boolean;
  createdAt?: string;
}

type InquiryLike = Pick<
  MyBookingInquiry,
  "reference" | "status" | "cartItems" | "total" | "currency" | "paymentMethod"
> & { created_at?: string };

export function inquiryRow(inquiry: InquiryLike | BookingInquiryPublicView): RequestRow {
  const status = inquiry.status as InquiryStatus;
  const first = inquiry.cartItems[0];
  const extra = inquiry.cartItems.length - 1;
  return {
    kind: "inquiry",
    reference: inquiry.reference,
    title: first ? `${first.title}${extra > 0 ? ` + ${extra} more` : ""}` : "Booking request",
    date: (first?.travelDate || "").split(" to ")[0].split("T")[0] || undefined,
    total: Number(inquiry.total),
    currency: inquiry.currency,
    statusLabel: INQUIRY_STATUS_LABELS[status] ?? status,
    statusStyle: INQUIRY_STATUS_STYLES[status] ?? INQUIRY_STATUS_STYLES.pending_contact,
    paymentLabel: inquiry.paymentMethod ? PAYMENT_METHOD_LABELS[inquiry.paymentMethod as PaymentMethodValue] : undefined,
    cancellable: canCustomerCancel(status),
    cancelled: status === "cancelled",
    createdAt: inquiry.created_at,
  };
}

const TRANSFER_LABELS: Record<string, string> = {
  pending: "Received",
  confirmed: "Confirmed",
  in_progress: "Under way",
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
  };
}
