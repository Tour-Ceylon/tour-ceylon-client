"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { Stepper } from "@/components/Stepper";
import { ArrowRight, ArrowLeft, CreditCard, ShieldCheck } from "lucide-react";
import { ExpiryPicker } from "@/components/ExpiryPicker";

export function CheckoutPage() {
  const router = useRouter();
  const { cart, clearCart } = useTrip();
  const [step, setStep] = useState<"info" | "payment">("info");
  const [expiry, setExpiry] = useState("");

  const subtotal = cart.reduce((sum, item) => sum + item.price, 0);
  const taxes = Math.round(subtotal * 0.12);
  const total = subtotal + taxes;

  const [form, setForm] = useState({
    firstName: "", lastName: "", email: "", phone: "", nationality: "", passport: "", emergency: "",
  });
  const [agreed, setAgreed] = useState(false);
  const [payMethod, setPayMethod] = useState("card");

  const handleChange = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      <Stepper current={step === "info" ? 1 : 2} />

      <div className="max-w-2xl mx-auto mt-8">
        {step === "info" ? (
          <>
            <h1 className="mb-2" style={{ fontSize: "1.5rem", fontWeight: 600 }}>Traveler information</h1>
            <p className="text-muted-foreground mb-8" style={{ fontSize: "0.9375rem" }}>
              Please provide your details for the booking
            </p>

            <div className="bg-white rounded-2xl border border-border p-6 space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>First name</label>
                  <input
                    type="text"
                    value={form.firstName}
                    onChange={(e) => handleChange("firstName", e.target.value)}
                    placeholder="As on passport"
                    className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary"
                  />
                </div>
                <div>
                  <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>Last name</label>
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
                <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>Email address</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => handleChange("email", e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary"
                />
                <p className="text-muted-foreground mt-1" style={{ fontSize: "0.75rem" }}>
                  We&apos;ll send your booking confirmation here
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>Phone number</label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => handleChange("phone", e.target.value)}
                    placeholder="+1 234 567 890"
                    className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary"
                  />
                </div>
                <div>
                  <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>Nationality</label>
                  <input
                    type="text"
                    value={form.nationality}
                    onChange={(e) => handleChange("nationality", e.target.value)}
                    placeholder="e.g., United States"
                    className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                  Passport number <span className="text-muted-foreground" style={{ fontWeight: 400 }}>(optional)</span>
                </label>
                <input
                  type="text"
                  value={form.passport}
                  onChange={(e) => handleChange("passport", e.target.value)}
                  placeholder="For visa processing if needed"
                  className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary"
                />
              </div>

              <div>
                <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>Emergency contact</label>
                <input
                  type="text"
                  value={form.emergency}
                  onChange={(e) => handleChange("emergency", e.target.value)}
                  placeholder="Name and phone number"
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
            <h1 className="mb-2" style={{ fontSize: "1.5rem", fontWeight: 600 }}>Payment</h1>
            <p className="text-muted-foreground mb-8" style={{ fontSize: "0.9375rem" }}>
              Choose your payment method and confirm your booking
            </p>

            <div className="bg-white rounded-2xl border border-border p-6 space-y-6">
              {/* Payment method */}
              <div>
                <label className="block mb-3" style={{ fontSize: "0.875rem" }}>Payment method</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "card", label: "Credit Card", icon: CreditCard },
                    { id: "paypal", label: "PayPal", icon: ShieldCheck },
                    { id: "apple", label: "Apple Pay", icon: ShieldCheck },
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setPayMethod(m.id)}
                      className={`p-3 rounded-xl border text-center transition-colors ${
                        payMethod === m.id
                          ? "border-primary bg-secondary text-primary"
                          : "border-border hover:bg-muted"
                      }`}
                      style={{ fontSize: "0.8125rem" }}
                    >
                      <m.icon className="w-5 h-5 mx-auto mb-1" />
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {payMethod === "card" && (
                <div className="space-y-4">
                  <div>
                    <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>Card number</label>
                    <input
                      type="text"
                      placeholder="1234 5678 9012 3456"
                      className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>Expiry</label>
                      <ExpiryPicker value={expiry} onChange={setExpiry} />
                    </div>
                    <div>
                      <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>CVC</label>
                      <input
                        type="text"
                        placeholder="123"
                        className="w-full px-4 py-3 rounded-xl border border-border bg-input-background focus:outline-primary"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Order summary */}
              <div className="bg-muted rounded-xl p-4 space-y-2" style={{ fontSize: "0.875rem" }}>
                <div className="flex justify-between"><span>Currency</span><span>USD ($)</span></div>
                <div className="flex justify-between"><span>Subtotal</span><span>${subtotal}</span></div>
                <div className="flex justify-between"><span>Taxes & fees</span><span>${taxes}</span></div>
                <div className="flex justify-between border-t border-border pt-2" style={{ fontWeight: 600 }}>
                  <span>Total</span><span className="text-primary">${total}</span>
                </div>
              </div>

              {/* Agreement */}
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded accent-primary"
                />
                <span className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>
                  I agree to the cancellation and refund policies for all items in my trip. I understand that each item may have different cancellation terms.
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
                onClick={() => {
                  clearCart();
                  router.push("/confirmation");
                }}
                disabled={!agreed}
                className={`flex-1 py-3.5 rounded-xl flex items-center justify-center gap-2 transition-colors ${
                  agreed
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground cursor-not-allowed"
                }`}
                style={{ fontWeight: 500 }}
              >
                <ShieldCheck className="w-4 h-4" /> Confirm booking
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
