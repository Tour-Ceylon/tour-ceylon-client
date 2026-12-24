import type { CurrencyCode } from "@/lib/api/types";
import { LKR_TO_USD_RATE } from "@/lib/mappers/listings";

/**
 * ONE PLACE WHERE A DISPLAYED BOOKING TOTAL IS CALCULATED.
 *
 * Five screens show the price of the same booking — the stay page's sidebar,
 * the cart, the contact step, the payment step and the confirmation — and each
 * of them used to do its own arithmetic. They disagreed in two ways:
 *
 *   1. NIGHTS WERE DROPPED after the stay page. The sidebar multiplies the room
 *      subtotal by the number of nights; every screen after it summed
 *      `item.price`, which is the *per-night* room subtotal. A three-night stay
 *      lost two thirds of its price between the stay page and the cart.
 *
 *   2. ROOMS WERE COUNTED TWICE on the confirmation. It computed
 *      `price * travelCount`, but `price` is already `unit price x rooms` and
 *      `travelCount` *is* that room count. Two rooms at LKR 120.31 showed as
 *      240.62 in the cart and 481.24 on the confirmation.
 *
 * Every display surface now goes through `cartDisplayTotals` — or, for the stay
 * page's sidebar, which prices a selection rather than a cart, through the same
 * `applyTax` those totals are built on — so the five screens cannot drift again.
 *
 * THE SERVER IS THE SOURCE OF TRUTH FOR WHAT IS STORED. `createBookingInquiry` no
 * longer sends `subtotal` or `total`: the server works them out from the cart lines
 * with the same rule used here (stay: price x nights; other lines: price x travelers;
 * plus 12% tax) and returns them, and the confirmation page shows the server's figure.
 * These helpers only decide what is shown BEFORE the request is sent.
 */

/** The rate the checkout, contact and payment screens add on top of a subtotal. */
export const TAX_RATE = 0.12;

/** Human label for the tax line, so the five screens word it identically. */
export const TAX_LABEL = "Taxes & fees (12%)";

/** Currency amounts are rounded to cents, never to whole units. */
export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

/**
 * The three figures every summary shows, derived from a pre-tax subtotal.
 *
 * The stay sidebar and the cart both go through this, so their totals are
 * identical to the cent rather than "the same formula, written twice".
 */
export function applyTax(subtotalBeforeTax: number): {
  subtotal: number;
  taxes: number;
  total: number;
} {
  const subtotal = roundMoney(subtotalBeforeTax);
  const taxes = roundMoney(subtotal * TAX_RATE);
  return { subtotal, taxes, total: roundMoney(subtotal + taxes) };
}

