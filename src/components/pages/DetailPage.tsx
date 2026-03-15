"use client";

import { useRouter, useParams } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { PolicyChips } from "@/components/PolicyChips";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import {
  ArrowLeft, Star, MapPin, Clock, Users, Plus, Heart, Check,
  ShieldCheck, Globe, ChevronRight, X as XIcon,
} from "lucide-react";

const allItems: Record<string, any> = {
  s1: {
    type: "stay", title: "Cinnamon Lakeside Colombo", location: "Colombo, Sri Lanka",
    price: 120, rating: 4.6, reviews: 342,
    image: "https://images.unsplash.com/photo-1760067537116-de1f76fe8f95?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHx0cm9waWNhbCUyMGJvdXRpcXVlJTIwaG90ZWwlMjByb29tfGVufDF8fHx8MTc3Mjg3NTc3NHww&ixlib=rb-4.1.0&q=80&w=1080",
    desc: "A contemporary lakeside hotel with stunning views, modern amenities, and easy access to Colombo's cultural attractions.",
    matchReason: "Matches your Culture interest and Comfort budget level.",
    policies: ["Free cancellation", "Breakfast included", "Pay later"],
    rooms: [
      { name: "Superior Lake View", price: 120, includes: ["Breakfast", "WiFi", "Lake view"] },
      { name: "Deluxe Suite", price: 185, includes: ["Breakfast", "WiFi", "Balcony", "Mini bar"] },
      { name: "Family Room", price: 210, includes: ["Breakfast", "WiFi", "2 beds", "Kids welcome"] },
    ],
    reviewSnippets: [
      { author: "Sarah T.", text: "Beautiful views and fantastic breakfast spread. Staff were incredibly helpful with trip planning." },
      { author: "Marco D.", text: "Clean, modern rooms. The location is perfect for exploring the city on foot." },
    ],
  },
  e1: {
    type: "experience", title: "Whale Watching Mirissa", location: "Mirissa, Sri Lanka",
    price: 45, rating: 4.8, reviews: 528,
    image: "https://images.unsplash.com/photo-1544070555-a19fbf2277ac?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHx3aGFsZSUyMHdhdGNoaW5nJTIwb2NlYW4lMjBib2F0fGVufDF8fHx8MTc3Mjg3NTc3M3ww&ixlib=rb-4.1.0&q=80&w=1080",
    desc: "Set out on the Indian Ocean for a chance to see blue whales, sperm whales, and dolphins. Experienced guides ensure a safe and thrilling experience.",
    matchReason: "Matches your Wildlife interest and fits your Balanced pace.",
    policies: ["Free cancellation", "Pickup included"],
    duration: "3 hours",
    languages: ["English", "German", "French"],
    timeSlots: ["6:00 AM", "6:30 AM", "7:00 AM"],
    inclusions: ["Boat ride", "Professional guide", "Life jacket", "Light refreshments"],
    exclusions: ["Hotel transport (available as add-on)", "Gratuities"],
  },
  sf1: {
    type: "safari", title: "Yala National Park Safari", location: "Yala, Sri Lanka",
    price: 75, rating: 4.9, reviews: 612,
    image: "https://images.unsplash.com/photo-1743014118271-415197f9b0ef?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxZYWxhJTIwc2FmYXJpJTIwbGVvcGFyZCUyMFNyaSUyMExhbmthfGVufDF8fHx8MTc3Mjg3NTc3M3ww&ixlib=rb-4.1.0&q=80&w=1080",
    desc: "Explore Sri Lanka's premier wildlife park, home to one of the highest leopard densities in the world. Also spot elephants, crocodiles, and exotic birds.",
    matchReason: "Matches your Wildlife interest perfectly!",
    policies: ["Free cancellation", "Pickup included"],
    parks: ["Yala", "Udawalawe", "Wilpattu"],
    vehicles: ["Shared jeep ($75)", "Private jeep ($120)"],
    addons: ["Naturalist guide (+$25)", "Park tickets included"],
    riskLevel: "Low",
    whatToBring: ["Sunscreen", "Hat", "Binoculars", "Water bottle", "Camera"],
  },
};

