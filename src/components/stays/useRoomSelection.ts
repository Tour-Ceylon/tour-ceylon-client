"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  cleanRoomTypeName,
  computeEffectiveRoomPrice,
  type StayRatePlan,
  type UiHotelRoomOption,
} from "@/lib/mappers/listings";
import type { CurrencyCode } from "@/lib/api/types";
import { nightsBetween, roundMoney } from "@/lib/pricing/bookingTotals";

/**
 * ONE SOURCE OF TRUTH FOR "WHICH ROOMS DID THE GUEST PICK".
 *
 * The stay page used to answer that question twice. The room cards read
 * `roomQuantities[id] ?? (id === selectedVariantId ? 1 : 0)` and the sidebar
 * read the same expression through a second, subtly different availability
 * lookup. The two copies drifted: a card could say "0 rooms" while the sidebar
 * billed for one, and the `?? selectedVariantId ? 1 : 0` fallback invented a
 * selection nobody had made — the page opened already claiming "1x <default
 * room>" because the parent auto-selected a default variant on mount.
 *
 * This hook is the only place a quantity or a capacity is computed now.
 * RoomCard and BookingSidebar both render from the object it returns and never
 * derive either number themselves, so there is no second copy left to drift.
 *
 * THE RULES, in one place:
 *   - Nothing is selected until the guest selects it. `{}` is the initial state.
 *   - A room is selected iff `selections[id] > 0`. There is no other flag.
 *   - A room with no usable price (0, null, NaN) cannot be selected at all, so
 *     it can never reach a total.
 *   - Quantities are clamped to `min(availableCount, listed units)` on the way
 *     in, so no caller can store a quantity the property cannot honour.
 *   - Changing dates clears the selection; a fresh availability feed clamps it.
 */

/** What the guest may actually book for the chosen dates. */
export interface RoomAvailability {
  /** Bookable units: `min(listed units, units free for these dates)`. */
  capacity: number;
  /** Units the property lists for this room type, independent of dates. */
  listedUnits: number;
  /** True only when the availability feed actually reported this room type. */
  known: boolean;
  /**
   * Sold out for the chosen dates.
   *
   * False when `known` is false. A room the feed never mentioned is a lookup
   * miss — a name that did not line up — not a room with nothing left, and
   * counting those as sold out is what inflated the "N room types have already
   * sold out" banner and greyed out bookable rooms.
   */
  isSoldOut: boolean;
}

/** One selected room, resolved against current availability. */
export interface RoomSelectionEntry {
  option: UiHotelRoomOption;
  qty: number;
  availability: RoomAvailability;
  currency: CurrencyCode;
  ratePlan: StayRatePlan;
  /** Effective per-night price for 1 unit (after room discounts + rate plan). */
  effectivePrice: number;
  /** Original base per-night price for 1 unit before discounts. */
  originalPrice: number;
  /** `effectivePrice x qty` for one night, in `currency`. Never mixed with another. */
  lineTotal: number;
}

/** Per-night subtotal for one currency. Currencies are never added together. */
export interface CurrencySubtotal {
  currency: CurrencyCode;
  perNight: number;
}

export interface RoomSelection {
  /** roomId -> quantity. Only ever holds quantities >= 1. */
  selections: Record<string, number>;
  /** The selected rooms in list order, resolved against availability. */
  summary: RoomSelectionEntry[];
  /** Per-night subtotal per currency, in first-selected order. */
  currencySubtotals: CurrencySubtotal[];
  /** Currencies present in the selection. More than one blocks a reservation. */
  currencies: CurrencyCode[];
  /** Total rooms across every selected room type. */
  totalRooms: number;
  /** True once at least one priced room is selected. */
  hasSelection: boolean;
  /** `"2x Deluxe Room, 1x Standard Room"`, or `null` when nothing is selected. */
  label: string | null;
  /** First selected room id, for keeping `selectedVariantId` in sync. */
  selectedRoomId: string | null;
  qtyOf: (roomId: string) => number;
  isSelected: (roomId: string) => boolean;
  ratePlanOf: (roomId: string) => StayRatePlan;
  setRatePlan: (roomId: string, plan: StayRatePlan) => void;
  availabilityOf: (option: UiHotelRoomOption) => RoomAvailability;
  /** Select at quantity 1. No-op for an unpriced or sold-out room. */
  select: (option: UiHotelRoomOption) => void;
  /** Set an exact quantity. Clamped to capacity; 0 (or less) deselects. */
  setQty: (option: UiHotelRoomOption, qty: number) => void;
  /** Deselect one room. */
  remove: (roomId: string) => void;
  /** Deselect everything. */
  clear: () => void;
}