/** Nights between two `YYYY-MM-DD` dates. At least 1, so a price is never 0x. */
export function nightsBetween(
  checkInDate: string | null | undefined,
  checkOutDate: string | null | undefined
): number {
  if (!checkInDate || !checkOutDate) return 1;
  const start = Date.parse(`${checkInDate}T00:00:00Z`);
  const end = Date.parse(`${checkOutDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 1;
  const nights = Math.round((end - start) / 86_400_000);
  return nights > 0 ? nights : 1;
}

/**
 * Nights this cart line is priced over.
 *
 * Only the stay page writes `checkInDate` / `checkOutDate`, so every other kind
 * of item (tours, safaris, experiences, transfers) returns 1 and its price is
 * left exactly as it was.
 */
export function cartItemNights(item: unknown): number {
  const line = item as { checkInDate?: string | null; checkOutDate?: string | null } | null;
  return nightsBetween(line?.checkInDate, line?.checkOutDate);
}

/**
 * How many people a tour, safari or experience line is priced for.
 *
 * Those prices are PER PERSON, so the line costs `price x travelers`. Stay
 * lines return 1: their `price` already covers every room (see below) and their
 * `travelCount` is the room count, not a headcount. The server prices the same
 * way (`_validate_pricing` and the payment pricing), so the two cannot drift.
 */
const FLAT_BOOKING_UNITS = new Set(["per_vehicle", "per_group", "per_package"]);

export function cartItemQuantity(item: unknown): number {
  const line = item as {
    checkInDate?: string | null;
    checkOutDate?: string | null;
    selectedRooms?: unknown[] | null;
    bookingUnit?: string | null;
    booking_unit?: string | null;
    travelCount?: number;
  } | null;
  if (line?.checkInDate || line?.checkOutDate || (line?.selectedRooms?.length ?? 0) > 0) return 1;
  const unit = String(line?.bookingUnit || line?.booking_unit || "").toLowerCase();
  if (FLAT_BOOKING_UNITS.has(unit)) return 1;
  const count = Math.floor(Number(line?.travelCount));
  return Number.isFinite(count) && count >= 1 ? count : 1;
}

/**
 * Sum of selected add-ons on a cart line (`price * quantity`).
 */
export function cartItemAddOnsTotal(item: unknown): number {
  const line = item as {
    selectedAddOns?: Array<{ price?: number; quantity?: number }> | null;
  } | null;
  if (!Array.isArray(line?.selectedAddOns) || line.selectedAddOns.length === 0) {
    return 0;
  }
  const sum = line.selectedAddOns.reduce((acc, addOn) => {
    const unitPrice = Number(addOn?.price || 0);
    const qty = Math.max(1, Number(addOn?.quantity || 1));
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) return acc;
    return acc + unitPrice * qty;
  }, 0);
  return roundMoney(sum);
}

/**
 * What one cart line costs before tax: its stored price times its nights
 * times, for tours, safaris and experiences, the number of travelers (with
 * optional adult + child split when `childCount > 0 && childPrice != null`),
 * plus any selected add-ons.
 *
 * `price` on a stay line is the per-night room subtotal — `unit price x rooms`,
 * summed over the rooms the guest chose. It is NOT multiplied by `travelCount`:
 * that field holds the room count and is already baked into `price`.
 */
export function cartItemDisplayTotal(item: unknown): number {
  const line = item as {
    price?: number;
    bookingUnit?: string | null;
    booking_unit?: string | null;
    jeepCount?: number | null;
    jeep_count?: number | null;
    adultCount?: number | null;
    childCount?: number | null;
    childPrice?: number | null;
    checkInDate?: string | null;
    checkOutDate?: string | null;
    selectedRooms?: unknown[] | null;
    selectedAddOns?: Array<{ price?: number; quantity?: number }> | null;
  } | null;
  const price = Number(line?.price);
  if (!Number.isFinite(price)) return 0;

  const addonsTotal = cartItemAddOnsTotal(line);
  const unit = String(line?.bookingUnit || line?.booking_unit || "").toLowerCase();

  let baseTotal = 0;
  if (unit === "per_vehicle") {
    const rawJeeps = Number(line?.jeepCount ?? line?.jeep_count ?? 1);
    const jeeps = Number.isFinite(rawJeeps) && rawJeeps >= 1 ? Math.floor(rawJeeps) : 1;
    baseTotal = price * jeeps;
  } else {
    const isStay = Boolean(
      line?.checkInDate || line?.checkOutDate || (line?.selectedRooms?.length ?? 0) > 0
    );
    const childCount = Math.max(0, Math.floor(Number(line?.childCount ?? 0)));
    const childPriceRaw = line?.childPrice;
    const hasChildPrice =
      childPriceRaw !== null &&
      childPriceRaw !== undefined &&
      Number.isFinite(Number(childPriceRaw));
    const isPerPerson = !isStay && (unit === "per_person" || unit === "per_seat");

    if (isPerPerson && childCount > 0 && hasChildPrice) {
      const adultCount = Math.max(0, Math.floor(Number(line?.adultCount ?? 0)));
      baseTotal = (adultCount * price + childCount * Number(childPriceRaw)) * cartItemNights(item);
    } else {
      baseTotal = price * cartItemNights(item) * cartItemQuantity(item);
    }
  }

  return roundMoney(baseTotal + addonsTotal);
}

export interface BookingDisplayTotals {
  /** Distinct currencies across the cart, in first-seen order. */
  currencies: CurrencyCode[];
  /** More than one currency: the screens show "Mixed" rather than a bad sum. */
  hasMixedCurrencies: boolean;
  /** The currency to label the totals with, when there is only one. */
  summaryCurrency: CurrencyCode | undefined;
  /** Sum of every line's `price x nights`, before tax. */
  subtotal: number;
  /** `subtotal x TAX_RATE`, rounded to cents. */
  taxes: number;
  /** `subtotal + taxes`. */
  total: number;
  /** True when any line is priced over more than one night. */
  hasMultiNightStay: boolean;
}

/** The totals every booking screen displays. */
export function cartDisplayTotals(cart: unknown[]): BookingDisplayTotals {
  const items = Array.isArray(cart) ? cart : [];

  const currencies: CurrencyCode[] = [];
  items.forEach((item) => {
    const currency = (item as { baseCurrency?: CurrencyCode } | null)?.baseCurrency;
    if (currency && !currencies.includes(currency)) currencies.push(currency);
  });

  const { subtotal, taxes, total } = applyTax(
    items.reduce((sum: number, item) => sum + cartItemDisplayTotal(item), 0)
  );

  return {
    currencies,
    hasMixedCurrencies: currencies.length > 1,
    summaryCurrency: currencies[0],
    subtotal,
    taxes,
    total,
    hasMultiNightStay: items.some((item) => cartItemNights(item) > 1),
  };
}

/**
 * The amount the payment server will charge for a cart whose totals are in `currency`.
 * Mirrors the server's conversion (PAYMENT_CHARGE_CURRENCY / PAYMENT_LKR_PER_USD): an LKR cart is
 * charged in USD at the site's fixed rate, rounded once to cents. Pass this as `expected_amount`
 * so the server's price check compares like with like.
 */
export function toChargeAmount(total: number, currency: string | null | undefined): number {
  const chargeCurrency = (process.env.NEXT_PUBLIC_PAYMENT_CHARGE_CURRENCY || "USD").toUpperCase();
  if (chargeCurrency === "USD" && String(currency || "").toUpperCase() === "LKR") {
    return roundMoney(total / LKR_TO_USD_RATE);
  }
  return total;
}
