"use client";

import React, { createContext, useCallback, useContext, useState, ReactNode } from "react";
import { useAuth } from "@clerk/nextjs";
import type { BookingStatus, BookingUnit, CurrencyCode, WishlistItemType } from "@/lib/api/types";
import { getWishlist, toggleWishlistItem } from "@/lib/api/services";

export interface SelectedAddOnItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export interface TripItem {
  id: string;
  listingId?: string;
  type:
    | "stay"
    | "tour"
    | "activity"
    | "transfer"
    | "experience"
    | "safari"
    | "package"
    | "transport"
    | "guide";
  title: string;
  location: string;
  price: number;
  image: string;
  baseCurrency: CurrencyCode;
  variantId?: string;
  variantName?: string;
  bookingUnit?: BookingUnit;
  selectedTimeSlot?: string;
  roomAllocation?: { single: number; double: number; triple: number };
  hotelTierId?: string;
  hotelTierName?: string;
  day?: number;
  cancellation?: string;
  travelDate?: string;
  travelDateEnd?: string;
  travelDateConfirmed?: boolean;
  travelCount?: number;
  adultCount?: number;
  childCount?: number;
  childPrice?: number;
  selectedAddOns?: SelectedAddOnItem[];
  unitPriceMinor?: number;
  allowPayAtProperty?: boolean;
  paymentPolicy?: string;
  ratePlan?: "standard" | "non_refundable";
  checkInDate?: string;
  checkOutDate?: string;
  passengers?: number;
  jeepCount?: number;
  selectedRooms?: Array<{
    roomId: string;
    roomTypeId?: string;
    roomName: string;
    qty: number;
    price: number;
    ratePlan?: "standard" | "non_refundable";
  }>;
}

/**
 * Was `item.travelDate` actually chosen by the traveller, or is it just
 * addToCart's own fallback (`item.travelDate || todayStr`, below) having
 * quietly filled in today's date because no caller passed one?
 *
 * A HEURISTIC ON THE STORED VALUE, not a stored flag — deliberately, so nothing
 * about the existing add-to-cart call sites (DetailPage, PackageDetailPage,
 * SafariDetailTemplate, StayDetailTemplate) has to change for this to work.
 * It reads the exact shapes those flows (and updateCartItemDate, below)
 * already produce:
 *
 *   - a stay's own flow stores "YYYY-MM-DD to YYYY-MM-DD" once the guest has
 *     picked real check-in/check-out dates (see StayDetailTemplate) — never
 *     mistaken for the bare fallback string.
 *   - updateCartItemDate (the cart's own date picker, see TripCartPage/
 *     SortableCartItem) stores a FULL ISO timestamp (date.toISOString()),
 *     which always contains "T" — also never the bare fallback string.
 *   - anything else that is EXACTLY today's bare YYYY-MM-DD is addToCart's
 *     fallback having fired, i.e. nobody chose a date.
 *
 * KNOWN LIMITATION: a traveller who goes through a flow this heuristic does
 * not special-case (e.g. SafariDetailTemplate's own date field, if it ever
 * stores a bare YYYY-MM-DD) and deliberately picks literally today will also
 * read as "unconfirmed" here. There is no stored signal that distinguishes
 * that from the fallback without touching that flow, which this intentionally
 * does not do.
 */
export function isTravelDatePlaceholder(item: TripItem): boolean {
  const date = item.travelDate;
  if (!date) return true;
  if (item.travelDateConfirmed === true) return false;
  if (date.includes(" to ")) return false;
  if (date.includes("T")) return false;
  // Safari items added via SafariDetailTemplate always carry an explicit date along with
  // a session slot or variant, so a bare YYYY-MM-DD (including today) is user-selected.
  if (item.type === "safari" && (item.selectedTimeSlot || item.variantId)) return false;
  return date === todayDateStr();
}

