"use client";

import React from "react";
import { 
  Heart, 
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
  Briefcase,
  Calendar,
  Compass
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
import {
  CardMetaRow,
  CardRouteLine,
  CardDescription,
  type CardMetaItem,
} from "@/components/listing/CardMeta";

interface ResultCardProps {
  listing: ListingResponse;
  onClick?: () => void;
  isAdmin?: boolean;
  viewMode?: "grid" | "list";
}

export function ResultCard({ listing, onClick, isAdmin, viewMode = "grid" }: ResultCardProps) {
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

  const lowestVariantPrice = getLowestVariantPrice(variants);
  const price = (lowestVariantPrice && lowestVariantPrice > 0) ? lowestVariantPrice : (from_price?.amount ?? 0);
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
    if (onClick) {
      onClick();
    } else {
      window.location.href = `/detail/${listing.id}`;
    }
  };

  // Helper to get the type-specific meta facts
  const getMetaItems = (): CardMetaItem[] => {
    const chips: CardMetaItem[] = [];
    const rawListing = listing as any;
    const stayProp = rawListing.stay_property || rawListing.stayProperty;
    const hotelMeta = stayProp?.metadata || (hotel_detail as any)?.metadata || {};
    const isVerified = Boolean(
      rawListing.is_verified ||
      rawListing.verified ||
      (hotel_detail as any)?.is_verified ||
      (hotel_detail as any)?.verified ||
      (hotel_detail as any)?.sltda_registration_number ||
      hotelMeta.sltdaRegistrationNumber ||
      hotelMeta.sltdaLicense ||
      stayProp?.isVerified
    );

    const stayPolicies = stayProp?.policies || (hotel_detail as any)?.policies || {};
    const extraDetails =
      (activity_detail as any)?.extra_details ||
      (safari_detail as any)?.extra_details ||
      {};
    const instantConfirmation =
      rawListing.instant_confirmation ??
      rawListing.instantConfirmation ??
      stayPolicies.instantConfirmation ??
      stayPolicies.instant_confirmation ??
      extraDetails.instantConfirmation ??
      extraDetails.instant_confirmation;

    // Trust facts first
    if (listing_type === "hotel" && isVerified) {
      chips.push({ icon: CheckCircle2, text: "Verified", tone: "trust" });
    }
    if (from_price?.amount && from_price.amount > 0 && instantConfirmation !== false) {
      chips.push({ icon: Zap, text: "Instant Book", tone: "accent" });
    }

    if (listing_type === "hotel" && hotel_detail) {
      if (hotel_detail.star_rating) chips.push({ icon: Star, text: `${hotel_detail.star_rating}-star`, tone: "accent" });
      if (hotel_detail.property_type) chips.push({ icon: Coffee, text: toTitleCase(hotel_detail.property_type) });
    } else if (listing_type === "safari" && safari_detail) {
      /* Via a local so the truthiness check narrows away the null — the old
         `any[]` chips array silently accepted it. */
      const park = safari_detail.national_park;
      if (park) chips.push({ icon: Mountain, text: park });
      const safariDuration = formatDurationMinutes(safari_detail.duration_minutes);
      if (safariDuration) chips.push({ icon: Clock, text: safariDuration });
    } else if (listing_type === "tour" || listing_type === "experience") {
      const detail = tour_detail || activity_detail;
      if (detail) {
         if ("duration_days" in detail && detail.duration_days) {
            chips.push({ icon: Clock, text: `${detail.duration_days} day${detail.duration_days > 1 ? 's' : ''}` });
         }
         if (listing_type === "experience" && activity_detail) {
            const expDuration = formatDurationMinutes(activity_detail.duration_minutes);
            if (expDuration) chips.push({ icon: Clock, text: expDuration });
            if (activity_detail.activity_type) {
              chips.push({ icon: Compass, text: toTitleCase(activity_detail.activity_type.replace(/_/g, " ")) });
            }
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

  // ── LIST (horizontal) layout ──────────────────────────────────────
  if (viewMode === "list") {
    return (
      <div
        className="card-interactive group overflow-hidden cursor-pointer flex flex-row h-auto"
        onClick={onClick}
      >
        {/* Left: fixed-width image */}
        <div className="relative w-52 sm:w-64 shrink-0 overflow-hidden bg-muted">
          <ImageWithFallback
            src={cover_image?.url || getListingPlaceholderImage(listing_type)}
            alt={cover_image?.alt_text || title}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
          />
          {/* Type badge */}
          <div className="absolute top-3 left-3 flex gap-1.5">
            <Badge className="bg-card/95 hover:bg-card text-foreground font-black shadow-xl backdrop-blur-md border-none px-2.5 py-1 text-[9px] uppercase tracking-widest rounded-lg">
              {displayType}
            </Badge>
            {isAdmin && status !== "published" && (
              <Badge variant="secondary" className="bg-primary/80 text-primary-foreground backdrop-blur-md border-none text-[9px] hover:bg-primary rounded-lg">
                {status}
              </Badge>
            )}
          </div>
        </div>

        {/* Right: all details */}
        <div className="flex-1 flex flex-col p-5 min-w-0">
          {/* Header row — title first, then the single location line. */}
          <div className="flex items-start justify-between gap-3 mb-2">
            <div className="min-w-0 space-y-1">
              <h3 className="font-black text-foreground line-clamp-1 leading-tight group-hover:text-primary transition-colors text-base md:text-lg tracking-tight">
                {title}
              </h3>
              <CardRouteLine text={destination.name} />
            </div>
            {/* Save button */}
            <button
              onClick={handleSave}
              className={cn(
                "shrink-0 p-2 rounded-full transition-all duration-300",
                isSaved
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-primary/10 hover:text-primary"
              )}
            >
              <Heart className={cn("w-4 h-4", isSaved && "fill-current")} fill={isSaved ? "currentColor" : "none"} />
            </button>
          </div>

          <CardDescription className="mb-3">
            {description || "No description available."}
          </CardDescription>

          <CardMetaRow items={getMetaItems()} className="mb-4" />

          {/* Pricing + CTA — pinned to bottom */}
          <div className="mt-auto flex items-center justify-between pt-3 border-t border-border/50">
            <div className="flex flex-col">
              {price > 0 ? (
                <>
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl font-black text-primary leading-none tracking-tighter">
                      {formatCurrency(price, currency || "USD")}
                    </span>
                    {bookingUnit && (
                      <span className="text-[10px] text-muted-foreground font-black uppercase tracking-widest">
                        / {formatBookingUnitHuman(bookingUnit)}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <span className="text-sm font-black text-muted-foreground uppercase tracking-widest opacity-60">Price on request</span>
              )}
            </div>

            <Button onClick={handleAddToCart} size="sm" className="text-xs">
              <span className="flex items-center gap-2"><Calendar className="w-4 h-4" /> SELECT DATES</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ── GRID (vertical) layout — default ─────────────────────────────
  return (
    <div 
      className="card-interactive group overflow-hidden cursor-pointer flex flex-col h-full"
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
            <Badge className="bg-card/95 hover:bg-card text-foreground font-black shadow-xl backdrop-blur-md border-none px-3 md:px-4 py-1.5 text-[9px] md:text-[10px] uppercase tracking-widest rounded-xl">
                {displayType}
            </Badge>
            {isAdmin && status !== "published" && (
                <Badge variant="secondary" className="bg-primary/80 text-primary-foreground backdrop-blur-md border-none text-[10px] hover:bg-primary rounded-xl">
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
                ? "bg-primary text-primary-foreground scale-110" 
                : "bg-card/60 text-foreground/80 hover:bg-card hover:text-primary hover:scale-110"
          )}
        >
          <Heart className={cn("w-4 h-4 md:w-5 md:h-5 transition-transform", isSaved && "fill-current")} fill={isSaved ? "currentColor" : "none"} />
        </button>
      </div>

      {/* Main Content */}
      <div className="p-6 flex-1 flex flex-col">
        {/* Title, then the one location line. */}
        <div className="mb-3 space-y-1.5">
            <h3 className="font-black text-foreground line-clamp-1 leading-tight group-hover:text-primary transition-colors text-lg md:text-xl tracking-tight">
                {title}
            </h3>
            <CardRouteLine text={destination.name} />
        </div>

        <CardDescription className="mb-4 flex-1">
          {description || "No description available."}
        </CardDescription>

        <CardMetaRow items={getMetaItems()} className="mb-5" />

        {/* Pricing Section */}
        <div className="flex items-center justify-between pt-4 border-t border-border/60 mt-auto gap-3">
          <div className="flex flex-col min-w-0">
            {price > 0 ? (
              <>
                <div className="flex items-baseline flex-wrap gap-1 leading-none">
                  <span className="text-xl md:text-2xl font-black text-primary tracking-tighter">
                    {formatCurrency(price, currency || "USD")}
                  </span>
                  {bookingUnit && (
                    <span className="text-[10px] text-muted-foreground font-extrabold uppercase tracking-wider">
                      / {formatBookingUnitHuman(bookingUnit)}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider opacity-60">Price on request</span>
            )}
          </div>

          <Button onClick={handleAddToCart} size="sm" className="text-[11px] shrink-0">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" /> SELECT DATES
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
}
