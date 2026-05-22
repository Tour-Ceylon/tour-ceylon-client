"use client";

import React, { createContext, useContext, useState, ReactNode } from "react";

export interface AddOn {
  id: string;
  name: string;
  description: string;
  price: number;
  category: "comfort" | "adventure" | "dining" | "transport" | "wellness";
}

export interface ItineraryDay {
  day: number;
  title: string;
  description: string;
}

export interface TravelPackage {
  id: string;
  name: string;
  description: string;
  duration: number;
  route: string;
  basePrice: number;
  image: string;
  category: "cultural" | "adventure" | "beach" | "wellness" | "wildlife" | "grand-tour";
  includes: string[];
  itinerary: ItineraryDay[];
  addOns: string[];
  isActive: boolean;
}

const defaultAddOns: AddOn[] = [
  { id: "ao1", name: "Airport Transfer (Return)", description: "Private AC vehicle pickup & drop-off at Bandaranaike International Airport", price: 55, category: "transport" },
  { id: "ao2", name: "Private Guide (Per Day)", description: "Licensed English-speaking guide for personalized tours", price: 60, category: "comfort" },
  { id: "ao3", name: "Spa & Ayurveda Session", description: "2-hour traditional Ayurvedic treatment at a certified wellness center", price: 80, category: "wellness" },
  { id: "ao4", name: "Scenic Train Upgrade", description: "Reserved seats on the iconic Kandy-Ella blue train with snacks", price: 35, category: "adventure" },
  { id: "ao5", name: "Cooking Class", description: "Half-day Sri Lankan cooking class with market visit and lunch", price: 45, category: "dining" },
  { id: "ao6", name: "Photography Tour", description: "Half-day photography walk with a local pro photographer", price: 70, category: "adventure" },
  { id: "ao7", name: "Sunrise Hot Air Balloon", description: "Hot air balloon ride over Sigiriya and Dambulla at dawn", price: 150, category: "adventure" },
  { id: "ao8", name: "Seafood Dinner Cruise", description: "Evening catamaran cruise with fresh seafood dinner off Mirissa", price: 95, category: "dining" },
  { id: "ao9", name: "Room Upgrade", description: "Upgrade to deluxe/suite rooms at all stays in the package", price: 120, category: "comfort" },
  { id: "ao10", name: "Travel Insurance", description: "Comprehensive travel insurance covering medical, cancellation & baggage", price: 40, category: "comfort" },
];

