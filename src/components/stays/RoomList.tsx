"use client";

import React, { useMemo, useState } from "react";
import { Info } from "lucide-react";
import { cn } from "@/components/ui/utils";
import type { UiHotelRoomOption } from "@/lib/mappers/listings";
import type { ListingResponse } from "@/lib/api/types";
import { RoomCard, type GalleryPhoto, type RoomPhoto } from "./RoomCard";
import { resolveRoomAvailability, type RoomSelection } from "./useRoomSelection";

/**
 * The "Select your room" section: filters, the scarcity banner, and the cards.
 *
 * Filtering is the list's own concern, so it lives here rather than in the page.
 * Note it filters what is *shown*, never what is *selected* — a guest who picks
 * a room and then narrows the filters keeps that room in the sidebar, where it
 * is named and removable, instead of silently losing it.
 */

const ROOM_FILTERS = [
  { id: "non-smoking", label: "Non-smoking" },
  { id: "breakfast", label: "Breakfast included" },
  { id: "king", label: "King bed" },
  { id: "twin", label: "Twin bed" },
];

export function RoomList({
  listing,
  roomOptions,
  selection,
  availabilityLoaded,
  availabilityMap,
  galleryPhotos = [],
  onViewPhotos,
  allowPayAtProperty = true,
  policies,
  cancellationPolicyText,
  nonRefundableAvailable = false,
  nonRefundableDiscountPercent = 0,
}: {
  listing: ListingResponse;
  /** Every room for this stay. Filtering happens inside. */
  roomOptions: UiHotelRoomOption[];
  selection: RoomSelection;
  availabilityLoaded: boolean;
  availabilityMap: Record<string, number>;
  /** Property gallery, the fallback for rooms with no photos of their own. */
  galleryPhotos?: GalleryPhoto[];
  onViewPhotos?: (photos: RoomPhoto[], startIndex: number, roomName: string) => void;
  allowPayAtProperty?: boolean;
  policies?: Record<string, any> | null;
  cancellationPolicyText?: string;
  nonRefundableAvailable?: boolean;
  nonRefundableDiscountPercent?: number;
}) {
  const [roomFilters, setRoomFilters] = useState<string[]>([]);

  const hotelDetail = listing.hotel_detail;

  const hasBreakfast = useMemo(
    () =>
      (hotelDetail?.meal_plans ?? []).some((plan) => {
        const normalized = plan.toLowerCase();
        return normalized.includes("breakfast") || normalized === "bb";
      }),
    [hotelDetail?.meal_plans]
  );

  const propertyIsNonSmoking = useMemo(
    () =>
      /non[-\s]?smok|no smoking|smoking (is )?(not|prohibited)/i.test(
        hotelDetail?.smoking_policy ?? ""
      ),
    [hotelDetail?.smoking_policy]
  );

  const isRoomNonSmoking = (option: UiHotelRoomOption): boolean => {
    if (option.smoking === false) return true;
    if (option.smoking === true) return false;
    return propertyIsNonSmoking;
  };

  const roomMatchesFilter = (option: UiHotelRoomOption, filterId: string): boolean => {
    const beds = Object.keys(option.bedConfiguration?.breakdown ?? {})
      .join(" ")
      .toLowerCase();
    const name = String(option.name).toLowerCase();
    if (filterId === "breakfast") return hasBreakfast;
    if (filterId === "non-smoking") return isRoomNonSmoking(option);
    if (filterId === "king") return beds.includes("king") || name.includes("king");
    if (filterId === "twin") return beds.includes("twin") || name.includes("twin");
    return true;
  };

  const pricedRoomOptions = roomOptions.filter((option) => Number(option.price) > 0);
  const visibleRoomOptions = pricedRoomOptions.filter((option) =>
    roomFilters.every((filterId) => roomMatchesFilter(option, filterId))
  );

  /* Only rooms the feed actually reported as empty. A room the feed never
     mentioned is a key mismatch, and counting those here is what let this
     banner announce sold-out rooms that were on sale a few pixels below. */
  const soldOutRoomTypeCount = useMemo(() => {
    if (!availabilityLoaded) return 0;
    return roomOptions.filter(
      (option) => resolveRoomAvailability(option, availabilityMap).isSoldOut
    ).length;
  }, [availabilityLoaded, roomOptions, availabilityMap]);

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-foreground">Select your room</h2>

      <div className="rounded-[var(--radius-card)] border border-border bg-card p-4 md:p-5">
        <div className="text-sm font-bold text-foreground mb-3">Filter</div>
        <div className="flex flex-wrap gap-2">
          {ROOM_FILTERS.map((filter) => {
            const active = roomFilters.includes(filter.id);
            return (
              <button
                key={filter.id}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  setRoomFilters((prev) =>
                    active ? prev.filter((id) => id !== filter.id) : [...prev, filter.id]
                  )
                }
                className={cn(
                  "px-4 py-2 rounded-full border text-sm font-medium transition-colors",
                  active
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-foreground/80 hover:bg-muted"
                )}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      {soldOutRoomTypeCount > 0 && (
        <div className="inline-flex items-center gap-2 rounded bg-destructive/10 px-3 py-1.5 text-xs font-medium text-destructive">
          <Info className="w-3.5 h-3.5 shrink-0" />
          {soldOutRoomTypeCount} room type{soldOutRoomTypeCount !== 1 ? "s have" : " has"} sold out
          for your dates
        </div>
      )}

      {roomOptions.length === 0 && (
        <div className="rounded-[var(--radius-card)] border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No rooms are published for this property yet.
        </div>
      )}

      {roomOptions.length > 0 && visibleRoomOptions.length === 0 && (
        <div className="rounded-[var(--radius-card)] border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          No rooms match the selected filters.
        </div>
      )}

      <div className="space-y-3">
        {visibleRoomOptions.map((option) => (
          <RoomCard
            key={option.id}
            option={option}
            /* Position in the unfiltered list, so a room's fallback photo does
               not change under it when the filters do. */
            roomIndex={roomOptions.indexOf(option)}
            selection={selection}
            hotelDetail={hotelDetail}
            galleryPhotos={galleryPhotos}
            onViewPhotos={onViewPhotos}
            hasBreakfast={hasBreakfast}
            isNonSmoking={isRoomNonSmoking(option)}
            availabilityLoaded={availabilityLoaded}
            allowPayAtProperty={allowPayAtProperty}
            policies={policies}
            cancellationPolicyText={cancellationPolicyText}
            nonRefundableAvailable={nonRefundableAvailable}
            nonRefundableDiscountPercent={nonRefundableDiscountPercent}
          />
        ))}
      </div>
    </div>
  );
}
