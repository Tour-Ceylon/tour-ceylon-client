"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ResultCard } from "@/components/ResultCard";
import { useTrip } from "@/context/TripContext";
import { SlidersHorizontal, X, Star, Heart, ShoppingCart } from "lucide-react";
import type { TripItem } from "@/context/TripContext";

const TABS = ["Stays", "Experiences", "Safaris", "Transport", "Guides"];

const FILTER_CHIPS = [
  "Free cancellation", "Great for families", "Near landmark", "Top rated", "Budget-friendly", "Breakfast included",
];

const mockData: Record<string, { item: TripItem; rating: number; highlights: string[]; policies: string[] }[]> = {
  Stays: [
    { item: { id: "s1", type: "stay", title: "Cinnamon Lakeside Colombo", location: "Colombo", price: 120, image: "https://images.unsplash.com/photo-1760067537116-de1f76fe8f95?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHx0cm9waWNhbCUyMGJvdXRpcXVlJTIwaG90ZWwlMjByb29tfGVufDF8fHx8MTc3Mjg3NTc3NHww&ixlib=rb-4.1.0&q=80&w=1080" }, rating: 4.6, highlights: ["Pool", "City view", "Spa"], policies: ["Free cancellation", "Breakfast included"] },
    { item: { id: "s2", type: "stay", title: "Kandy Hills Boutique", location: "Kandy", price: 85, image: "https://images.unsplash.com/photo-1707324021005-a3d0c48cfcbd?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxLYW5keSUyMHRlbXBsZSUyMHRvb3RoJTIwU3JpJTIwTGFua2F8ZW58MXx8fHwxNzcyODc1NzcxfDA&ixlib=rb-4.1.0&q=80&w=1080" }, rating: 4.8, highlights: ["Mountain view", "Garden", "Temple near"], policies: ["Free cancellation", "Pay later"] },
    { item: { id: "s3", type: "stay", title: "Ella Jungle Resort", location: "Ella", price: 65, image: "https://images.unsplash.com/photo-1712144236015-30c559bba4f2?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxFbGxhJTIwdHJhaW4lMjBicmlkZ2UlMjBTcmklMjBMYW5rYXxlbnwxfHx8fDE3NzI4NzU3NzJ8MA&ixlib=rb-4.1.0&q=80&w=1080" }, rating: 4.7, highlights: ["Eco-friendly", "Train views", "Hiking"], policies: ["Free cancellation"] },
    { item: { id: "s4", type: "stay", title: "Galle Fort Heritage Inn", location: "Galle", price: 145, image: "https://images.unsplash.com/photo-1767710048839-4bead77ab4a5?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxHYWxsZSUyMGZvcnQlMjBsaWdodGhvdXNlJTIwU3JpJTIwTGFua2F8ZW58MXx8fHwxNzcyODc1NzcyfDA&ixlib=rb-4.1.0&q=80&w=1080" }, rating: 4.9, highlights: ["Heritage", "Ocean view", "Rooftop"], policies: ["Free cancellation", "Breakfast included"] },
    { item: { id: "s5", type: "stay", title: "Mirissa Beach Villa", location: "Mirissa", price: 95, image: "https://images.unsplash.com/photo-1654705680706-64beb9c129b5?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxTcmklMjBMYW5rYSUyMHRyb3BpY2FsJTIwYmVhY2glMjBhZXJpYWx8ZW58MXx8fHwxNzcyODc1NzcwfDA&ixlib=rb-4.1.0&q=80&w=1080" }, rating: 4.5, highlights: ["Beachfront", "Surfing", "Sunset"], policies: ["Pay later"] },
    { item: { id: "s6", type: "stay", title: "Sigiriya Eco Lodge", location: "Sigiriya", price: 110, image: "https://images.unsplash.com/photo-1663784025074-49e9e7f11f62?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxTaWdpcml5YSUyMHJvY2slMjBmb3J0cmVzcyUyMFNyaSUyMExhbmthfGVufDF8fHx8MTc3Mjg3NTc3MXww&ixlib=rb-4.1.0&q=80&w=1080" }, rating: 4.4, highlights: ["Rock view", "Nature", "Pool"], policies: ["Free cancellation", "Breakfast included"] },
  ],
  Experiences: [
    { item: { id: "e1", type: "experience", title: "Whale Watching Mirissa", location: "Mirissa", price: 45, image: "https://images.unsplash.com/photo-1544070555-a19fbf2277ac?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHx3aGFsZSUyMHdhdGNoaW5nJTIwb2NlYW4lMjBib2F0fGVufDF8fHx8MTc3Mjg3NTc3M3ww&ixlib=rb-4.1.0&q=80&w=1080" }, rating: 4.8, highlights: ["3 hours", "English guide", "Morning"], policies: ["Free cancellation", "Pickup included"] },
    { item: { id: "e2", type: "experience", title: "Tea Factory Tour", location: "Ella", price: 25, image: "https://images.unsplash.com/photo-1553337787-17961c0990db?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHx0ZWElMjBwbGFudGF0aW9uJTIwaGlsbHMlMjBncmVlbnxlbnwxfHx8fDE3NzI4NzU3NzR8MA&ixlib=rb-4.1.0&q=80&w=1080" }, rating: 4.6, highlights: ["2 hours", "Tea tasting", "Hill Country"], policies: ["Free cancellation"] },
    { item: { id: "e3", type: "experience", title: "Kandy Cultural Show", location: "Kandy", price: 15, image: "https://images.unsplash.com/photo-1707324021005-a3d0c48cfcbd?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxLYW5keSUyMHRlbXBsZSUyMHRvb3RoJTIwU3JpJTIwTGFua2F8ZW58MXx8fHwxNzcyODc1NzcxfDA&ixlib=rb-4.1.0&q=80&w=1080" }, rating: 4.3, highlights: ["1.5 hours", "Evening", "Dance"], policies: ["Free cancellation"] },
  ],
  Safaris: [
    { item: { id: "sf1", type: "safari", title: "Yala National Park Safari", location: "Yala", price: 75, image: "https://images.unsplash.com/photo-1743014118271-415197f9b0ef?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxZYWxhJTIwc2FmYXJpJTIwbGVvcGFyZCUyMFNyaSUyMExhbmthfGVufDF8fHx8MTc3Mjg3NTc3M3ww&ixlib=rb-4.1.0&q=80&w=1080" }, rating: 4.9, highlights: ["Leopards", "6 hours", "Private jeep"], policies: ["Free cancellation", "Pickup included"] },
  ],
  Transport: [
    { item: { id: "t1", type: "transport", title: "Airport Pickup (CMB)", location: "Colombo Airport", price: 35, image: "https://images.unsplash.com/photo-1654705680706-64beb9c129b5?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxTcmklMjBMYW5rYSUyMHRyb3BpY2FsJTIwYmVhY2glMjBhZXJpYWx8ZW58MXx8fHwxNzcyODc1NzcwfDA&ixlib=rb-4.1.0&q=80&w=1080" }, rating: 4.7, highlights: ["Meet & greet", "AC vehicle", "24/7"], policies: ["Free cancellation"] },
  ],
  Guides: [
    { item: { id: "g1", type: "guide", title: "Nimal - Culture Specialist", location: "Island-wide", price: 60, image: "https://images.unsplash.com/photo-1709385538527-e4de7b2ba643?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxmcmllbmRseSUyMHRvdXIlMjBndWlkZSUyMHNtaWxpbmclMjBwb3J0cmFpdHxlbnwxfHx8fDE3NzI4NzU3NzR8MA&ixlib=rb-4.1.0&q=80&w=1080" }, rating: 4.9, highlights: ["EN/DE/FR", "Licensed", "10yr exp"], policies: ["Free cancellation"] },
  ],
};

