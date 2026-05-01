"use client";

import { Heart, Star, Plus } from "lucide-react";
import { TripItem, useTrip } from "@/context/TripContext";
import { formatCurrency } from "@/lib/mappers/listings";
import { PolicyChips } from "./PolicyChips";
import { ImageWithFallback } from "./figma/ImageWithFallback";
import { useWishlist } from "@/context/WishlistContext";
import { mapFrontendTypeToWishlistType } from "@/lib/wishlist";

interface ResultCardProps {
  item: TripItem;
  typeLabel?: string;
  description?: string;
  rating?: number | null;
  highlights?: string[];
  policies?: string[];
  onClick?: () => void;
}

export function ResultCard({
  item,
  typeLabel,
  description,
  rating = null,
  highlights = [],
  policies = [],
  onClick,
}: ResultCardProps) {
  // const { addToShortlist, shortlist, addToCart, cart } = useTrip();
  // const isSaved = shortlist.some((s) => s.id === item.id);
  
  const { addToCart, cart } = useTrip();
  const { isWishlisted, toggleWishlistItem } = useWishlist();
  const inCart = cart.some((c) => c.id === item.id);

  const wishlistType = mapFrontendTypeToWishlistType(item.type);
  const isSaved = isWishlisted(item.id, wishlistType);

  return (
    <div
      className="bg-white rounded-2xl border border-border overflow-hidden hover:shadow-md transition-shadow cursor-pointer group"
      onClick={onClick}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <ImageWithFallback
          src={item.image}
          alt={item.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <button
          onClick={(e) => {
            e.stopPropagation();
            void toggleWishlistItem(item.id, wishlistType);
          }}
          className={`absolute top-3 right-3 p-2 rounded-full transition-colors ${
            isSaved
              ? "bg-primary text-primary-foreground"
              : "bg-white/90 text-foreground/60 hover:text-primary"
          }`}
        >
          <Heart className="w-4 h-4" fill={isSaved ? "currentColor" : "none"} />
        </button>
        <span
          className="absolute top-3 left-3 px-2 py-0.5 bg-white/90 rounded-full text-foreground/80"
          style={{ fontSize: "0.6875rem" }}
        >
          {typeLabel ?? item.type.charAt(0).toUpperCase() + item.type.slice(1)}
        </span>
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-1">
          <h3 style={{ fontSize: "0.9375rem" }}>{item.title}</h3>
          {typeof rating === "number" && (
            <div className="flex items-center gap-1 shrink-0">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span style={{ fontSize: "0.8125rem" }}>{rating}</span>
            </div>
          )}
        </div>

        <p className="text-muted-foreground mb-2" style={{ fontSize: "0.8125rem" }}>
          {item.location}
        </p>

        {description && (
          <p
            className="mb-3 text-foreground/75"
            style={{ fontSize: "0.8125rem", lineHeight: 1.6 }}
          >
            {description}
          </p>
        )}

        {highlights.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-3">
            {highlights.map((h) => (
              <span
                key={h}
                className="px-2 py-0.5 bg-muted rounded-full text-muted-foreground"
                style={{ fontSize: "0.6875rem" }}
              >
                {h}
              </span>
            ))}
          </div>
        )}

        <div className="mb-3">
          {policies.length > 0 && <PolicyChips items={policies} />}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-border">
          <div>
            {item.type === "stay" && (
              <p className="text-muted-foreground" style={{ fontSize: "0.6875rem" }}>
                From
              </p>
            )}
            <span className="text-primary" style={{ fontSize: "1.125rem", fontWeight: 600 }}>
              {formatCurrency(item.price, item.baseCurrency)}
            </span>
            <span className="text-muted-foreground ml-1" style={{ fontSize: "0.75rem" }}>
              / {item.type === "stay" ? "room" : "person"}
            </span>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              addToCart(item);
            }}
            disabled={inCart}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl transition-colors ${
              inCart
                ? "bg-accent text-accent-foreground"
                : "bg-primary text-primary-foreground hover:bg-primary/90"
            }`}
            style={{ fontSize: "0.8125rem" }}
          >
            <Plus className="w-4 h-4" />
            {inCart ? "In Cart" : "Add to Trip"}
          </button>
        </div>
      </div>
    </div>
  );
}
