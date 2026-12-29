"use client";

import React, { useCallback, useMemo, useRef, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import MiniMap from "@/components/maps/mini-map";
import { ListingReviewsSection } from "@/components/reviews/ListingReviewsSection";
import { CancellationPolicyCard } from "@/components/CancellationPolicyCard";
import { GroupSizeCard } from "@/components/GroupSizeCard";
import { PolicyChips } from "@/components/PolicyChips";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/utils";
import {
  formatCurrency,
  listingPolicies,
  listingLocationFacts,
  listingDetailFacts,
  listingHighlights,
  listingToTripItem,
  getSelectedVariant,
  toTitleCase,
  normalizeListing,
  cleanRoomTypeName,
  computeEffectiveRoomPrice,
  isNonRefundableRatePlanAvailable,
  parseNonRefundableDiscountPercent,
  type UiListing,
} from "@/lib/mappers/listings";
import { searchListings, checkStayAvailability } from "@/lib/api/services";
import type {
  ListingResponse,
  GuestReviewResponse,
  ReviewMetricResponse,
  ListingAddOnResponse,
  StayPropertyResponse,
} from "@/lib/api/types";
import { Star, MapPin, Heart, UserCheck, Clock, Globe } from "lucide-react";
import { StayInPageNav } from "@/components/stays/StayInPageNav";
import {
  DetailTopBar,
  PAGE_HEADER,
  PAGE_HEADER_BADGE,
  PAGE_HEADER_BADGE_ROW,
  PAGE_HEADER_BADGE_SOFT,
  PAGE_HEADER_META,
  PAGE_HEADER_META_ICON,
  PAGE_HEADER_TITLE,
} from "@/components/detail/DetailHero";
import {
  PhotoGallery,
  type PhotoGalleryHandle,
  type PhotoGalleryImage,
} from "@/components/detail/PhotoGallery";
import { PhotoGalleryLightbox, type GalleryImage } from "@/components/detail/PhotoGalleryLightbox";
import { StayWhyLoveSection } from "@/components/stays/StayAttractions";
import { StayCategorizedAmenities } from "@/components/stays/StayCategorizedAmenities";
import { RoomList } from "@/components/stays/RoomList";
import {
  ListingAddOnsSection,
  groupListingAddOns,
  sumSelectedAddOns,
  type SelectedAddOn,
} from "@/components/ListingAddOnsSection";
import type { RoomPhoto } from "@/components/stays/RoomCard";
import { BookingSidebar } from "@/components/stays/BookingSidebar";
import { resolveRoomAvailability, useRoomSelection } from "@/components/stays/useRoomSelection";

function getTodayLocalIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysToIso(isoDate: string, days: number): string {
  const parsed = Date.parse(`${isoDate}T00:00:00Z`);
  if (!Number.isFinite(parsed)) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  return new Date(parsed + days * 86_400_000).toISOString().slice(0, 10);
}

function parseDateParamToIso(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
}

function formatClockTime(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const trimmed = value.trim();
  const parts = trimmed.split(":");
  if (parts.length < 2) return trimmed;
  const hours = Number(parts[0]);
  const minutes = parts[1].slice(0, 2);
  if (!Number.isFinite(hours)) return trimmed;
  const suffix = hours >= 12 ? "PM" : "AM";
  const h12 = hours % 12 || 12;
  return `${h12}:${minutes} ${suffix}`;
}

function formatTimeWindow(from: unknown, until: unknown): string | null {
  const start = formatClockTime(from);
  const end = formatClockTime(until);
  if (start && end && start !== end) return `${start} – ${end}`;
  if (start) return start;
  if (end) return `Until ${end}`;
  return null;
}

function getInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "TRT";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

interface StayDetailTemplateProps {
  listing: ListingResponse;
  normalizedListing: any;
  hotelRoomOptions: any[];
  stayProperty?: StayPropertyResponse | null;
  reviews: GuestReviewResponse[];
  metrics: ReviewMetricResponse[];
  addOns: ListingAddOnResponse[];
  selectedVariantId: string | null;
  setSelectedVariantId: (id: string | null) => void;
  selectedMediaId: string | null;
  setSelectedMediaId: (id: string | null) => void;
}

export function StayDetailTemplate({
  listing,
  normalizedListing,
  hotelRoomOptions,
  stayProperty,
  reviews,
  metrics,
  addOns,
  selectedVariantId,
  setSelectedVariantId,
  /* `selectedMediaId` / `setSelectedMediaId` stay in the props contract the
     detail templates share, but this page no longer uses either: PhotoGallery
     owns which photo is showing. */
}: StayDetailTemplateProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addToCart, cart, addToShortlist, removeFromShortlist, shortlist, setTravelers } = useTrip();

  const initialDates = useMemo(() => {
    const todayIso = getTodayLocalIso();
    const fromParam = parseDateParamToIso(searchParams.get("from") || searchParams.get("checkIn"));
    const toParam = parseDateParamToIso(searchParams.get("to") || searchParams.get("checkOut"));
    const checkIn = fromParam && fromParam >= todayIso ? fromParam : todayIso;
    const checkOut = toParam && toParam > checkIn ? toParam : addDaysToIso(checkIn, 1);
    return { checkIn, checkOut };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [checkInDate, setCheckInDate] = useState<string>(() => initialDates.checkIn);
  const [checkOutDate, setCheckOutDate] = useState<string>(() => initialDates.checkOut);

  /* Guests start from URL search params when present, else 2, and stay where the guest puts them. */
  const [guestCount, setGuestCount] = useState<number>(() => {
    const adultsParam = parseInt(searchParams.get("adults") || "", 10);
    const childrenParam = parseInt(searchParams.get("children") || "", 10);
    const guestsParam = parseInt(searchParams.get("guests") || "", 10);
    if (Number.isFinite(adultsParam) && adultsParam > 0) {
      const children = Number.isFinite(childrenParam) && childrenParam > 0 ? childrenParam : 0;
      return Math.max(1, adultsParam + children);
    }
    if (Number.isFinite(guestsParam) && guestsParam > 0) {
      return Math.max(1, guestsParam);
    }
    return 2;
  });

  const stayObj = useMemo(
    () =>
      ((stayProperty || (listing as any)?.stay_property || (listing as any)?.stayProperty || {}) as Record<string, any>),
    [stayProperty, listing]
  );

  const stayPolicies = useMemo<Record<string, any>>(
    () => (stayObj.policies && typeof stayObj.policies === "object" ? stayObj.policies : {}),
    [stayObj]
  );

  const nonRefundableAvailable = useMemo(
    () => isNonRefundableRatePlanAvailable(stayPolicies),
    [stayPolicies]
  );

  const nonRefundableDiscountPercent = useMemo(
    () => parseNonRefundableDiscountPercent(stayPolicies),
    [stayPolicies]
  );

  const effectiveCancellationPolicy = useMemo(() => {
    const cancellationLabels: Record<string, string> = {
      flexible_24h: "Free cancellation up to 24 hours before check-in.",
      moderate_48h: "Free cancellation up to 48 hours before check-in.",
      standard_7d: "Free cancellation up to 7 days before check-in.",
      non_refundable: "Non-refundable booking.",
    };
    const ratePlans = (stayPolicies.ratePlans ?? stayPolicies.rate_plans ?? {}) as Record<string, any>;
    const rawPolicy = String(
      listing.hotel_detail?.cancellation_policy ||
        ratePlans.standardCancellationPolicy ||
        stayPolicies.cancellationPolicy ||
        stayPolicies.cancellation_policy ||
        ""
    ).trim();
    if (!rawPolicy) return "";
    return cancellationLabels[rawPolicy] || rawPolicy;
  }, [listing.hotel_detail?.cancellation_policy, stayPolicies]);

  const resolvedPaymentPolicy = useMemo(() => {
    return String(
      stayPolicies.paymentPolicy ||
        stayPolicies.payment_policy ||
        (stayProperty as any)?.paymentPolicy ||
        (stayProperty as any)?.payment_policy ||
        (listing as any)?.stay_property?.policies?.paymentPolicy ||
        (listing as any)?.stay_property?.payment_policy ||
        (listing as any)?.stayProperty?.paymentPolicy ||
        (listing as any)?.payment_policy ||
        ""
    ).toLowerCase();
  }, [stayPolicies, stayProperty, listing]);

  const allowPayAtProperty = useMemo(() => {
    if (!resolvedPaymentPolicy) return true;
    if (["full_online_payment", "online_only", "online_payment"].includes(resolvedPaymentPolicy)) {
      return false;
    }
    return true;
  }, [resolvedPaymentPolicy]);

  const tripItem = useMemo(
    () => listingToTripItem(listing, getSelectedVariant(listing, selectedVariantId)),
    [listing, selectedVariantId]
  );

  const [selectedAddOns, setSelectedAddOns] = useState<SelectedAddOn[]>([]);
  const { generalAddOns, roomAddOns } = useMemo(
    () =>
      groupListingAddOns(
        addOns ?? [],
        new Map(hotelRoomOptions.map((room: any) => [room.id, room.name]))
      ),
    [addOns, hotelRoomOptions]
  );
  const addOnsTotal = useMemo(() => sumSelectedAddOns(selectedAddOns), [selectedAddOns]);

  const [roomAvailabilityMap, setRoomAvailabilityMap] = useState<Record<string, number>>({});
  const [hasLoadedAvailability, setHasLoadedAvailability] = useState(false);
  const [availabilityCapacityInfo, setAvailabilityCapacityInfo] = useState<{
    totalAvailableUnits: number;
    totalAvailableGuestCapacity: number;
    canAccommodateGuests: boolean;
  } | null>(null);

  /* Sold out for the whole property only when the feed reported every single
     room type as empty. `resolveRoomAvailability` calls a room the feed never
     mentioned "unknown" rather than "empty", so one mismatched room-type name
     can no longer close the entire stay. */
  const allRoomsSoldOut = useMemo(() => {
    if (!hasLoadedAvailability || hotelRoomOptions.length === 0) return false;
    return hotelRoomOptions.every(
      (option) => resolveRoomAvailability(option, roomAvailabilityMap).isSoldOut
    );
  }, [hasLoadedAvailability, hotelRoomOptions, roomAvailabilityMap]);

  useEffect(() => {
    if (!listing.id || !checkInDate || !checkOutDate) return;

    let effectiveCheckOut = checkOutDate;
    if (checkOutDate <= checkInDate) {
      effectiveCheckOut = addDaysToIso(checkInDate, 1);
    }

    setHasLoadedAvailability(false);
    checkStayAvailability(listing.id, checkInDate, effectiveCheckOut, guestCount)
      .then((res) => {
        const map: Record<string, number> = {};
        let computedUnits = 0;
        let computedCapacity = 0;
        if (res && Array.isArray(res.roomTypes)) {
          res.roomTypes.forEach((rt) => {
            const rawKey = rt.roomTypeName.toLowerCase().trim();
            const cleanedKey = cleanRoomTypeName(rt.roomTypeName).toLowerCase().trim();
            map[rawKey] = rt.availableCount;
            map[cleanedKey] = rt.availableCount;
            if (rt.roomTypeId) {
              map[rt.roomTypeId] = rt.availableCount;
            }
            const rtAvail = Math.max(0, Number(rt.availableCount) || 0);
            const rtCap = Math.max(1, Number(rt.maxGuests) || 2);
            computedUnits += rtAvail;
            computedCapacity += rtAvail * rtCap;
          });
        }
        const totalUnits =
          typeof res?.totalAvailableUnits === "number" ? res.totalAvailableUnits : computedUnits;
        const totalGuestCap =
          typeof res?.totalAvailableGuestCapacity === "number"
            ? res.totalAvailableGuestCapacity
            : computedCapacity;
        setAvailabilityCapacityInfo({
          totalAvailableUnits: totalUnits,
          totalAvailableGuestCapacity: totalGuestCap,
          canAccommodateGuests:
            typeof res?.canAccommodateGuests === "boolean"
              ? res.canAccommodateGuests
              : totalUnits > 0 && totalGuestCap >= guestCount,
        });
        setRoomAvailabilityMap(map);
        setHasLoadedAvailability(true);
      })
      .catch(() => {
        setAvailabilityCapacityInfo(null);
        setRoomAvailabilityMap({});
        setHasLoadedAvailability(true);
      });
  }, [listing.id, checkInDate, checkOutDate, guestCount]);

  const handleCheckInChange = (newInStr: string) => {
    const todayIso = getTodayLocalIso();
    const safeIn = !newInStr || newInStr < todayIso ? todayIso : newInStr;
    setCheckInDate(safeIn);
    if (checkOutDate <= safeIn) {
      setCheckOutDate(addDaysToIso(safeIn, 1));
    }
  };

  const handleCheckOutChange = (newOutStr: string) => {
    if (!newOutStr || newOutStr <= checkInDate) {
      setCheckOutDate(addDaysToIso(checkInDate, 1));
    } else {
      setCheckOutDate(newOutStr);
    }
  };

  /* THE source of truth for the room selection. Both the cards and the
     sidebar render this one object, so they cannot describe different rooms. */
  const selection = useRoomSelection({
    roomOptions: hotelRoomOptions,
    availabilityMap: roomAvailabilityMap,
    policies: stayPolicies,
    resetKey: `${checkInDate}|${checkOutDate}`,
  });

  /* `selectedVariantId` is now derived, not driven: it follows the first room
     the guest selected so `tripItem.variantId` and the parent keep working,
     and it is null while nothing is selected. It used to be the other way
     round — the parent picked a default variant on mount and the room cards
     treated that as a selection nobody had made. */
  const derivedVariantId = selection.selectedRoomId;
  useEffect(() => {
    if (derivedVariantId !== selectedVariantId) setSelectedVariantId(derivedVariantId);
  }, [derivedVariantId, selectedVariantId, setSelectedVariantId]);

  const minRoomPrice = useMemo(() => {
    if (!hotelRoomOptions || hotelRoomOptions.length === 0) {
      return normalizedListing.price;
    }
    const validPrices = hotelRoomOptions
      .map((opt) => {
        const priced = computeEffectiveRoomPrice(opt.price, opt.discounts, "standard", stayPolicies);
        return priced.effectivePrice > 0 ? priced.effectivePrice : opt.price;
      })
      .filter((p) => typeof p === "number" && p > 0);
    if (validPrices.length === 0) return normalizedListing.price;
    return Math.min(...validPrices);
  }, [hotelRoomOptions, normalizedListing.price, stayPolicies]);

  const listedPropertyMaxGuests = useMemo(
    () =>
      hotelRoomOptions.reduce((sum, opt) => {
        const units = resolveRoomAvailability(opt, roomAvailabilityMap).capacity;
        const perRoomMax = Math.max(1, Number(opt.maxGuests) || 2);
        return sum + units * perRoomMax;
      }, 0),
    [hotelRoomOptions, roomAvailabilityMap]
  );

  const propertyMaxGuests = useMemo(() => {
    if (hasLoadedAvailability && availabilityCapacityInfo) {
      return availabilityCapacityInfo.totalAvailableGuestCapacity;
    }
    return listedPropertyMaxGuests;
  }, [hasLoadedAvailability, availabilityCapacityInfo, listedPropertyMaxGuests]);

  const propertyAvailableUnits = useMemo(() => {
    if (hasLoadedAvailability && availabilityCapacityInfo) {
      return availabilityCapacityInfo.totalAvailableUnits;
    }
    return hotelRoomOptions.reduce(
      (sum, opt) => sum + resolveRoomAvailability(opt, roomAvailabilityMap).capacity,
      0
    );
  }, [hasLoadedAvailability, availabilityCapacityInfo, hotelRoomOptions, roomAvailabilityMap]);

  const maxGuestsForSelection = useMemo(
    () =>
      selection.summary.reduce(
        (sum, entry) => sum + (Number(entry.option.maxGuests) || 2) * entry.qty,
        0
      ),
    [selection.summary]
  );

  /** Maximum guests reachable by scaling up the currently selected room type(s) to their available units. */
  const maxReachableGuestsForSelectedTypes = useMemo(
    () =>
      selection.summary.reduce(
        (sum, entry) =>
          sum + (Number(entry.option.maxGuests) || 2) * entry.availability.capacity,
        0
      ),
    [selection.summary]
  );

  /** Active upper ceiling for the Guests stepper (+ turns grey/disabled here). */
  const guestStepperCeiling = useMemo(() => {
    if (selection.hasSelection && maxReachableGuestsForSelectedTypes > 0) {
      return maxReachableGuestsForSelectedTypes;
    }
    return propertyMaxGuests > 0 ? propertyMaxGuests : 50;
  }, [selection.hasSelection, maxReachableGuestsForSelectedTypes, propertyMaxGuests]);

  /** Helper: auto-scale selected room quantities upward to accommodate `targetGuests`. */
  const autoScaleRoomsForGuests = useCallback(
    (targetGuests: number) => {
      if (!selection.hasSelection) return;
      let currentCap = selection.summary.reduce(
        (sum, entry) => sum + (Number(entry.option.maxGuests) || 2) * entry.qty,
        0
      );
      if (currentCap >= targetGuests) return;

      const planned = selection.summary.map((entry) => ({
        option: entry.option,
        qty: entry.qty,
        cap: entry.availability.capacity,
        perRoom: Math.max(1, Number(entry.option.maxGuests) || 2),
      }));

      let progressed = true;
      while (currentCap < targetGuests && progressed) {
        progressed = false;
        for (const row of planned) {
          if (currentCap >= targetGuests) break;
          if (row.qty < row.cap) {
            row.qty += 1;
            currentCap += row.perRoom;
            progressed = true;
          }
        }
      }

      planned.forEach((row) => {
        if (row.qty !== selection.qtyOf(row.option.id)) {
          selection.setQty(row.option, row.qty);
        }
      });
    },
    [selection]
  );

  const handleGuestCountChange = (value: number) => {
    const parsed = Number.isFinite(value) ? Math.floor(value) : 1;
    const next = Math.min(guestStepperCeiling, Math.max(1, parsed));
    setGuestCount(next);
    setTravelers(next);
    if (selection.hasSelection && next > maxGuestsForSelection) {
      autoScaleRoomsForGuests(next);
    }
  };

  /* Clamp guest count silently if URL params or a date change exceed available property capacity. */
  useEffect(() => {
    if (hasLoadedAvailability && propertyMaxGuests > 0 && guestCount > propertyMaxGuests) {
      setGuestCount(propertyMaxGuests);
      setTravelers(propertyMaxGuests);
    }
  }, [hasLoadedAvailability, propertyMaxGuests, guestCount, setTravelers]);

  /* Synchronize room additions vs. manual room reductions cleanly with zero warning banners:
     - Adding a room when guests exceed selected capacity auto-scales room count (if units allow),
       else clamps guests to selected capacity.
     - Manually decreasing/removing a room clamps guests down to the remaining rooms' capacity. */
  const prevTotalRoomsRef = useRef(selection.totalRooms);
  useEffect(() => {
    const prevRooms = prevTotalRoomsRef.current;
    prevTotalRoomsRef.current = selection.totalRooms;

    if (!selection.hasSelection) return;
    if (guestCount <= maxGuestsForSelection) return;

    if (selection.totalRooms > prevRooms && maxReachableGuestsForSelectedTypes >= guestCount) {
      autoScaleRoomsForGuests(guestCount);
    } else {
      setGuestCount(maxGuestsForSelection);
      setTravelers(maxGuestsForSelection);
    }
  }, [
    selection.hasSelection,
    selection.totalRooms,
    guestCount,
    maxGuestsForSelection,
    maxReachableGuestsForSelectedTypes,
    autoScaleRoomsForGuests,
    setTravelers,
  ]);

  /* The gallery, taken from the raw listing payload rather than the mapper so
     the real pixel dimensions come with it: `normalizeListing` drops `width`
     and `height`, and the viewer needs them to avoid upscaling a 243px-wide
     upload. `alt_text` rides along as `rawAlt` and is never rendered raw. */
  const galleryImages = useMemo<PhotoGalleryImage[]>(() => {
    const gallery = [...(listing.gallery ?? [])]
      .filter((item) => Boolean(item?.url))
      .sort(
        (left, right) =>
          (left.sort_order ?? Number.MAX_SAFE_INTEGER) -
          (right.sort_order ?? Number.MAX_SAFE_INTEGER)
      )
      .map((item) => ({
        id: item.id,
        url: item.url,
        width: item.width,
        height: item.height,
        alt: item.alt_text,
      }));

    if (gallery.length > 0) return gallery;

    /* Some listings carry a cover image and an empty gallery. */
    const cover = listing.cover_image;
    if (cover?.url) {
      return [{ id: cover.id, url: cover.url, width: null, height: null, alt: cover.alt_text }];
    }
    return [];
  }, [listing.gallery, listing.cover_image]);

  /* The gallery owns its own viewer; this is only so a room photo elsewhere
     on the page can open it. */
  const galleryRef = useRef<PhotoGalleryHandle>(null);

  /* The property gallery, handed to the room cards as the fallback for rooms
     with no photos of their own. */
  const galleryPhotos = useMemo(
    () =>
      ((normalizedListing?.mediaGallery ?? []) as any[])
        .filter((item) => item?.url)
        .map((item) => ({ id: item.id, url: item.url })),
    [normalizedListing]
  );

  /* Lightbox state for a room's own photos (distinct from the property gallery). */
  const [roomLightbox, setRoomLightbox] = useState<{
    photos: GalleryImage[];
    startIndex: number;
    title: string;
  } | null>(null);

  /* Clicking a room photo opens that room's own photos in the lightbox.
     Only when the photo came from the property gallery fallback does it jump
     to that photo in the property gallery lightbox. */
  const handleViewRoomPhotos = (photos: RoomPhoto[], startIndex: number, roomName: string) => {
    if (!photos || photos.length === 0) return;
    const clicked = photos[startIndex];
    if (clicked?.mediaId && galleryImages.length > 0) {
      const idx = galleryImages.findIndex((photo) => photo.id === clicked.mediaId);
      if (idx >= 0) {
        galleryRef.current?.openLightbox(idx);
        return;
      }
    }
    setRoomLightbox({
      photos: photos.map((photo, idx) => ({
        id: photo.mediaId || `room-photo-${idx}`,
        url: photo.url,
        rawAlt: photo.alt,
      })),
      startIndex: Math.min(Math.max(0, startIndex), photos.length - 1),
      title: roomName,
    });
  };

  const inCart = tripItem ? cart.some((item) => item.id === tripItem.id) : false;
  const isSaved = tripItem ? shortlist.some((item) => item.id === tripItem.id) : false;

  /* Reserve Now / Update Booking.

     `price` stays the per-night room subtotal — sum(price x qty), no nights
     factored in — because cart, checkout and createBookingInquiry all read
     that field. Always calls `addToCart` (which updates in place when already
     in cart) so editing rooms, dates, guests, or add-ons immediately syncs
     to `/cart` and `/checkout`. */
  const handleReserve = () => {
    if (!tripItem || allRoomsSoldOut || !selection.hasSelection) return;
    if (selection.currencySubtotals.length > 1) return;
    if (maxGuestsForSelection > 0 && guestCount > maxGuestsForSelection) return;

    const formattedTravelDate =
      checkInDate && checkOutDate ? `${checkInDate} to ${checkOutDate}` : checkInDate;
    const perNightTotal = selection.currencySubtotals[0]?.perNight ?? 0;
    const itemRatePlan = selection.summary.some((entry) => entry.ratePlan === "non_refundable")
      ? "non_refundable"
      : "standard";
    const resolvedCancellation =
      itemRatePlan === "non_refundable"
        ? "Non-refundable"
        : effectiveCancellationPolicy || tripItem.cancellation;

    const itemWithMultiRooms = {
      ...tripItem,
      variantName: selection.label ?? tripItem.variantName,
      price: perNightTotal,
      travelDate: formattedTravelDate,
      travelDateEnd: checkOutDate,
      travelDateRaw: formattedTravelDate,
      checkInDate,
      checkOutDate,
      travelCount: Math.max(1, selection.totalRooms),
      passengers: guestCount,
      cancellation: resolvedCancellation,
      allowPayAtProperty: itemRatePlan === "non_refundable" ? false : allowPayAtProperty,
      paymentPolicy: resolvedPaymentPolicy || undefined,
      ratePlan: itemRatePlan as "standard" | "non_refundable",
      selectedAddOns: selectedAddOns.length > 0 ? selectedAddOns : undefined,
      selectedRooms: selection.summary.map((entry) => ({
        roomId: entry.option.roomTypeId || entry.option.id,
        roomTypeId: entry.option.roomTypeId,
        roomName: entry.option.name,
        qty: entry.qty,
        maxGuests: Number(entry.option.maxGuests) || 2,
        price: entry.effectivePrice,
        ratePlan: entry.ratePlan,
      })),
    };

    setTravelers(guestCount);
    addToCart(itemWithMultiRooms);
    router.push("/cart");
  };

  const groupSize = typeof normalizedListing?.groupSize === "number" && normalizedListing.groupSize > 0
    ? normalizedListing.groupSize
    : null;

  const rawLat = listing.latitude ?? stayProperty?.latitude ?? null;
  const rawLng = listing.longitude ?? stayProperty?.longitude ?? null;
  const parsedLat =
    rawLat !== null && rawLat !== undefined && String(rawLat).trim() !== ""
      ? Number(rawLat)
      : NaN;
  const parsedLng =
    rawLng !== null && rawLng !== undefined && String(rawLng).trim() !== ""
      ? Number(rawLng)
      : NaN;
  const hasValidCoordinates =
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng) &&
    !(parsedLat === 0 && parsedLng === 0);

  const streetAddress = useMemo(() => {
    const parts = [
      stayProperty?.address || listing.hotel_detail?.address_line_1,
      listing.hotel_detail?.address_line_2,
      stayProperty?.city || listing.hotel_detail?.city,
      stayProperty?.district || listing.hotel_detail?.district,
      listing.hotel_detail?.postal_code,
    ]
      .map((part) => (typeof part === "string" ? part.trim() : ""))
      .filter(Boolean);
    const deduped: string[] = [];
    parts.forEach((part) => {
      if (!deduped.some((existing) => existing.toLowerCase() === part.toLowerCase())) {
        deduped.push(part);
      }
    });
    return deduped.join(", ");
  }, [stayProperty, listing.hotel_detail]);

  const checkInWindow = useMemo(
    () =>
      formatTimeWindow(
        stayPolicies.checkInFrom || stayPolicies.checkInTime || listing.hotel_detail?.check_in_time,
        stayPolicies.checkInUntil
      ),
    [stayPolicies, listing.hotel_detail?.check_in_time]
  );

  const checkOutWindow = useMemo(
    () =>
      formatTimeWindow(
        stayPolicies.checkOutFrom,
        stayPolicies.checkOutUntil || stayPolicies.checkOutTime || listing.hotel_detail?.check_out_time
      ),
    [stayPolicies, listing.hotel_detail?.check_out_time]
  );

  const hostInfo = useMemo(() => {
    const contact = (stayObj.contact && typeof stayObj.contact === "object" ? stayObj.contact : {}) as Record<string, any>;
    const meta = (stayObj.metadata && typeof stayObj.metadata === "object" ? stayObj.metadata : {}) as Record<string, any>;
    const rawHostName = typeof contact.hostName === "string" ? contact.hostName.trim() : "";
    const rawHostTitle = typeof contact.hostTitle === "string" ? contact.hostTitle.trim() : "";
    const rawHostBio = typeof meta.hostBio === "string" ? meta.hostBio.trim() : "";
    const rawLanguages = Array.isArray(contact.languages) && contact.languages.length > 0
      ? contact.languages
      : (listing.hotel_detail?.languages_spoken ?? []);
    const languages = (rawLanguages as unknown[])
      .filter((lang): lang is string => typeof lang === "string" && lang.trim().length > 0)
      .map((lang) => lang.trim());

    const hasCustomHost = rawHostName.length > 0;
    const name = hasCustomHost ? rawHostName : "Travel Ready Tours Partner";
    const title = rawHostTitle || (hasCustomHost ? "Property Host" : "Accommodation partner");
    const initials = hasCustomHost ? getInitials(rawHostName) : "TRT";

    return { name, title, bio: rawHostBio || null, languages, initials };
  }, [stayObj, listing.hotel_detail?.languages_spoken]);

  const detailFacts = listingDetailFacts(listing);
  const locationFacts = listingLocationFacts(listing);
  const highlights = listingHighlights(listing);

  // Real similar stays from DB
  const [similarStays, setSimilarStays] = useState<UiListing[]>([]);

  useEffect(() => {
    searchListings({ listing_type: "hotel", per_page: 4 })
      .then((res) => {
        const filtered = res.listings
          .filter((l) => l.id !== listing.id)
          .slice(0, 3)
          .map(normalizeListing);
        setSimilarStays(filtered);
      })
      .catch(() => {});
  }, [listing.id]);

  return (
    <div className="min-h-screen bg-background font-sans text-foreground antialiased">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">

        {/* The back link leaves its own full-width bar and takes the same spot
            as the other three pages: first thing in the container, above the
            hero. The save button rides along on the right. */}
        <DetailTopBar label="Back to search" onClick={() => router.back()}>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              if (!tripItem) return;
              if (isSaved) removeFromShortlist(tripItem.id);
              else addToShortlist(tripItem);
            }}
            withFill={!isSaved}
            className={cn(isSaved && "border-destructive/30 bg-destructive/10 text-destructive")}
          >
            <Heart className={cn("w-4 h-4", isSaved && "fill-destructive")} />
            {isSaved ? "Saved" : "Save"}
          </Button>
        </DetailTopBar>

        {/* 1. HEADER — the title block the hero used to carry, now on the page
            background instead of over a photograph. The old 21:9 hero stretched
            one gallery frame across the full width, which turned this
            catalogue's small uploads into blurry banners, and it printed the
            stored alt text ("2020-07-23.webp") as a visible caption. */}
        <div className={PAGE_HEADER}>
          <div className={PAGE_HEADER_BADGE_ROW}>
            <span className={PAGE_HEADER_BADGE}>
              {listing.hotel_detail?.property_type
                ? toTitleCase(listing.hotel_detail.property_type)
                : "Stay"}
            </span>
            {typeof normalizedListing.rating === "number" && (
              <span className={PAGE_HEADER_BADGE_SOFT}>
                {normalizedListing.rating.toFixed(1)}
                <Star className="w-3.5 h-3.5 fill-accent text-accent" />
              </span>
            )}
            {typeof normalizedListing.reviewCount === "number" && (
              <span className={PAGE_HEADER_BADGE_SOFT}>
                {normalizedListing.reviewCount} verified reviews
              </span>
            )}
          </div>

          <h1 className={PAGE_HEADER_TITLE}>
            {listing.title}
          </h1>

          <div className={PAGE_HEADER_META}>
            <span className="flex items-start sm:items-center gap-2 min-w-0">
              <MapPin className={cn(PAGE_HEADER_META_ICON, "mt-0.5 sm:mt-0")} />
              <span className="min-w-0 break-words">{streetAddress || normalizedListing.location}</span>
            </span>
            {hasValidCoordinates && (
              <Button
                variant="link"
                onClick={() => document.getElementById("location")?.scrollIntoView({ behavior: "smooth" })}
                className="h-auto p-0 font-semibold"
              >
                View on map
              </Button>
            )}
          </div>
        </div>

        {/* 1b. PHOTOS — one mosaic, every tile opening the gallery at its own
            photo. The "All Photos / Rooms & Suites / Property & Interior" tabs
            are gone: they filtered by `index % 2` and `index % 3`, and the API
            has no category field for them to have meant anything. */}
        <div id="property-photos" className="mb-6 scroll-mt-[var(--navbar-pinned-anchor)]">
          <PhotoGallery ref={galleryRef} images={galleryImages} title={listing.title} />
        </div>

        {/* Price + Select Room, moved out of the old title bar into its own
            card so the banner stays legible. Same data, same action. */}
        <div className="bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
          <div className="min-w-0">
            <div className="text-sm text-muted-foreground font-medium">Price starts from</div>
            <div className="text-2xl sm:text-3xl font-extrabold text-primary min-w-0 break-words">
              {formatCurrency(minRoomPrice, normalizedListing.baseCurrency)}
            </div>
          </div>
          <Button
            onClick={() => {
              document.getElementById("rooms")?.scrollIntoView({ behavior: "smooth" });
            }}
            size="lg"
            className="w-max max-w-full shrink-0 shadow-lg shadow-primary/20"
          >
            Select Room
          </Button>
        </div>

        {/* 2. Sticky Sub Navigation (Agoda style) */}
        <div className="grid lg:grid-cols-3 gap-8 mt-6">
          <div className="lg:col-span-2 min-w-0 space-y-8">
            <StayInPageNav />

            {/* 3. Overview Section */}
            <div id="overview" className="scroll-mt-[var(--navbar-pinned-anchor)] space-y-6">
              <div className="bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border">
                <h2 className="text-2xl font-bold text-foreground mb-4">About this property</h2>
                {normalizedListing.description && (
                  <p className="text-muted-foreground leading-relaxed font-medium break-words">
                    {normalizedListing.description}
                  </p>
                )}

                {highlights.length > 0 && (
                  <div className="mt-6 pt-6 border-t border-border/60">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-foreground mb-4">Property Highlights</h3>
                    <div className="flex flex-wrap gap-2">
                      {highlights.map((item) => (
                        <span key={item} className="px-3 py-1.5 max-w-full break-words bg-primary/5 text-primary text-xs font-bold uppercase tracking-wider rounded-lg border border-border/60">
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Host/Property Information */}
              <div className="bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border flex flex-col gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 shrink-0 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary text-lg">
                    {hostInfo.initials}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-foreground flex flex-wrap items-center gap-1.5 min-w-0 break-words">
                      {hostInfo.name} <UserCheck className="w-4 h-4 shrink-0 text-[color:var(--forest-green)]" />
                    </h3>
                    <p className="text-xs text-muted-foreground break-words">{hostInfo.title}</p>
                  </div>
                </div>
                {hostInfo.bio && (
                  <p className="text-sm text-muted-foreground leading-relaxed break-words">
                    {hostInfo.bio}
                  </p>
                )}
                {hostInfo.languages.length > 0 && (
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <Globe className="w-3.5 h-3.5 shrink-0 text-primary" />
                    <span>Languages spoken: {hostInfo.languages.join(", ")}</span>
                  </div>
                )}
              </div>

              {/* Why Guests Love This Property */}
              <StayWhyLoveSection />
            </div>

            {/* 4. Amenities Section */}
            <div id="amenities" className="scroll-mt-[var(--navbar-pinned-anchor)]">
              <StayCategorizedAmenities amenities={listing.hotel_detail?.amenities ?? []} />
            </div>

            {/* 5. Room Types Section */}
            <div id="rooms" className="scroll-mt-[var(--navbar-pinned-anchor)]">
              <RoomList
                listing={listing}
                roomOptions={hotelRoomOptions}
                selection={selection}
                availabilityLoaded={hasLoadedAvailability}
                availabilityMap={roomAvailabilityMap}
                galleryPhotos={galleryPhotos}
                onViewPhotos={handleViewRoomPhotos}
                allowPayAtProperty={allowPayAtProperty}
                policies={stayPolicies}
                cancellationPolicyText={effectiveCancellationPolicy}
                nonRefundableAvailable={nonRefundableAvailable}
                nonRefundableDiscountPercent={nonRefundableDiscountPercent}
              />
            </div>

            {(generalAddOns.length > 0 || roomAddOns.length > 0) && (
              <div id="addons" className="scroll-mt-[var(--navbar-pinned-anchor)]">
                <ListingAddOnsSection
                  generalAddOns={generalAddOns}
                  roomAddOns={roomAddOns}
                  selectedAddOns={selectedAddOns}
                  onChange={setSelectedAddOns}
                />
              </div>
            )}

            {/* 8. Reviews Section */}
            <ListingReviewsSection
              listingId={listing.id}
              listingTitle={listing.title}
              reviews={reviews}
              metrics={metrics}
              heading="Guest Reviews"
              verifiedLabel="Verified Stay"
            />

            {/* 6. Location Section */}
            {(hasValidCoordinates || streetAddress || locationFacts.length > 0) && (
              <div id="location" className="scroll-mt-[var(--navbar-pinned-anchor)] space-y-6">
                <div className="bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border">
                  <h2 className="text-2xl font-bold text-foreground mb-4">Location</h2>
                  {streetAddress && (
                    <p className="flex items-start gap-2 text-sm font-medium text-muted-foreground mb-5 break-words">
                      <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-primary" />
                      <span>{streetAddress}</span>
                    </p>
                  )}
                  {hasValidCoordinates && (
                    <div className="rounded-[var(--radius-card)] overflow-hidden border border-border mb-6">
                      <MiniMap latitude={parsedLat} longitude={parsedLng} />
                    </div>
                  )}
                  {locationFacts.length > 0 && (
                    <div className="grid sm:grid-cols-2 gap-4 mt-4">
                      {locationFacts.map((fact) => (
                        <div key={fact.label} className="flex flex-col min-w-0">
                          <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider break-words">{fact.label}</span>
                          <span className="text-sm font-semibold text-foreground break-words">{fact.value}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 7. Policies Section */}
            <div id="policies" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border">
              <h2 className="text-2xl font-bold text-foreground mb-6">House Rules & Policies</h2>
              {(() => {
                const rawPolicies = stayPolicies;
                const rawMeta = (stayObj.metadata ?? {}) as Record<string, any>;
                const mealPlanLabels: Record<string, string> = {
                  room_only: "Room Only",
                  bed_and_breakfast: "Bed & Breakfast (BB)",
                  half_board: "Half Board (HB)",
                  full_board: "Full Board (FB)",
                  all_inclusive: "All-Inclusive (AI)",
                };
                const effectiveCancellation = effectiveCancellationPolicy;
                const extraChips: string[] = [];
                if (Array.isArray(rawPolicies.mealPlans) && rawPolicies.mealPlans.length > 0) {
                  extraChips.push(
                    `Meal plans: ${rawPolicies.mealPlans
                      .map((p: string) => mealPlanLabels[p] || p)
                      .join(", ")}`
                  );
                }
                const cp = rawPolicies.childrenPolicy;
                if (cp && typeof cp === "object") {
                  if (cp.childrenAllowed === false) {
                    extraChips.push("Adults only (children not permitted)");
                  } else if (cp.freeUnderAge) {
                    extraChips.push(`Children welcome (free under age ${cp.freeUnderAge})`);
                  } else {
                    extraChips.push("Children welcome");
                  }
                  if (cp.extraBedAvailable) {
                    const feeNum = Number(cp.extraBedFee);
                    extraChips.push(
                      cp.extraBedFee && Number.isFinite(feeNum) && feeNum > 0
                        ? `Extra bed available (+${formatCurrency(feeNum, normalizedListing.baseCurrency)}/night)`
                        : "Extra bed available"
                    );
                  }
                  if (cp.cribAvailable) extraChips.push("Baby cot / crib available");
                }
                if (rawMeta.sltdaRegistrationNumber) {
                  extraChips.push(`SLTDA Registered: ${rawMeta.sltdaRegistrationNumber}`);
                }
                const allPolicyChips = Array.from(new Set([...listingPolicies(listing), ...extraChips]));

                return (
                  <div className="space-y-6">
                    {(checkInWindow || checkOutWindow) && (
                      <div className="grid sm:grid-cols-2 gap-4">
                        {checkInWindow && (
                          <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-4">
                            <Clock className="w-4 h-4 shrink-0 mt-0.5 text-primary" />
                            <div className="min-w-0">
                              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                Check-in
                              </div>
                              <div className="text-sm font-semibold text-foreground mt-0.5">
                                {checkInWindow}
                              </div>
                            </div>
                          </div>
                        )}
                        {checkOutWindow && (
                          <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-4">
                            <Clock className="w-4 h-4 shrink-0 mt-0.5 text-primary" />
                            <div className="min-w-0">
                              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                Check-out
                              </div>
                              <div className="text-sm font-semibold text-foreground mt-0.5">
                                {checkOutWindow}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    {(effectiveCancellation.length > 0 || groupSize !== null) && (
                      <div className="grid md:grid-cols-2 gap-4">
                        {effectiveCancellation.length > 0 && (
                          <CancellationPolicyCard policy={effectiveCancellation} />
                        )}
                        {groupSize !== null && <GroupSizeCard groupSize={groupSize} />}
                      </div>
                    )}
                    {allPolicyChips.length > 0 && (
                      <div className="pt-4 border-t border-border/60">
                        <PolicyChips items={allPolicyChips} />
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* 9. Similar Stays Section */}
            {similarStays.length > 0 && (
              <div id="similar" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border">
                <h2 className="text-2xl font-bold text-foreground mb-6">Similar Properties You Might Like</h2>
                <div className="grid sm:grid-cols-3 gap-4">
                  {similarStays.map((stay) => (
                    <button
                      key={stay.id}
                      onClick={() => router.push(`/detail/${stay.id}`)}
                      className="group text-left rounded-xl border border-border overflow-hidden hover:border-primary/30 hover:shadow-md transition-all"
                    >
                      <div className="h-40 overflow-hidden bg-muted">
                        <ImageWithFallback
                          src={stay.image}
                          alt={stay.imageAlt}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <h3 className="text-sm font-bold text-foreground leading-tight line-clamp-2 min-w-0 break-words">
                            {stay.title}
                          </h3>
                          {typeof stay.rating === "number" && (
                            <div className="flex items-center gap-1 bg-primary text-primary-foreground px-1.5 py-0.5 rounded text-xs font-bold shrink-0">
                              {stay.rating.toFixed(1)}
                              <Star className="w-2.5 h-2.5 fill-primary-foreground" />
                            </div>
                          )}
                        </div>
                        {stay.location && (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground font-medium mb-3 min-w-0">
                            <MapPin className="w-3 h-3 shrink-0 text-primary" />
                            <span className="min-w-0 truncate">{stay.location}</span>
                          </div>
                        )}
                        <div className="flex flex-wrap items-baseline gap-1 min-w-0">
                          <span className="text-base font-extrabold text-primary min-w-0 break-words">
                            {formatCurrency(stay.price, stay.baseCurrency)}
                          </span>
                          <span className="text-xs text-muted-foreground font-medium">/ night</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

          </div>

          {/* Sticky Booking Card (Desktop) */}
          <BookingSidebar
            selection={selection}
            checkInDate={checkInDate}
            checkOutDate={checkOutDate}
            onCheckInChange={handleCheckInChange}
            onCheckOutChange={handleCheckOutChange}
            guestCount={guestCount}
            onGuestCountChange={handleGuestCountChange}
            maxGuests={maxGuestsForSelection}
            guestCeiling={guestStepperCeiling}
            allRoomsSoldOut={allRoomsSoldOut}
            inCart={inCart}
            onReserve={handleReserve}
            addOnsTotal={addOnsTotal}
          />

        </div>
      </div>

      {roomLightbox && (
        <PhotoGalleryLightbox
          photos={roomLightbox.photos}
          startIndex={roomLightbox.startIndex}
          title={roomLightbox.title}
          onClose={() => setRoomLightbox(null)}
        />
      )}
    </div>
  );
}
