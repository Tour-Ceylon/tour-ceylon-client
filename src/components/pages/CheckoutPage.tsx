"use client";

import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { FormAlert } from "@/components/states";
import { Stepper } from "@/components/Stepper";
import { ArrowRight, ArrowLeft, ShieldCheck, Sparkles } from "lucide-react";
import { createBookingInquiry, getListingAvailability } from "@/lib/api/services";
import { formatCurrency } from "@/lib/mappers/listings";
import { TAX_LABEL, cartDisplayTotals, cartItemDisplayTotal, cartItemQuantity } from "@/lib/pricing/bookingTotals";
import type { BookingInquiryResponse } from "@/lib/api/types";
import { useAuth, useUser } from "@clerk/nextjs";
import { useAuthModal } from "@/components/auth/AuthModalProvider";

export function CheckoutPage() {
  const router = useRouter();
  const {
    cart,
    clearCart,
    dates,
    travelers,
    setBookingConfirmation,
  } = useTrip();
  const { isLoaded: isAuthLoaded, isSignedIn } = useAuth();
  const { user, isLoaded: isUserLoaded } = useUser();
  const { openAuthModal } = useAuthModal();

  const [step, setStep] = useState<1 | 2>(1);
  const [paymentPreference, setPaymentPreference] = useState<"pay_at_property" | "bank_transfer">("pay_at_property");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  /* TWO SETS OF NUMBERS, DELIBERATELY.

     `subtotal` / `taxes` / `total` are what this screen DISPLAYS: every line
     at `price x nights`, plus the 12%. They match the stay page and the cart
     exactly, because all three call `cartDisplayTotals`.

     `payloadSubtotal` / `payloadTotal` are what still goes to
     createBookingInquiry: the old per-night sum, untouched. For a multi-night
     stay the submitted figure is therefore LOWER than the figure shown. That
     is a backend question, not something to quietly re-point — see the audit
     notes handed over with this change. */
  const { hasMixedCurrencies, summaryCurrency, subtotal, taxes, total } =
    cartDisplayTotals(cart);
  // Tours, safaris and experiences are priced per person; a stay's price already covers its rooms (per night).
  const payloadSubtotal = cart.reduce((sum, item) => sum + item.price * cartItemQuantity(item), 0);
  const payloadTotal = payloadSubtotal + Math.round(payloadSubtotal * 0.12);

  const initialTravelers = useMemo(() => {
    const cartPassengers = cart.reduce((max, item) => Math.max(max, (item as any).passengers || 0), 0);
    if (cartPassengers > 0) return cartPassengers;
    let roomCapacity = 0;
    cart.forEach((item: any) => {
      if (Array.isArray(item.selectedRooms)) {
        item.selectedRooms.forEach((r: any) => {
          roomCapacity += (r.qty || 1) * 2;
        });
      }
    });
    if (roomCapacity > 0) return roomCapacity;
    return travelers || 1;
  }, [cart, travelers]);

  const [form, setForm] = useState(() => ({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    nationality: "",
    emergencyContact: "",
    numberOfTravelers: initialTravelers,
    specialRequests: "",
  }));

  // Restore draft from sessionStorage on mount
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("bookingContactDetails");
      if (saved) {
        const parsed = JSON.parse(saved);
        setForm((prev) => ({ ...prev, ...parsed }));
      }
    } catch {}
  }, []);

  // Auto-fill from signed-in user if empty
  useEffect(() => {
    if (!isUserLoaded || !user) return;
    setForm((prev) => {
      let changed = false;
      const next = { ...prev };
      if (!next.firstName && user.firstName) {
        next.firstName = user.firstName;
        changed = true;
      }
      if (!next.lastName && user.lastName) {
        next.lastName = user.lastName;
        changed = true;
      }
      const primaryEmail = user.primaryEmailAddress?.emailAddress;
      if (!next.email && primaryEmail) {
        next.email = primaryEmail;
        changed = true;
      }
      const primaryPhone = user.phoneNumbers?.[0]?.phoneNumber;
      if (!next.phone && primaryPhone) {
        next.phone = primaryPhone;
        changed = true;
      }
      if (changed) {
        try {
          sessionStorage.setItem("bookingContactDetails", JSON.stringify(next));
        } catch {}
      }
      return changed ? next : prev;
    });
  }, [isUserLoaded, user]);

  useEffect(() => {
    if (initialTravelers > 1) {
      setForm((prev) => ({
        ...prev,
        numberOfTravelers: prev.numberOfTravelers === 1 || prev.numberOfTravelers === 2 ? initialTravelers : prev.numberOfTravelers
      }));
    }
  }, [initialTravelers]);

  const handleChange = (field: string, value: string | number) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      try {
        sessionStorage.setItem("bookingContactDetails", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleNextToPayment = () => {
    if (!form.firstName || !form.lastName || !form.email || !form.phone || !form.nationality) {
      setSubmitError("Please fill in all required fields including nationality.");
      return;
    }
    setSubmitError(null);
    setStep(2);
  };

  const submitBookingInquiry = async () => {
    if (cart.length === 0) {
      setSubmitError("Your cart is empty.");
      return;
    }

    if (!form.firstName || !form.lastName || !form.email || !form.phone || !form.nationality) {
      setSubmitError("Please fill in all required fields including nationality.");
      setStep(1);
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const cartItems = cart.map((item) => {
        const rawDate = item.travelDate || `${dates.start}T09:00:00`;
        const endDate = (item as any).checkOutDate || (item as any).travelDateEnd || (rawDate.includes(" to ") ? rawDate.split(" to ")[1].trim() : undefined);
        return {
          listingId: item.listingId || item.id,
          title: item.title,
          travelDate: rawDate,
          travelDateEnd: endDate,
          travelDateRaw: rawDate,
          // Stays send their room count; everything else sends the headcount it is priced for.
          travelCount: (item as any).selectedRooms?.length || (item as any).checkInDate
            ? item.travelCount || travelers || 1
            : cartItemQuantity(item),
          price: item.price,
          baseCurrency: item.baseCurrency,
          selectedRooms: (item as any).selectedRooms,
        };
      });

      // Pre-submit availability verification
      for (const item of cartItems) {
        if (item.listingId && item.travelDate) {
          try {
            let startDateStr = item.travelDate.split("T")[0];
            let endDateStr = (item.travelDateEnd || item.travelDate).split("T")[0];
            if (startDateStr.includes(" to ")) {
              const parts = startDateStr.split(" to ");
              startDateStr = parts[0].trim();
              endDateStr = parts[1]?.trim() || endDateStr;
            }
            if (endDateStr.includes(" to ")) {
              const parts = endDateStr.split(" to ");
              endDateStr = parts[1]?.trim() || parts[0].trim();
            }
            if (/^\d{4}-\d{2}-\d{2}$/.test(startDateStr) && /^\d{4}-\d{2}-\d{2}$/.test(endDateStr)) {
              const avail = await getListingAvailability(item.listingId, startDateStr, endDateStr);
              if (avail?.nights?.some((n) => n.available_units <= 0 || n.status === "blocked")) {
                throw new Error(`"${item.title}" is no longer available for ${startDateStr}. Please choose alternative dates.`);
              }
            }
          } catch (availErr: any) {
            if (availErr?.message?.includes("no longer available")) {
              throw availErr;
            }
          }
        }
      }

      const inquiryResponse = await createBookingInquiry({
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        phone: form.phone,
        nationality: form.nationality || "",
        emergencyContact: form.emergencyContact || undefined,
        numberOfTravelers: form.numberOfTravelers,
        specialRequests: form.specialRequests
          ? `${form.specialRequests} | [Payment Preference: ${paymentPreference === "pay_at_property" ? "Pay at Property (Check-in)" : "Bank Transfer / Wire"}]`
          : `[Payment Preference: ${paymentPreference === "pay_at_property" ? "Pay at Property (Check-in)" : "Bank Transfer / Wire"}]`,
        cartItems,
        subtotal: payloadSubtotal,
        total: payloadTotal,
        currency: summaryCurrency || "USD",
      });

      if (!inquiryResponse.reference || !inquiryResponse.id) {
        throw new Error("Booking inquiry submission failed: missing confirmation reference from server.");
      }

      setBookingConfirmation({
        reference: inquiryResponse.reference,
        createdAt: inquiryResponse.createdAt,
        items: cartItems.map((item) => ({
          bookingId: inquiryResponse.id,
          listingId: item.listingId,
          title: item.title,
          status: paymentPreference === "pay_at_property" ? "pay_at_property" : "pending_payment",
          /* `price` is already `unit price x rooms`, and `travelCount` IS
             that room count — multiplying by it here charged every room
             twice (two rooms at LKR 120.31 showed 240.62 in the cart and
             481.24 here). The line total is `price x nights`, the same
             number the cart row shows. */
          totalPriceMinor: Math.round(cartItemDisplayTotal(item) * 100),
          currency: item.baseCurrency,
          travelDate: item.travelDate,
        })),
      });

      clearCart();
      try {
        sessionStorage.removeItem("bookingContactDetails");
      } catch {}
      router.push("/confirmation");
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to submit booking inquiry");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      <Stepper current={step} />

      <div className="max-w-2xl mx-auto mt-8">
        {step === 1 ? (
          <>
            <h1 className="mb-2" style={{ fontSize: "1.5rem", fontWeight: 600 }}>
              Traveler Information
            </h1>
            <p className="text-muted-foreground mb-8" style={{ fontSize: "0.9375rem" }}>
              Please provide your details for the booking request
            </p>

            <div className="bg-white rounded-2xl border border-border p-6 space-y-5">
              {isAuthLoaded && !isSignedIn && (
                <div className="bg-gradient-to-r from-blue-50/80 to-indigo-50/80 border border-blue-200/70 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs mb-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 shrink-0">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-800">Have a Tour Ceylon account?</p>
                      <p className="text-slate-600">Sign in to auto-fill your contact details and track your booking.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAuthModal({ mode: 'sign-in' })}
                    className="px-4 py-2 bg-white hover:bg-slate-50 text-[#051f36] border border-slate-300 font-bold rounded-xl shadow-xs transition-colors shrink-0 text-center cursor-pointer"
                  >
                    Sign in
                  </button>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                    First name <span className="text-red-500">*</span>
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
                    Last name <span className="text-red-500">*</span>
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

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                    Email address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => handleChange("email", e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary"
                  />
                </div>
                <div>
                  <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                    Phone number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => handleChange("phone", e.target.value)}
                    placeholder="+1 234 567 8900"
                    className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                    Nationality <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.nationality}
                    onChange={(e) => handleChange("nationality", e.target.value)}
                    placeholder="e.g., American, British"
                    className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary"
                  />
                </div>
                <div>
                  <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                    Number of travelers
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={form.numberOfTravelers}
                    onChange={(e) => handleChange("numberOfTravelers", parseInt(e.target.value) || 1)}
                    className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                  Emergency contact
                </label>
                <input
                  type="text"
                  value={form.emergencyContact}
                  onChange={(e) => handleChange("emergencyContact", e.target.value)}
                  placeholder="Name and phone number"
                  className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary"
                />
              </div>

              <div>
                <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                  Special requests or notes
                </label>
                <textarea
                  value={form.specialRequests}
                  onChange={(e) => handleChange("specialRequests", e.target.value)}
                  placeholder="Dietary requirements, accessibility needs, etc."
                  rows={3}
                  className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary resize-none"
                />
              </div>
            </div>
          </>
        ) : (
          <>
            <h1 className="mb-2" style={{ fontSize: "1.5rem", fontWeight: 600 }}>
              Payment Method Option
            </h1>
            <p className="text-muted-foreground mb-8" style={{ fontSize: "0.9375rem" }}>
              Select how you would like to handle payment for this booking
            </p>

            <div className="bg-white rounded-2xl border border-border p-6 space-y-4">
              <label
                onClick={() => setPaymentPreference("pay_at_property")}
                className={`flex items-start gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  paymentPreference === "pay_at_property"
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-border/80"
                }`}
              >
                <input
                  type="radio"
                  name="paymentPreference"
                  checked={paymentPreference === "pay_at_property"}
                  onChange={() => setPaymentPreference("pay_at_property")}
                  className="mt-1 size-4 accent-primary"
                />
                <div>
                  <div className="font-semibold text-foreground flex items-center gap-2" style={{ fontSize: "0.9375rem" }}>
                    🏨 Pay at Property
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600">
                      Popular
                    </span>
                  </div>
                  <p className="text-muted-foreground text-xs mt-1">
                    Pay directly to the property upon check-in. Vendor will verify availability across all platforms and confirm your reservation.
                  </p>
                </div>
              </label>

              <label
                onClick={() => setPaymentPreference("bank_transfer")}
                className={`flex items-start gap-4 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  paymentPreference === "bank_transfer"
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-border/80"
                }`}
              >
                <input
                  type="radio"
                  name="paymentPreference"
                  checked={paymentPreference === "bank_transfer"}
                  onChange={() => setPaymentPreference("bank_transfer")}
                  className="mt-1 size-4 accent-primary"
                />
                <div>
                  <div className="font-semibold text-foreground flex items-center gap-2" style={{ fontSize: "0.9375rem" }}>
                    🏛️ Bank Transfer / Direct Wire
                  </div>
                  <p className="text-muted-foreground text-xs mt-1">
                    Hold reservation for 24 hours while completing direct bank wire instructions provided upon submission.
                  </p>
                </div>
              </label>
            </div>
          </>
        )}

        {/* Pricing Summary */}
        <div className="bg-muted rounded-xl p-4 mt-6 space-y-2" style={{ fontSize: "0.875rem" }}>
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
            <span>{TAX_LABEL}</span>
            <span>
              {summaryCurrency && !hasMixedCurrencies
                ? formatCurrency(taxes, summaryCurrency)
                : "Calculated later"}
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

        <FormAlert message={submitError} className="mt-4" />

        <div className="flex gap-3 mt-6">
          {step === 1 ? (
            <>
              <button
                onClick={() => router.push("/cart")}
                className="flex-1 py-3 rounded-xl border border-border hover:bg-muted flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" /> Back to cart
              </button>
              <button
                onClick={handleNextToPayment}
                className="flex-1 py-3.5 rounded-xl bg-primary text-primary-foreground flex items-center justify-center gap-2 font-medium"
              >
                Next: Payment Option <ArrowRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setStep(1)}
                className="flex-1 py-3 rounded-xl border border-border hover:bg-muted flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Traveler Info
              </button>
              <button
                onClick={submitBookingInquiry}
                disabled={isSubmitting}
                className={`flex-1 py-3.5 rounded-xl flex items-center justify-center gap-2 transition-colors ${
                  !isSubmitting
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground cursor-not-allowed"
                }`}
                style={{ fontWeight: 500 }}
              >
                <ShieldCheck className="w-4 h-4" />
                {isSubmitting ? "Submitting request..." : "Submit Booking Request"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
