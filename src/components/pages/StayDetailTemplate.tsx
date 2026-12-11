"use client";

import React, { useMemo, useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import MiniMap from "@/components/maps/mini-map";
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
  type UiListing,
} from "@/lib/mappers/listings";
import { searchListings, getListingAvailability, checkStayAvailability } from "@/lib/api/services";
import type {
  ListingResponse,
  GuestReviewResponse,
  ReviewMetricResponse,
  ListingAddOnResponse,
  ListingAvailabilityResponse,
} from "@/lib/api/types";
import { Star, MapPin, Heart, UserCheck } from "lucide-react";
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
import { StayWhyLoveSection, StayNearbySection } from "@/components/stays/StayAttractions";
import { StayCategorizedAmenities } from "@/components/stays/StayCategorizedAmenities";
import { RoomList } from "@/components/stays/RoomList";
import { BookingSidebar } from "@/components/stays/BookingSidebar";
import { resolveRoomAvailability, useRoomSelection } from "@/components/stays/useRoomSelection";

interface StayDetailTemplateProps {
  listing: ListingResponse;
  normalizedListing: any;
  hotelRoomOptions: any[];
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
  const { addToCart, cart, addToShortlist, removeFromShortlist, shortlist, setTravelers } = useTrip();

  const [checkInDate, setCheckInDate] = useState<string>(() => {
    const today = new Date();
    return today.toISOString().slice(0, 10);
  });
  const [checkOutDate, setCheckOutDate] = useState<string>(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().slice(0, 10);
  });
  const [availabilityData, setAvailabilityData] = useState<ListingAvailabilityResponse | null>(null);
  const [checkingAvailability, setCheckingAvailability] = useState<boolean>(false);

  useEffect(() => {
    if (!listing.id || !checkInDate || !checkOutDate) return;
    setCheckingAvailability(true);
    getListingAvailability(listing.id, checkInDate, checkOutDate)
      .then((res) => setAvailabilityData(res))
      .catch(() => setAvailabilityData(null))
      .finally(() => setCheckingAvailability(false));
  }, [listing.id, checkInDate, checkOutDate]);

  const tripItem = useMemo(
    () => listingToTripItem(listing, getSelectedVariant(listing, selectedVariantId)),
    [listing, selectedVariantId]
  );

  const [roomAvailabilityMap, setRoomAvailabilityMap] = useState<Record<string, number>>({});
  const [hasLoadedAvailability, setHasLoadedAvailability] = useState(false);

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
      const nextDay = new Date(checkInDate);
      nextDay.setDate(nextDay.getDate() + 1);
      effectiveCheckOut = nextDay.toISOString().slice(0, 10);
    }

    setHasLoadedAvailability(false);
    checkStayAvailability(listing.id, checkInDate, effectiveCheckOut)
      .then((res) => {
        const map: Record<string, number> = {};
        if (res && Array.isArray(res.roomTypes)) {
          res.roomTypes.forEach((rt) => {
            const rawKey = rt.roomTypeName.toLowerCase().trim();
            const cleanedKey = cleanRoomTypeName(rt.roomTypeName).toLowerCase().trim();
            map[rawKey] = rt.availableCount;
            map[cleanedKey] = rt.availableCount;
            if (rt.roomTypeId) {
              map[rt.roomTypeId] = rt.availableCount;
            }
          });
        }
        setRoomAvailabilityMap(map);
        setHasLoadedAvailability(true);
      })
      .catch(() => {
        setRoomAvailabilityMap({});
        setHasLoadedAvailability(true);
      });
  }, [listing.id, checkInDate, checkOutDate]);

  const handleCheckInChange = (newInStr: string) => {
    setCheckInDate(newInStr);
    if (checkOutDate <= newInStr) {
      const nextDay = new Date(newInStr);
      nextDay.setDate(nextDay.getDate() + 1);
      setCheckOutDate(nextDay.toISOString().slice(0, 10));
    }
  };

  const handleCheckOutChange = (newOutStr: string) => {
    if (newOutStr <= checkInDate) {
      const prevDay = new Date(newOutStr);
      prevDay.setDate(prevDay.getDate() - 1);
      setCheckInDate(prevDay.toISOString().slice(0, 10));
      setCheckOutDate(newOutStr);
    } else {
      setCheckOutDate(newOutStr);
    }
  };

  /* THE source of truth for the room selection. Both the cards and the
     sidebar render this one object, so they cannot describe different rooms. */
  const selection = useRoomSelection({
    roomOptions: hotelRoomOptions,
    availabilityMap: roomAvailabilityMap,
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
      .map((opt) => opt.price)
      .filter((p) => typeof p === "number" && p > 0);
    if (validPrices.length === 0) return normalizedListing.price;
    return Math.min(...validPrices);
  }, [hotelRoomOptions, normalizedListing.price]);

  /* Guests start at two and stay where the guest puts them. The old page
     reset this to the capacity of the selected rooms, so picking one room that
     sleeps twenty silently booked for twenty people. Capacity is a ceiling
     here, nothing more. */
  const [guestCount, setGuestCount] = useState<number>(2);

  const maxGuestsForSelection = useMemo(
    () =>
      selection.summary.reduce(
        (sum, entry) => sum + (Number(entry.option.maxGuests) || 2) * entry.qty,
        0
      ),
    [selection.summary]
  );

  const handleGuestCountChange = (value: number) => {
    const ceiling = maxGuestsForSelection > 0 ? maxGuestsForSelection : Number.MAX_SAFE_INTEGER;
    const next = Math.min(ceiling, Math.max(1, Number.isFinite(value) ? Math.floor(value) : 1));
    setGuestCount(next);
    setTravelers(next);
  };

  useEffect(() => {
    if (maxGuestsForSelection > 0 && guestCount > maxGuestsForSelection) {
      setGuestCount(maxGuestsForSelection);
      setTravelers(maxGuestsForSelection);
    }
  }, [maxGuestsForSelection, guestCount, setTravelers]);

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

  /* A room photo opens the same viewer at that photo. A room photo of its own
     is not in the property gallery, so those open it at the first gallery
     photo rather than nowhere. */
  const handleViewRoomPhotos = (mediaId: string | null) => {
    if (galleryImages.length === 0) return;
    const index = mediaId ? galleryImages.findIndex((photo) => photo.id === mediaId) : -1;
    galleryRef.current?.openLightbox(index >= 0 ? index : 0);
  };

  const inCart = tripItem ? cart.some((item) => item.id === tripItem.id) : false;
  const isSaved = tripItem ? shortlist.some((item) => item.id === tripItem.id) : false;

  /* Reserve Now.

     `price` stays the per-night room subtotal — sum(price x qty), no nights
     factored in — because cart, checkout and createBookingInquiry all read
     that field and this task does not touch the payload. The nights multiple
     the sidebar shows is display only; see the report.

     A second click no longer removes the booking. It used to call
     removeFromCart, so the button that said "Added to Booking" was also the
     delete button. Now it takes the guest to the cart, which is where a
     booking is actually edited. */
  const handleReserve = () => {
    if (!tripItem || allRoomsSoldOut || !selection.hasSelection) return;
    if (selection.currencySubtotals.length > 1) return;

    if (inCart) {
      router.push("/cart");
      return;
    }

    const formattedTravelDate =
      checkInDate && checkOutDate ? `${checkInDate} to ${checkOutDate}` : checkInDate;
    const perNightTotal = selection.currencySubtotals[0]?.perNight ?? 0;

    const rawPolicy = String(
      (listing as any)?.stay_property?.payment_policy ||
      (listing as any)?.stayProperty?.paymentPolicy ||
      (listing as any)?.payment_policy ||
      ""
    ).toLowerCase();
    const allowPayAtProperty = !["online_only", "full_online_payment", "online_payment"].includes(rawPolicy);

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
      allowPayAtProperty,
      selectedRooms: selection.summary.map((entry) => ({
        roomId: entry.option.id,
        roomName: entry.option.name,
        qty: entry.qty,
        price: entry.option.price,
      })),
    };

    setTravelers(guestCount);
    addToCart(itemWithMultiRooms);
    router.push("/cart");
  };

  const cancellationPolicy = normalizedListing?.policies?.[0]?.trim() ?? "";
  const groupSize = typeof normalizedListing?.groupSize === "number" && normalizedListing.groupSize > 0
    ? normalizedListing.groupSize
    : null;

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
          <button
            onClick={() => {
              if (!tripItem) return;
              if (isSaved) removeFromShortlist(tripItem.id);
              else addToShortlist(tripItem);
            }}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-full border transition-all text-sm font-semibold",
              isSaved
                ? "border-destructive/30 bg-destructive/10 text-destructive"
                : "border-border hover:bg-muted/40 text-foreground/80"
            )}
          >
            <Heart className={cn("w-4 h-4", isSaved && "fill-destructive")} />
            {isSaved ? "Saved" : "Save"}
          </button>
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
              <span className="min-w-0 break-words">{normalizedListing.location}</span>
            </span>
            <button
              onClick={() => document.getElementById("location")?.scrollIntoView({ behavior: "smooth" })}
              className="font-semibold text-primary underline underline-offset-4 hover:text-secondary transition-colors"
            >
              View on map
            </button>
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
        <div className="bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
          <div className="min-w-0">
            <div className="text-sm text-muted-foreground font-medium">Price starts from</div>
            <div className="text-2xl sm:text-3xl font-extrabold text-primary min-w-0 break-words">
              {formatCurrency(minRoomPrice, normalizedListing.baseCurrency)}
            </div>
          </div>
          <button
            onClick={() => {
              document.getElementById("rooms")?.scrollIntoView({ behavior: "smooth" });
            }}
            className="bg-primary hover:bg-secondary text-primary-foreground px-6 py-3 rounded-xl font-bold shadow-lg shadow-primary/20 transition-all active:scale-95 w-max max-w-full shrink-0"
          >
            Select Room
          </button>
        </div>

        {/* 2. Sticky Sub Navigation (Agoda style) */}
        <div className="grid lg:grid-cols-3 gap-8 mt-6">
          <div className="lg:col-span-2 min-w-0 space-y-8">
            <StayInPageNav />

            {/* 3. Overview Section */}
            <div id="overview" className="scroll-mt-[var(--navbar-pinned-anchor)] space-y-6">
              <div className="bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border">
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
              <div className="bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 shrink-0 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary text-lg">
                    TC
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-foreground flex flex-wrap items-center gap-1.5 min-w-0 break-words">
                      Managed by Tour Ceylon Stay <UserCheck className="w-4 h-4 shrink-0 text-[color:var(--forest-green)]" />
                    </h3>
                    <p className="text-xs text-muted-foreground break-words">Premium verified accommodation host since 2022</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4 sm:gap-6 border-t sm:border-t-0 sm:border-l border-border/60 pt-3 sm:pt-0 sm:pl-6 min-w-0">
                  <div className="text-center">
                    <div className="text-sm font-extrabold text-primary">100%</div>
                    <div className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Response Rate</div>
                  </div>
                  <div className="text-center">
                    <div className="text-sm font-extrabold text-primary">&lt; 1 hour</div>
                    <div className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Response Time</div>
                  </div>
                </div>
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
              />
            </div>

            {/* 8. Reviews Section */}
            <div id="reviews" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6 min-w-0">
                <h2 className="text-2xl font-bold text-foreground min-w-0 break-words">Guest Reviews</h2>
                {typeof normalizedListing.rating === "number" && (
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex flex-col text-right min-w-0">
                      <span className="text-sm font-bold text-primary">Excellent Stay</span>
                      <span className="text-xs text-muted-foreground">{normalizedListing.reviewCount} verified reviews</span>
                    </div>
                    <div className="bg-primary text-primary-foreground w-12 h-12 shrink-0 flex items-center justify-center rounded-xl text-lg font-extrabold">
                      {normalizedListing.rating.toFixed(1)}
                    </div>
                  </div>
                )}
              </div>

              {metrics.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-y-4 gap-x-4 sm:gap-x-8 mb-8 pb-8 border-b border-border/60">
                  {metrics.map((metric) => (
                    <div key={metric.id}>
                      <div className="flex justify-between gap-2 text-sm font-bold text-foreground/80 mb-1">
                        <span>{metric.label}</span>
                        <span>{metric.score.toFixed(1)}</span>
                      </div>
                      <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full"
                          style={{ width: `${(metric.score / 5) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                {reviews.slice(0, 4).map((review) => (
                  <div key={review.id} className="p-5 rounded-xl border border-border bg-muted/40 relative overflow-hidden group hover:border-primary/20 transition-all">
                    <div className="flex items-center gap-1 mb-2">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className="w-3 h-3 fill-accent text-accent" />
                      ))}
                    </div>
                    <p className="text-sm text-foreground/80 font-medium italic mb-3 break-words">"{review.quote}"</p>
                    <div className="text-xs font-bold text-muted-foreground">— {review.author}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* 6. Location Section */}
            <div id="location" className="scroll-mt-[var(--navbar-pinned-anchor)] space-y-6">
              <div className="bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border">
                <h2 className="text-2xl font-bold text-foreground mb-6">Location</h2>
                {(() => {
                  const lat = typeof listing.latitude === "number" ? listing.latitude : Number(listing.latitude);
                  const lng = typeof listing.longitude === "number" ? listing.longitude : Number(listing.longitude);
                  const finalLat = Number.isFinite(lat) ? lat : 6.9697;
                  const finalLng = Number.isFinite(lng) ? lng : 80.7675;
                  return (
                    <div className="rounded-xl overflow-hidden border border-border mb-6">
                      <MiniMap latitude={finalLat} longitude={finalLng} />
                    </div>
                  );
                })()}
                {locationFacts.length > 0 && (
                  <div className="grid sm:grid-cols-2 gap-4 mt-6">
                    {locationFacts.map((fact) => (
                      <div key={fact.label} className="flex flex-col min-w-0">
                        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider break-words">{fact.label}</span>
                        <span className="text-sm font-semibold text-foreground break-words">{fact.value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Nearby Attractions component */}
              <StayNearbySection />
            </div>

            {/* 7. Policies Section */}
            <div id="policies" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border">
              <h2 className="text-2xl font-bold text-foreground mb-6">House Rules & Policies</h2>
              {(() => {
                const stayObj = ((listing as any)?.stay_property || (listing as any)?.stayProperty || {}) as Record<string, any>;
                const rawPolicies = (stayObj.policies ?? {}) as Record<string, any>;
                const rawMeta = (stayObj.metadata ?? {}) as Record<string, any>;
                const mealPlanLabels: Record<string, string> = {
                  room_only: "Room Only",
                  bed_and_breakfast: "Bed & Breakfast (BB)",
                  half_board: "Half Board (HB)",
                  full_board: "Full Board (FB)",
                  all_inclusive: "All-Inclusive (AI)",
                };
                const cancellationLabels: Record<string, string> = {
                  flexible_24h: "Free cancellation up to 24 hours before check-in.",
                  moderate_48h: "Free cancellation up to 48 hours before check-in.",
                  standard_7d: "Free cancellation up to 7 days before check-in.",
                  non_refundable: "Non-refundable booking.",
                };
                const effectiveCancellation =
                  cancellationPolicy ||
                  cancellationLabels[String(rawPolicies.cancellationPolicy || "")] ||
                  "";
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
                    extraChips.push(
                      cp.extraBedFee ? `Extra bed available (+${cp.extraBedFee}/night)` : "Extra bed available"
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
              <div id="similar" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border">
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
            allRoomsSoldOut={allRoomsSoldOut}
            inCart={inCart}
            onReserve={handleReserve}
          />

        </div>
      </div>
    </div>
  );
}