export interface BookingConfirmationItem {
  bookingId: string;
  listingId: string;
  title: string;
  status: BookingStatus;
  totalPriceMinor: number;
  /** Currency of `totalPriceMinor`. Without it the confirmation screen
      hardcoded a "$" over LKR and USD alike. */
  currency?: string;
  travelDate: string;
  variantName?: string;
  hotelTierName?: string;
  travelCount?: number;
}

export interface BookingConfirmationState {
  reference: string;
  createdAt: string;
  items: BookingConfirmationItem[];
}

interface TripState {
  wizardStep: number;
  dates: { start: string; end: string };
  travelers: number;
  interests: string[];
  pace: string;
  budget: string;
  shortlist: TripItem[];
  cart: TripItem[];
  isHydrated: boolean;
  backendUserId: string | null;
  bookingConfirmation: BookingConfirmationState | null;
  setWizardStep: (step: number) => void;
  setDates: (dates: { start: string; end: string }) => void;
  setTravelers: (n: number) => void;
  toggleInterest: (interest: string) => void;
  setPace: (pace: string) => void;
  setBudget: (budget: string) => void;
  addToShortlist: (item: TripItem) => void;
  removeFromShortlist: (id: string) => void;
  addToCart: (item: TripItem) => void;
  removeFromCart: (id: string) => void;
  updateCartItemDate: (id: string, date: Date) => void;
  reorderCart: (activeId: string, overId: string) => void;
  clearCart: () => void;
  setBackendUserId: (id: string | null) => void;
  setBookingConfirmation: (state: BookingConfirmationState | null) => void;
}

const TripContext = createContext<TripState | null>(null);

function toMinor(value: number) {
  return Math.round(value * 100);
}

/** UTC calendar date, shared so addToCart's fallback and isTravelDatePlaceholder's
 *  check can never drift onto different "today"s (e.g. local vs UTC near midnight). */
function todayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function defaultTripDates(): { start: string; end: string } {
  const start = new Date();
  start.setDate(start.getDate() + 14);
  const end = new Date();
  end.setDate(end.getDate() + 21);
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

function wishlistTypeForItem(type?: TripItem["type"]): WishlistItemType {
  return type === "package" || type === "tour" ? "tour_package" : "destination";
}

function wishlistRowToTripItem(
  row: Record<string, unknown>,
  itemType: WishlistItemType
): TripItem | null {
  const id = typeof row.id === "string" && row.id ? row.id : "";
  if (!id) return null;
  const title =
    (typeof row.title === "string" && row.title) ||
    (typeof row.name === "string" && row.name) ||
    "Saved item";
  const cover =
    typeof row.image === "string"
      ? row.image
      : typeof row.cover_image === "object" && row.cover_image !== null
      ? String((row.cover_image as Record<string, unknown>).url || "")
      : "";
  const rawPrice = Number(row.base_price ?? row.price ?? 0);
  const currency = (
    (typeof row.base_currency === "string" && row.base_currency) ||
    (typeof row.currency === "string" && row.currency) ||
    "LKR"
  ) as CurrencyCode;
  return {
    id,
    listingId: id,
    type: itemType === "tour_package" ? "package" : "stay",
    title,
    location: typeof row.location === "string" ? row.location : "Sri Lanka",
    price: Number.isFinite(rawPrice) ? rawPrice : 0,
    image: cover,
    baseCurrency: currency,
  };
}

export function TripProvider({ children }: { children: ReactNode }) {
  const { isLoaded: isAuthLoaded, isSignedIn, userId } = useAuth();
  const [wizardStep, setWizardStep] = useState(1);
  const [dates, setDates] = useState<{ start: string; end: string }>(() => defaultTripDates());
  const [travelers, setTravelers] = useState(2);
  const [interests, setInterests] = useState<string[]>(["Culture", "Beaches"]);
  const [pace, setPace] = useState("Balanced");
  const [budget, setBudget] = useState("Comfort");
  const [shortlist, setShortlist] = useState<TripItem[]>([]);
  const [cart, setCart] = useState<TripItem[]>([]);
  const [backendUserId, setBackendUserId] = useState<string | null>(null);
  const [bookingConfirmation, setBookingConfirmation] =
    useState<BookingConfirmationState | null>(null);
  const fetchedWishlistForRef = React.useRef<string | null>(null);

  const toggleInterest = (interest: string) => {
    setInterests((prev) =>
      prev.includes(interest) ? prev.filter((i) => i !== interest) : [...prev, interest]
    );
  };

  const addToShortlist = (item: TripItem) => {
    let didAdd = false;
    setShortlist((prev) => {
      if (prev.some((i) => i.id === item.id)) return prev;
      didAdd = true;
      return [...prev, item];
    });
    if (isSignedIn) {
      const targetId = item.listingId || item.id;
      const itemType = wishlistTypeForItem(item.type);
      void toggleWishlistItem(targetId, itemType).catch(() => {
        if (didAdd) {
          setShortlist((prev) => prev.filter((i) => i.id !== item.id));
        }
      });
    }
  };

  const removeFromShortlist = (id: string) => {
    let removedItem: TripItem | undefined;
    setShortlist((prev) => {
      removedItem = prev.find((i) => i.id === id);
      return prev.filter((i) => i.id !== id);
    });
    if (isSignedIn) {
      const targetId = removedItem?.listingId || id;
      const itemType = wishlistTypeForItem(removedItem?.type);
      void toggleWishlistItem(targetId, itemType).catch(() => {
        if (removedItem) {
          const restore = removedItem;
          setShortlist((prev) => (prev.some((i) => i.id === restore.id) ? prev : [...prev, restore]));
        }
      });
    }
  };

  const addToCart = (item: TripItem) => {
    const todayStr = todayDateStr();
    const hasExplicitDate = Boolean(item.travelDate);
    const normalized: TripItem = {
      ...item,
      listingId: item.listingId || item.id,
      unitPriceMinor: item.unitPriceMinor ?? toMinor(item.price),
      travelDate: item.travelDate || todayStr,
      travelDateConfirmed: item.travelDateConfirmed ?? hasExplicitDate,
      travelCount: item.travelCount ?? travelers,
    };

    setCart((prev) =>
      prev.some((i) => i.id === normalized.id)
        ? prev.map((i) => (i.id === normalized.id ? normalized : i))
        : [...prev, normalized]
    );
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => prev.filter((i) => i.id !== id));
  };

  const updateCartItemDate = (id: string, date: Date) => {
    setCart((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, travelDate: date.toISOString(), travelDateConfirmed: true }
          : item
      )
    );
  };

  const reorderCart = (activeId: string, overId: string) => {
    setCart((prev) => {
      const oldIndex = prev.findIndex((item) => item.id === activeId);
      const newIndex = prev.findIndex((item) => item.id === overId);

      if (oldIndex === -1 || newIndex === -1) return prev;

      const newCart = [...prev];
      const [movedItem] = newCart.splice(oldIndex, 1);
      newCart.splice(newIndex, 0, movedItem);
      return newCart;
    });
  };

  const isHydratedRef = React.useRef(false);
  const [isHydrated, setIsHydrated] = useState(false);

  React.useEffect(() => {
    try {
      const savedCart = localStorage.getItem("tripCart");
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) setCart(parsed);
      }
      const savedShortlist = localStorage.getItem("tripShortlist");
      if (savedShortlist) {
        const parsed = JSON.parse(savedShortlist);
        if (Array.isArray(parsed)) setShortlist(parsed);
      }
      const savedDates = localStorage.getItem("tripDates");
      if (savedDates) {
        const parsed = JSON.parse(savedDates);
        if (parsed?.start && parsed?.end) setDates(parsed);
      }
      const savedTravelers = localStorage.getItem("tripTravelers");
      if (savedTravelers) {
        const parsed = Number(savedTravelers);
        if (!isNaN(parsed) && parsed > 0) setTravelers(parsed);
      }
      const savedConfirmation = sessionStorage.getItem("tripConfirmation");
      if (savedConfirmation) {
        const parsed = JSON.parse(savedConfirmation);
        if (parsed?.reference) setBookingConfirmation(parsed);
      }
    } catch {
      /* storage might be disabled in private browsing */
    } finally {
      isHydratedRef.current = true;
      setIsHydrated(true);
    }
  }, []);

  React.useEffect(() => {
    if (!isHydratedRef.current) return;
    try {
      localStorage.setItem("tripCart", JSON.stringify(cart));
    } catch {}
  }, [cart]);

  React.useEffect(() => {
    if (!isHydratedRef.current) return;
    try {
      localStorage.setItem("tripShortlist", JSON.stringify(shortlist));
    } catch {}
  }, [shortlist]);

  // Fetch signed-in user's wishlist once and merge with local shortlist
  React.useEffect(() => {
    if (!isAuthLoaded) return;
    if (!isSignedIn || !userId) {
      fetchedWishlistForRef.current = null;
      return;
    }
    if (!backendUserId) return;
    if (fetchedWishlistForRef.current === userId) return;
    fetchedWishlistForRef.current = userId;

    let cancelled = false;
    void getWishlist()
      .then((data) => {
        if (cancelled || !data) return;
        const remoteItems: TripItem[] = [
          ...(data.packages ?? [])
            .map((row) => wishlistRowToTripItem(row, "tour_package"))
            .filter((item): item is TripItem => item !== null),
          ...(data.destinations ?? [])
            .map((row) => wishlistRowToTripItem(row, "destination"))
            .filter((item): item is TripItem => item !== null),
        ];
        if (remoteItems.length === 0) return;
        setShortlist((prev) => {
          const existingIds = new Set(prev.map((i) => i.id));
          const merged = [...prev];
          for (const item of remoteItems) {
            if (!existingIds.has(item.id)) {
              merged.push(item);
              existingIds.add(item.id);
            }
          }
          return merged;
        });
      })
      .catch(() => {
        // Allow retry if initial fetch failed before token was ready
        fetchedWishlistForRef.current = null;
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthLoaded, isSignedIn, userId, backendUserId]);

  React.useEffect(() => {
    if (!isHydratedRef.current) return;
    try {
      localStorage.setItem("tripDates", JSON.stringify(dates));
    } catch {}
  }, [dates]);

  React.useEffect(() => {
    if (!isHydratedRef.current) return;
    try {
      localStorage.setItem("tripTravelers", String(travelers));
    } catch {}
  }, [travelers]);

  const setBookingConfirmationWithStorage = (conf: BookingConfirmationState | null) => {
    setBookingConfirmation(conf);
    try {
      if (conf) {
        sessionStorage.setItem("tripConfirmation", JSON.stringify(conf));
      } else {
        sessionStorage.removeItem("tripConfirmation");
      }
    } catch {}
  };

  const clearCart = useCallback(() => {
    setCart((prev) => (prev.length === 0 ? prev : []));
    try {
      localStorage.removeItem("tripCart");
    } catch {}
  }, []);

  return (
    <TripContext.Provider
      value={{
        wizardStep,
        dates,
        travelers,
        interests,
        pace,
        budget,
        shortlist,
        cart,
        isHydrated,
        backendUserId,
        bookingConfirmation,
        setWizardStep,
        setDates,
        setTravelers,
        toggleInterest,
        setPace,
        setBudget,
        addToShortlist,
        removeFromShortlist,
        addToCart,
        removeFromCart,
        updateCartItemDate,
        reorderCart,
        clearCart,
        setBackendUserId,
        setBookingConfirmation: setBookingConfirmationWithStorage,
      }}
    >
      {children}
    </TripContext.Provider>
  );
}

export function useTrip() {
  const ctx = useContext(TripContext);
  if (!ctx) throw new Error("useTrip must be used within TripProvider");
  return ctx;
}
