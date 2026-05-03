"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { useTrip } from "@/context/TripContext";
import { Stepper } from "@/components/Stepper";
import { ArrowRight, ArrowLeft, CreditCard, ShieldCheck } from "lucide-react";
import { ExpiryPicker } from "@/components/ExpiryPicker";
import { createBooking } from "@/lib/api/services";
import { formatCurrency } from "@/lib/mappers/listings";
import type { BookingResponse } from "@/lib/api/types";
import { useAuthModal } from "@/components/auth/AuthModalProvider";

function toMinor(value: number): number {
  return Math.round(value * 100);
}

export function CheckoutPage() {
  const router = useRouter();
  const { isSignedIn } = useUser();
  const { openAuthModal } = useAuthModal();
  const {
    cart,
    clearCart,
    dates,
    travelers,
    setBookingConfirmation,
  } = useTrip();
  const [step, setStep] = useState<"info" | "payment">("info");
  const [expiry, setExpiry] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const cartCurrencies = Array.from(new Set(cart.map((item) => item.baseCurrency)));
  const hasMixedCurrencies = cartCurrencies.length > 1;
  const summaryCurrency = cartCurrencies[0];
  const subtotal = cart.reduce((sum, item) => sum + item.price, 0);
  const taxes = Math.round(subtotal * 0.12);
  const total = subtotal + taxes;

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    nationality: "",
    passport: "",
    emergency: "",
  });
  const [agreed, setAgreed] = useState(false);
  const [payMethod, setPayMethod] = useState("card");

  const handleChange = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const submitBookings = async () => {
    // Checkout submit is a protected action - require authentication
    if (!isSignedIn) {
      openAuthModal({
        mode: "sign-in",
        redirectTo: window.location.pathname + window.location.search,
      });
      return;
    }

    if (cart.length === 0) {
      setSubmitError("Your cart is empty.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const createdBookings = await Promise.all(
        cart.map((item) => {
          const travelDate = item.travelDate || `${dates.start}T09:00:00`;
          const travelCount = item.travelCount || travelers;
          const unitPriceMinor = item.unitPriceMinor ?? toMinor(item.price);
          const totalPriceMinor = unitPriceMinor * travelCount;
          const listingId = item.listingId || item.id;

          return createBooking({
            listing_id: listingId,
            travel_date: travelDate,
            travel_count: travelCount,
            unit_price_minor: unitPriceMinor,
            total_price_minor: totalPriceMinor,
            status: "pending_payment",
          });
        })
      );

      const reference = `LV-${createdBookings[0].id.slice(0, 8).toUpperCase()}`;
      setBookingConfirmation({
        reference,
        createdAt: new Date().toISOString(),
        items: createdBookings.map((booking: BookingResponse) => {
          const cartItem = cart.find((item) => (item.listingId || item.id) === booking.listing_id);
          return {
            bookingId: booking.id,
            listingId: booking.listing_id,
            title: cartItem?.title || booking.listing_id,
            status: booking.status,
            totalPriceMinor: booking.total_price_minor,
            travelDate: booking.travel_date,
          };
        }),
      });

      clearCart();
      router.push("/confirmation");
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to create booking");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      <Stepper current={step === "info" ? 1 : 2} />

      <div className="max-w-2xl mx-auto mt-8">
        {step === "info" ? (
          <>
            <h1 className="mb-2" style={{ fontSize: "1.5rem", fontWeight: 600 }}>
              Traveler information
            </h1>
            <p className="text-muted-foreground mb-8" style={{ fontSize: "0.9375rem" }}>
              Please provide your details for the booking
            </p>

            <div className="bg-white rounded-2xl border border-border p-6 space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                    First name
                  </label>
                  <input
                    type="text"
                    value={form.firstName}
                    onChange={(e) => handleChange("firstName", e.target.value)}
                    placeholder="As on passport"
                    className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary"
                  />
                </div>
                <div>
                  <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                    Last name
                  </label>
                  <input
                    type="text"
                    value={form.lastName}
                    onChange={(e) => handleChange("lastName", e.target.value)}
                    placeholder="As on passport"
                    className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                  Email address
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => handleChange("email", e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => router.push("/cart")}
                className="flex-1 py-3 rounded-xl border border-border hover:bg-muted flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" /> Back to cart
              </button>
              <button
                onClick={() => setStep("payment")}
                className="flex-1 py-3 rounded-xl bg-primary text-primary-foreground flex items-center justify-center gap-2"
              >
                Continue to payment <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </>
        ) : (
          <>
            <h1 className="mb-2" style={{ fontSize: "1.5rem", fontWeight: 600 }}>
              Payment
            </h1>
            <p className="text-muted-foreground mb-8" style={{ fontSize: "0.9375rem" }}>
              Payment UI is frontend-only for now. Confirming will create real backend bookings.
            </p>

            <div className="bg-white rounded-2xl border border-border p-6 space-y-6">
              <div>
                <label className="block mb-3" style={{ fontSize: "0.875rem" }}>
                  Payment method
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "card", label: "Credit Card", icon: CreditCard },
                    { id: "paypal", label: "PayPal", icon: ShieldCheck },
                    { id: "apple", label: "Apple Pay", icon: ShieldCheck },
                  ].map((method) => (
                    <button
                      key={method.id}
                      onClick={() => setPayMethod(method.id)}
                      className={`p-3 rounded-xl border text-center transition-colors ${
                        payMethod === method.id
                          ? "border-primary bg-secondary text-primary"
                          : "border-border hover:bg-muted"
                      }`}
                      style={{ fontSize: "0.8125rem" }}
                    >
                      <method.icon className="w-5 h-5 mx-auto mb-1" />
                      {method.label}
                    </button>
                  ))}
                </div>
              </div>

              {payMethod === "card" && (
                <div className="space-y-4">
                  <div>
                    <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                      Card number
                    </label>
                    <input
                      type="text"
                      placeholder="1234 5678 9012 3456"
                      className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                        Expiry
                      </label>
                      <ExpiryPicker value={expiry} onChange={setExpiry} />
                    </div>
                    <div>
                      <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                        CVC
                      </label>
                      <input
                        type="text"
                        placeholder="123"
                        className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-muted rounded-xl p-4 space-y-2" style={{ fontSize: "0.875rem" }}>
                <div className="flex justify-between">
                  <span>Currency</span>
                  <span>{summaryCurrency && !hasMixedCurrencies ? summaryCurrency : "Mixed"}</span>
                </div>
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>
                    {summaryCurrency && !hasMixedCurrencies
                      ? formatCurrency(subtotal, summaryCurrency)
                      : "Mixed currencies"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Taxes & fees</span>
                  <span>
                    {summaryCurrency && !hasMixedCurrencies
                      ? formatCurrency(taxes, summaryCurrency)
                      : "Calculated at checkout"}
                  </span>
                </div>
                <div className="flex justify-between border-t border-border pt-2" style={{ fontWeight: 600 }}>
                  <span>Total</span>
                  <span className="text-primary">
                    {summaryCurrency && !hasMixedCurrencies
                      ? formatCurrency(total, summaryCurrency)
                      : "Mixed currencies"}
                  </span>
                </div>
              </div>

              {submitError && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-destructive" style={{ fontSize: "0.8125rem" }}>
                  {submitError}
                </div>
              )}

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded accent-primary"
                />
                <span className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>
                  I agree to the cancellation and refund policies for all items in my trip.
                </span>
              </label>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setStep("info")}
                className="flex-1 py-3 rounded-xl border border-border hover:bg-muted flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                onClick={submitBookings}
                disabled={!agreed || isSubmitting}
                className={`flex-1 py-3.5 rounded-xl flex items-center justify-center gap-2 transition-colors ${
                  agreed && !isSubmitting
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground cursor-not-allowed"
                }`}
                style={{ fontWeight: 500 }}
              >
                <ShieldCheck className="w-4 h-4" />
                {isSubmitting ? "Creating booking..." : "Confirm booking"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