const defaultPackages: TravelPackage[] = [
  {
    id: "pkg1",
    name: "Cultural Heritage Explorer",
    description: "Discover Sri Lanka's rich cultural tapestry from ancient kingdoms to colonial charm. Visit UNESCO World Heritage sites, sacred temples, and historic fortresses.",
    duration: 7,
    route: "Colombo → Sigiriya → Kandy → Nuwara Eliya → Galle",
    basePrice: 899,
    image: "https://images.unsplash.com/photo-1731210521648-ef2dba3f86ee?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxTcmklMjBMYW5rYSUyMGN1bHR1cmFsJTIwdGVtcGxlJTIwYW5jaWVudHxlbnwxfHx8fDE3NzI4Nzc2NzJ8MA&ixlib=rb-4.1.0&q=80&w=1080",
    category: "cultural",
    includes: ["6 nights accommodation", "Daily breakfast", "Private transport", "English-speaking driver", "Entrance fees to sites", "Welcome dinner"],
    itinerary: [
      { day: 1, title: "Arrive Colombo", description: "Airport pickup, city tour of Colombo, welcome dinner at a colonial-era restaurant." },
      { day: 2, title: "Colombo → Sigiriya", description: "Drive to Sigiriya. Climb the iconic Lion Rock fortress. Visit Dambulla Cave Temple." },
      { day: 3, title: "Sigiriya → Kandy", description: "Morning at Polonnaruwa ruins. Afternoon drive to Kandy via spice gardens." },
      { day: 4, title: "Kandy", description: "Temple of the Tooth visit. Royal Botanical Gardens. Evening cultural dance show." },
      { day: 5, title: "Kandy → Nuwara Eliya", description: "Scenic drive through tea plantations. Tea factory tour and tasting. Colonial hill station." },
      { day: 6, title: "Nuwara Eliya → Galle", description: "Scenic train to Ella, then drive to Galle. Explore the Dutch Fort at sunset." },
      { day: 7, title: "Galle & Departure", description: "Morning walk through Galle Fort. Transfer to airport for departure." },
    ],
    addOns: ["ao1", "ao2", "ao4", "ao5", "ao9"],
    isActive: true,
  },
  {
    id: "pkg2",
    name: "Beach & Coastal Paradise",
    description: "Relax on pristine golden beaches, explore charming coastal towns, and enjoy world-class snorkeling and whale watching along Sri Lanka's stunning coastline.",
    duration: 5,
    route: "Colombo → Bentota → Mirissa → Unawatuna → Galle",
    basePrice: 649,
    image: "https://images.unsplash.com/photo-1743612644527-973add670a32?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxTcmklMjBMYW5rYSUyMGJlYWNoJTIwcGFyYWRpc2UlMjB0cm9waWNhbHxlbnwxfHx8fDE3NzI4Nzc2NzJ8MA&ixlib=rb-4.1.0&q=80&w=1080",
    category: "beach",
    includes: ["4 nights beachfront accommodation", "Daily breakfast", "Whale watching tour", "Snorkeling gear", "Private transport"],
    itinerary: [
      { day: 1, title: "Arrive Bentota", description: "Airport transfer to Bentota beach resort. Afternoon at leisure on the golden beach." },
      { day: 2, title: "Bentota", description: "Water sports morning — jet ski, banana boat. Afternoon river safari on Madu River." },
      { day: 3, title: "Bentota → Mirissa", description: "Drive south to Mirissa. Early morning whale watching expedition. Relax on Mirissa beach." },
      { day: 4, title: "Mirissa → Unawatuna", description: "Snorkeling at Unawatuna reef. Visit the Japanese Peace Pagoda. Sunset cocktails on the beach." },
      { day: 5, title: "Galle & Departure", description: "Morning at Galle Fort. Souvenir shopping. Transfer to airport." },
    ],
    addOns: ["ao1", "ao3", "ao8", "ao10"],
    isActive: true,
  },
  {
    id: "pkg3",
    name: "Adventure & Thrills",
    description: "For adrenaline seekers — hike through misty mountains, raft wild rivers, surf world-class waves, and explore caves in Sri Lanka's adventure heartland.",
    duration: 6,
    route: "Colombo → Kitulgala → Ella → Arugam Bay → Kandy",
    basePrice: 799,
    image: "https://images.unsplash.com/photo-1569670380686-85f045c172cd?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxTcmklMjBMYW5rYSUyMGFkdmVudHVyZSUyMGhpa2luZyUyMG1vdW50YWluc3xlbnwxfHx8fDE3NzI4Nzc2NzN8MA&ixlib=rb-4.1.0&q=80&w=1080",
    category: "adventure",
    includes: ["5 nights accommodation", "Daily breakfast", "White-water rafting", "Surfing lesson", "Hiking guides", "Private transport"],
    itinerary: [
      { day: 1, title: "Colombo → Kitulgala", description: "Drive to Kitulgala. Afternoon white-water rafting on Kelani River." },
      { day: 2, title: "Kitulgala", description: "Waterfall abseiling. Jungle trekking and cave exploration. Camp by the river." },
      { day: 3, title: "Kitulgala → Ella", description: "Drive to Ella. Hike to Little Adam's Peak for sunset views." },
      { day: 4, title: "Ella", description: "Early morning Nine Arches Bridge trek. Zip-line over the valley. Visit Ravana Falls." },
      { day: 5, title: "Ella → Arugam Bay", description: "Drive to surf town Arugam Bay. Afternoon surfing lesson. Beachside dinner." },
      { day: 6, title: "Arugam Bay → Departure", description: "Morning surf session. Transfer to airport via Kandy." },
    ],
    addOns: ["ao1", "ao4", "ao6", "ao7", "ao10"],
    isActive: true,
  },
  {
    id: "pkg4",
    name: "Wellness & Rejuvenation",
    description: "Reconnect with yourself through ancient Ayurvedic healing, yoga retreats, meditation sessions, and the serene beauty of Sri Lanka's hill country.",
    duration: 4,
    route: "Colombo → Kandy → Hill Country Retreat",
    basePrice: 599,
    image: "https://images.unsplash.com/photo-1731210719018-3ee56d0635a3?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxTcmklMjBMYW5rYSUyMHdlbGxuZXNzJTIwc3BhJTIwYXl1cnZlZGF8ZW58MXx8fHwxNzcyODc3NjczfDA&ixlib=rb-4.1.0&q=80&w=1080",
    category: "wellness",
    includes: ["3 nights boutique resort", "All meals (Ayurvedic cuisine)", "Daily yoga sessions", "2 Ayurvedic treatments", "Herbal garden tour", "Private transport"],
    itinerary: [
      { day: 1, title: "Arrive & Unwind", description: "Airport pickup. Welcome herbal drink. Ayurvedic consultation. Evening yoga by the lake." },
      { day: 2, title: "Healing Day", description: "Sunrise meditation. Full Ayurvedic body treatment. Herbal garden walk. Cooking class." },
      { day: 3, title: "Nature & Mindfulness", description: "Morning forest bathing. Tea plantation walk. Afternoon spa session. Sound healing at sunset." },
      { day: 4, title: "Departure", description: "Final yoga session. Brunch. Take-home wellness kit. Transfer to airport." },
    ],
    addOns: ["ao1", "ao3", "ao5", "ao9", "ao10"],
    isActive: true,
  },
  {
    id: "pkg5",
    name: "Wildlife Safari Expedition",
    description: "Get up close with elephants, leopards, blue whales, and hundreds of bird species across Sri Lanka's incredible national parks and marine reserves.",
    duration: 8,
    route: "Colombo → Wilpattu → Minneriya → Yala → Mirissa",
    basePrice: 1099,
    image: "https://images.unsplash.com/photo-1501534131-95d4e830200e?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxTcmklMjBMYW5rYSUyMHdpbGRsaWZlJTIwZWxlcGhhbnQlMjBzYWZhcml8ZW58MXx8fHwxNzcyODc3NjczfDA&ixlib=rb-4.1.0&q=80&w=1080",
    category: "wildlife",
    includes: ["7 nights eco-lodge accommodation", "Daily breakfast & dinner", "4 safari game drives", "Whale watching tour", "Naturalist guide", "Private 4x4 transport"],
    itinerary: [
      { day: 1, title: "Arrive Colombo", description: "Airport pickup. Evening at leisure. Wildlife briefing dinner." },
      { day: 2, title: "Colombo → Wilpattu", description: "Drive to Wilpattu National Park. Afternoon safari — look for leopards and sloth bears." },
      { day: 3, title: "Wilpattu", description: "Full-day safari. Bird watching at the park lakes. Evening nature talk." },
      { day: 4, title: "Wilpattu → Minneriya", description: "Drive to Minneriya. Famous elephant gathering safari in the afternoon." },
      { day: 5, title: "Minneriya → Yala", description: "Drive south to Yala. Settle into eco-lodge. Sunset nature walk." },
      { day: 6, title: "Yala", description: "Dawn safari — leopard tracking. Afternoon birding walk. Night sounds experience." },
      { day: 7, title: "Yala → Mirissa", description: "Drive to Mirissa coast. Early morning whale watching — blue whales and dolphins." },
      { day: 8, title: "Departure", description: "Final morning at leisure. Transfer to airport." },
    ],
    addOns: ["ao1", "ao2", "ao6", "ao7", "ao9", "ao10"],
    isActive: true,
  },
  {
    id: "pkg6",
    name: "Grand Sri Lanka Tour",
    description: "The ultimate Sri Lanka experience — covering cultural highlights, hill country, wildlife, and beaches in one comprehensive journey across the island.",
    duration: 10,
    route: "Colombo → Sigiriya → Kandy → Ella → Yala → Mirissa → Galle",
    basePrice: 1499,
    image: "https://images.unsplash.com/photo-1578517929034-db013fd86597?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxTcmklMjBMYW5rYSUyMHRyYWluJTIwc2NlbmljJTIwZ3JlZW4lMjBoaWxsc3xlbnwxfHx8fDE3NzI4Nzc2NzR8MA&ixlib=rb-4.1.0&q=80&w=1080",
    category: "grand-tour",
    includes: ["9 nights accommodation", "Daily breakfast", "3 dinners", "All entrance fees", "Private transport & driver", "English-speaking guide (6 days)", "Scenic train tickets"],
    itinerary: [
      { day: 1, title: "Arrive Colombo", description: "Airport pickup. Colombo city highlights tour. Welcome dinner." },
      { day: 2, title: "Colombo → Sigiriya", description: "Drive to cultural triangle. Climb Sigiriya Rock. Dambulla Cave Temple." },
      { day: 3, title: "Sigiriya → Kandy", description: "Visit Polonnaruwa ancient city. Spice garden stop. Arrive Kandy." },
      { day: 4, title: "Kandy", description: "Temple of the Tooth. Botanical Gardens. Cultural dance performance." },
      { day: 5, title: "Kandy → Ella (Train)", description: "Iconic scenic train through tea country. Tea factory visit. Nine Arches Bridge." },
      { day: 6, title: "Ella", description: "Little Adam's Peak hike. Ravana Falls. Cooking class lunch." },
      { day: 7, title: "Ella → Yala", description: "Drive to Yala. Afternoon leopard safari in Yala National Park." },
      { day: 8, title: "Yala → Mirissa", description: "Dawn whale watching. Drive to Mirissa. Beach afternoon." },
      { day: 9, title: "Mirissa → Galle", description: "Stilt fishermen. Galle Fort exploration. Sunset dinner at the fort." },
      { day: 10, title: "Departure", description: "Morning at leisure. Transfer to airport." },
    ],
    addOns: ["ao1", "ao2", "ao3", "ao4", "ao5", "ao6", "ao7", "ao8", "ao9", "ao10"],
    isActive: true,
  },
];

