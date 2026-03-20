"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import { ArrowLeft, MapPin, Calendar, Check, Minus, Plus, ShoppingCart } from "lucide-react";
import { getListingById } from "@/lib/api/services";
import type { ListingResponse } from "@/lib/api/types";
import { getListingPrice, listingToTripItem } from "@/lib/mappers/listings";

export function PackageDetailPage() {
  const params = useParams();
  const id = params?.id as string;
  const router = useRouter();
  const { addToCart, cart } = useTrip();

  const [listing, setListing] = useState<ListingResponse | null>(null);
  const [travelers, setTravelers] = useState(2);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await getListingById(id);
        setListing(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load package");
      } finally {
        setIsLoading(false);
      }
    };

    void load();
  }, [id]);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20 text-center text-muted-foreground">
        Loading package details...
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20 text-center">
        <p className="text-destructive" style={{ fontSize: "1rem" }}>
          {error || "Package not found"}
        </p>
        <button
          onClick={() => router.push("/packages")}
          className="text-primary mt-3 hover:underline"
          style={{ fontSize: "0.875rem" }}
        >
          Back to packages
        </button>
      </div>
    );
  }

  const unitPrice = getListingPrice(listing);
  const totalPrice = unitPrice * travelers;
  const inCart = cart.some((item) => item.id === listing.id);

  const handleAddToCart = () => {
    const tripItem = listingToTripItem(listing);
    addToCart({
      ...tripItem,
      travelCount: travelers,
      unitPriceMinor: Math.round(unitPrice * 100),
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      <button
        onClick={() => router.push("/packages")}
        className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6"
        style={{ fontSize: "0.875rem" }}
      >
        <ArrowLeft className="w-4 h-4" /> Back to packages
      </button>

      <div className="relative aspect-[21/9] rounded-2xl overflow-hidden bg-muted mb-8">
        <ImageWithFallback
          src={listing.image}
          alt={listing.title}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        <div className="absolute bottom-6 left-6 right-6">
          <h1
            className="text-white mb-1"
            style={{ fontSize: "clamp(1.5rem, 3vw, 2rem)", fontWeight: 600 }}
          >
            {listing.title}
          </h1>
          <p className="text-white/80 flex items-center gap-4" style={{ fontSize: "0.9375rem" }}>
            <span className="flex items-center gap-1">
              <Calendar className="w-4 h-4" /> {listing.duration || "Flexible duration"}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-4 h-4" /> {listing.route || listing.location}
            </span>
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <p className="text-foreground/80" style={{ fontSize: "0.9375rem", lineHeight: 1.7 }}>
            {listing.description}
          </p>

          <div className="bg-secondary rounded-2xl p-6">
            <h2 className="mb-4" style={{ fontSize: "1.125rem", fontWeight: 500 }}>
              What&apos;s included
            </h2>
            <div className="grid sm:grid-cols-2 gap-2">
              {listing.includes.map((includeItem) => (
                <div key={includeItem} className="flex items-center gap-2" style={{ fontSize: "0.875rem" }}>
                  <Check className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-secondary-foreground">{includeItem}</span>
                </div>
              ))}
            </div>
          </div>

          {listing.highlights && listing.highlights.length > 0 && (
            <div className="bg-white rounded-2xl border border-border p-6">
              <h2 className="mb-4" style={{ fontSize: "1.125rem", fontWeight: 500 }}>
                Highlights
              </h2>
              <div className="flex flex-wrap gap-2">
                {listing.highlights.map((highlight) => (
                  <span
                    key={highlight}
                    className="px-3 py-1 bg-muted text-muted-foreground rounded-full"
                    style={{ fontSize: "0.8125rem" }}
                  >
                    {highlight}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="hidden lg:block">
          <div className="sticky top-24 bg-white rounded-2xl border border-border p-6 space-y-5">
            <div>
              <span className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>
                Package price
              </span>
              <p className="text-primary" style={{ fontSize: "1.5rem", fontWeight: 600 }}>
                ${unitPrice}
                <span
                  className="text-muted-foreground"
                  style={{ fontSize: "0.875rem", fontWeight: 400 }}
                >
                  {" "}
                  / person
                </span>
              </p>
            </div>

            <div>
              <label className="block mb-2 text-foreground" style={{ fontSize: "0.875rem" }}>
                Travelers
              </label>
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

            <div className="space-y-2 pt-3 border-t border-border">
              <div className="flex justify-between" style={{ fontSize: "0.8125rem" }}>
                <span className="text-muted-foreground">Base ({travelers} travelers)</span>
                <span>${totalPrice}</span>
              </div>
              <div
                className="flex justify-between pt-2 border-t border-border"
                style={{ fontSize: "1rem", fontWeight: 600 }}
              >
                <span>Total</span>
                <span className="text-primary">${totalPrice}</span>
              </div>
            </div>

            <button
              onClick={handleAddToCart}
              disabled={inCart}
              className={`w-full py-3.5 rounded-xl flex items-center justify-center gap-2 transition-colors ${
                inCart
                  ? "bg-muted text-muted-foreground"
                  : "bg-primary text-primary-foreground hover:bg-primary/90"
              }`}
              style={{ fontWeight: 500 }}
            >
              <ShoppingCart className="w-4 h-4" />
              {inCart ? "Already in cart" : "Add package to trip"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
