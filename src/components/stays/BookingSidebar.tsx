"use client";

import React from "react";
import { BedDouble, Calendar, Check, Info, Moon, ShieldCheck, X } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/mappers/listings";
import { countNights, type RoomSelection } from "./useRoomSelection";
import { TAX_LABEL, applyTax } from "@/lib/pricing/bookingTotals";

/**
 * The sticky booking card.
 *
 * It renders `selection` and nothing else. Every number here — which rooms,
 * how many, what they cost — is the same object the cards render, so the card
 * and the sidebar cannot say different things about the same room. The card
 * used to invent a quantity of 1 for the page's default variant, which is how
 * it came to read "1x Deluxe Room / Total LKR 0" beside a card showing
 * "0 rooms / LKR 120.31".
 *
 * Nights are a display concern here. `price` in the cart payload stays what it
 * has always been — the per-night room subtotal — because cart, checkout and
 * the booking inquiry all read that field.
 *
 * THE TOTAL SHOWN HERE IS THE TOTAL THE CART SHOWS. Both are
 * `rooms x nights + 12% tax`, computed from the one `TAX_RATE` in
 * `lib/pricing/bookingTotals`. This card used to stop at `rooms x nights` and
 * claim taxes were "Included", while the checkout then added 12% on top — so
 * the guest was quoted one number here and charged another two screens later.
 */
function getTodayLocalIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getNextDayIso(isoDate: string): string {
  const parsed = Date.parse(`${isoDate}T00:00:00Z`);
  if (!Number.isFinite(parsed)) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const y = tomorrow.getFullYear();
    const m = String(tomorrow.getMonth() + 1).padStart(2, "0");
    const d = String(tomorrow.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return new Date(parsed + 86_400_000).toISOString().slice(0, 10);
}

export function BookingSidebar({
  selection,
  checkInDate,
  checkOutDate,
  onCheckInChange,
  onCheckOutChange,
  guestCount,
  onGuestCountChange,
  maxGuests,
  guestCeiling = 0,
  allRoomsSoldOut,
  inCart,
  onReserve,
  addOnsTotal = 0,
}: {
  selection: RoomSelection;
  checkInDate: string;
  checkOutDate: string;
  onCheckInChange: (value: string) => void;
  onCheckOutChange: (value: string) => void;
  guestCount: number;
  onGuestCountChange: (value: number) => void;
  /** Total guest capacity of the currently selected rooms. 0 when nothing is selected. */
  maxGuests: number;
  /** Silent upper cap for the Guests stepper (+ turns grey/disabled at this number). */
  guestCeiling?: number;
  allRoomsSoldOut: boolean;
  inCart: boolean;
  onReserve: () => void;
  /** Selected optional add-ons, in the room currency; added to the subtotal before tax. */
  addOnsTotal?: number;
}) {
  const todayIso = getTodayLocalIso();
  const nextDayAfterCheckIn = getNextDayIso(checkInDate >= todayIso ? checkInDate : todayIso);
  const nights = countNights(checkInDate, checkOutDate);
  const { summary, currencySubtotals, hasSelection } = selection;

  /* Rooms priced in different currencies cannot be added up, and the cart
     carries a single `price` with a single currency, so the honest thing is to
     stop here rather than send a meaningless sum downstream. */
  const hasMixedCurrencies = currencySubtotals.length > 1;
  const reserveDisabled = allRoomsSoldOut || !hasSelection || hasMixedCurrencies;

  return (
    <div className="relative min-w-0">
      <div className="lg:sticky lg:top-[calc(var(--navbar-pinned-top)_+_1.5rem)] min-w-0 bg-card rounded-[var(--radius-card)] border border-border p-6 shadow-xl shadow-primary/10 overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-primary to-accent" />

        {/* Price header — empty until the guest actually picks something */}
        <div className="mb-6">
          {hasSelection ? (
            <>
              <div className="text-sm font-bold text-muted-foreground mb-1">
                {selection.totalRooms === 1 ? "Price per night" : "Price per night, all rooms"}
              </div>
              <div className="space-y-1">
                {currencySubtotals.map((subtotal) => (
                  <div
                    key={subtotal.currency}
                    className="text-2xl sm:text-3xl font-extrabold text-primary break-words"
                  >
                    {formatCurrency(subtotal.perNight, subtotal.currency)}
                  </div>
                ))}
              </div>
              <div className="text-xs font-medium text-muted-foreground mt-1 flex flex-wrap items-center gap-1 min-w-0 break-words">
                <Info className="w-3 h-3 shrink-0 text-primary" /> Before taxes and fees
              </div>
            </>
          ) : (
            <>
              <div className="text-sm font-bold text-muted-foreground mb-1">Your stay</div>
              <div className="text-lg font-extrabold text-foreground break-words">
                Select a room to see your price
              </div>
              <div className="text-xs font-medium text-muted-foreground mt-1 break-words">
                Pick a room below and it will appear here.
              </div>
            </>
          )}
        </div>

        {/* Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
          <div className="p-2 border border-border rounded-[var(--radius-control)] bg-muted/40">
            <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">
              Check-In
            </label>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground min-w-0">
              <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
              <input
                type="date"
                value={checkInDate}
                min={todayIso}
                onChange={(event) => onCheckInChange(event.target.value)}
                className="w-full min-w-0 max-w-full bg-transparent border-0 font-bold text-xs text-foreground p-0 focus:outline-none cursor-pointer"
              />
            </div>
          </div>
          <div className="p-2 border border-border rounded-[var(--radius-control)] bg-muted/40">
            <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">
              Check-Out
            </label>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground min-w-0">
              <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
              <input
                type="date"
                value={checkOutDate}
                min={nextDayAfterCheckIn}
                onChange={(event) => onCheckOutChange(event.target.value)}
                className="w-full min-w-0 max-w-full bg-transparent border-0 font-bold text-xs text-foreground p-0 focus:outline-none cursor-pointer"
              />
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border mb-6 bg-muted/40 flex flex-col gap-3">
          {/* Selected rooms, one line each, each removable */}
          <div className="flex flex-col gap-2 pb-3 border-b border-border">
            <div className="flex items-center justify-between gap-3 min-w-0">
              <div className="text-sm font-bold text-foreground shrink-0">
                {summary.length > 1 ? "Your rooms" : "Your room"}
              </div>
              {summary.length > 0 && (
                <button
                  type="button"
                  onClick={selection.clear}
                  className="text-[11px] font-bold text-muted-foreground hover:text-destructive transition-colors shrink-0"
                >
                  Clear all
                </button>
              )}
            </div>

            {summary.length === 0 ? (
              <div className="flex items-start gap-2 text-xs font-medium text-muted-foreground">
                <BedDouble className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span className="break-words">No rooms selected yet</span>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {summary.map((entry) => (
                  <li
                    key={entry.option.id}
                    className="flex items-start justify-between gap-2 min-w-0"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-primary break-words">
                        {entry.qty}x {entry.option.name}
                      </div>
                      <div className="text-[11px] font-medium text-muted-foreground break-words">
                        {formatCurrency(entry.effectivePrice, entry.currency)} / night · up to{" "}
                        {(Number(entry.option.maxGuests) || 2) * entry.qty} guests
                        {entry.ratePlan === "non_refundable" ? " · Non-refundable" : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="inline-flex items-center gap-1 rounded border border-border bg-card px-1 py-0.5">
                        <button
                          type="button"
                          onClick={() => selection.setQty(entry.option, entry.qty - 1)}
                          aria-label={`One fewer ${entry.option.name}`}
                          className="w-5 h-5 rounded text-xs font-bold text-foreground/80 hover:bg-muted flex items-center justify-center"
                        >
                          -
                        </button>
                        <span className="min-w-[1.25rem] text-center text-xs font-bold text-foreground">
                          {entry.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => selection.setQty(entry.option, entry.qty + 1)}
                          disabled={entry.qty >= entry.availability.capacity}
                          aria-label={`One more ${entry.option.name}`}
                          className="w-5 h-5 rounded text-xs font-bold text-foreground/80 hover:bg-muted flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          +
                        </button>
                      </div>
                      <span className="text-sm font-bold text-foreground min-w-[3.2rem] text-right">
                        {formatCurrency(entry.lineTotal, entry.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => selection.remove(entry.option.id)}
                        aria-label={`Remove ${entry.option.name}`}
                        className="w-5 h-5 rounded flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Guests */}
          <div className="flex flex-wrap justify-between items-center gap-2 min-w-0">
            <div className="text-sm font-bold text-foreground shrink-0">Guests</div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onGuestCountChange(guestCount - 1)}
                disabled={guestCount <= 1}
                className="w-6 h-6 shrink-0 rounded bg-border text-foreground/80 font-bold text-xs flex items-center justify-center transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="One guest fewer"
              >
                -
              </button>
              <input
                type="number"
                min={1}
                max={guestCeiling > 0 ? guestCeiling : undefined}
                value={guestCount}
                onWheel={(e) => (e.currentTarget as HTMLInputElement).blur()}
                onChange={(event) => onGuestCountChange(parseInt(event.target.value, 10))}
                className="w-12 h-6 shrink-0 min-w-0 text-center text-xs font-bold text-primary bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <span className="text-xs font-bold text-muted-foreground shrink-0">
                Guest{guestCount !== 1 ? "s" : ""}
              </span>
              <button
                type="button"
                onClick={() => onGuestCountChange(guestCount + 1)}
                disabled={allRoomsSoldOut || (guestCeiling > 0 && guestCount >= guestCeiling)}
                className="w-6 h-6 shrink-0 rounded bg-border text-foreground/80 font-bold text-xs flex items-center justify-center transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="One guest more"
              >
                +
              </button>
            </div>
          </div>
          {maxGuests > 0 && (
            <div className="text-[11px] font-medium text-muted-foreground break-words">
              Your selected room{selection.totalRooms !== 1 ? "s sleep" : " sleeps"} up to{" "}
              {maxGuests} guest{maxGuests !== 1 ? "s" : ""}.
            </div>
          )}
        </div>

        <div className="space-y-3">
          <Button
            type="button"
            disabled={reserveDisabled}
            onClick={onReserve}
            withFill={!reserveDisabled && !inCart}
            className={cn(
              "w-full min-h-14 h-auto py-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-[11px] sm:text-xs tracking-[0.12em] sm:tracking-[0.2em] shadow-xl shadow-primary/20",
              reserveDisabled
                ? "bg-border text-muted-foreground/70 border border-border cursor-not-allowed shadow-none"
                : inCart &&
                  "bg-[var(--forest-green)]/10 text-[color:var(--forest-green)] border border-[var(--forest-green)]/30 hover:bg-[var(--forest-green)]/15"
            )}
          >
            {allRoomsSoldOut ? (
              "Sold Out for Selected Dates"
            ) : !hasSelection ? (
              "Select a Room to Continue"
            ) : hasMixedCurrencies ? (
              "Rooms Priced in Different Currencies"
            ) : inCart ? (
              <>
                <Check className="w-4 h-4 stroke-[3px]" /> Update Booking & Continue
              </>
            ) : (
              "Reserve Now"
            )}
          </Button>
          {hasMixedCurrencies ? (
            <div className="text-center text-xs font-medium text-destructive break-words">
              Rooms billed in different currencies can&apos;t be reserved together. Keep the rooms
              that share one currency.
            </div>
          ) : (
            <div className="text-center text-xs font-medium text-muted-foreground">
              You won&apos;t be charged yet
            </div>
          )}
        </div>

        {/* Breakdown — only once there is something to break down */}
        {hasSelection && (
          <div className="mt-6 pt-6 border-t border-border space-y-3">
            {currencySubtotals.map((subtotal) => (
              <div
                key={subtotal.currency}
                className="flex items-center justify-between gap-3 text-sm text-muted-foreground min-w-0"
              >
                <span className="shrink-0">
                  Base rate{currencySubtotals.length > 1 ? ` (${subtotal.currency})` : ""}
                </span>
                <span className="font-semibold min-w-0 text-right break-words">
                  {formatCurrency(subtotal.perNight, subtotal.currency)} / night
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground min-w-0">
              <span className="shrink-0 flex items-center gap-1.5">
                <Moon className="w-3.5 h-3.5 shrink-0 text-primary" /> Nights
              </span>
              <span className="font-semibold min-w-0 text-right break-words">
                {nights} night{nights !== 1 ? "s" : ""}
              </span>
            </div>
            {addOnsTotal > 0 && currencySubtotals.length === 1 && (
              <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground min-w-0">
                <span className="shrink-0">Add-ons</span>
                <span className="font-semibold min-w-0 text-right break-words">
                  +{formatCurrency(addOnsTotal, currencySubtotals[0].currency)}
                </span>
              </div>
            )}
            {currencySubtotals.map((subtotal) => (
              <div
                key={`subtotal-${subtotal.currency}`}
                className="flex items-center justify-between gap-3 text-sm text-muted-foreground min-w-0"
              >
                <span className="shrink-0">
                  Subtotal{currencySubtotals.length > 1 ? ` (${subtotal.currency})` : ""}
                </span>
                <span className="font-semibold min-w-0 text-right break-words">
                  {formatCurrency(applyTax(subtotal.perNight * nights + (currencySubtotals.length === 1 ? addOnsTotal : 0)).subtotal, subtotal.currency)}
                </span>
              </div>
            ))}
            {/* The tax line used to read a hardcoded "$0.00" — a dollar sign
                beside LKR prices, for an amount the checkout does not charge.
                It is now the real 12% the checkout adds, in the room currency. */}
            {currencySubtotals.map((subtotal) => (
              <div
                key={`tax-${subtotal.currency}`}
                className="flex items-center justify-between gap-3 text-sm text-muted-foreground min-w-0"
              >
                <span className="shrink-0">
                  {TAX_LABEL}
                  {currencySubtotals.length > 1 ? ` (${subtotal.currency})` : ""}
                </span>
                <span className="font-semibold min-w-0 text-right break-words">
                  {formatCurrency(applyTax(subtotal.perNight * nights + (currencySubtotals.length === 1 ? addOnsTotal : 0)).taxes, subtotal.currency)}
                </span>
              </div>
            ))}
            {currencySubtotals.map((subtotal) => (
              <div
                key={`total-${subtotal.currency}`}
                className="flex items-center justify-between gap-3 text-base font-bold text-foreground pt-3 border-t border-border min-w-0"
              >
                <span className="shrink-0">
                  Total{currencySubtotals.length > 1 ? ` (${subtotal.currency})` : ""}
                </span>
                <span className="min-w-0 text-right break-words">
                  {formatCurrency(applyTax(subtotal.perNight * nights + (currencySubtotals.length === 1 ? addOnsTotal : 0)).total, subtotal.currency)}
                </span>
              </div>
            ))}
            <p className="text-[11px] font-medium text-muted-foreground break-words">
              {selection.totalRooms} room{selection.totalRooms !== 1 ? "s" : ""} x {nights} night
              {nights !== 1 ? "s" : ""}
            </p>
          </div>
        )}

        <div className="mt-4 p-3 bg-muted/40 rounded-lg border border-border/60 flex items-start gap-2.5 min-w-0">
          <ShieldCheck className="w-5 h-5 text-[color:var(--forest-green)] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h4 className="text-xs font-bold text-foreground">Secure Reservation</h4>
            <p className="text-[10px] text-muted-foreground leading-normal break-words">
              Your payment details are protected. Free cancellations are standard on most room
              bookings.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
