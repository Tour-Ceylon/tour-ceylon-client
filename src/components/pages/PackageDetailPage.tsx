"use client";

import { useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { usePackages, type AddOn } from "@/context/PackageContext";
import { useTrip } from "@/context/TripContext";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import {
  ArrowLeft, MapPin, Calendar, Check, Plus, Minus,
  ShoppingCart, ChevronDown, ChevronUp, Star, Shield,
  Car, Utensils, Mountain, Heart, Sparkles,
} from "lucide-react";

const addonCategoryIcons: Record<string, typeof Star> = {
  comfort: Star,
  adventure: Mountain,
  dining: Utensils,
  transport: Car,
  wellness: Heart,
};

const addonCategoryColors: Record<string, string> = {
  comfort: "bg-blue-50 text-blue-700",
  adventure: "bg-orange-50 text-orange-700",
  dining: "bg-amber-50 text-amber-700",
  transport: "bg-purple-50 text-purple-700",
  wellness: "bg-emerald-50 text-emerald-700",
};

export function PackageDetailPage() {
  const params = useParams();
  const id = params?.id as string;
  const router = useRouter();
  const { packages, getPackageAddOns } = usePackages();
  const { addToCart } = useTrip();

  const pkg = packages.find((p) => p.id === id);
  const [selectedAddOns, setSelectedAddOns] = useState<Set<string>>(new Set());
  const [travelers, setTravelers] = useState(2);
  const [expandedDay, setExpandedDay] = useState<number | null>(1);
  const [addedToCart, setAddedToCart] = useState(false);

  if (!pkg) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20 text-center">
        <p className="text-muted-foreground" style={{ fontSize: "1rem" }}>Package not found</p>
        <button onClick={() => router.push("/packages")} className="text-primary mt-3 hover:underline" style={{ fontSize: "0.875rem" }}>
          Back to packages
        </button>
      </div>
    );
  }

  const availableAddOns = getPackageAddOns(pkg);

  const toggleAddOn = (addonId: string) => {
    setSelectedAddOns((prev) => {
      const next = new Set(prev);
      if (next.has(addonId)) next.delete(addonId);
      else next.add(addonId);
      return next;
    });
  };

  const addOnTotal = availableAddOns
    .filter((a) => selectedAddOns.has(a.id))
    .reduce((sum, a) => sum + a.price, 0);

  const totalPrice = (pkg.basePrice + addOnTotal) * travelers;

  const handleAddToCart = () => {
    const selectedAddOnNames = availableAddOns
      .filter((a) => selectedAddOns.has(a.id))
      .map((a) => a.name);

    addToCart({
      id: pkg.id + "-custom-" + Date.now(),
      type: "experience",
      title: pkg.name + (selectedAddOnNames.length > 0 ? ` (+${selectedAddOnNames.length} add-ons)` : ""),
      location: pkg.route.split("→")[0]?.trim() + " → " + pkg.route.split("→").pop()?.trim(),
      price: totalPrice,
      image: pkg.image,
    });
    setAddedToCart(true);
  };

  const groupedAddOns = useMemo(() => {
    const groups: Record<string, AddOn[]> = {};
    availableAddOns.forEach((a) => {
      if (!groups[a.category]) groups[a.category] = [];
      groups[a.category].push(a);
    });
    return groups;
  }, [availableAddOns]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      {/* Back */}
      <button
        onClick={() => router.push("/packages")}
        className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6"
        style={{ fontSize: "0.875rem" }}
      >
        <ArrowLeft className="w-4 h-4" /> Back to packages
      </button>

      {/* Hero */}
      <div className="relative aspect-[21/9] rounded-2xl overflow-hidden bg-muted mb-8">
        <ImageWithFallback src={pkg.image} alt={pkg.name} className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        <div className="absolute bottom-6 left-6 right-6">
          <span
            className="inline-block px-3 py-1 rounded-full bg-white/90 text-foreground mb-3"
            style={{ fontSize: "0.75rem", fontWeight: 500 }}
          >
            {pkg.category.replace("-", " ").replace(/\b\w/g, (l) => l.toUpperCase())}
          </span>
          <h1 className="text-white mb-1" style={{ fontSize: "clamp(1.5rem, 3vw, 2rem)", fontWeight: 600 }}>
            {pkg.name}
          </h1>
          <p className="text-white/80 flex items-center gap-4" style={{ fontSize: "0.9375rem" }}>
            <span className="flex items-center gap-1"><Calendar className="w-4 h-4" /> {pkg.duration} days</span>
            <span className="flex items-center gap-1"><MapPin className="w-4 h-4" /> {pkg.route}</span>
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-8">
          <div>
            <p className="text-foreground/80" style={{ fontSize: "0.9375rem", lineHeight: 1.7 }}>
              {pkg.description}
            </p>
          </div>

          {/* What's Included */}
          <div className="bg-secondary rounded-2xl p-6">
            <h2 className="mb-4" style={{ fontSize: "1.125rem", fontWeight: 500 }}>
              <Check className="w-5 h-5 inline mr-2 text-primary" />
              What&apos;s included
            </h2>
            <div className="grid sm:grid-cols-2 gap-2">
              {pkg.includes.map((inc) => (
                <div key={inc} className="flex items-center gap-2" style={{ fontSize: "0.875rem" }}>
                  <Check className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-secondary-foreground">{inc}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Day-by-Day Itinerary */}
          <div>
            <h2 className="mb-4" style={{ fontSize: "1.125rem", fontWeight: 500 }}>
              Day-by-day itinerary
            </h2>
            <div className="space-y-3">
              {pkg.itinerary.map((day) => (
                <div
                  key={day.day}
                  className={`bg-white rounded-xl border transition-colors ${
                    expandedDay === day.day ? "border-primary" : "border-border"
                  }`}
                >
                  <button
                    onClick={() => setExpandedDay(expandedDay === day.day ? null : day.day)}
                    className="w-full flex items-center justify-between p-4 text-left"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          expandedDay === day.day
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        }`}
                        style={{ fontSize: "0.75rem", fontWeight: 500 }}
                      >
                        {day.day}
                      </div>
                      <span style={{ fontSize: "0.9375rem", fontWeight: 500 }}>{day.title}</span>
                    </div>
                    {expandedDay === day.day ? (
                      <ChevronUp className="w-4 h-4 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-muted-foreground" />
                    )}
                  </button>
                  {expandedDay === day.day && (
                    <div className="px-4 pb-4 pt-0">
                      <div className="ml-11 text-foreground/70 border-t border-border pt-3" style={{ fontSize: "0.875rem", lineHeight: 1.6 }}>
                        {day.description}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Customize with Add-Ons */}
          <div>
            <h2 className="mb-2" style={{ fontSize: "1.125rem", fontWeight: 500 }}>
              <Sparkles className="w-5 h-5 inline mr-2 text-primary" />
              Customize with add-ons
            </h2>
            <p className="text-muted-foreground mb-5" style={{ fontSize: "0.875rem" }}>
              Enhance your package with these optional extras
            </p>

            {Object.entries(groupedAddOns).map(([category, addons]) => {
              const Icon = addonCategoryIcons[category] || Star;
              const colorClass = addonCategoryColors[category] || "bg-muted text-muted-foreground";
              return (
                <div key={category} className="mb-6">
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`px-2.5 py-1 rounded-full flex items-center gap-1.5 ${colorClass}`} style={{ fontSize: "0.75rem", fontWeight: 500 }}>
                      <Icon className="w-3.5 h-3.5" />
                      {category.charAt(0).toUpperCase() + category.slice(1)}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {addons.map((addon) => {
                      const isSelected = selectedAddOns.has(addon.id);
                      return (
                        <div
                          key={addon.id}
                          onClick={() => toggleAddOn(addon.id)}
                          className={`flex items-center gap-4 p-4 rounded-xl border cursor-pointer transition-all ${
                            isSelected
                              ? "border-primary bg-secondary"
                              : "border-border bg-white hover:border-primary/30"
                          }`}
                        >
                          <div
                            className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? "bg-primary border-primary text-primary-foreground"
                                : "border-border"
                            }`}
                          >
                            {isSelected && <Check className="w-4 h-4" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p style={{ fontSize: "0.9375rem", fontWeight: 500 }}>{addon.name}</p>
                            <p className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>
                              {addon.description}
                            </p>
                          </div>
                          <p className="text-primary shrink-0" style={{ fontSize: "0.9375rem", fontWeight: 600 }}>
                            +${addon.price}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {availableAddOns.length === 0 && (
              <p className="text-muted-foreground" style={{ fontSize: "0.875rem" }}>
                No add-ons available for this package.
              </p>
            )}
          </div>
        </div>

        {/* Right: Sticky booking panel */}
        <div className="hidden lg:block">
          <div className="sticky top-24 bg-white rounded-2xl border border-border p-6 space-y-5">
            <div>
              <span className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>Package price</span>
              <p className="text-primary" style={{ fontSize: "1.5rem", fontWeight: 600 }}>
                ${pkg.basePrice}
                <span className="text-muted-foreground" style={{ fontSize: "0.875rem", fontWeight: 400 }}> / person</span>
              </p>
            </div>

            {/* Travelers */}
            <div>
              <label className="block mb-2 text-foreground" style={{ fontSize: "0.875rem" }}>Travelers</label>
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setTravelers(Math.max(1, travelers - 1))}
                  className="w-9 h-9 rounded-xl border border-border hover:bg-muted flex items-center justify-center"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span style={{ fontSize: "1.125rem", fontWeight: 500 }}>{travelers}</span>
                <button
                  onClick={() => setTravelers(Math.min(10, travelers + 1))}
                  className="w-9 h-9 rounded-xl border border-border hover:bg-muted flex items-center justify-center"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Price breakdown */}
            <div className="space-y-2 pt-3 border-t border-border">
              <div className="flex justify-between" style={{ fontSize: "0.8125rem" }}>
                <span className="text-muted-foreground">Base ({travelers} travelers)</span>
                <span>${pkg.basePrice * travelers}</span>
              </div>
              {selectedAddOns.size > 0 && (
                <div className="flex justify-between" style={{ fontSize: "0.8125rem" }}>
                  <span className="text-muted-foreground">Add-ons ({selectedAddOns.size})</span>
                  <span>+${addOnTotal * travelers}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-border" style={{ fontSize: "1rem", fontWeight: 600 }}>
                <span>Total</span>
                <span className="text-primary">${totalPrice}</span>
              </div>
            </div>

            {/* Policies */}
            <div className="flex items-center gap-2 text-green-700" style={{ fontSize: "0.8125rem" }}>
              <Shield className="w-4 h-4" />
              Free cancellation up to 7 days before
            </div>

            <button
              onClick={handleAddToCart}
              disabled={addedToCart}
              className={`w-full py-3.5 rounded-xl flex items-center justify-center gap-2 transition-colors ${
                addedToCart
                  ? "bg-accent text-accent-foreground"
                  : "bg-primary text-primary-foreground hover:bg-primary/90"
              }`}
            >
              {addedToCart ? (
                <><Check className="w-4 h-4" /> Added to Trip Cart</>
              ) : (
                <><ShoppingCart className="w-4 h-4" /> Add Custom Package to Trip</>
              )}
            </button>

            {addedToCart && (
              <button
                onClick={() => router.push("/cart")}
                className="w-full py-3 rounded-xl border border-primary text-primary flex items-center justify-center gap-2"
                style={{ fontSize: "0.875rem" }}
              >
                View Trip Cart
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
              ${totalPrice}
            </p>
            <p className="text-muted-foreground" style={{ fontSize: "0.6875rem" }}>
              {travelers} travelers{selectedAddOns.size > 0 ? ` + ${selectedAddOns.size} add-ons` : ""}
            </p>
          </div>
          <button
            onClick={addedToCart ? () => router.push("/cart") : handleAddToCart}
            className={`px-6 py-3 rounded-xl flex items-center gap-2 ${
              addedToCart
                ? "bg-accent text-accent-foreground"
                : "bg-primary text-primary-foreground"
            }`}
          >
            {addedToCart ? (
              <><Check className="w-4 h-4" /> View Cart</>
            ) : (
              <><ShoppingCart className="w-4 h-4" /> Add to Trip</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
