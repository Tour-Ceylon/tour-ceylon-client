"use client";

import React from "react";
import { 
  Heart, 
  MapPin, 
  Star, 
  Clock, 
  Users, 
  Car, 
  Plus, 
  Check,
  Zap,
  Wind,
  Coffee,
  CheckCircle2,
  Navigation,
  Mountain,
  Briefcase
} from "lucide-react";
import type { ListingResponse } from "@/lib/api/types";
import { 
  formatCurrency, 
  formatBookingUnitHuman, 
  formatDurationMinutes, 
  getListingCardCTA, 
  getListingPlaceholderImage,
  getLowestVariantPrice,
  toTitleCase,
  listingToTripItem,
  formatCurrencyLKR,
  formatCurrencyUSD
} from "@/lib/mappers/listings";
import { useTrip } from "@/context/TripContext";
import { ImageWithFallback } from "./figma/ImageWithFallback";
import { cn } from "@/components/ui/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface ResultCardProps {
  listing: ListingResponse;
  onClick?: () => void;
  isAdmin?: boolean;
}

export function ResultCard({ listing, onClick, isAdmin }: ResultCardProps) {
  const { addToShortlist, removeFromShortlist, shortlist, addToCart, removeFromCart, cart } = useTrip();
  const isSaved = shortlist.some((s) => s.id === listing.id);
  const inCart = cart.some((c) => c.id === listing.id);

  const {
    listing_type,
    title,
    description,
    destination,
    cover_image,
    variants,
    from_price,
    hotel_detail,
    safari_detail,
    tour_detail,
    activity_detail,
    transfer_detail,
    status,
    base_currency
  } = listing;

  const displayType = listing_type === "hotel" ? "Stay" : 
                    listing_type === "safari" ? "Safari" : 
                    listing_type === "transfer" ? "Transport" : "Experience";

  const price = from_price?.amount ?? getLowestVariantPrice(variants) ?? 0;
  const currency = from_price?.currency ?? base_currency;
  const bookingUnit = from_price?.booking_unit ?? variants[0]?.booking_unit;

  const handleSave = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isSaved) {
        removeFromShortlist(listing.id);
    } else {
        addToShortlist(listingToTripItem(listing));
    }
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (inCart) {
        removeFromCart(listing.id);
    } else {
        addToCart(listingToTripItem(listing));
    }
  };

  // Helper to get type-specific chips
  const getChips = () => {
    const chips: any[] = [];
    
    // Add trust badges first
    if (listing_type === "hotel") {
      chips.push({ icon: CheckCircle2, text: "Verified Stay", color: "text-blue-500", variant: "trust" });
    }
    if (from_price?.amount && from_price.amount > 0) {
      chips.push({ icon: Zap, text: "Instant Book", color: "text-orange-500", variant: "trust" });
    }

    if (listing_type === "hotel" && hotel_detail) {
      if (hotel_detail.star_rating) chips.push({ icon: Star, text: `${hotel_detail.star_rating}-star`, color: "text-amber-500" });
      if (hotel_detail.property_type) chips.push({ icon: Coffee, text: toTitleCase(hotel_detail.property_type) });
    } else if (listing_type === "safari" && safari_detail) {
      if (safari_detail.national_park) chips.push({ icon: Mountain, text: safari_detail.national_park });
      if (safari_detail.duration_minutes) chips.push({ icon: Clock, text: formatDurationMinutes(safari_detail.duration_minutes) });
    } else if (listing_type === "tour" || listing_type === "experience") {
      const detail = tour_detail || activity_detail;
      if (detail) {
         if ("duration_days" in detail && detail.duration_days) {
            chips.push({ icon: Clock, text: `${detail.duration_days} day${detail.duration_days > 1 ? 's' : ''}` });
         }
         if (detail.difficulty_level) chips.push({ icon: Zap, text: toTitleCase(detail.difficulty_level) });
      }
    } else if (listing_type === "transfer" && transfer_detail) {
      if (transfer_detail.origin_type && transfer_detail.destination_type) {
         chips.push({ icon: Navigation, text: `${toTitleCase(transfer_detail.origin_type)} → ${toTitleCase(transfer_detail.destination_type)}` });
      }
      if (transfer_detail.max_passengers) chips.push({ icon: Users, text: `Up to ${transfer_detail.max_passengers}` });
    }

    return chips.slice(0, 4);
  };

  return (
    <div 
      className="group bg-white rounded-3xl border border-border overflow-hidden hover:shadow-2xl hover:-translate-y-1.5 transition-all duration-500 cursor-pointer flex flex-col h-full shadow-sm"
      onClick={onClick}
    >
      {/* Top Image Area */}
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <ImageWithFallback
          src={cover_image?.url || getListingPlaceholderImage(listing_type)}
          alt={cover_image?.alt_text || title}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
        />
        
        <div className="absolute top-3 left-3 md:top-4 md:left-4 flex gap-2">
            <Badge className="bg-white/95 hover:bg-white text-foreground font-black shadow-xl backdrop-blur-md border-none px-3 md:px-4 py-1.5 text-[9px] md:text-[10px] uppercase tracking-widest rounded-xl">
                {displayType}
            </Badge>
            {isAdmin && status !== "published" && (
                <Badge variant="secondary" className="bg-black/40 text-white backdrop-blur-md border-none text-[10px] hover:bg-black/60 rounded-xl">
                    {status}
                </Badge>
            )}
        </div>

        {/* Save Button */}
        <button
          onClick={handleSave}
          className={cn(
            "absolute top-3 right-3 md:top-4 md:right-4 p-2.5 md:p-3 rounded-full transition-all duration-500 backdrop-blur-lg shadow-2xl",
            isSaved 
                ? "bg-primary text-white scale-110" 
                : "bg-white/60 text-foreground/80 hover:bg-white hover:text-primary hover:scale-110"
          )}
        >
          <Heart className={cn("w-4 h-4 md:w-5 md:h-5 transition-transform", isSaved && "fill-current")} fill={isSaved ? "currentColor" : "none"} />
        </button>
      </div>

      {/* Main Content */}
      <div className="p-6 flex-1 flex flex-col">
        <div className="mb-3">
            <div className="flex items-center gap-1.5 text-muted-foreground mb-1.5">
                <MapPin className="w-3.5 h-3.5 text-primary/70" />
                <span className="text-[11px] font-bold uppercase tracking-widest truncate">
                    {destination.name}
                </span>
            </div>
            <h3 className="font-black text-[#1A1A1A] line-clamp-1 leading-tight group-hover:text-primary transition-colors text-lg md:text-xl tracking-tight">
                {title}
            </h3>
        </div>

        <p className="text-muted-foreground text-sm line-clamp-2 leading-relaxed mb-5 flex-1 font-medium opacity-80">
          {description || "No description available."}
        </p>

        {/* Info Chips */}
        <div className="flex flex-wrap gap-2 mb-6 min-h-[30px]">
           {getChips().map((chip, idx) => (
             <div 
                key={idx} 
                className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-full border shadow-xs transition-all",
                    chip.variant === "trust" 
                        ? "bg-primary/5 border-primary/20" 
                        : "bg-muted/30 border-transparent"
                )}
             >
               <chip.icon className={cn("w-3.5 h-3.5", chip.color || "text-primary")} />
               <span className={cn(
                    "text-[10px] font-black uppercase tracking-wider whitespace-nowrap",
                    chip.variant === "trust" ? "text-primary" : "text-foreground/70"
               )}>{chip.text}</span>
             </div>
           ))}
        </div>

        {/* Pricing Section */}
        <div className="flex items-end justify-between pt-5 border-t border-border/60 mt-auto">
          <div className="flex flex-col">
            <div className="flex items-baseline gap-1.5 mb-1">
                {price > 0 ? (
                    <>
                        <span className="text-xl md:text-2xl font-black text-primary leading-none tracking-tighter">
                            {currency === "USD" ? formatCurrency(price, "USD") : formatCurrencyLKR(price)}
                        </span>
                        {bookingUnit && (
                            <span className="text-[10px] text-muted-foreground font-black uppercase tracking-widest">
                                / {formatBookingUnitHuman(bookingUnit)}
                            </span>
                        )}
                    </>
                ) : (
                    <span className="text-base font-black text-muted-foreground uppercase tracking-widest opacity-60">Price on request</span>
                )}
            </div>
            {price > 0 && currency !== "USD" && (
                <span className="text-[11px] text-muted-foreground font-bold tracking-tight">
                   approx. {formatCurrencyUSD(price)}
                </span>
            )}
          </div>

          <div className="flex flex-col items-end gap-3">
             <Button
                onClick={handleAddToCart}
                className={cn(
                    "rounded-2xl h-12 px-6 font-black text-xs shadow-xl transition-all active:scale-95 border-none",
                    inCart 
                        ? "bg-secondary text-primary hover:bg-secondary/80" 
                        : "bg-primary text-white hover:shadow-primary/30 hover:shadow-2xl"
                )}
             >
                {inCart ? (
                    <span className="flex items-center gap-2">
                        <Check className="w-4 h-4" /> IN TRIP
                    </span>
                ) : (
                    <span className="flex items-center gap-2">
                        <Plus className="w-4 h-4" /> ADD TO TRIP
                    </span>
                )}
             </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
