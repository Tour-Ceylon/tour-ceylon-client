'use client'

import React, { createContext, useContext, useState, ReactNode } from "react";

export interface TripItem {
  id: string;
  type: "stay" | "experience" | "safari" | "transport" | "guide";
  title: string;
  location: string;
  price: number;
  image: string;
  day?: number;
  cancellation?: string;
}

interface TripState {
  // Wizard state
  wizardStep: number;
  dates: { start: string; end: string };
  travelers: number;
  interests: string[];
  pace: string;
  budget: string;
  // Shortlist & Cart
  shortlist: TripItem[];
  cart: TripItem[];
  // Actions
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
  clearCart: () => void;
}

const TripContext = createContext<TripState | null>(null);

export function TripProvider({ children }: { children: ReactNode }) {
  const [wizardStep, setWizardStep] = useState(1);
  const [dates, setDates] = useState({ start: "2026-04-10", end: "2026-04-17" });
  const [travelers, setTravelers] = useState(2);
  const [interests, setInterests] = useState<string[]>(["Culture", "Beaches"]);
  const [pace, setPace] = useState("Balanced");
  const [budget, setBudget] = useState("Comfort");
  const [shortlist, setShortlist] = useState<TripItem[]>([]);
  const [cart, setCart] = useState<TripItem[]>([]);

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
    setCart((prev) => (prev.find((i) => i.id === item.id) ? prev : [...prev, item]));
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => prev.filter((i) => i.id !== id));
  };

  const clearCart = () => setCart([]);

  return (
    <TripContext.Provider
      value={{
        wizardStep, dates, travelers, interests, pace, budget,
        shortlist, cart,
        setWizardStep, setDates, setTravelers, toggleInterest, setPace, setBudget,
        addToShortlist, removeFromShortlist, addToCart, removeFromCart, clearCart,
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