/** Units the property lists for this room type, before availability. */
export function roomListedUnits(option: UiHotelRoomOption): number {
  const candidates = [option?.count, option?.total_units, option?.memberIds?.length];
  for (const candidate of candidates) {
    if (typeof candidate === "number" && candidate > 0) return candidate;
  }
  return 1;
}

/** A room is bookable only when it carries a real, positive price. */
export function roomHasPrice(option: UiHotelRoomOption): boolean {
  const price = Number(option?.price);
  return Number.isFinite(price) && price > 0;
}

/**
 * THE availability lookup. Both the cards and the sidebar call this one.
 *
 * `/stays/availability` keys its rows by room-type *name*, while a room option
 * here is keyed by variant id, so the lookup has to try several spellings: the
 * raw name, the cleaned display name (`cleanRoomTypeName` rewrites "BedRoom" to
 * "Standard Room"), and finally the id for the no-variants case where option id
 * and room-type id coincide. The two former copies of this walked different
 * subsets of those keys and disagreed about what was sold out.
 */
export function resolveRoomAvailability(
  option: UiHotelRoomOption,
  availabilityMap: Record<string, number>
): RoomAvailability {
  const listedUnits = roomListedUnits(option);
  const name = String(option?.name ?? "");
  const keys = [
    option?.roomTypeId,
    name.toLowerCase().trim(),
    cleanRoomTypeName(name).toLowerCase().trim(),
    option?.id,
  ];

  let reported: number | undefined;
  for (const key of keys) {
    if (!key) continue;
    const value = availabilityMap?.[key];
    if (typeof value === "number") {
      reported = value;
      break;
    }
  }

  if (reported === undefined) {
    return { capacity: listedUnits, listedUnits, known: false, isSoldOut: false };
  }

  const capacity = Math.max(0, Math.min(listedUnits, reported));
  return { capacity, listedUnits, known: true, isSoldOut: capacity === 0 };
}

/**
 * Nights between two `YYYY-MM-DD` dates.
 *
 * Delegates to the pricing module so the sidebar and every screen downstream
 * of it count nights with the same function — the stay page and the cart
 * disagreeing about the length of a stay is exactly the bug this avoids.
 */
export function countNights(checkInDate: string, checkOutDate: string): number {
  return nightsBetween(checkInDate, checkOutDate);
}

