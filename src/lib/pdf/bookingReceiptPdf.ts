"use client";

import React from "react";
import { format } from "date-fns";

import { toCurrencyCode, type BookingReceiptDocument } from "@/lib/bookingReceipt";
import { formatCurrency } from "@/lib/mappers/listings";

const TRT_LOGO_URL =
  "https://res.cloudinary.com/dzpcned7u/image/upload/v1778790446/a1b65fc2-bf24-42b4-a5df-6af1cb9c7038_cyvk3h.png";

type PdfRendererModule = any;

let rendererPromise: Promise<PdfRendererModule> | null = null;

function loadPdfRenderer(): Promise<PdfRendererModule> {
  if (!rendererPromise) {
    const importModule = new Function(
      "specifier",
      'return import(/* webpackIgnore: true */ specifier);'
    ) as (specifier: string) => Promise<PdfRendererModule>;

    rendererPromise = importModule("https://esm.sh/@react-pdf/renderer@4.3.1?bundle");
  }

  return rendererPromise;
}

function formatDateTime(value: string | null | undefined, includeTime = true): string {
  if (!value) return "To be confirmed";

  try {
    return format(new Date(value), includeTime ? "PPP p" : "PPP");
  } catch {
    return value;
  }
}

function formatReceiptCurrency(value: number, currency: string): string {
  return formatCurrency(value, toCurrencyCode(currency));
}

function formatStatusLabel(status: string): string {
  const normalized = status.trim().toLowerCase();

  if (normalized === "pending_contact") return "Request received";
  if (normalized === "pending_payment") return "Pending review";
  if (normalized === "confirmed") return "Confirmed";
  if (normalized === "cancelled") return "Cancelled";
  if (normalized === "completed") return "Completed";

  return status
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase())
    .join(" ");
}

function getStatusColors(status: string) {
  const normalized = status.trim().toLowerCase();

  if (normalized === "confirmed" || normalized === "completed") {
    return {
      backgroundColor: "#dcfce7",
      color: "#166534",
      borderColor: "#86efac",
    };
  }

  if (normalized === "cancelled") {
    return {
      backgroundColor: "#fee2e2",
      color: "#991b1b",
      borderColor: "#fca5a5",
    };
  }

  return {
    backgroundColor: "#dbeafe",
    color: "#1d4ed8",
    borderColor: "#93c5fd",
  };
}

