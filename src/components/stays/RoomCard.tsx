"use client";

import React, { useState } from "react";
import { BedDouble, Check, ChevronLeft, ChevronRight, Users, X } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { Button } from "@/components/ui/button";
import {
  computeEffectiveRoomPrice,
  formatCurrency,
  toTitleCase,
  type UiHotelRoomOption,
} from "@/lib/mappers/listings";
import type { HotelDetailResponse } from "@/lib/api/types";
import { roomHasPrice, type RoomSelection } from "./useRoomSelection";

/**
 * One room: a single bordered card, photo left, everything else right.
 *
 * There are no nested panels. The rate used to sit in its own bordered box
 * inside the card — two borders, two radii, and a stretch that pushed the card
 * taller than its content. The policy and price block now sits under a plain
 * divider, pinned to the bottom with `mt-auto`, so the card is exactly as tall
 * as what is in it.
 *
 * The card owns no selection state. Quantity, capacity and sold-out all come
 * from the `useRoomSelection` instance handed down in `selection`, which is the
 * same instance the sidebar reads, so the two can no longer disagree about what
 * the guest picked.
 */

/** How many amenities show before the "+N more" toggle. */
const AMENITY_PREVIEW_COUNT = 4;

/** One photo in a room's carousel. */
export interface RoomPhoto {
  /**
   * The property gallery's media id, when this photo came from the gallery.
   * Null for a room's own photo, which the page gallery has no entry for.
   */
  mediaId: string | null;
  url: string;
  alt: string;
}

/** A property gallery photo, as `normalizedListing.mediaGallery` provides it. */
export interface GalleryPhoto {
  id: string;
  url: string;
}

/**
 * Which photos this room shows, in priority order:
 *
 *   1. The room's own photos, when the room type has any.
 *   2. Otherwise the property gallery, rotated by the room's position in the
 *      list so the first room opens on gallery photo 0, the second on photo 1,
 *      and so on, wrapping. Rotating rather than slicing keeps every photo
 *      reachable from every card while still giving each card a different
 *      opening shot.
 *   3. Otherwise nothing, and the frame shows the placeholder.
 *
 * The photo column renders either way — the card keeps its two-column shape
 * whether or not the room has pictures of its own.
 */
export function resolveRoomPhotos(
  option: UiHotelRoomOption,
  gallery: GalleryPhoto[],
  roomIndex: number
): RoomPhoto[] {
  const ownImages = (option.images ?? []).filter(
    (url): url is string => typeof url === "string" && url.trim().length > 0
  );

  if (ownImages.length > 0) {
    return ownImages.map((url, index) => ({
      mediaId: null,
      url,
      alt: `${option.name} photo ${index + 1} of ${ownImages.length}`,
    }));
  }

  const galleryPhotos = (gallery ?? []).filter((photo) => photo?.url);
  if (galleryPhotos.length > 0) {
    const offset = ((roomIndex % galleryPhotos.length) + galleryPhotos.length) % galleryPhotos.length;
    const rotated = [...galleryPhotos.slice(offset), ...galleryPhotos.slice(0, offset)];
    /* Deliberately not reusing the gallery item's own alt text: it holds the
       uploaded filename ("2020-07-23.webp"), which is no description of a
       room. */
    return rotated.map((photo, index) => ({
      mediaId: photo.id,
      url: photo.url,
      alt: `${option.name} — property photo ${index + 1} of ${rotated.length}`,
    }));
  }

  return [];
}

/**
 * The photo. It is the left grid item itself, so it stretches to the card's
 * full height: the card is sized by its details column and the photo fills
 * whatever that comes to, which is why there is no aspect ratio here.
 *
 * Arrows stay out of the way until the card is hovered, and come back on
 * keyboard focus so they are never unreachable without a mouse.
 */
