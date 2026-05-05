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
  Mountain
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
  listingToTripItem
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
  const { addToShortlist, shortlist, addToCart, cart } = useTrip();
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
    addToShortlist(listingToTripItem(listing));
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    addToCart(listingToTripItem(listing));
  };

  // Helper to get type-specific chips
  const getChips = () => {
    const chips = [];
    
    if (listing_type === "hotel" && hotel_detail) {
      if (hotel_detail.star_rating) chips.push({ icon: Star, text: `${hotel_detail.star_rating}-star stay`, color: "text-amber-500" });
      if (hotel_detail.property_type) chips.push({ icon: Coffee, text: toTitleCase(hotel_detail.property_type) });
      if (hotel_detail.wifi_available) chips.push({ icon: Wind, text: "Free Wi-Fi" });
    } else if (listing_type === "safari" && safari_detail) {
      if (safari_detail.national_park) chips.push({ icon: Mountain, text: safari_detail.national_park });
      if (safari_detail.duration_minutes) chips.push({ icon: Clock, text: formatDurationMinutes(safari_detail.duration_minutes) });
      if (safari_detail.guide_included) chips.push({ icon: CheckCircle2, text: "Guide included" });
    } else if (listing_type === "tour" || listing_type === "experience") {
      const detail = tour_detail || activity_detail;
      if (detail) {
         if ("duration_days" in detail && detail.duration_days) {
            chips.push({ icon: Clock, text: `${detail.duration_days} day${detail.duration_days > 1 ? 's' : ''}` });
         } else if ("duration_minutes" in detail && detail.duration_minutes) {
            chips.push({ icon: Clock, text: formatDurationMinutes(detail.duration_minutes) });
         }
         if (detail.difficulty_level) chips.push({ icon: Zap, text: toTitleCase(detail.difficulty_level) });
         if ("pickup_available" in detail && detail.pickup_available) chips.push({ icon: Car, text: "Pickup available" });
         else if ("pickup_supported" in detail && detail.pickup_supported) chips.push({ icon: Car, text: "Pickup available" });
      }
    } else if (listing_type === "transfer" && transfer_detail) {
      if (transfer_detail.origin_type && transfer_detail.destination_type) {
         chips.push({ icon: Navigation, text: `${toTitleCase(transfer_detail.origin_type)} → ${toTitleCase(transfer_detail.destination_type)}` });
      }
      if (transfer_detail.max_passengers) chips.push({ icon: Users, text: `Up to ${transfer_detail.max_passengers}` });
      if (transfer_detail.air_conditioned) chips.push({ icon: Wind, text: "AC Vehicle" });
    }

    return chips.slice(0, 3);
  };

  return (
    <div 
      className="group bg-white rounded-2xl border border-border overflow-hidden hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col h-full"
      onClick={onClick}
    >
      {/* Top Image Area */}
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <ImageWithFallback
          src={cover_image?.url || getListingPlaceholderImage(listing_type)}
          alt={cover_image?.alt_text || title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
        />
        
        {/* Type Badge */}
        <div className="absolute top-3 left-3 flex gap-2">
            <Badge className="bg-white/90 hover:bg-white text-foreground font-semibold shadow-sm backdrop-blur-sm border-none px-3 py-1 text-[10px] uppercase tracking-wider">
                {displayType}
            </Badge>
            {isAdmin && status !== "published" && (
                <Badge variant="secondary" className="bg-black/50 text-white backdrop-blur-sm border-none text-[10px] hover:bg-black/60">
                    {status}
                </Badge>
            )}
        </div>

        {/* Save Button */}
        <button
          onClick={handleSave}
          className={cn(
            "absolute top-3 right-3 p-2.5 rounded-full transition-all duration-300 backdrop-blur-md shadow-lg",
            isSaved 
                ? "bg-primary text-white scale-110" 
                : "bg-white/70 text-foreground/70 hover:bg-white hover:text-primary hover:scale-110"
          )}
        >
          <Heart className={cn("w-5 h-5 transition-transform", isSaved && "fill-current")} fill={isSaved ? "currentColor" : "none"} />
        </button>
      </div>

      {/* Main Content */}
      <div className="p-5 flex-1 flex flex-col">
        <div className="mb-2">
            <div className="flex items-center gap-1.5 text-muted-foreground mb-1">
                <MapPin className="w-3.5 h-3.5" />
                <span className="text-[11px] font-medium uppercase tracking-wide truncate">
                    {destination.name}
                </span>
            </div>
            <h3 className="font-bold text-[#1A1A1A] line-clamp-1 leading-tight group-hover:text-primary transition-colors text-base md:text-lg">
                {title}
            </h3>
        </div>

        <p className="text-muted-foreground text-sm line-clamp-2 leading-relaxed mb-4 flex-1">
          {description || "No description available."}
        </p>

        {/* Info Chips */}
        <div className="flex flex-wrap gap-2 mb-5 min-h-[28px]">
           {getChips().map((chip, idx) => (
             <div key={idx} className="flex items-center gap-1.5 px-2.5 py-1 bg-muted/50 rounded-full border border-border/50">
               <chip.icon className={cn("w-3.5 h-3.5", chip.color || "text-primary")} />
               <span className="text-[11px] font-medium text-foreground/80 whitespace-nowrap">{chip.text}</span>
             </div>
           ))}
        </div>

        {/* Pricing Section */}
        <div className="flex items-end justify-between pt-4 border-t border-border mt-auto">
          <div className="flex flex-col">
            <span className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">
               {price > 0 ? "From" : ""}
            </span>
            <div className="flex items-baseline gap-1">
                {price > 0 ? (
                    <>
                        <span className="text-xl font-black text-primary leading-none">
                            {formatCurrency(price, currency)}
                        </span>
                        {bookingUnit && (
                            <span className="text-xs text-muted-foreground font-medium">
                                / {formatBookingUnitHuman(bookingUnit)}
                            </span>
                        )}
                    </>
                ) : (
                    <span className="text-base font-bold text-muted-foreground">Price on request</span>
                )}
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
             <button 
                onClick={(e) => {
                    e.stopPropagation();
                    onClick?.();
                }}
                className="text-primary text-[11px] font-bold hover:underline"
             >
                View details
             </button>
             <Button
                onClick={handleAddToCart}
                disabled={inCart}
                className={cn(
                    "rounded-xl h-10 px-5 font-bold text-xs shadow-md transition-all active:scale-95",
                    inCart 
                        ? "bg-accent/50 text-accent-foreground cursor-default" 
                        : "bg-primary text-white hover:shadow-lg hover:shadow-primary/20"
                )}
             >
                {inCart ? (
                    <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" /> In Cart
                    </span>
                ) : (
                    <span className="flex items-center gap-1.5">
                        <Plus className="w-3.5 h-3.5" /> {getListingCardCTA(listing_type)}
                    </span>
                )}
             </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
