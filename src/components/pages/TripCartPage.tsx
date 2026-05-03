"use client";

import { useRouter } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { formatCurrency } from "@/lib/mappers/listings";
import { Stepper } from "@/components/Stepper";
import { SortableCartItem } from "@/components/SortableCartItem";
import { ArrowRight, ShoppingCart } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { dispatchOpenAuthModal } from "@/components/auth/AuthModalProvider";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

export function TripCartPage() {
  const router = useRouter();
  const { cart, removeFromCart, reorderCart } = useTrip();
  const { isSignedIn } = useAuth();

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (active.id !== over?.id) {
      reorderCart(String(active.id), String(over?.id));
    }
  };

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
          <div className="lg:col-span-2">
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext 
                items={cart.map(item => item.id)} 
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-4">
                  {cart.map((item, idx) => (
                    <SortableCartItem
                      key={item.id}
                      item={item}
                      index={idx}
                      onRemove={removeFromCart}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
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
