"use client";

import React from "react";
import {
  Star,
  Clock,
  Users,
  Coffee,
  CheckCircle2,
  Navigation,
  Mountain,
  Compass,
  Zap,
} from "lucide-react";
import type { ListingResponse } from "@/lib/api/types";
import {
  formatCurrency,
  formatBookingUnitHuman,
  formatDurationMinutes,
  getLowestVariantPrice,
  toTitleCase,
  listingToTripItem,
} from "@/lib/mappers/listings";
import { useTrip } from "@/context/TripContext";
import {
  ListingCard,
  type ListingCardMeta,
  type ListingCardPrice,
} from "@/components/ui/ListingCard";

interface ResultCardProps {
  listing: ListingResponse;
  onClick?: () => void;
  isAdmin?: boolean;
  viewMode?: "grid" | "list";
}

/** Carries the same trust/accent/muted meaning CardMeta's tones used to —
 *  mapped onto ListingCard's neutral/success/gold vocabulary. */
const META_TONE_MAP = {
  trust: "success",
  accent: "gold",
  muted: "neutral",
} as const;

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

  const handleSave = () => {
    if (isSaved) {
        removeFromShortlist(listing.id);
    } else {
        addToShortlist(listingToTripItem(listing));
    }
  };

  const handleAddToCart = () => {
    if (onClick) {
      onClick();
    } else {
      window.location.href = `/detail/${listing.id}`;
    }
  };

  // Helper to get the type-specific meta facts
  const getMetaItems = (): { icon: React.ElementType; text: string; tone?: keyof typeof META_TONE_MAP }[] => {
    const chips: { icon: React.ElementType; text: string; tone?: keyof typeof META_TONE_MAP }[] = [];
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

  // Adapts getMetaItems()'s facts (unchanged above) to ListingCard's slot
  // shape — rendering, not re-deriving, the same facts in the same order.
  const metas: ListingCardMeta[] = getMetaItems().map(({ icon: Icon, text, tone }) => ({
    label: text,
    tone: tone ? META_TONE_MAP[tone] : "neutral",
    icon: <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  }));

  const priceProp: ListingCardPrice =
    price > 0
      ? {
          amount: formatCurrency(price, currency || "USD"),
          unit: bookingUnit ? `/ ${formatBookingUnitHuman(bookingUnit)}` : undefined,
        }
      : "on-request";

  return (
    <ListingCard
      href={`/detail/${listing.id}`}
      onActivate={onClick ? handleAddToCart : undefined}
      image={cover_image?.url || null}
      imageAlt={cover_image?.alt_text || title}
      badge={displayType}
      secondaryBadge={isAdmin && status !== "published" ? status : undefined}
      title={title}
      location={destination.name}
      description={description || "No description available."}
      metas={metas}
      price={priceProp}
      cta="Select dates"
      saved={isSaved}
      onToggleSave={handleSave}
      variant={viewMode}
    />
  );
}