export function BrowsePage() {
  const router = useRouter();
  const { shortlist, removeFromShortlist, addToCart } = useTrip();
  const [activeTab, setActiveTab] = useState("Stays");
  const [activeFilters, setActiveFilters] = useState<string[]>([]);
  const [showShortlist, setShowShortlist] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const toggleFilter = (f: string) => {
    setActiveFilters((prev) =>
      prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]
    );
  };

  const results = mockData[activeTab] || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      <h1 className="mb-1" style={{ fontSize: "1.5rem", fontWeight: 600 }}>Browse & discover</h1>
      <p className="text-muted-foreground mb-6" style={{ fontSize: "0.9375rem" }}>
        Recommended for your balanced pace, comfort budget
      </p>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 overflow-x-auto pb-2">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-full whitespace-nowrap transition-colors ${
              activeTab === tab
                ? "bg-primary text-primary-foreground"
                : "bg-white border border-border text-foreground hover:bg-muted"
            }`}
            style={{ fontSize: "0.875rem" }}
          >
            {tab}
            <span className="ml-1.5 opacity-70" style={{ fontSize: "0.75rem" }}>
              ({(mockData[tab] || []).length})
            </span>
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-4 gap-6">
        {/* Left: Filters */}
        <div className="hidden lg:block">
          <div className="bg-white rounded-2xl border border-border p-5 sticky top-24">
            <h3 className="mb-4" style={{ fontSize: "0.9375rem", fontWeight: 500 }}>Filters</h3>

            {/* Price range */}
            <div className="mb-5">
              <label className="block mb-2 text-muted-foreground" style={{ fontSize: "0.8125rem" }}>Price range</label>
              <input type="range" className="w-full accent-primary" min="0" max="300" defaultValue="200" />
              <div className="flex justify-between text-muted-foreground" style={{ fontSize: "0.75rem" }}>
                <span>$0</span><span>$300+</span>
              </div>
            </div>

            {/* Rating */}
            <div className="mb-5">
              <label className="block mb-2 text-muted-foreground" style={{ fontSize: "0.8125rem" }}>Minimum rating</label>
              <div className="flex gap-1">
                {[3, 3.5, 4, 4.5].map((r) => (
                  <button key={r} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border hover:bg-muted" style={{ fontSize: "0.75rem" }}>
                    <Star className="w-3 h-3 text-amber-500" /> {r}+
                  </button>
                ))}
              </div>
            </div>

            {/* Quick filters */}
            <div>
              <label className="block mb-2 text-muted-foreground" style={{ fontSize: "0.8125rem" }}>Quick filters</label>
              <div className="flex flex-wrap gap-1.5">
                {FILTER_CHIPS.map((f) => (
                  <button
                    key={f}
                    onClick={() => toggleFilter(f)}
                    className={`px-2.5 py-1 rounded-full transition-colors ${
                      activeFilters.includes(f)
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground hover:bg-accent"
                    }`}
                    style={{ fontSize: "0.6875rem" }}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Mobile filter button */}
        <div className="lg:hidden flex gap-2 -mt-2 mb-2">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border hover:bg-muted"
            style={{ fontSize: "0.8125rem" }}
          >
            <SlidersHorizontal className="w-4 h-4" /> Filters
          </button>
          <button
            onClick={() => setShowShortlist(!showShortlist)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border hover:bg-muted lg:hidden"
            style={{ fontSize: "0.8125rem" }}
          >
            <Heart className="w-4 h-4" /> Shortlist ({shortlist.length})
          </button>
        </div>

        {/* Mobile filters panel */}
        {showFilters && (
          <div className="lg:hidden bg-white rounded-2xl border border-border p-4 -mt-2">
            <div className="flex flex-wrap gap-1.5">
              {FILTER_CHIPS.map((f) => (
                <button
                  key={f}
                  onClick={() => toggleFilter(f)}
                  className={`px-3 py-1.5 rounded-full transition-colors ${
                    activeFilters.includes(f)
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                  style={{ fontSize: "0.8125rem" }}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Center: Results */}
        <div className="lg:col-span-2">
          <div className="grid sm:grid-cols-2 gap-4">
            {results.map(({ item, rating, highlights, policies }) => (
              <ResultCard
                key={item.id}
                item={item}
                rating={rating}
                highlights={highlights}
                policies={policies}
                onClick={() => router.push(`/detail/${item.id}`)}
              />
            ))}
          </div>
          {results.length === 0 && (
            <div className="text-center py-16 text-muted-foreground">
              <p style={{ fontSize: "1rem" }}>No results in this category yet</p>
              <p style={{ fontSize: "0.8125rem" }}>Try a different tab or adjust your filters</p>
            </div>
          )}
        </div>

        {/* Right: Shortlist panel */}
        <div className="hidden lg:block">
          <div className="bg-white rounded-2xl border border-border p-5 sticky top-24">
            <div className="flex items-center gap-2 mb-4">
              <Heart className="w-4 h-4 text-primary" />
              <h3 style={{ fontSize: "0.9375rem", fontWeight: 500 }}>
                Shortlist ({shortlist.length})
              </h3>
            </div>
            {shortlist.length === 0 ? (
              <p className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>
                Save items you like by clicking the heart icon
              </p>
            ) : (
              <div className="space-y-3">
                {shortlist.map((item) => (
                  <div key={item.id} className="flex gap-3 items-start">
                    <div className="w-14 h-14 rounded-lg overflow-hidden bg-muted shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="truncate" style={{ fontSize: "0.8125rem", fontWeight: 500 }}>{item.title}</p>
                      <p className="text-primary" style={{ fontSize: "0.8125rem" }}>${item.price}</p>
                      <div className="flex gap-1.5 mt-1">
                        <button
                          onClick={() => addToCart(item)}
                          className="text-primary hover:underline"
                          style={{ fontSize: "0.6875rem" }}
                        >
                          <ShoppingCart className="w-3 h-3 inline mr-0.5" /> Add to trip
                        </button>
                        <button
                          onClick={() => removeFromShortlist(item.id)}
                          className="text-muted-foreground hover:text-destructive"
                          style={{ fontSize: "0.6875rem" }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Mobile shortlist bottom sheet */}
        {showShortlist && (
          <div className="lg:hidden fixed inset-x-0 bottom-0 bg-white border-t border-border rounded-t-2xl shadow-xl p-5 z-40 max-h-[50vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 style={{ fontSize: "1rem", fontWeight: 500 }}>Shortlist ({shortlist.length})</h3>
              <button onClick={() => setShowShortlist(false)} className="p-1 hover:bg-muted rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            {shortlist.length === 0 ? (
              <p className="text-muted-foreground" style={{ fontSize: "0.875rem" }}>No saved items yet</p>
            ) : (
              <div className="space-y-3">
                {shortlist.map((item) => (
                  <div key={item.id} className="flex gap-3 items-center p-2 rounded-xl border border-border">
                    <div className="w-12 h-12 rounded-lg overflow-hidden bg-muted shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="truncate" style={{ fontSize: "0.8125rem" }}>{item.title}</p>
                      <p className="text-primary" style={{ fontSize: "0.8125rem" }}>${item.price}</p>
                    </div>
                    <button
                      onClick={() => addToCart(item)}
                      className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground shrink-0"
                      style={{ fontSize: "0.75rem" }}
                    >
                      Add
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
