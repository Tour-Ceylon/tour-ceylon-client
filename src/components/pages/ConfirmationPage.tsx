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
          <span className="font-mono font-bold" style={{ fontSize: "0.8125rem" }}>
            {bookingConfirmation.reference}
          </span>
        </div>
        </SuccessState>
      </div>

      <div className="p-6 bg-card border border-border rounded-2xl mb-8">
        <h2 className="mb-4" style={{ fontSize: "1.0625rem", fontWeight: 700 }}>
          Items requested
        </h2>
        <div className="space-y-3">
          {bookingConfirmation.items.map((item, index) => (
            <div
              key={index}
              className="flex items-center justify-between py-2 border-b border-border/40 last:border-0"
            >
              <div>
                <p style={{ fontSize: "0.875rem", fontWeight: 600 }}>{item.title}</p>
                <p className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>
                  {item.travelDate}
                </p>
              </div>
              <div className="text-right">
                <span
                  className="inline-block px-2 py-0.5 rounded-full text-xs font-medium mb-1 capitalize"
                  style={{
                    background: item.status === "pay_at_property" ? "rgba(234, 179, 8, 0.1)" : "rgba(59, 130, 246, 0.1)",
                    color: item.status === "pay_at_property" ? "#ca8a04" : "#3b82f6",
                  }}
                >
                  {item.status === "pay_at_property" ? "Pay at Property" : "Pending Confirmation"}
                </span>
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

      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={() => router.push("/browse")}
          className="flex-1 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-secondary transition-colors"
        >
          Explore More Tours
        </button>
        <a
          href={`mailto:support@travelreadytours.com?subject=Inquiry%20Support%20-%20${encodeURIComponent(bookingConfirmation.reference)}`}
          className="flex-1 py-3 rounded-xl border border-border hover:bg-muted flex items-center justify-center gap-2 font-semibold text-slate-800 transition-colors"
        >
          <Headphones className="w-4 h-4 text-cyan-700" /> Contact Support
        </a>
      </div>
    </div>
  );
}