function buildStyles(renderer: PdfRendererModule) {
  return renderer.StyleSheet.create({
    page: {
      backgroundColor: "#f8fafc",
      paddingTop: 38,
      paddingBottom: 58,
      paddingHorizontal: 34,
      fontFamily: "Helvetica",
      fontSize: 10.5,
      color: "#334155",
      lineHeight: 1.45,
    },
    pageAccent: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: 18,
      backgroundColor: "#051f36",
    },
    headerCard: {
      backgroundColor: "#ffffff",
      borderRadius: 20,
      padding: 22,
      borderWidth: 1,
      borderColor: "#dbe4ee",
      marginBottom: 18,
    },
    brandRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 16,
      marginBottom: 18,
    },
    brandBlock: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      flexGrow: 1,
      flexShrink: 1,
    },
    logo: {
      width: 62,
      height: 62,
      objectFit: "contain",
    },
    brandEyebrow: {
      fontSize: 9,
      textTransform: "uppercase",
      letterSpacing: 1.8,
      color: "#0f766e",
      marginBottom: 4,
      fontWeight: 700,
    },
    brandName: {
      fontSize: 21,
      color: "#051f36",
      fontWeight: 700,
      marginBottom: 3,
    },
    brandSubline: {
      fontSize: 10,
      color: "#64748b",
    },
    statusBadge: {
      borderRadius: 999,
      paddingVertical: 7,
      paddingHorizontal: 12,
      borderWidth: 1,
      fontSize: 9.5,
      fontWeight: 700,
      textTransform: "uppercase",
      letterSpacing: 1.1,
    },
    heroCard: {
      backgroundColor: "#0b2943",
      borderRadius: 18,
      padding: 18,
    },
    heroTitle: {
      fontSize: 18,
      fontWeight: 700,
      color: "#ffffff",
      marginBottom: 6,
    },
    heroText: {
      fontSize: 10.5,
      color: "#d8e5ef",
      marginBottom: 14,
      lineHeight: 1.5,
    },
    heroMetaRow: {
      flexDirection: "row",
      gap: 10,
      flexWrap: "wrap",
    },
    heroMetaChip: {
      backgroundColor: "#ffffff",
      borderRadius: 12,
      paddingVertical: 10,
      paddingHorizontal: 12,
      minWidth: "30%",
      flexGrow: 1,
    },
    heroMetaLabel: {
      fontSize: 8.5,
      textTransform: "uppercase",
      letterSpacing: 1.2,
      color: "#64748b",
      marginBottom: 4,
      fontWeight: 700,
    },
    heroMetaValue: {
      fontSize: 11.5,
      color: "#051f36",
      fontWeight: 700,
    },
    sectionGrid: {
      flexDirection: "row",
      gap: 14,
      marginBottom: 14,
    },
    sectionCard: {
      backgroundColor: "#ffffff",
      borderRadius: 18,
      borderWidth: 1,
      borderColor: "#dbe4ee",
      padding: 18,
      flexGrow: 1,
      flexBasis: 0,
    },
    sectionCardFull: {
      backgroundColor: "#ffffff",
      borderRadius: 18,
      borderWidth: 1,
      borderColor: "#dbe4ee",
      padding: 18,
      marginBottom: 14,
    },
    sectionTitle: {
      fontSize: 12.5,
      color: "#051f36",
      fontWeight: 700,
      marginBottom: 12,
    },
    infoRow: {
      marginBottom: 10,
    },
    infoLabel: {
      fontSize: 8.5,
      textTransform: "uppercase",
      letterSpacing: 1.1,
      color: "#94a3b8",
      marginBottom: 3,
      fontWeight: 700,
    },
    infoValue: {
      fontSize: 10.5,
      color: "#1e293b",
      lineHeight: 1.5,
    },
    infoValueStrong: {
      fontSize: 11.2,
      color: "#051f36",
      lineHeight: 1.45,
      fontWeight: 700,
    },
    priceDivider: {
      height: 1,
      backgroundColor: "#e2e8f0",
      marginVertical: 9,
    },
    priceRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
      gap: 8,
    },
    priceLabel: {
      fontSize: 10.5,
      color: "#475569",
    },
    priceValue: {
      fontSize: 10.8,
      color: "#051f36",
      fontWeight: 700,
      textAlign: "right",
    },
    priceTotalLabel: {
      fontSize: 11.5,
      color: "#051f36",
      fontWeight: 700,
    },
    priceTotalValue: {
      fontSize: 15.5,
      color: "#051f36",
      fontWeight: 700,
      textAlign: "right",
    },
    itemCard: {
      backgroundColor: "#ffffff",
      borderRadius: 18,
      borderWidth: 1,
      borderColor: "#dbe4ee",
      padding: 18,
      marginBottom: 12,
    },
    itemHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 14,
      marginBottom: 12,
    },
    itemType: {
      fontSize: 8.5,
      textTransform: "uppercase",
      letterSpacing: 1.2,
      color: "#0f766e",
      fontWeight: 700,
      marginBottom: 4,
    },
    itemTitle: {
      fontSize: 13,
      color: "#051f36",
      fontWeight: 700,
      lineHeight: 1.35,
      maxWidth: 320,
    },
    itemAmount: {
      fontSize: 14,
      color: "#051f36",
      fontWeight: 700,
      textAlign: "right",
    },
    itemDetailsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
    },
    itemDetailPill: {
      backgroundColor: "#f8fafc",
      borderRadius: 12,
      borderWidth: 1,
      borderColor: "#e2e8f0",
      paddingVertical: 9,
      paddingHorizontal: 10,
      minWidth: "30%",
      flexGrow: 1,
    },
    itemDetailLabel: {
      fontSize: 8,
      textTransform: "uppercase",
      letterSpacing: 1.1,
      color: "#94a3b8",
      marginBottom: 3,
      fontWeight: 700,
    },
    itemDetailValue: {
      fontSize: 10.2,
      color: "#1e293b",
      fontWeight: 700,
      lineHeight: 1.35,
    },
    transportGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
    },
    transportCell: {
      backgroundColor: "#f8fafc",
      borderRadius: 14,
      borderWidth: 1,
      borderColor: "#e2e8f0",
      padding: 12,
      width: "48.4%",
    },
    noteBlock: {
      marginBottom: 12,
    },
    noteText: {
      fontSize: 10.4,
      color: "#475569",
      lineHeight: 1.6,
    },
    listRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      marginBottom: 8,
    },
    listBullet: {
      width: 18,
      height: 18,
      borderRadius: 999,
      backgroundColor: "#dbeafe",
      color: "#1d4ed8",
      fontSize: 9,
      fontWeight: 700,
      textAlign: "center",
      paddingTop: 3,
      flexShrink: 0,
    },
    listText: {
      flexGrow: 1,
      fontSize: 10.3,
      color: "#475569",
      lineHeight: 1.5,
    },
    supportCard: {
      backgroundColor: "#f8fafc",
      borderRadius: 14,
      borderWidth: 1,
      borderColor: "#e2e8f0",
      padding: 14,
      marginTop: 4,
    },
    supportText: {
      fontSize: 10.2,
      color: "#1e293b",
      lineHeight: 1.5,
      marginBottom: 2,
    },
    footerWrap: {
      position: "absolute",
      left: 34,
      right: 34,
      bottom: 20,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      borderTopWidth: 1,
      borderTopColor: "#dbe4ee",
      paddingTop: 8,
    },
    footerText: {
      fontSize: 8.5,
      color: "#94a3b8",
    },
    footerPageNumber: {
      fontSize: 8.5,
      color: "#64748b",
      textAlign: "right",
    },
  });
}