function RoomPhotoFrame({
  photos,
  name,
  onViewPhotos,
  children,
}: {
  photos: RoomPhoto[];
  name: string;
  /** Opens the photo elsewhere on the page. Omit to leave the photo inert. */
  onViewPhotos?: (photos: RoomPhoto[], startIndex: number, roomName: string) => void;
  /** Overlays: scarcity and sold-out badges. */
  children?: React.ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const hasPhotos = photos.length > 0;
  const current = hasPhotos ? Math.min(index, photos.length - 1) : 0;
  const photo = hasPhotos ? photos[current] : null;

  const step = (delta: number) => {
    if (!hasPhotos) return;
    setIndex((current + delta + photos.length) % photos.length);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (photos.length < 2) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    }
  };

  return (
    <div
      className="group relative h-48 md:h-full md:min-h-[240px] overflow-hidden rounded-[var(--radius-card)] bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      tabIndex={photos.length > 1 ? 0 : -1}
      role={photos.length > 1 ? "group" : undefined}
      aria-label={photos.length > 1 ? `${name} photos, use arrow keys` : undefined}
      aria-roledescription={photos.length > 1 ? "carousel" : undefined}
      onKeyDown={handleKeyDown}
    >
      {photo ? (
        /* No lightbox ships in this codebase yet, so the image is only
           clickable when the page hands down somewhere to open it. */
        onViewPhotos ? (
          <button
            type="button"
            onClick={() => onViewPhotos(photos, current, name)}
            className="absolute inset-0 w-full h-full cursor-zoom-in"
            aria-label={`View ${name} photos`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} alt={photo.alt} className="w-full h-full object-cover" />
          </button>
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={photo.url} alt={photo.alt} className="w-full h-full object-cover" />
        )
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-muted-foreground">
          <BedDouble className="w-7 h-7" aria-hidden="true" />
          <span className="text-[11px] font-semibold">Room photo coming soon</span>
        </div>
      )}

      {children}

      {photos.length > 1 && (
        <div className="opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 group-focus:opacity-100">
          <button
            type="button"
            aria-label="Previous photo"
            onClick={() => step(-1)}
            className="absolute left-2 top-1/2 z-10 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-card/90 text-foreground shadow hover:bg-card"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Next photo"
            onClick={() => step(1)}
            className="absolute right-2 top-1/2 z-10 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-card/90 text-foreground shadow hover:bg-card"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {hasPhotos && (
        <span className="absolute bottom-2 right-2 z-10 rounded bg-primary/85 px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
          {current + 1}/{photos.length}
        </span>
      )}
    </div>
  );
}

/** Bed line: the room's own breakdown when it has one, else its booking unit. */
function bedLabel(option: UiHotelRoomOption): string {
  const config = option.bedConfiguration;
  if (!config || !config.hasBeds) return option.bookingLabel || "1 Bed";
  const details = Object.entries(config.breakdown || {})
    .filter(([, count]) => (count as number) > 0)
    .map(([type, count]) => `${count} ${toTitleCase(type)}`)
    .join(", ");
  const beds = config.beds || 1;
  return details || `${beds} Bed${beds !== 1 ? "s" : ""}`;
}

/**
 * What this room includes: its own bathroom and bedding first, then the
 * property-wide amenities, deduplicated. The old card could only ever produce
 * five hotel-level flags, which is why nothing needed a "+N more" toggle.
 */
function roomAmenities(
  option: UiHotelRoomOption,
  hotelDetail: HotelDetailResponse | null | undefined,
  flags: { hasBreakfast: boolean; isNonSmoking: boolean }
): string[] {
  const amenities: string[] = [];

  const bathroom = option.bathroom as Record<string, any> | undefined;
  if (bathroom?.hasPrivateBathroom) amenities.push("Private bathroom");
  else if (bathroom?.hasSharedBathroom) amenities.push("Shared bathroom");
  else if (typeof bathroom?.type === "string" && bathroom.type.trim())
    amenities.push(`${toTitleCase(bathroom.type)} bathroom`);
  if (Array.isArray(bathroom?.items)) {
    bathroom.items
      .filter((item: unknown) => typeof item === "string" && item.trim())
      .forEach((item: string) => amenities.push(toTitleCase(item)));
  }

  if (Array.isArray(option.roomAmenities)) {
    option.roomAmenities
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .forEach((item) => amenities.push(item.trim()));
  }

  const cribs = Number((option.bedConfiguration as Record<string, any>)?.cribs);
  if (Number.isFinite(cribs) && cribs > 0) amenities.push(`${cribs} Crib${cribs !== 1 ? "s" : ""}`);

  if (hotelDetail?.wifi_available) amenities.push("Free WiFi");
  if (hotelDetail?.parking_available) amenities.push("Parking");
  if (flags.hasBreakfast) amenities.push("Breakfast available");
  if (flags.isNonSmoking) amenities.push("Non-smoking");

  (hotelDetail?.amenities ?? [])
    .filter((amenity) => typeof amenity === "string" && amenity.trim())
    .forEach((amenity) => amenities.push(toTitleCase(amenity.trim())));

  const seen = new Set<string>();
  return amenities.filter((amenity) => {
    const key = amenity.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function RoomCard({
  option,
  roomIndex,
  selection,
  hotelDetail,
  galleryPhotos,
  onViewPhotos,
  hasBreakfast,
  isNonSmoking,
  availabilityLoaded,
  allowPayAtProperty = true,
  policies,
  cancellationPolicyText,
  nonRefundableAvailable = false,
  nonRefundableDiscountPercent = 0,
}: {
  option: UiHotelRoomOption;
  /** Position in the room list, which offsets the gallery fallback photo. */
  roomIndex: number;
  selection: RoomSelection;
  hotelDetail: HotelDetailResponse | null | undefined;
  /** The property gallery, used when the room has no photos of its own. */
  galleryPhotos: GalleryPhoto[];
  onViewPhotos?: (photos: RoomPhoto[], startIndex: number, roomName: string) => void;
  hasBreakfast: boolean;
  isNonSmoking: boolean;
  /** Suppresses scarcity and sold-out copy until the first feed has landed. */
  availabilityLoaded: boolean;
  allowPayAtProperty?: boolean;
  policies?: Record<string, any> | null;
  cancellationPolicyText?: string;
  nonRefundableAvailable?: boolean;
  nonRefundableDiscountPercent?: number;
}) {
  const [showAllAmenities, setShowAllAmenities] = useState(false);

  const availability = selection.availabilityOf(option);
  const qty = selection.qtyOf(option.id);
  const isSelected = qty > 0;
  const hasPrice = roomHasPrice(option);
  const isSoldOut = availability.isSoldOut && availabilityLoaded;
  /* Scarcity is a real shortage now, not "this property is small": the old
     badge fired at <= 3 units and so was permanently lit on a 3-room property. */
  const isScarce =
    availabilityLoaded && availability.known && availability.capacity > 0 && availability.capacity <= 2;
  const canSelect = hasPrice && !isSoldOut;

  const activeRatePlan = nonRefundableAvailable ? selection.ratePlanOf(option.id) : "standard";
  const pricing = computeEffectiveRoomPrice(
    option.price,
    option.discounts,
    activeRatePlan,
    policies
  );
  const multiplier = Math.max(1, qty);
  const hasDiscount = hasPrice && pricing.discountTotal > 0;
  const displayEffectivePrice = (pricing.effectivePrice > 0 ? pricing.effectivePrice : Number(option.price)) * multiplier;
  const displayOriginalPrice = pricing.originalBasePrice * multiplier;

  const nonRefundablePolicyText = (() => {
    const ratePlans = (policies?.ratePlans ?? policies?.rate_plans) as Record<string, any> | undefined;
    const raw = ratePlans?.nonRefundablePolicy || ratePlans?.non_refundable_policy;
    if (typeof raw === "string" && raw.trim()) return raw.trim();
    return "Non-refundable — cannot be cancelled for a refund";
  })();

  const displayedCancellation =
    activeRatePlan === "non_refundable"
      ? nonRefundablePolicyText
      : cancellationPolicyText?.trim() || "";

  const photos = resolveRoomPhotos(option, galleryPhotos, roomIndex);
  const amenities = roomAmenities(option, hotelDetail, { hasBreakfast, isNonSmoking });
  const visibleAmenities = showAllAmenities ? amenities : amenities.slice(0, AMENITY_PREVIEW_COUNT);
  const hiddenAmenityCount = Math.max(0, amenities.length - AMENITY_PREVIEW_COUNT);

  const specs = [
    option.size ? `${option.size} ${option.sizeUnit || "sqm"}` : null,
    option.maxGuests ? `Max ${option.maxGuests} guests` : null,
    bedLabel(option),
    option.roomView && option.roomView !== "None / Standard" ? option.roomView : null,
  ].filter(Boolean);

  return (
    <div
      className={cn(
        /* 40/60, and the photo is the left grid item itself so it stretches to
           the row height instead of needing an aspect ratio of its own. */
        "grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-5 rounded-[var(--radius-card)] border bg-card p-4 transition-all md:min-h-[240px]",
        isSoldOut
          ? "border-border opacity-75"
          : isSelected
            ? "border-primary ring-2 ring-accent/40"
            : "border-border"
      )}
    >
      {/* LEFT: the photo, at the card's full height */}
      <RoomPhotoFrame photos={photos} name={option.name} onViewPhotos={onViewPhotos}>
        <div className="absolute top-2 left-2 z-10 flex flex-wrap items-center gap-1">
          {option.isRecommended && !isSoldOut && (
            <span className="rounded bg-accent px-2 py-0.5 text-[10px] font-bold text-accent-foreground">
              Popular choice
            </span>
          )}
          {isScarce && (
            <span className="rounded bg-destructive/90 px-2 py-0.5 text-[10px] font-bold text-destructive-foreground">
              Only {availability.capacity} left
            </span>
          )}
          {isSoldOut && (
            <span className="rounded bg-foreground/80 px-2 py-0.5 text-[10px] font-bold text-background">
              Sold out
            </span>
          )}
        </div>
      </RoomPhotoFrame>

      {/* RIGHT: the room up top, the deal at the bottom */}
      <div className="flex flex-col min-w-0">
        <h3 className="text-xl font-bold leading-tight text-foreground break-words">
          {option.name}
        </h3>

        {specs.length > 0 && (
          <p className="mt-1 text-xs font-semibold leading-tight text-foreground/80 break-words">
            {specs.join(" · ")}
          </p>
        )}

        {option.description && (
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground break-words">
            {option.description}
          </p>
        )}

        {visibleAmenities.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {visibleAmenities.map((amenity) => (
              <span
                key={amenity}
                className="inline-flex max-w-full items-center gap-1 rounded-full border border-border bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
              >
                <Check className="w-3 h-3 shrink-0 text-[color:var(--forest-green)]" />
                <span className="break-words">{amenity}</span>
              </span>
            ))}
            {hiddenAmenityCount > 0 && (
              <button
                type="button"
                onClick={() => setShowAllAmenities((prev) => !prev)}
                aria-expanded={showAllAmenities}
                className="px-1 text-[11px] font-bold text-primary underline underline-offset-2 hover:text-secondary"
              >
                {showAllAmenities ? "Show less" : `+${hiddenAmenityCount} more`}
              </button>
            )}
          </div>
        )}

        {/* The deal. `mt-auto` pins it to the bottom of the card; a divider
            separates it instead of a second bordered box. */}
        <div className="mt-auto pt-3 border-t border-border">
          {nonRefundableAvailable && hasPrice && (
            <div
              className="mb-3 inline-flex flex-wrap items-center gap-1.5"
              role="radiogroup"
              aria-label={`Rate plan for ${option.name}`}
            >
              <button
                type="button"
                role="radio"
                aria-checked={activeRatePlan === "standard"}
                onClick={() => selection.setRatePlan(option.id, "standard")}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                  activeRatePlan === "standard"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:bg-muted"
                )}
              >
                Flexible
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={activeRatePlan === "non_refundable"}
                onClick={() => selection.setRatePlan(option.id, "non_refundable")}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                  activeRatePlan === "non_refundable"
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:bg-muted"
                )}
              >
                Non-refundable
                {nonRefundableDiscountPercent > 0 ? ` -${nonRefundableDiscountPercent}%` : ""}
              </button>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            {/* Policies */}
            <ul className="space-y-1 text-[13px] leading-tight text-foreground min-w-0">
              <li className="flex items-center gap-2">
                <Users className="w-3.5 h-3.5 shrink-0 text-primary" />
                {option.occupancyLabel ??
                  (option.maxGuests ? `Up to ${option.maxGuests} guests` : "2 adults")}
              </li>
              {displayedCancellation && (
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[color:var(--forest-green)]" />
                  <span className="break-words">{displayedCancellation}</span>
                </li>
              )}
              {allowPayAtProperty && activeRatePlan !== "non_refundable" && (
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 shrink-0 text-[color:var(--forest-green)]" />
                  Pay at property accepted
                </li>
              )}
              {hotelDetail?.wifi_available && (
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 shrink-0 text-[color:var(--forest-green)]" />
                  Free WiFi
                </li>
              )}
              <li
                className={cn(
                  "pt-0.5 text-[11px] font-semibold",
                  isSoldOut
                    ? "text-destructive"
                    : availability.known
                      ? "text-[color:var(--forest-green)]"
                      : "text-muted-foreground"
                )}
              >
                {!availabilityLoaded
                  ? "Checking availability…"
                  : isSoldOut
                    ? "Sold out for selected dates"
                    : availability.known
                      ? `${availability.capacity} available for selected dates`
                      : `${availability.listedUnits} room${availability.listedUnits !== 1 ? "s" : ""} listed`}
              </li>
            </ul>

            {/* Price and action */}
            <div className="flex w-full flex-col gap-2 sm:w-48 sm:shrink-0">
              <div className="sm:text-right">
                {hasPrice ? (
                  <>
                    {hasDiscount && (
                      <div className="flex flex-wrap items-center sm:justify-end gap-1.5 mb-0.5">
                        <span className="text-xs font-semibold text-muted-foreground line-through">
                          {formatCurrency(displayOriginalPrice, option.currency)}
                        </span>
                        <span className="rounded bg-[color:var(--forest-green)]/15 px-1.5 py-0.5 text-[10px] font-bold text-[color:var(--forest-green)]">
                          {pricing.discountPercent > 0
                            ? `${pricing.discountPercent}% OFF`
                            : `SAVE ${formatCurrency(pricing.discountTotal * multiplier, option.currency)}`}
                        </span>
                      </div>
                    )}
                    <div className="text-2xl font-extrabold leading-tight text-primary break-words">
                      {formatCurrency(displayEffectivePrice, option.currency)}
                    </div>
                    <div className="text-[11px] leading-tight text-muted-foreground">
                      {/* Was "taxes and fees included". They are not: the
                          checkout adds 12% on top of this rate. */}
                      {option.bookingLabel.toLowerCase()}, before taxes and fees
                      {qty > 1 ? ` (${qty} rooms)` : ""}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-lg font-extrabold leading-tight text-foreground break-words">
                      Price on request
                    </div>
                    <div className="text-[11px] leading-tight text-muted-foreground">
                      This room has no published rate yet
                    </div>
                  </>
                )}
              </div>

              {/* The stepper exists only once the room is selected — an empty
                  stepper reading "0 rooms" next to a price was the control that
                  made the card and the sidebar look like they disagreed. */}
              {isSelected && (
                <div className="flex items-center justify-between gap-2 rounded-full border border-border px-1.5 py-0.5">
                  <button
                    type="button"
                    onClick={() => selection.setQty(option, qty - 1)}
                    className="w-6 h-6 rounded-full flex items-center justify-center font-bold text-primary hover:bg-muted"
                    aria-label={qty === 1 ? "Remove this room" : "Remove a room"}
                  >
                    -
                  </button>
                  <span className="text-[11px] font-bold text-primary truncate">
                    {qty} room{qty !== 1 ? "s" : ""}
                  </span>
                  <button
                    type="button"
                    disabled={qty >= availability.capacity}
                    onClick={() => selection.setQty(option, qty + 1)}
                    className="w-6 h-6 rounded-full flex items-center justify-center font-bold text-primary hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed"
                    aria-label="Add a room"
                  >
                    +
                  </button>
                </div>
              )}

              <Button
                type="button"
                disabled={!canSelect}
                aria-pressed={isSelected}
                onClick={() => (isSelected ? selection.remove(option.id) : selection.select(option))}
                withFill={canSelect && !isSelected}
                className={cn(
                  "w-full py-2.5 text-sm",
                  !canSelect
                    ? "bg-border text-muted-foreground/70 cursor-not-allowed"
                    : isSelected &&
                      "bg-[color:var(--forest-green)] text-primary-foreground hover:opacity-90"
                )}
              >
                {isSoldOut ? (
                  "Sold out"
                ) : !hasPrice ? (
                  "Unavailable"
                ) : isSelected ? (
                  <span className="inline-flex items-center justify-center gap-1.5">
                    <Check className="w-4 h-4 stroke-[3px]" /> Selected
                  </span>
                ) : (
                  "Select"
                )}
              </Button>

              {/* The way out. Clicking "Selected" deselects too, but a guest
                  should not have to guess that a button labelled "Selected" is
                  also the undo. */}
              {isSelected && (
                <button
                  type="button"
                  onClick={() => selection.remove(option.id)}
                  className="inline-flex items-center justify-center gap-1 text-[11px] font-bold text-muted-foreground hover:text-destructive transition-colors"
                >
                  <X className="w-3 h-3" /> Remove
                </button>
              )}

              {canSelect && !isSelected && (
                <p className="text-center text-[11px] leading-tight text-muted-foreground">
                  You won&apos;t be charged yet
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