interface PackageState {
  packages: TravelPackage[];
  addOns: AddOn[];
  addPackage: (pkg: Omit<TravelPackage, "id">) => void;
  updatePackage: (id: string, pkg: Partial<TravelPackage>) => void;
  removePackage: (id: string) => void;
  togglePackageActive: (id: string) => void;
  addAddOn: (addon: Omit<AddOn, "id">) => void;
  removeAddOn: (id: string) => void;
  getPackageAddOns: (pkg: TravelPackage) => AddOn[];
}

const PackageContext = createContext<PackageState | null>(null);

export function PackageProvider({ children }: { children: ReactNode }) {
  const [packages, setPackages] = useState<TravelPackage[]>(defaultPackages);
  const [addOns, setAddOns] = useState<AddOn[]>(defaultAddOns);

  const addPackage = (pkg: Omit<TravelPackage, "id">) => {
    const id = "pkg" + Date.now();
    setPackages((prev) => [...prev, { ...pkg, id }]);
  };

  const updatePackage = (id: string, updates: Partial<TravelPackage>) => {
    setPackages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...updates } : p))
    );
  };

  const removePackage = (id: string) => {
    setPackages((prev) => prev.filter((p) => p.id !== id));
  };

  const togglePackageActive = (id: string) => {
    setPackages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, isActive: !p.isActive } : p))
    );
  };

  const addAddOn = (addon: Omit<AddOn, "id">) => {
    const id = "ao" + Date.now();
    setAddOns((prev) => [...prev, { ...addon, id }]);
  };

  const removeAddOn = (id: string) => {
    setAddOns((prev) => prev.filter((a) => a.id !== id));
  };

  const getPackageAddOns = (pkg: TravelPackage) => {
    return addOns.filter((a) => pkg.addOns.includes(a.id));
  };

  return (
    <PackageContext.Provider
      value={{
        packages, addOns,
        addPackage, updatePackage, removePackage, togglePackageActive,
        addAddOn, removeAddOn, getPackageAddOns,
      }}
    >
      {children}
    </PackageContext.Provider>
  );
}

export function usePackages() {
  const ctx = useContext(PackageContext);
  if (!ctx) throw new Error("usePackages must be used within PackageProvider");
  return ctx;
}
