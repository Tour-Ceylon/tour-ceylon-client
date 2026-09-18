"use client";

import type { CurrencyCode } from "@/lib/api/types";

export const BOOKING_RECEIPT_STORAGE_KEY = "bookingReceiptDocument";
const KNOWN_CURRENCIES: CurrencyCode[] = ["LKR", "USD", "EUR", "GBP", "AUD", "INR", "CNY"];

export interface BookingReceiptCustomer {
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  nationality: string;
  emergencyContact: string | null;
  numberOfTravelers: number;
}

export interface BookingReceiptItem {
  bookingId: string;
  listingId: string;
  title: string;
  type: string;
  status: string;
  travelDate: string | null;
  travelers: number;
  unitPrice: number;
  totalPrice: number;
  currency: CurrencyCode | string;
}

export interface BookingReceiptPricing {
  subtotal: number;
  taxesAndFees: number | null;
  total: number;
  currency: CurrencyCode | string;
  hasMixedCurrencies: boolean;
}

export interface BookingReceiptSupport {
  email: string;
  phone: string;
}

export interface BookingReceiptTransportDetails {
  pickup: string;
  destination: string;
  vehicleName: string;
  vehicleSlug: string;
  travelDate: string;
  pickupTime: string;
  passengers: number;
  luggage: number;
  distanceKm: number | null;
  durationMinutes: number | null;
  isReturn: boolean;
  returnDate: string | null;
  returnTime: string | null;
}

export interface BookingReceiptDocument {
  reference: string;
  createdAt: string;
  status: string;
  source: "cart" | "transport";
  customer: BookingReceiptCustomer;
  items: BookingReceiptItem[];
  pricing: BookingReceiptPricing;
  specialRequests: string | null;
  support: BookingReceiptSupport;
  nextSteps: string[];
  importantNotes: string[];
  transportDetails?: BookingReceiptTransportDetails;
}

export interface BookingReceiptContactInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationality?: string;
  emergencyContact?: string;
  numberOfTravelers: number;
  specialRequests?: string;
}

export interface BookingReceiptCartItemInput {
  bookingId: string;
  listingId: string;
  title: string;
  type: string;
  status: string;
  travelDate?: string | null;
  travelers: number;
  unitPrice: number;
  currency: CurrencyCode | string;
}

export interface BookingReceiptCartBuildInput {
  reference: string;
  createdAt: string;
  status: string;
  contact: BookingReceiptContactInput;
  items: BookingReceiptCartItemInput[];
  subtotal: number;
  taxesAndFees: number | null;
  total: number;
  currency: CurrencyCode | string;
  hasMixedCurrencies?: boolean;
}

export interface BookingReceiptTransportBuildInput {
  reference: string;
  createdAt: string;
  status: string;
  contact: BookingReceiptContactInput;
  bookingId: string;
  total: number;
  currency: CurrencyCode | string;
  details: BookingReceiptTransportDetails;
}

const DEFAULT_SUPPORT: BookingReceiptSupport = {
  email: "hello@tourceylon.com",
  phone: "+94 76 123 4567",
};

const DEFAULT_NEXT_STEPS = [
  "Our reservations team will review your request and confirm availability.",
  "If needed, we will contact you using the email or phone number on this receipt.",
  "Once availability is confirmed, we will share the next payment or confirmation steps.",
];

const DEFAULT_NOTES = [
  "This PDF is a booking request receipt and not a final travel voucher.",
  "Final confirmation, supplier availability, and any payable balance will be shared separately.",
];

function trimToNull(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
}

function humanizeItemType(value: string): string {
  return value
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase())
    .join(" ");
}

function buildCustomer(contact: BookingReceiptContactInput): BookingReceiptCustomer {
  const firstName = contact.firstName.trim();
  const lastName = contact.lastName.trim();

  return {
    firstName,
    lastName,
    fullName: `${firstName} ${lastName}`.trim(),
    email: contact.email.trim(),
    phone: contact.phone.trim(),
    nationality: trimToNull(contact.nationality) ?? "Not provided",
    emergencyContact: trimToNull(contact.emergencyContact),
    numberOfTravelers: contact.numberOfTravelers,
  };
}

function buildNotes(hasMixedCurrencies: boolean | undefined): string[] {
  if (!hasMixedCurrencies) return DEFAULT_NOTES;

  return [
    ...DEFAULT_NOTES,
    "This itinerary includes more than one currency, so final payable amounts may be confirmed separately.",
  ];
}

export function buildCartBookingReceipt(
  input: BookingReceiptCartBuildInput
): BookingReceiptDocument {
  return {
    reference: input.reference,
    createdAt: input.createdAt,
    status: input.status,
    source: "cart",
    customer: buildCustomer(input.contact),
    items: input.items.map((item) => ({
      ...item,
      type: humanizeItemType(item.type),
      travelDate: item.travelDate ?? null,
      totalPrice: item.unitPrice * item.travelers,
    })),
    pricing: {
      subtotal: input.subtotal,
      taxesAndFees: input.taxesAndFees,
      total: input.total,
      currency: input.currency,
      hasMixedCurrencies: Boolean(input.hasMixedCurrencies),
    },
    specialRequests: trimToNull(input.contact.specialRequests),
    support: DEFAULT_SUPPORT,
    nextSteps: DEFAULT_NEXT_STEPS,
    importantNotes: buildNotes(input.hasMixedCurrencies),
  };
}

export function buildTransportBookingReceipt(
  input: BookingReceiptTransportBuildInput
): BookingReceiptDocument {
  const { details } = input;

  return {
    reference: input.reference,
    createdAt: input.createdAt,
    status: input.status,
    source: "transport",
    customer: buildCustomer(input.contact),
    items: [
      {
        bookingId: input.bookingId,
        listingId: `transfer-${details.vehicleSlug}`,
        title: `Private Transfer: ${details.pickup} to ${details.destination}`,
        type: "Transport",
        status: input.status,
        travelDate: `${details.travelDate}T${details.pickupTime}:00`,
        travelers: details.passengers,
        unitPrice: input.total,
        totalPrice: input.total,
        currency: input.currency,
      },
    ],
    pricing: {
      subtotal: input.total,
      taxesAndFees: null,
      total: input.total,
      currency: input.currency,
      hasMixedCurrencies: false,
    },
    specialRequests: trimToNull(input.contact.specialRequests),
    support: DEFAULT_SUPPORT,
    nextSteps: DEFAULT_NEXT_STEPS,
    importantNotes: DEFAULT_NOTES,
    transportDetails: details,
  };
}

export function saveBookingReceiptToSession(receipt: BookingReceiptDocument) {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(BOOKING_RECEIPT_STORAGE_KEY, JSON.stringify(receipt));
}

export function readBookingReceiptFromSession(): BookingReceiptDocument | null {
  if (typeof window === "undefined") return null;

  const raw = window.sessionStorage.getItem(BOOKING_RECEIPT_STORAGE_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as BookingReceiptDocument;
  } catch (error) {
    console.error("Failed to parse booking receipt from session storage", error);
    return null;
  }
}

export function clearBookingReceiptFromSession() {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(BOOKING_RECEIPT_STORAGE_KEY);
}

export function toCurrencyCode(value: string): CurrencyCode {
  return KNOWN_CURRENCIES.includes(value as CurrencyCode) ? (value as CurrencyCode) : "USD";
}