function createPdfHelpers(renderer: PdfRendererModule, styles: ReturnType<typeof buildStyles>) {
  const { View, Text } = renderer;

  const field = (label: string, value: string, strong = false) =>
    React.createElement(
      View,
      { style: styles.infoRow },
      React.createElement(Text, { style: styles.infoLabel }, label),
      React.createElement(Text, { style: strong ? styles.infoValueStrong : styles.infoValue }, value)
    );

  const pill = (label: string, value: string) =>
    React.createElement(
      View,
      { style: styles.itemDetailPill },
      React.createElement(Text, { style: styles.itemDetailLabel }, label),
      React.createElement(Text, { style: styles.itemDetailValue }, value)
    );

  const numberedRow = (index: number, value: string) =>
    React.createElement(
      View,
      { style: styles.listRow, key: `${index}-${value}` },
      React.createElement(Text, { style: styles.listBullet }, String(index + 1)),
      React.createElement(Text, { style: styles.listText }, value)
    );

  return { field, pill, numberedRow };
}

function createReceiptDocument(renderer: PdfRendererModule, receipt: BookingReceiptDocument) {
  const { Document, Image, Page, Text, View } = renderer;
  const styles = buildStyles(renderer);
  const { field, pill, numberedRow } = createPdfHelpers(renderer, styles);
  const statusColors = getStatusColors(receipt.status);
  const statusLabel = formatStatusLabel(receipt.status);

  const header = React.createElement(
    View,
    { style: styles.headerCard },
    React.createElement(
      View,
      { style: styles.brandRow },
      React.createElement(
        View,
        { style: styles.brandBlock },
        React.createElement(Image, { src: TRT_LOGO_URL, style: styles.logo }),
        React.createElement(
          View,
          null,
          React.createElement(Text, { style: styles.brandEyebrow }, "Travel Ready Tours"),
          React.createElement(Text, { style: styles.brandName }, "Tour Ceylon"),
          React.createElement(
            Text,
            { style: styles.brandSubline },
            "Customer booking request receipt"
          )
        )
      ),
      React.createElement(
        Text,
        {
          style: {
            ...styles.statusBadge,
            backgroundColor: statusColors.backgroundColor,
            color: statusColors.color,
            borderColor: statusColors.borderColor,
          },
        },
        statusLabel
      )
    ),
    React.createElement(
      View,
      { style: styles.heroCard },
      React.createElement(Text, { style: styles.heroTitle }, "Your request is safely on its way"),
      React.createElement(
        Text,
        { style: styles.heroText },
        "Thank you for choosing TRT. This receipt summarizes the request we received and gives you a polished record to keep while our team reviews availability and next steps."
      ),
      React.createElement(
        View,
        { style: styles.heroMetaRow },
        React.createElement(
          View,
          { style: styles.heroMetaChip },
          React.createElement(Text, { style: styles.heroMetaLabel }, "Reference"),
          React.createElement(Text, { style: styles.heroMetaValue }, receipt.reference)
        ),
        React.createElement(
          View,
          { style: styles.heroMetaChip },
          React.createElement(Text, { style: styles.heroMetaLabel }, "Submitted"),
          React.createElement(Text, { style: styles.heroMetaValue }, formatDateTime(receipt.createdAt))
        ),
        React.createElement(
          View,
          { style: styles.heroMetaChip },
          React.createElement(Text, { style: styles.heroMetaLabel }, "Request type"),
          React.createElement(
            Text,
            { style: styles.heroMetaValue },
            receipt.source === "transport" ? "Private transfer" : "Trip booking"
          )
        )
      )
    )
  );

  const summaryGrid = React.createElement(
    View,
    { style: styles.sectionGrid },
    React.createElement(
      View,
      { style: styles.sectionCard },
      React.createElement(Text, { style: styles.sectionTitle }, "Traveler details"),
      field("Primary traveler", receipt.customer.fullName, true),
      field("Email", receipt.customer.email),
      field("Phone", receipt.customer.phone),
      field("Nationality", receipt.customer.nationality),
      field("Travelers", `${receipt.customer.numberOfTravelers}`),
      receipt.customer.emergencyContact
        ? field("Emergency contact", receipt.customer.emergencyContact)
        : null
    ),
    React.createElement(
      View,
      { style: styles.sectionCard },
      React.createElement(Text, { style: styles.sectionTitle }, "Price summary"),
      React.createElement(
        View,
        { style: styles.priceRow },
        React.createElement(Text, { style: styles.priceLabel }, "Subtotal"),
        React.createElement(
          Text,
          { style: styles.priceValue },
          formatReceiptCurrency(receipt.pricing.subtotal, receipt.pricing.currency)
        )
      ),
      receipt.pricing.taxesAndFees !== null
        ? React.createElement(
            View,
            { style: styles.priceRow },
            React.createElement(Text, { style: styles.priceLabel }, "Taxes & fees"),
            React.createElement(
              Text,
              { style: styles.priceValue },
              formatReceiptCurrency(receipt.pricing.taxesAndFees, receipt.pricing.currency)
            )
          )
        : null,
      React.createElement(View, { style: styles.priceDivider }),
      React.createElement(
        View,
        { style: styles.priceRow },
        React.createElement(Text, { style: styles.priceTotalLabel }, "Total"),
        React.createElement(
          Text,
          { style: styles.priceTotalValue },
          formatReceiptCurrency(receipt.pricing.total, receipt.pricing.currency)
        )
      ),
      receipt.pricing.hasMixedCurrencies
        ? React.createElement(
            Text,
            { style: styles.noteText },
            "This request includes more than one currency. Final payable amounts may be confirmed separately."
          )
        : null
    )
  );

  const itemCards = receipt.items.map((item, index) =>
    React.createElement(
      View,
      { style: styles.itemCard, key: `${item.bookingId}-${index}` },
      React.createElement(
        View,
        { style: styles.itemHeader },
        React.createElement(
          View,
          { style: { flexGrow: 1, flexShrink: 1 } },
          React.createElement(Text, { style: styles.itemType }, item.type),
          React.createElement(Text, { style: styles.itemTitle }, item.title)
        ),
        React.createElement(
          Text,
          { style: styles.itemAmount },
          formatReceiptCurrency(item.totalPrice, item.currency)
        )
      ),
      React.createElement(
        View,
        { style: styles.itemDetailsGrid },
        pill("Booking ID", item.bookingId),
        pill("Travel date", formatDateTime(item.travelDate)),
        pill("Travelers", `${item.travelers}`),
        pill("Status", formatStatusLabel(item.status))
      )
    )
  );

  const transportSection = receipt.transportDetails
    ? React.createElement(
        View,
        { style: styles.sectionCardFull, wrap: false },
        React.createElement(Text, { style: styles.sectionTitle }, "Transport details"),
        React.createElement(
          View,
          { style: styles.transportGrid },
          React.createElement(
            View,
            { style: styles.transportCell },
            field(
              "Route",
              `${receipt.transportDetails.pickup} to ${receipt.transportDetails.destination}`,
              true
            )
          ),
          React.createElement(
            View,
            { style: styles.transportCell },
            field("Vehicle", receipt.transportDetails.vehicleName, true)
          ),
          React.createElement(
            View,
            { style: styles.transportCell },
            field(
              "Pickup time",
              formatDateTime(
                `${receipt.transportDetails.travelDate}T${receipt.transportDetails.pickupTime}:00`
              ),
              true
            )
          ),
          React.createElement(
            View,
            { style: styles.transportCell },
            field(
              "Passengers & luggage",
              `${receipt.transportDetails.passengers} passengers, ${receipt.transportDetails.luggage} bags`,
              true
            )
          ),
          React.createElement(
            View,
            { style: styles.transportCell },
            field(
              "Distance & duration",
              `${receipt.transportDetails.distanceKm ?? "TBD"} km • ${
                receipt.transportDetails.durationMinutes ?? "TBD"
              } mins`,
              true
            )
          ),
          React.createElement(
            View,
            { style: styles.transportCell },
            field(
              "Return trip",
              receipt.transportDetails.isReturn
                ? `${receipt.transportDetails.returnDate ?? "TBD"}${
                    receipt.transportDetails.returnTime
                      ? ` at ${receipt.transportDetails.returnTime}`
                      : ""
                  }`
                : "One-way transfer",
              true
            )
          )
        )
      )
    : null;

  const notesSection = React.createElement(
    View,
    { style: styles.sectionGrid },
    React.createElement(
      View,
      { style: styles.sectionCard },
      React.createElement(Text, { style: styles.sectionTitle }, "Notes & requests"),
      receipt.specialRequests
        ? React.createElement(
            View,
            { style: styles.noteBlock },
            React.createElement(Text, { style: styles.infoLabel }, "Special requests"),
            React.createElement(Text, { style: styles.noteText }, receipt.specialRequests)
          )
        : React.createElement(
            View,
            { style: styles.noteBlock },
            React.createElement(Text, { style: styles.noteText }, "No additional requests were submitted.")
          ),
      React.createElement(Text, { style: styles.infoLabel }, "Important notes"),
      ...receipt.importantNotes.map((note, index) => numberedRow(index, note))
    ),
    React.createElement(
      View,
      { style: styles.sectionCard },
      React.createElement(Text, { style: styles.sectionTitle }, "What happens next"),
      ...receipt.nextSteps.map((step, index) => numberedRow(index, step)),
      React.createElement(
        View,
        { style: styles.supportCard },
        React.createElement(Text, { style: styles.infoLabel }, "Support"),
        React.createElement(Text, { style: styles.supportText }, receipt.support.email),
        React.createElement(Text, { style: styles.supportText }, receipt.support.phone)
      )
    )
  );

  const footer = React.createElement(
    View,
    { style: styles.footerWrap, fixed: true },
    React.createElement(
      Text,
      { style: styles.footerText },
      "This document is a booking request receipt and not a final travel voucher."
    ),
    React.createElement(Text, {
      style: styles.footerPageNumber,
      render: ({ pageNumber, totalPages }: { pageNumber: number; totalPages: number }) =>
        `Page ${pageNumber} of ${totalPages}`,
      fixed: true,
    })
  );

  return React.createElement(
    Document,
    {
      title: `TRT Booking Receipt ${receipt.reference}`,
      author: "Travel Ready Tours",
      subject: "Booking request receipt",
      creator: "Travel Ready Tours",
      producer: "@react-pdf/renderer",
    },
    React.createElement(
      Page,
      { size: "A4", style: styles.page },
      React.createElement(View, { style: styles.pageAccent, fixed: true }),
      header,
      summaryGrid,
      React.createElement(
        View,
        { style: styles.sectionCardFull },
        React.createElement(Text, { style: styles.sectionTitle }, "Your booking"),
        ...itemCards
      ),
      transportSection,
      notesSection,
      footer
    )
  );
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function buildFileName(reference: string): string {
  const normalized = reference.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return `tour-ceylon-booking-${normalized || "receipt"}.pdf`;
}

export async function downloadBookingReceiptPdf(receipt: BookingReceiptDocument) {
  const renderer = await loadPdfRenderer();
  const document = createReceiptDocument(renderer, receipt);
  const blob = await renderer.pdf(document).toBlob();

  downloadBlob(blob, buildFileName(receipt.reference));
}
