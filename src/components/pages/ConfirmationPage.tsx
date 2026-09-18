"use client";

import { useRouter } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { CheckCircle, Headphones } from "lucide-react";

export function ConfirmationPage() {
  const router = useRouter();
  const { bookingConfirmation } = useTrip();

  if (!bookingConfirmation) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 md:py-16 text-center">
        <h1 style={{ fontSize: "1.75rem", fontWeight: 600 }}>No booking confirmation found</h1>
        <p className="text-muted-foreground mt-2" style={{ fontSize: "0.9375rem" }}>
          Complete checkout to create a booking.
        </p>
        <button
          onClick={() => router.push("/")}
          className="mt-6 px-6 py-3 rounded-xl bg-primary text-primary-foreground"
        >
          Go home
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 md:py-16">
      <div className="text-center mb-10">
        <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-4">
          <CheckCircle className="w-8 h-8 text-blue-600" />
        </div>
        <h1 style={{ fontSize: "1.75rem", fontWeight: 600 }}>Booking request received</h1>
        <p className="text-muted-foreground mt-2" style={{ fontSize: "0.9375rem" }}>
          Your booking request has been received. Our team will contact you shortly to confirm availability and next steps.
        </p>
        <div className="inline-block mt-4 px-4 py-2 bg-muted rounded-xl">
          <span className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>
            Inquiry reference:{" "}
          </span>
          <span className="text-foreground" style={{ fontSize: "0.9375rem", fontWeight: 600 }}>
            {bookingConfirmation.reference}
          </span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-border p-6 mb-6">
        <h2 className="mb-5" style={{ fontSize: "1.125rem", fontWeight: 500 }}>
          Booking summary
        </h2>
        <div className="space-y-3">
          {bookingConfirmation.items.map((item, index) => (
            <div key={`${item.bookingId}-${index}`} className="flex items-center gap-4">
              <div className="w-8 h-8 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center shrink-0" style={{ fontSize: "0.75rem", fontWeight: 500 }}>
                {index + 1}
              </div>
              <div className="flex-1 py-2 border-b border-border last:border-0">
                <p style={{ fontSize: "0.875rem" }}>{item.title}</p>
                <p className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>
                  Booking ID: {item.bookingId}
                </p>
              </div>
              <div className="text-right">
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    item.status === "pay_at_property"
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-blue-100 text-blue-700"
                  }`}
                >
                  {item.status === "pay_at_property" ? "Pay at Property" : "Pending Confirmation"}
                </span>
                <p style={{ fontSize: "0.8125rem", fontWeight: 600 }}>
                  ${(item.totalPriceMinor / 100).toFixed(2)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex gap-3">
        <button
          onClick={() => router.push("/")}
          className="flex-1 py-3 rounded-xl bg-primary text-primary-foreground"
        >
          View trips
        </button>
        <button className="flex-1 py-3 rounded-xl border border-border hover:bg-muted flex items-center justify-center gap-2">
          <Headphones className="w-4 h-4" /> Contact support
        </button>
      </div>
    </div>
  );
}
