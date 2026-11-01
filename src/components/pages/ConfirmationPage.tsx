"use client";

import { useRouter } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { CheckCircle, Headphones, FileQuestion } from "lucide-react";
import { EmptyState, SuccessState } from "@/components/states";
import { formatCurrency } from "@/lib/mappers/listings";
import type { CurrencyCode } from "@/lib/api/types";

export function ConfirmationPage() {
  const router = useRouter();
  const { bookingConfirmation } = useTrip();

  if (!bookingConfirmation) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 md:py-16">
        <EmptyState
          icon={FileQuestion}
          title="No booking confirmation found"
          description="Complete checkout to create a booking."
          actions={
            <button
              onClick={() => router.push("/")}
              className="px-10 py-4 rounded-2xl bg-primary text-primary-foreground font-black uppercase tracking-widest shadow-xl shadow-primary/20 hover:bg-secondary transition-all active:scale-[0.98]"
            >
              Go home
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 md:py-16">
      <div className="mb-10">
        <SuccessState
          variant="inline"
          icon={CheckCircle}
          title="Booking request received"
          description="Our team will contact you shortly to confirm availability and next steps."
        >
        <div className="inline-block mt-6 px-4 py-2 bg-muted rounded-xl">
          <span className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>
            Inquiry reference:{" "}
          </span>
          <span className="text-foreground" style={{ fontSize: "0.9375rem", fontWeight: 600 }}>
            {bookingConfirmation.reference}
          </span>
        </div>
        </SuccessState>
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
                {/* Was `${(totalPriceMinor / 100).toFixed(2)}` — a literal
                    dollar sign on an amount that is usually LKR. */}
                <p style={{ fontSize: "0.8125rem", fontWeight: 600 }}>
                  {formatCurrency(
                    item.totalPriceMinor / 100,
                    (item.currency as CurrencyCode) ?? "USD"
                  )}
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
