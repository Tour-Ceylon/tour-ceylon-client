"use client";

import React, { createContext, useContext, useState, ReactNode } from "react";
import type { BookingStatus, BookingUnit, CurrencyCode } from "@/lib/api/types";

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
  day?: number;
  cancellation?: string;
  travelDate?: string;
  travelCount?: number;
  unitPriceMinor?: number;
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

export function TripProvider({ children }: { children: ReactNode }) {
  const [wizardStep, setWizardStep] = useState(1);
  const [dates, setDates] = useState({ start: "2026-04-10", end: "2026-04-17" });
  const [travelers, setTravelers] = useState(2);
  const [interests, setInterests] = useState<string[]>(["Culture", "Beaches"]);
  const [pace, setPace] = useState("Balanced");
  const [budget, setBudget] = useState("Comfort");
  const [shortlist, setShortlist] = useState<TripItem[]>([]);
  const [cart, setCart] = useState<TripItem[]>([]);
  const [backendUserId, setBackendUserId] = useState<string | null>(null);
  const [bookingConfirmation, setBookingConfirmation] =
    useState<BookingConfirmationState | null>(null);

  /* Kept in sessionStorage so the confirmation survives the round trip to the
     payment page, which reloads the app. */
  React.useEffect(() => {
    try {
      const stored = sessionStorage.getItem("bookingConfirmation");
      if (stored) setBookingConfirmation(JSON.parse(stored));
    } catch {
      /* storage can be unavailable; the confirmation then only lives in memory */
    }
  }, []);

  React.useEffect(() => {
    try {
      if (bookingConfirmation) {
        sessionStorage.setItem("bookingConfirmation", JSON.stringify(bookingConfirmation));
      }
    } catch {
      /* nothing to persist to */
    }
  }, [bookingConfirmation]);

  const toggleInterest = (interest: string) => {
    setInterests((prev) =>
      prev.includes(interest) ? prev.filter((i) => i !== interest) : [...prev, interest]
    );
  };

  const addToShortlist = (item: TripItem) => {
    setShortlist((prev) => (prev.find((i) => i.id === item.id) ? prev : [...prev, item]));
  };

  const removeFromShortlist = (id: string) => {
    setShortlist((prev) => prev.filter((i) => i.id !== id));
  };

  const addToCart = (item: TripItem) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const normalized: TripItem = {
      ...item,
      listingId: item.listingId || item.id,
      unitPriceMinor: item.unitPriceMinor ?? toMinor(item.price),
      travelDate: item.travelDate || todayStr,
      travelCount: item.travelCount ?? travelers,
    };

    setCart((prev) => (prev.find((i) => i.id === normalized.id) ? prev : [...prev, normalized]));
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => prev.filter((i) => i.id !== id));
  };

  const updateCartItemDate = (id: string, date: Date) => {
    setCart((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, travelDate: date.toISOString() }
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

  const clearCart = () => {
    setCart([]);
    try {
      localStorage.removeItem("tripCart");
    } catch {}
  };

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