export function useRoomSelection({
  roomOptions,
  availabilityMap,
  policies,
  /**
   * Changing this clears the selection — the stay page passes the date range,
   * because a selection made against one set of nights says nothing about
   * another.
   */
  resetKey,
}: {
  roomOptions: UiHotelRoomOption[];
  availabilityMap: Record<string, number>;
  policies?: Record<string, any> | null;
  resetKey: string;
}): RoomSelection {
  const [selections, setSelections] = useState<Record<string, number>>({});
  const [ratePlans, setRatePlans] = useState<Record<string, StayRatePlan>>({});

  const availabilityOf = useCallback(
    (option: UiHotelRoomOption) => resolveRoomAvailability(option, availabilityMap),
    [availabilityMap]
  );

  /* Dates changed: drop the selection rather than carry quantities that were
     priced and counted against different nights. */
  const lastResetKey = useRef(resetKey);
  useEffect(() => {
    if (lastResetKey.current === resetKey) return;
    lastResetKey.current = resetKey;
    setSelections((prev) => (Object.keys(prev).length === 0 ? prev : {}));
  }, [resetKey]);

  /* Availability (or the room list) reloaded: clamp what is still selected and
     drop anything that no longer exists, lost its price, or sold out. Returning
     `prev` unchanged when nothing moved keeps this from looping. */
  useEffect(() => {
    setSelections((prev) => {
      const entries = Object.entries(prev);
      if (entries.length === 0) return prev;

      let changed = false;
      const next: Record<string, number> = {};

      entries.forEach(([roomId, qty]) => {
        const option = roomOptions.find((candidate) => candidate.id === roomId);
        if (!option || !roomHasPrice(option)) {
          changed = true;
          return;
        }
        const { capacity } = resolveRoomAvailability(option, availabilityMap);
        const clamped = Math.max(0, Math.min(capacity, qty));
        if (clamped <= 0) {
          changed = true;
          return;
        }
        if (clamped !== qty) changed = true;
        next[roomId] = clamped;
      });

      return changed ? next : prev;
    });
  }, [roomOptions, availabilityMap]);

  const select = useCallback(
    (option: UiHotelRoomOption) => {
      if (!option?.id || !roomHasPrice(option)) return;
      const { capacity } = resolveRoomAvailability(option, availabilityMap);
      if (capacity <= 0) return;
      setSelections((prev) => (prev[option.id] > 0 ? prev : { ...prev, [option.id]: 1 }));
    },
    [availabilityMap]
  );

  const setQty = useCallback(
    (option: UiHotelRoomOption, qty: number) => {
      if (!option?.id || !roomHasPrice(option)) return;
      const { capacity } = resolveRoomAvailability(option, availabilityMap);
      setSelections((prev) => {
        const clamped = Math.max(0, Math.min(capacity, Math.floor(Number(qty) || 0)));
        if (clamped === (prev[option.id] ?? 0)) return prev;
        const next = { ...prev };
        if (clamped <= 0) delete next[option.id];
        else next[option.id] = clamped;
        return next;
      });
    },
    [availabilityMap]
  );

  const remove = useCallback((roomId: string) => {
    setSelections((prev) => {
      if (!(roomId in prev)) return prev;
      const next = { ...prev };
      delete next[roomId];
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setSelections((prev) => (Object.keys(prev).length === 0 ? prev : {}));
  }, []);

  const ratePlanOf = useCallback(
    (roomId: string): StayRatePlan => ratePlans[roomId] ?? "standard",
    [ratePlans]
  );

  const setRatePlan = useCallback((roomId: string, plan: StayRatePlan) => {
    setRatePlans((prev) => (prev[roomId] === plan ? prev : { ...prev, [roomId]: plan }));
  }, []);

  /* Room-list order, so the sidebar lists rooms in the order they appear on the
     page and `selectedRoomId` is stable rather than insertion-dependent. */
  const summary = useMemo<RoomSelectionEntry[]>(() => {
    return roomOptions
      .map((option) => {
        const qty = selections[option.id] ?? 0;
        if (qty <= 0 || !roomHasPrice(option)) return null;
        const availability = resolveRoomAvailability(option, availabilityMap);
        const safeQty = Math.min(qty, availability.capacity);
        if (safeQty <= 0) return null;
        const ratePlan = ratePlans[option.id] ?? "standard";
        const priced = computeEffectiveRoomPrice(
          option.price,
          option.discounts,
          ratePlan,
          policies
        );
        const effectivePrice = priced.effectivePrice > 0 ? priced.effectivePrice : Number(option.price);
        return {
          option,
          qty: safeQty,
          availability,
          currency: option.currency,
          ratePlan,
          effectivePrice,
          originalPrice: priced.originalBasePrice > 0 ? priced.originalBasePrice : Number(option.price),
          lineTotal: roundMoney(effectivePrice * safeQty),
        };
      })
      .filter((entry): entry is RoomSelectionEntry => entry !== null);
  }, [roomOptions, selections, availabilityMap, ratePlans, policies]);

  const currencySubtotals = useMemo<CurrencySubtotal[]>(() => {
    const order: CurrencyCode[] = [];
    const totals = new Map<CurrencyCode, number>();
    summary.forEach((entry) => {
      if (!totals.has(entry.currency)) order.push(entry.currency);
      totals.set(entry.currency, roundMoney((totals.get(entry.currency) ?? 0) + entry.lineTotal));
    });
    return order.map((currency) => ({ currency, perNight: totals.get(currency) ?? 0 }));
  }, [summary]);

  const qtyOf = useCallback((roomId: string) => selections[roomId] ?? 0, [selections]);
  const isSelected = useCallback((roomId: string) => (selections[roomId] ?? 0) > 0, [selections]);

  return {
    selections,
    summary,
    currencySubtotals,
    currencies: currencySubtotals.map((subtotal) => subtotal.currency),
    totalRooms: summary.reduce((sum, entry) => sum + entry.qty, 0),
    hasSelection: summary.length > 0,
    label:
      summary.length > 0
        ? summary.map((entry) => `${entry.qty}x ${entry.option.name}`).join(", ")
        : null,
    selectedRoomId: summary[0]?.option.id ?? null,
    qtyOf,
    isSelected,
    ratePlanOf,
    setRatePlan,
    availabilityOf,
    select,
    setQty,
    remove,
    clear,
  };
}
