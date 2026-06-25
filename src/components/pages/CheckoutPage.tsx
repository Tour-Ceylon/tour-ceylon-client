"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { Stepper } from "@/components/Stepper";
import { ArrowRight, ArrowLeft, ShieldCheck } from "lucide-react";
import { createBookingInquiry } from "@/lib/api/services";
import { formatCurrency } from "@/lib/mappers/listings";
import type { BookingInquiryResponse } from "@/lib/api/types";

export function CheckoutPage() {
  const router = useRouter();
  const {
    cart,
    clearCart,
    dates,
    travelers,
    setBookingConfirmation,
  } = useTrip();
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
    emergencyContact: "",
    numberOfTravelers: travelers || 1,
    specialRequests: "",
  });

  const handleChange = (field: string, value: string | number) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const submitBookingInquiry = async () => {
    if (cart.length === 0) {
      setSubmitError("Your cart is empty.");
      return;
    }

    // Basic form validation
    if (!form.firstName || !form.lastName || !form.email || !form.phone || !form.nationality) {
      setSubmitError("Please fill in all required fields including nationality.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const cartItems = cart.map((item) => ({
        listingId: item.listingId || item.id,
        title: item.title,
        travelDate: item.travelDate || `${dates.start}T09:00:00`,
        travelCount: item.travelCount || travelers || 1,
        price: item.price,
        baseCurrency: item.baseCurrency,
      }));

      const inquiryResponse = await createBookingInquiry({
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        phone: form.phone,
        nationality: form.nationality || "",
        emergencyContact: form.emergencyContact || undefined,
        numberOfTravelers: form.numberOfTravelers,
        specialRequests: form.specialRequests || undefined,
        cartItems,
        subtotal,
        total,
        currency: summaryCurrency || "USD",
      });

      setBookingConfirmation({
        reference: inquiryResponse.reference,
        createdAt: inquiryResponse.createdAt,
        items: cartItems.map((item) => ({
          bookingId: inquiryResponse.id,
          listingId: item.listingId,
          title: item.title,
          status: "pending_payment",
          totalPriceMinor: Math.round(item.price * item.travelCount * 100),
          travelDate: item.travelDate,
        })),
      });

      clearCart();
      router.push("/confirmation");
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to submit booking inquiry");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      <Stepper current={1} />

      <div className="max-w-2xl mx-auto mt-8">
        <h1 className="mb-2" style={{ fontSize: "1.5rem", fontWeight: 600 }}>
          Traveler Information
        </h1>
        <p className="text-muted-foreground mb-8" style={{ fontSize: "0.9375rem" }}>
          Please provide your details for the booking request
        </p>

        <div className="bg-white rounded-2xl border border-border p-6 space-y-5">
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
                Nationality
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
            <span>Taxes & fees</span>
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

        {submitError && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-destructive mt-4" style={{ fontSize: "0.8125rem" }}>
            {submitError}
          </div>
        )}

        <div className="flex gap-3 mt-6">
          <button
            onClick={() => router.push("/cart")}
            className="flex-1 py-3 rounded-xl border border-border hover:bg-muted flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" /> Back to cart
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
            {isSubmitting ? "Submitting request..." : "Submit booking request"}
          </button>
        </div>
      </div>
    </div>
  );
}