export function DetailPage() {
  const params = useParams();
  const id = params?.id as string;
  const router = useRouter();
  const { addToCart, cart, addToShortlist, shortlist } = useTrip();

  const item = allItems[id || "s1"] || allItems.s1;
  const inCart = cart.some((c) => c.id === (id || "s1"));
  const isSaved = shortlist.some((s) => s.id === (id || "s1"));

  const tripItem = {
    id: id || "s1",
    type: item.type,
    title: item.title,
    location: item.location,
    price: item.price,
    image: item.image,
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      {/* Back */}
      <button
        onClick={() => router.back()}
        className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6"
        style={{ fontSize: "0.875rem" }}
      >
        <ArrowLeft className="w-4 h-4" /> Back to results
      </button>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-8">
          {/* Gallery */}
          <div className="aspect-[16/9] rounded-2xl overflow-hidden bg-muted">
            <ImageWithFallback
              src={item.image}
              alt={item.title}
              className="w-full h-full object-cover"
            />
          </div>

          {/* Title & rating */}
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-primary bg-secondary px-2.5 py-0.5 rounded-full mb-2 inline-block" style={{ fontSize: "0.75rem" }}>
                  {item.type.charAt(0).toUpperCase() + item.type.slice(1)}
                </span>
                <h1 style={{ fontSize: "1.5rem", fontWeight: 600 }}>{item.title}</h1>
                <p className="flex items-center gap-1.5 text-muted-foreground mt-1" style={{ fontSize: "0.875rem" }}>
                  <MapPin className="w-4 h-4" /> {item.location}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="bg-primary text-primary-foreground px-3 py-1.5 rounded-xl flex items-center gap-1">
                  <Star className="w-4 h-4" />
                  <span style={{ fontWeight: 500 }}>{item.rating}</span>
                </div>
                <span className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>{item.reviews} reviews</span>
              </div>
            </div>

            <p className="mt-4 text-foreground/80" style={{ fontSize: "0.9375rem", lineHeight: 1.7 }}>
              {item.desc}
            </p>
          </div>

          {/* Key facts */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-border p-4">
              <MapPin className="w-5 h-5 text-primary mb-2" />
              <p style={{ fontSize: "0.8125rem", fontWeight: 500 }}>Location</p>
              <p className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>{item.location}</p>
            </div>
            <div className="bg-white rounded-xl border border-border p-4">
              <ShieldCheck className="w-5 h-5 text-green-600 mb-2" />
              <p style={{ fontSize: "0.8125rem", fontWeight: 500 }}>Cancellation</p>
              <p className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>Free cancellation up to 48h before</p>
            </div>
            <div className="bg-white rounded-xl border border-border p-4">
              <Check className="w-5 h-5 text-primary mb-2" />
              <p style={{ fontSize: "0.8125rem", fontWeight: 500 }}>What&apos;s included</p>
              <p className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>
                {item.inclusions ? item.inclusions.slice(0, 2).join(", ") : "WiFi, Breakfast"}
              </p>
            </div>
          </div>

          {/* Match reason */}
          <div className="bg-secondary rounded-2xl p-5">
            <h3 className="text-secondary-foreground mb-1" style={{ fontSize: "0.9375rem", fontWeight: 500 }}>
              Best for you because...
            </h3>
            <p className="text-secondary-foreground/80" style={{ fontSize: "0.875rem" }}>
              {item.matchReason}
            </p>
          </div>

          {/* Stay: rooms */}
          {item.type === "stay" && item.rooms && (
            <div>
              <h2 className="mb-4" style={{ fontSize: "1.125rem", fontWeight: 500 }}>Available rooms</h2>
              <div className="space-y-3">
                {item.rooms.map((room: any) => (
                  <div key={room.name} className="bg-white rounded-xl border border-border p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="flex-1">
                      <h4 style={{ fontSize: "0.9375rem", fontWeight: 500 }}>{room.name}</h4>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {room.includes.map((inc: string) => (
                          <span key={inc} className="px-2 py-0.5 bg-muted rounded-full text-muted-foreground" style={{ fontSize: "0.6875rem" }}>
                            <Check className="w-3 h-3 inline mr-0.5" /> {inc}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="text-right sm:text-left">
                      <p className="text-primary" style={{ fontSize: "1.125rem", fontWeight: 600 }}>${room.price}<span className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>/night</span></p>
                      <button className="mt-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground" style={{ fontSize: "0.8125rem" }}>
                        Select
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Experience details */}
          {item.type === "experience" && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border border-border p-4">
                  <Clock className="w-5 h-5 text-primary mb-2" />
                  <p style={{ fontSize: "0.8125rem", fontWeight: 500 }}>Duration</p>
                  <p className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>{item.duration}</p>
                </div>
                <div className="bg-white rounded-xl border border-border p-4">
                  <Globe className="w-5 h-5 text-primary mb-2" />
                  <p style={{ fontSize: "0.8125rem", fontWeight: 500 }}>Languages</p>
                  <p className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>{item.languages?.join(", ")}</p>
                </div>
                <div className="bg-white rounded-xl border border-border p-4">
                  <Users className="w-5 h-5 text-primary mb-2" />
                  <p style={{ fontSize: "0.8125rem", fontWeight: 500 }}>Group size</p>
                  <p className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>Max 12 people</p>
                </div>
              </div>

              {item.timeSlots && (
                <div>
                  <h3 className="mb-3" style={{ fontSize: "0.9375rem", fontWeight: 500 }}>Select a time</h3>
                  <div className="flex gap-2">
                    {item.timeSlots.map((t: string, i: number) => (
                      <button
                        key={t}
                        className={`px-4 py-2 rounded-xl border transition-colors ${
                          i === 0 ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted"
                        }`}
                        style={{ fontSize: "0.875rem" }}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <h3 className="mb-2" style={{ fontSize: "0.9375rem", fontWeight: 500 }}>Inclusions</h3>
                  <ul className="space-y-1">
                    {item.inclusions?.map((inc: string) => (
                      <li key={inc} className="flex items-center gap-2" style={{ fontSize: "0.8125rem" }}>
                        <Check className="w-4 h-4 text-green-600" /> {inc}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="mb-2" style={{ fontSize: "0.9375rem", fontWeight: 500 }}>Exclusions</h3>
                  <ul className="space-y-1">
                    {item.exclusions?.map((exc: string) => (
                      <li key={exc} className="flex items-center gap-2 text-muted-foreground" style={{ fontSize: "0.8125rem" }}>
                        <XIcon className="w-4 h-4" /> {exc}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Safari details */}
          {item.type === "safari" && (
            <div className="space-y-6">
              {item.vehicles && (
                <div>
                  <h3 className="mb-3" style={{ fontSize: "0.9375rem", fontWeight: 500 }}>Vehicle type</h3>
                  <div className="flex gap-2">
                    {item.vehicles.map((v: string, i: number) => (
                      <button
                        key={v}
                        className={`px-4 py-2.5 rounded-xl border transition-colors ${
                          i === 1 ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted"
                        }`}
                        style={{ fontSize: "0.875rem" }}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {item.whatToBring && (
                <div className="bg-white rounded-xl border border-border p-5">
                  <h3 className="mb-3" style={{ fontSize: "0.9375rem", fontWeight: 500 }}>What to bring</h3>
                  <div className="flex flex-wrap gap-2">
                    {item.whatToBring.map((b: string) => (
                      <span key={b} className="px-3 py-1 bg-muted rounded-full text-muted-foreground" style={{ fontSize: "0.8125rem" }}>
                        {b}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Reviews */}
          {item.reviewSnippets && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 style={{ fontSize: "1.125rem", fontWeight: 500 }}>Guest reviews</h2>
                <button className="flex items-center gap-1 text-primary" style={{ fontSize: "0.8125rem" }}>
                  Read all reviews <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="bg-white rounded-xl border border-border p-5 mb-4">
                <div className="flex items-center gap-4 mb-4">
                  <div className="bg-primary text-primary-foreground px-4 py-2 rounded-xl" style={{ fontSize: "1.5rem", fontWeight: 600 }}>
                    {item.rating}
                  </div>
                  <div>
                    <p style={{ fontWeight: 500 }}>Excellent</p>
                    <p className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>{item.reviews} reviews</p>
                  </div>
                </div>
                <div className="space-y-2">
                  {["Cleanliness", "Location", "Service", "Value"].map((cat, i) => (
                    <div key={cat} className="flex items-center gap-3">
                      <span className="w-20 text-muted-foreground" style={{ fontSize: "0.75rem" }}>{cat}</span>
                      <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${85 + i * 3}%` }} />
                      </div>
                      <span style={{ fontSize: "0.75rem" }}>{(4.2 + i * 0.15).toFixed(1)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="space-y-3">
                {item.reviewSnippets.map((r: any) => (
                  <div key={r.author} className="bg-white rounded-xl border border-border p-4">
                    <p style={{ fontSize: "0.8125rem", fontWeight: 500 }}>{r.author}</p>
                    <p className="text-muted-foreground mt-1" style={{ fontSize: "0.8125rem" }}>&ldquo;{r.text}&rdquo;</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Sticky booking panel */}
        <div className="hidden lg:block">
          <div className="sticky top-24 bg-white rounded-2xl border border-border p-6 space-y-5">
            <div>
              <p className="text-primary" style={{ fontSize: "1.5rem", fontWeight: 600 }}>
                ${item.price}
                <span className="text-muted-foreground" style={{ fontSize: "0.875rem", fontWeight: 400 }}>
                  {" "}/ {item.type === "stay" ? "night" : "person"}
                </span>
              </p>
            </div>

            <PolicyChips items={item.policies} />

            <button
              onClick={() => addToCart(tripItem as any)}
              disabled={inCart}
              className={`w-full py-3 rounded-xl flex items-center justify-center gap-2 transition-colors ${
                inCart
                  ? "bg-accent text-accent-foreground"
                  : "bg-primary text-primary-foreground hover:bg-primary/90"
              }`}
            >
              {inCart ? (
                <><Check className="w-4 h-4" /> Added to Trip Cart</>
              ) : (
                <><Plus className="w-4 h-4" /> Add to Trip Cart</>
              )}
            </button>

            <button
              onClick={() => addToShortlist(tripItem as any)}
              className={`w-full py-3 rounded-xl flex items-center justify-center gap-2 border transition-colors ${
                isSaved
                  ? "border-primary text-primary bg-secondary"
                  : "border-border text-foreground hover:bg-muted"
              }`}
            >
              <Heart className="w-4 h-4" fill={isSaved ? "currentColor" : "none"} />
              {isSaved ? "Saved" : "Save to Shortlist"}
            </button>

            {inCart && (
              <button
                onClick={() => router.push("/cart")}
                className="w-full py-3 rounded-xl border border-primary text-primary flex items-center justify-center gap-2"
              >
                View Trip Cart <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile sticky CTA */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 bg-white border-t border-border p-4 z-40">
        <div className="flex items-center justify-between gap-4 max-w-lg mx-auto">
          <div>
            <p className="text-primary" style={{ fontSize: "1.25rem", fontWeight: 600 }}>
              ${item.price}
              <span className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>
                {" "}/ {item.type === "stay" ? "night" : "person"}
              </span>
            </p>
          </div>
          <button
            onClick={() => {
              addToCart(tripItem as any);
              if (inCart) router.push("/cart");
            }}
            className={`px-6 py-3 rounded-xl flex items-center gap-2 ${
              inCart
                ? "bg-accent text-accent-foreground"
                : "bg-primary text-primary-foreground"
            }`}
          >
            {inCart ? (
              <><Check className="w-4 h-4" /> In Cart</>
            ) : (
              <><Plus className="w-4 h-4" /> Add to Trip</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
