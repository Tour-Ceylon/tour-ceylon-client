"use client";

import { useRouter } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { formatCurrency } from "@/lib/mappers/listings";
import { Stepper } from "@/components/Stepper";
import { PolicyChips } from "@/components/PolicyChips";
import { Trash2, Edit, CalendarDays, ArrowRight, ShoppingCart } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { dispatchOpenAuthModal } from "@/components/auth/AuthModalProvider";

export function TripCartPage() {
  const router = useRouter();
  const { cart, removeFromCart } = useTrip();
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const { isSignedIn } = useAuth();

  const handleContinueToCheckout = () => {
    if (!isSignedIn) {
      dispatchOpenAuthModal({ mode: "sign-in", redirectTo: "/checkout" });
      return;
    }
    router.push("/checkout");
  };

  const cartCurrencies = Array.from(new Set(cart.map((item) => item.baseCurrency)));
  const hasMixedCurrencies = cartCurrencies.length > 1;
  const summaryCurrency = cartCurrencies[0];
  const subtotal = cart.reduce((sum, item) => sum + item.price, 0);
  const taxes = Math.round(subtotal * 0.12);
  const total = subtotal + taxes;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      <Stepper current={0} />

      <h1 className="mt-8 mb-2" style={{ fontSize: "1.5rem", fontWeight: 600 }}>Your Trip Cart</h1>
      <p className="text-muted-foreground mb-8" style={{ fontSize: "0.9375rem" }}>
        {cart.length} item{cart.length !== 1 ? "s" : ""} in your itinerary
      </p>

      {cart.length === 0 ? (
        <div className="text-center py-20">
          <ShoppingCart className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
          <h2 style={{ fontSize: "1.125rem" }}>Your trip cart is empty</h2>
          <p className="text-muted-foreground mt-1 mb-6" style={{ fontSize: "0.9375rem" }}>
            Browse stays, experiences, and more to build your itinerary
          </p>
          <button
            onClick={() => router.push("/browse")}
            className="px-6 py-3 rounded-xl bg-primary text-primary-foreground"
          >
            Start browsing
          </button>
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left: Items */}
          <div className="lg:col-span-2 space-y-4">
            {cart.map((item, idx) => (
              <div key={item.id} className="bg-white rounded-2xl border border-border p-5">
                <div className="flex gap-4">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-muted shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-primary bg-secondary px-2 py-0.5 rounded-full" style={{ fontSize: "0.6875rem" }}>
                          Day {idx + 1} · {item.type.charAt(0).toUpperCase() + item.type.slice(1)}
                        </span>
                        <h3 className="mt-1" style={{ fontSize: "0.9375rem" }}>{item.title}</h3>
                        <p className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>{item.location}</p>
                      </div>
                      <p className="text-primary shrink-0" style={{ fontSize: "1rem", fontWeight: 600 }}>
                        {formatCurrency(item.price, item.baseCurrency)}
                      </p>
                    </div>

                    <div className="mt-3">
                      <PolicyChips items={item.cancellation ? [item.cancellation] : ["Free cancellation"]} />
                    </div>

                    <div className="flex gap-3 mt-3">
                      <button className="flex items-center gap-1 text-muted-foreground hover:text-foreground" style={{ fontSize: "0.75rem" }}>
                        <Edit className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button className="flex items-center gap-1 text-muted-foreground hover:text-foreground" style={{ fontSize: "0.75rem" }}>
                        <CalendarDays className="w-3.5 h-3.5" /> Change date
                      </button>
                      <button
                        onClick={() => setConfirmRemove(item.id)}
                        className="flex items-center gap-1 text-muted-foreground hover:text-destructive"
                        style={{ fontSize: "0.75rem" }}
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>
                  </div>
                </div>

                {confirmRemove === item.id && (
                  <div className="mt-4 p-4 bg-destructive/5 rounded-xl border border-destructive/20">
                    <p style={{ fontSize: "0.875rem" }}>Remove &ldquo;{item.title}&rdquo; from your trip?</p>
                    <div className="flex gap-2 mt-3">
                      <button
                        onClick={() => { removeFromCart(item.id); setConfirmRemove(null); }}
                        className="px-4 py-1.5 rounded-lg bg-destructive text-destructive-foreground"
                        style={{ fontSize: "0.8125rem" }}
                      >
                        Remove
                      </button>
                      <button
                        onClick={() => setConfirmRemove(null)}
                        className="px-4 py-1.5 rounded-lg border border-border hover:bg-muted"
                        style={{ fontSize: "0.8125rem" }}
                      >
                        Keep it
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Right: Summary */}
          <div>
            <div className="sticky top-24 bg-white rounded-2xl border border-border p-6 space-y-4">
              <h3 style={{ fontSize: "1rem", fontWeight: 500 }}>Booking summary</h3>

              <div className="space-y-2 text-foreground/80" style={{ fontSize: "0.875rem" }}>
                <div className="flex justify-between">
                  <span>Subtotal ({cart.length} items)</span>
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
              </div>

              <div className="border-t border-border pt-3 flex justify-between" style={{ fontSize: "1.125rem", fontWeight: 600 }}>
                <span>Total</span>
                <span className="text-primary">
                  {summaryCurrency && !hasMixedCurrencies
                    ? formatCurrency(total, summaryCurrency)
                    : "Mixed currencies"}
                </span>
              </div>

              <div className="pt-2">
                <h4 className="text-muted-foreground mb-2" style={{ fontSize: "0.75rem" }}>Policies per item</h4>
                <div className="space-y-1">
                  {cart.map((item) => (
                    <div key={item.id} className="flex items-center gap-2" style={{ fontSize: "0.6875rem" }}>
                      <span className="text-muted-foreground truncate">{item.title}</span>
                      <span className="text-green-700 bg-green-50 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                        {item.cancellation ?? "Policy available on detail page"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                onClick={handleContinueToCheckout}
                className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground flex items-center justify-center gap-2"
                style={{ fontWeight: 500 }}
              >
                Continue to traveler info <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
