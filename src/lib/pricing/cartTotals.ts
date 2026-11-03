import type { TripItem } from "@/context/TripContext";

export interface CartTotals {
  subtotal: number;
  taxes: number;
  total: number;
  currency: string;
}

/**
 * Calculates the total cost for an individual cart item, taking into account
 * travelCount (or passenger/traveler count) and stay room selections (CLI-MNY-01).
 */
export function calculateCartItemTotal(item: TripItem): number {
  const count = item.travelCount && item.travelCount > 0 ? item.travelCount : 1;

  // Stays with multi-room selection
  const selectedRooms = (item as any).selectedRooms || (item as any).selected_rooms;
  if (Array.isArray(selectedRooms) && selectedRooms.length > 0) {
    let roomsSum = 0;
    selectedRooms.forEach((r: any) => {
      const roomQty = r.qty || 1;
      const roomPrice = r.price || item.price || 0;
      roomsSum += roomPrice * roomQty;
    });
    if (roomsSum > 0) {
      return roomsSum;
    }
  }

  return (item.price || 0) * count;
}

/**
 * Calculates cart subtotal, standard taxes (12%), and total across all items (CLI-MNY-01, CLI-MNY-02).
 */
export function calculateCartTotals(cart: TripItem[]): CartTotals {
  if (!cart || cart.length === 0) {
    return {
      subtotal: 0,
      taxes: 0,
      total: 0,
      currency: "USD",
    };
  }

  const subtotal = cart.reduce((sum, item) => sum + calculateCartItemTotal(item), 0);
  const taxes = Math.round(subtotal * 0.12);
  const total = subtotal + taxes;
  const currency = cart[0]?.baseCurrency || "USD";

  return {
    subtotal,
    taxes,
    total,
    currency,
  };
}

