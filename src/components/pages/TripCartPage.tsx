"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTrip, isTravelDatePlaceholder } from "@/context/TripContext";
import { EmptyState } from "@/components/states";
import { formatCurrency } from "@/lib/mappers/listings";
import { TAX_LABEL, cartDisplayTotals, cartItemDisplayTotal, cartItemNights } from "@/lib/pricing/bookingTotals";
import { cn } from "@/components/ui/utils";
import { Stepper } from "@/components/Stepper";
import { SortableCartItem } from "@/components/SortableCartItem";
import { ArrowRight, Briefcase } from "lucide-react";
import { useAuth } from "@clerk/nextjs";
import { useAuthModal } from "@/components/auth/AuthModalProvider";
import { Button } from "@/components/ui/button";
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
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

export function TripCartPage() {
  const router = useRouter();
  const { cart, removeFromCart, updateCartItemDate, reorderCart, isHydrated } = useTrip();
  const { isSignedIn, isLoaded } = useAuth();
  const { openAuthModal } = useAuthModal();
  const [pendingCheckout, setPendingCheckout] = useState(false);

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

  const itemsNeedingDates = cart.filter(isTravelDatePlaceholder).length;

  const handleContinueToCheckout = () => {
    if (!isLoaded || itemsNeedingDates > 0) return;
    if (!isSignedIn) {
      setPendingCheckout(true);
      try {
        sessionStorage.setItem("trt_pending_checkout", "1");
      } catch {
        // Ignore storage restrictions
      }
      openAuthModal({ mode: 'sign-in' });
      return;
    }
    router.push("/checkout");
  };

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let resumeFromReload = false;
    try {
      resumeFromReload = sessionStorage.getItem("trt_pending_checkout") === "1";
    } catch {
      resumeFromReload = false;
    }
    if (pendingCheckout || (resumeFromReload && cart.length > 0 && itemsNeedingDates === 0)) {
      setPendingCheckout(false);
      try {
        sessionStorage.removeItem("trt_pending_checkout");
      } catch {
        // Ignore storage restrictions
      }
      router.push("/checkout");
    }
  }, [pendingCheckout, isLoaded, isSignedIn, cart.length, itemsNeedingDates, router]);

  /* One shared calculation for every booking screen. This page used to sum
     `item.price` straight, which is the *per-night* room subtotal, so a
     three-night stay was quoted here at a third of what the stay page showed. */
  const { hasMixedCurrencies, summaryCurrency, subtotal, taxes, total } =
    cartDisplayTotals(cart);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      <Stepper current={0} />

      <h1 className="mt-8 mb-2 text-3xl font-black tracking-tight" style={{ color: "#1A1A1A" }}>Trip Planner & Itinerary</h1>
      <p className="text-muted-foreground mb-8 font-bold uppercase text-[10px] tracking-widest opacity-60">
        {!isHydrated ? "Loading your planned trip..." : `${cart.length} item${cart.length !== 1 ? "s" : ""} in your planned trip`}
      </p>

      {!isHydrated ? (
        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <div className="h-32 bg-slate-100 animate-pulse rounded-2xl w-full border border-slate-200/60" />
            <div className="h-32 bg-slate-100 animate-pulse rounded-2xl w-full border border-slate-200/60" />
          </div>
          <div className="h-64 bg-slate-100 animate-pulse rounded-2xl w-full border border-slate-200/60" />
        </div>
      ) : cart.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="Your itinerary is waiting to be built"
          description="Browse stays, experiences, and more to start planning your perfect journey."
          actions={
            <Button
              size="lg"
              onClick={() => router.push("/browse")}
              className="uppercase tracking-widest"
            >
              Explore Sri Lanka
            </Button>
          }
        />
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
                      onDateChange={updateCartItemDate}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          </div>

          {/* Right: Itemized Booking Summary */}
          <div>
            <div className="sticky top-24 bg-white rounded-[var(--radius-card)] border border-border/60 p-8 space-y-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black tracking-tight">Booking Summary</h3>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                  {cart.length} {cart.length === 1 ? "Item" : "Items"}
                </span>
              </div>

              {/* Itemized Room & Reservation Details List */}
              <div className="space-y-3 pt-1 border-b border-border/40 pb-4">
                <h4 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-60">
                  Itemized Details
                </h4>
                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {cart.map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-3 text-[12px] p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-foreground truncate">{item.title}</p>
                        <p className="text-[10px] text-muted-foreground font-medium truncate">
                          {item.variantName || ((item.type as string) === "hotel" || item.type === "stay" ? "Standard Room Option" : item.location)}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-extrabold text-primary">
                          {formatCurrency(cartItemDisplayTotal(item), item.baseCurrency)}
                        </p>
                        {cartItemNights(item) > 1 && (
                          <p className="text-[10px] font-medium text-muted-foreground">
                            {formatCurrency(item.price, item.baseCurrency)} x {cartItemNights(item)} nights
                          </p>
                        )}
                        <button
                          onClick={() => removeFromCart(item.id)}
                          className="text-[10px] text-rose-500 hover:underline mt-0.5 inline-block"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3 text-foreground/80 font-medium" style={{ fontSize: "0.875rem" }}>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal ({cart.length} items)</span>
                  <span className="font-bold">
                    {summaryCurrency && !hasMixedCurrencies
                      ? formatCurrency(subtotal, summaryCurrency)
                      : "Mixed currencies"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{TAX_LABEL}</span>
                  <span className="font-bold">
                    {summaryCurrency && !hasMixedCurrencies
                      ? formatCurrency(taxes, summaryCurrency)
                      : "Calculated at checkout"}
                  </span>
                </div>
              </div>

              <div className="border-t border-border/60 pt-4 flex justify-between items-baseline">
                <span className="text-xl font-black">Total</span>
                <div className="text-right">
                    <span className="text-2xl font-black text-primary">
                    {summaryCurrency && !hasMixedCurrencies
                        ? formatCurrency(total, summaryCurrency)
                        : "Mixed currencies"}
                    </span>
                    <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-1">Prices shown in USD · settled securely via PayHere</p>
                </div>
              </div>

              <div className="pt-2">
                <h4 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-3 opacity-60">Cancellation Policies</h4>
                <div className="space-y-2">
                  {cart.map((item) => {
                    const rawPolicy = item.cancellation || "Free Cancellation";
                    const isFree = rawPolicy.toLowerCase().includes("free cancellation");
                    const summarized = rawPolicy.length > 30
                      ? isFree
                        ? "Free Cancellation"
                        : "Standard Policy"
                      : rawPolicy;

                    return (
                      <div key={item.id} className="flex items-center justify-between gap-2 border-b border-border/40 pb-2 last:border-0" style={{ fontSize: "0.75rem" }}>
                        <span className="text-muted-foreground font-bold truncate max-w-[110px]">{item.title}</span>
                        <span
                          title={rawPolicy}
                          className={cn(
                            "px-2.5 py-1 rounded-lg font-bold text-[10px] uppercase tracking-wider truncate max-w-[160px] text-right border",
                            isFree
                              ? "text-emerald-700 bg-emerald-50 border-emerald-200/60"
                              : "text-amber-700 bg-amber-50 border-amber-200/60"
                          )}
                        >
                          {summarized}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <Button
                size="lg"
                variant="primary"
                onClick={handleContinueToCheckout}
                disabled={itemsNeedingDates > 0}
                className="w-full uppercase tracking-widest"
              >
                Proceed to Checkout <ArrowRight className="w-5 h-5" />
              </Button>
              {itemsNeedingDates > 0 && (
                <p className="text-center text-amber-700" style={{ fontSize: "0.75rem" }}>
                  Choose dates for {itemsNeedingDates} item{itemsNeedingDates !== 1 ? "s" : ""} above before checking out.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
