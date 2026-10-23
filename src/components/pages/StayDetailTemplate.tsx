"use client";

import React, { useMemo, useState, useEffect } from "react";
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
import {
  Star,
  MapPin,
  Check,
  ChevronLeft,
  Heart,
  Users,
  BedDouble,
  Wifi,
  Car,
  Coffee,
  Wind,
  Droplets,
  CircleX,
  Sparkles,
  Info,
  Calendar,
  ChevronRight,
  ShieldCheck,
  UserCheck,
  Image as ImageIcon
} from "lucide-react";
import { StayInPageNav } from "@/components/stays/StayInPageNav";
import {
  DetailHero,
  DetailTopBar,
  HERO_BADGE,
  HERO_BADGE_GLASS,
  HERO_BADGE_ROW,
  HERO_META,
  HERO_META_ICON,
  HERO_TITLE,
} from "@/components/detail/DetailHero";
import { StayWhyLoveSection, StayNearbySection } from "@/components/stays/StayAttractions";
import { StayCategorizedAmenities } from "@/components/stays/StayCategorizedAmenities";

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

const ROOM_FALLBACK_IMAGE = "/images/room-placeholder.svg";

/** Room photos with arrows and a counter; falls back to the placeholder when the room has no photos. */
function RoomPhotoCarousel({
  images,
  name,
  children,
}: {
  images: string[];
  name: string;
  children?: React.ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const photos = images.length > 0 ? images : [ROOM_FALLBACK_IMAGE];
  const current = Math.min(index, photos.length - 1);
  const step = (delta: number) => setIndex((current + delta + photos.length) % photos.length);

  return (
    <div className="relative aspect-[3/2] overflow-hidden rounded-xl bg-muted">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photos[current]}
        alt={`${name} photo ${current + 1}`}
        className="w-full h-full object-cover"
        onError={(event) => {
          if (!event.currentTarget.src.endsWith(ROOM_FALLBACK_IMAGE)) event.currentTarget.src = ROOM_FALLBACK_IMAGE;
        }}
      />
      {children}
      {photos.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous photo"
            onClick={() => step(-1)}
            className="absolute left-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-card/90 shadow hover:bg-card"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Next photo"
            onClick={() => step(1)}
            className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-card/90 shadow hover:bg-card"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <span className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-0.5 text-[11px] font-bold text-white">
            {current + 1}/{photos.length}
          </span>
        </>
      )}
    </div>
  );
}

const ROOM_FILTERS = [
  { id: "non-smoking", label: "Non-smoking" },
  { id: "breakfast", label: "Breakfast included" },
  { id: "king", label: "King bed" },
  { id: "twin", label: "Twin bed" },
];

export function StayDetailTemplate({
  listing,
  normalizedListing,
  hotelRoomOptions,
  reviews,
  metrics,
  addOns,
  selectedVariantId,
  setSelectedVariantId,
  selectedMediaId,
  setSelectedMediaId,
}: StayDetailTemplateProps) {
  const router = useRouter();
  const { addToCart, removeFromCart, cart, addToShortlist, removeFromShortlist, shortlist, setTravelers } = useTrip();

  const [activePhotoTab, setActivePhotoTab] = useState<string>("all");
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

  const [roomQuantities, setRoomQuantities] = useState<Record<string, number>>({});
  const [roomAvailabilityMap, setRoomAvailabilityMap] = useState<Record<string, number>>({});
  const [hasLoadedAvailability, setHasLoadedAvailability] = useState(false);

  const [roomFilters, setRoomFilters] = useState<string[]>([]);

  const hotelHasBreakfast = (listing.hotel_detail?.meal_plans ?? []).some((plan) => {
    const normalized = plan.toLowerCase();
    return normalized.includes("breakfast") || normalized === "bb";
  });
  const hotelIsNonSmoking = /non[-\s]?smok|no smoking|smoking (is )?(not|prohibited)/i.test(
    listing.hotel_detail?.smoking_policy ?? ""
  );

  const getBedLabel = (option: any): string => {
    const config = option.bedConfiguration;
    if (!config || !config.hasBeds) return option.bookingLabel || "1 Bed";
    const details = Object.entries(config.breakdown || {})
      .filter(([, count]) => (count as number) > 0)
      .map(([type, count]) => `${count} ${toTitleCase(type)}`)
      .join(", ");
    const beds = config.beds || 1;
    return details || `${beds} Bed${beds !== 1 ? "s" : ""}`;
  };

  const getRoomFeatures = (option: any): string[] => {
    const hotel = listing.hotel_detail;
    const features: string[] = [];
    if (option.bathroom?.hasPrivateBathroom) features.push("Private bathroom");
    else if (option.bathroom?.hasSharedBathroom) features.push("Shared bathroom");
    if (hotel?.wifi_available) features.push("Free WiFi");
    if (hotel?.parking_available) features.push("Parking");
    if (hotelHasBreakfast) features.push("Breakfast available");
    if (hotelIsNonSmoking) features.push("Non-smoking");
    return features;
  };

  const roomMatchesFilter = (option: any, filterId: string): boolean => {
    const beds = Object.keys(option.bedConfiguration?.breakdown ?? {}).join(" ").toLowerCase();
    const name = String(option.name).toLowerCase();
    if (filterId === "breakfast") return hotelHasBreakfast;
    if (filterId === "non-smoking") return hotelIsNonSmoking;
    if (filterId === "king") return beds.includes("king") || name.includes("king");
    if (filterId === "twin") return beds.includes("twin") || name.includes("twin");
    return true;
  };

  const visibleRoomOptions = hotelRoomOptions.filter((option) =>
    roomFilters.every((filterId) => roomMatchesFilter(option, filterId))
  );

  const soldOutRoomTypeCount = !hasLoadedAvailability
    ? 0
    : hotelRoomOptions.filter((opt) => {
        const avail =
          roomAvailabilityMap[opt.name.toLowerCase().trim()] ??
          roomAvailabilityMap[cleanRoomTypeName(opt.name).toLowerCase().trim()] ??
          roomAvailabilityMap[opt.id];
        return typeof avail === "number" ? avail <= 0 : true;
      }).length;


  const allRoomsSoldOut = useMemo(() => {
    if (!hasLoadedAvailability) return false;
    if (hotelRoomOptions.length === 0) return false;
    return hotelRoomOptions.every((opt) => {
      const realAvail =
        roomAvailabilityMap[opt.name.toLowerCase().trim()] ??
        roomAvailabilityMap[cleanRoomTypeName(opt.name).toLowerCase().trim()] ??
        roomAvailabilityMap[opt.id];
      const maxCap = typeof realAvail === "number" ? realAvail : (opt.count || 1);
      return maxCap === 0;
    });
  }, [hasLoadedAvailability, hotelRoomOptions, roomAvailabilityMap]);

  const isSoldOutForSelectedDates = useMemo(() => {
    if (!hasLoadedAvailability) return false;
    return allRoomsSoldOut;
  }, [hasLoadedAvailability, allRoomsSoldOut]);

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

  const selectedVariant = useMemo(
    () => getSelectedVariant(listing, selectedVariantId),
    [listing, selectedVariantId]
  );

  const selectedRoomsSummary = useMemo(() => {
    const list: { option: any; qty: number }[] = [];
    hotelRoomOptions.forEach((opt) => {
      const realAvail = roomAvailabilityMap[opt.name.toLowerCase()] ?? roomAvailabilityMap[opt.id] ?? opt.count ?? opt.total_units;
      const maxCap = typeof realAvail === "number" ? Math.max(0, realAvail) : 1;
      if (maxCap === 0) return; // Sold out for selected dates

      const qty = roomQuantities[opt.id] ?? (opt.id === selectedVariantId ? 1 : 0);
      const safeQty = Math.min(maxCap, qty);
      if (safeQty > 0) {
        list.push({ option: opt, qty: safeQty });
      }
    });
    return list;
  }, [hotelRoomOptions, roomQuantities, selectedVariantId, roomAvailabilityMap]);

  const totalCalculatedPrice = useMemo(() => {
    if (selectedRoomsSummary.length === 0) {
      return selectedVariant?.pricing?.amount ?? listing.from_price?.amount ?? normalizedListing.price ?? 0;
    }
    return selectedRoomsSummary.reduce((sum, item) => sum + (item.option.price * item.qty), 0);
  }, [selectedRoomsSummary, selectedVariant, listing, normalizedListing]);

  const roomOptionLabel = useMemo(() => {
    if (selectedRoomsSummary.length === 0) return selectedVariant?.name || "Select a room";
    return selectedRoomsSummary.map((item) => `${item.qty}x ${item.option.name}`).join(", ");
  }, [selectedRoomsSummary, selectedVariant]);

  const calculatedMaxGuests = useMemo(() => {
    if (selectedRoomsSummary.length === 0) return 2;
    return selectedRoomsSummary.reduce(
      (sum, item) => sum + (Number(item.option.maxGuests) || 2) * item.qty,
      0
    );
  }, [selectedRoomsSummary]);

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

  const [guestCount, setGuestCount] = useState<number>(2);
  const [isGuestCountManuallySet, setIsGuestCountManuallySet] = useState<boolean>(false);

  useEffect(() => {
    if (!isGuestCountManuallySet && calculatedMaxGuests > 0) {
      setGuestCount(calculatedMaxGuests);
      setTravelers(calculatedMaxGuests);
    }
  }, [calculatedMaxGuests, isGuestCountManuallySet, setTravelers]);

  const activeMedia = useMemo(() => {
    if (!normalizedListing) return null;
    if (normalizedListing.mediaGallery.length === 0) return null;
    return (
      normalizedListing.mediaGallery.find((item: any) => item.id === selectedMediaId) ??
      normalizedListing.mediaGallery[0]
    );
  }, [normalizedListing, selectedMediaId]);

  const inCart = tripItem ? cart.some((item) => item.id === tripItem.id) : false;
  const isSaved = tripItem ? shortlist.some((item) => item.id === tripItem.id) : false;

  const cancellationPolicy = normalizedListing?.policies?.[0]?.trim() ?? "";
  const groupSize = typeof normalizedListing?.groupSize === "number" && normalizedListing.groupSize > 0
    ? normalizedListing.groupSize
    : null;

  const detailFacts = listingDetailFacts(listing);
  const locationFacts = listingLocationFacts(listing);
  const highlights = listingHighlights(listing);

  // Gallery tabs
  const filteredGallery = useMemo(() => {
    if (!normalizedListing?.mediaGallery) return [];
    if (activePhotoTab === "all") return normalizedListing.mediaGallery;
    if (activePhotoTab === "rooms") {
      return normalizedListing.mediaGallery.filter((_: any, i: number) => i % 2 === 0);
    }
    if (activePhotoTab === "interior") {
      return normalizedListing.mediaGallery.filter((_: any, i: number) => i % 3 === 0);
    }
    return normalizedListing.mediaGallery;
  }, [normalizedListing, activePhotoTab]);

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

        {/* 1. HERO — the selected gallery frame, now carrying the scrim and the
            overlaid title the other pages use, instead of sitting under a plain
            title bar. The gallery itself is untouched: its category tabs and
            every thumbnail follow directly beneath. */}
        <DetailHero
          image={
            <ImageWithFallback
              src={activeMedia?.url ?? normalizedListing.image}
              alt={activeMedia?.alt ?? normalizedListing.imageAlt}
              className="w-full h-full object-cover transition-transform duration-700 hover:scale-[1.01]"
            />
          }
        >
          <div className={HERO_BADGE_ROW}>
            <span className={HERO_BADGE}>
              {listing.hotel_detail?.property_type
                ? toTitleCase(listing.hotel_detail.property_type)
                : "Stay"}
            </span>
            {typeof normalizedListing.rating === "number" && (
              <span className={HERO_BADGE_GLASS}>
                {normalizedListing.rating.toFixed(1)}
                <Star className="w-3.5 h-3.5 fill-accent text-accent" />
              </span>
            )}
            {typeof normalizedListing.reviewCount === "number" && (
              <span className={HERO_BADGE_GLASS}>
                {normalizedListing.reviewCount} verified reviews
              </span>
            )}
          </div>
          <h1 className={HERO_TITLE}>{listing.title}</h1>
          <div className={`${HERO_META} mt-2 sm:mt-4`}>
            <span className="flex items-start sm:items-center gap-2 min-w-0">
              <MapPin className={`${HERO_META_ICON} mt-0.5 sm:mt-0`} />
              <span className="min-w-0 break-words">{normalizedListing.location}</span>
            </span>
            <button
              onClick={() => document.getElementById('location')?.scrollIntoView({ behavior: 'smooth' })}
              className="pointer-events-auto font-semibold underline underline-offset-4 hover:text-accent transition-colors"
            >
              View on map
            </button>
            <span className="flex items-center gap-1.5 text-primary-foreground/70 min-w-0 max-w-full">
              <ImageIcon className={HERO_META_ICON} />
              <span className="min-w-0 truncate">{activeMedia?.alt ?? normalizedListing.imageAlt}</span>
            </span>
          </div>
        </DetailHero>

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
              document.getElementById('rooms')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="bg-primary hover:bg-secondary text-primary-foreground px-6 py-3 rounded-xl font-bold shadow-lg shadow-primary/20 transition-all active:scale-95 w-max max-w-full shrink-0"
          >
            Select Room
          </button>
        </div>

        {/* 1b. GALLERY — kept in full. Category tabs, then every thumbnail. */}
        <div className="mb-8">
          <div className="flex gap-2 border-b border-border pb-3 mb-4 min-w-0 max-w-full overflow-x-auto no-scrollbar">
            {[
              { id: "all", label: "All Photos", count: normalizedListing?.mediaGallery?.length || 0 },
              { id: "rooms", label: "Rooms & Suites", count: Math.ceil((normalizedListing?.mediaGallery?.length || 0) / 2) },
              { id: "interior", label: "Property & Interior", count: Math.ceil((normalizedListing?.mediaGallery?.length || 0) / 3) }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActivePhotoTab(tab.id)}
                className={cn(
                  "px-4 py-1.5 shrink-0 rounded-full text-xs font-bold transition-all whitespace-nowrap",
                  activePhotoTab === tab.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-border"
                )}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2 sm:flex sm:gap-3 min-w-0 max-w-full sm:overflow-x-auto pb-2 no-scrollbar">
            {filteredGallery.map((mediaItem: any) => (
              <button
                key={mediaItem.id}
                onClick={() => setSelectedMediaId(mediaItem.id)}
                className={cn(
                  "w-full sm:w-28 md:w-36 aspect-[4/3] shrink-0 overflow-hidden rounded-2xl border transition-all",
                  mediaItem.id === selectedMediaId
                    ? "border-primary ring-4 ring-primary/20"
                    : "border-border/60 hover:border-primary/40 opacity-80 hover:opacity-100"
                )}
              >
                <ImageWithFallback
                  src={mediaItem.url}
                  alt={mediaItem.alt}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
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
            <div id="rooms" className="scroll-mt-[var(--navbar-pinned-anchor)] space-y-4">
              <h2 className="text-2xl font-bold text-foreground">Select your room</h2>

              {/* Filter */}
              <div className="rounded-2xl border border-border bg-card p-4 md:p-5">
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
                  Hurry up! {soldOutRoomTypeCount} room type{soldOutRoomTypeCount !== 1 ? "s have" : " has"} already sold out for your dates!
                </div>
              )}

              {visibleRoomOptions.length === 0 && (
                <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
                  No rooms match the selected filters.
                </div>
              )}

              <div className="space-y-6">
                {visibleRoomOptions.map((option) => {
                  const listedCount = option.count ?? option.total_units ?? (option.memberIds?.length || 1);
                  const realAvail =
                    roomAvailabilityMap[option.name.toLowerCase().trim()] ??
                    roomAvailabilityMap[cleanRoomTypeName(option.name).toLowerCase().trim()] ??
                    roomAvailabilityMap[option.id];
                  const availableUnits = typeof realAvail === "number" ? realAvail : (hasLoadedAvailability ? 0 : listedCount);
                  const maxCap = Math.max(0, Math.min(listedCount, availableUnits));
                  const isSoldOut = maxCap === 0;
                  const rawQty = roomQuantities[option.id] ?? (option.id === selectedVariantId ? 1 : 0);
                  const currentQty = isSoldOut ? 0 : Math.min(maxCap, rawQty);
                  const isSelected = !isSoldOut && (option.id === selectedVariantId || currentQty > 0);
                  const isLastFew = !isSoldOut && maxCap <= 3;
                  const features = getRoomFeatures(option);

                  return (
                    <div
                      key={option.id}
                      className={cn(
                        "grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] rounded-2xl border bg-card overflow-hidden transition-all",
                        isSoldOut ? "border-border opacity-80" : isSelected ? "border-primary" : "border-border"
                      )}
                    >
                      {/* Left: room image + summary */}
                      <div className="p-4 md:p-5 min-w-0">
                        <RoomPhotoCarousel images={option.images ?? []} name={option.name}>
                          {isLastFew && (
                            <span className="absolute top-2 left-2 rounded bg-purple-600 px-2 py-0.5 text-[11px] font-bold text-white">
                              Our last few!
                            </span>
                          )}
                          {isSoldOut && (
                            <span className="absolute top-2 left-2 rounded bg-destructive px-2 py-0.5 text-[11px] font-bold text-white">
                              Sold out
                            </span>
                          )}
                        </RoomPhotoCarousel>

                        <h3 className="mt-4 text-xl font-bold text-foreground break-words">{option.name}</h3>

                        <div className="mt-2 flex flex-wrap items-center gap-x-3 text-xs font-semibold text-foreground">
                          {option.size && <span>{option.size} {option.sizeUnit || "sqm"}</span>}
                          {option.maxGuests && <span>Max {option.maxGuests} guests</span>}
                          <span>{getBedLabel(option)}</span>
                        </div>

                        {features.length > 0 && (
                          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                            {features.map((feature) => (
                              <li key={feature} className="flex items-start gap-1.5 min-w-0">
                                <Check className="w-3.5 h-3.5 shrink-0 mt-1" />
                                <span className="break-words">{feature}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {/* Right: offer */}
                      <div className="bg-primary/[0.04] p-4 md:p-5 min-w-0">
                        <div className="overflow-hidden rounded-xl border border-border bg-card">
                          {option.isRecommended && !isSoldOut && (
                            <div className="bg-destructive px-3 py-1 text-xs font-bold text-white">Popular choice</div>
                          )}
                          <div className="grid sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)] sm:divide-x divide-border">
                            {/* Inclusions */}
                            <ul className="space-y-1.5 p-4 text-sm text-foreground">
                              <li className="flex items-center gap-2">
                                <Users className="w-4 h-4 shrink-0" />
                                {option.occupancyLabel ?? (option.maxGuests ? `Up to ${option.maxGuests} guests` : "2 adults")}
                              </li>
                              <li className="flex items-center gap-2">
                                <Check className="w-4 h-4 shrink-0" /> Cancellation policy
                              </li>
                              <li className="flex items-center gap-2">
                                <Check className="w-4 h-4 shrink-0" /> Pay at property accepted
                              </li>
                              {listing.hotel_detail?.wifi_available && (
                                <li className="flex items-center gap-2">
                                  <Wifi className="w-4 h-4 shrink-0" /> Free WiFi
                                </li>
                              )}
                              <li className={cn("pt-1 text-xs font-semibold", isSoldOut ? "text-destructive" : "text-[color:var(--forest-green)]")}>
                                {isSoldOut ? "Sold out for selected dates" : `${maxCap} available for selected dates`}
                              </li>
                            </ul>

                            {/* Price */}
                            <div className="p-4 sm:text-right">
                              <div className="text-2xl font-extrabold text-destructive break-words">
                                {formatCurrency(option.price * (currentQty || 1), option.currency)}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {option.bookingLabel} · taxes & fees included
                                {(currentQty || 1) > 1 ? ` (${currentQty} rooms)` : ""}
                              </div>
                            </div>

                            {/* Quantity + Book */}
                            <div className="flex flex-col gap-3 p-4 min-w-0">
                              <div className="flex items-center justify-between gap-2 rounded-full border border-border px-1.5 py-1">
                                <button
                                  type="button"
                                  disabled={isSoldOut || currentQty <= 0}
                                  onClick={() =>
                                    setRoomQuantities((prev) => ({
                                      ...prev,
                                      [option.id]: Math.max(0, (prev[option.id] || 0) - 1),
                                    }))
                                  }
                                  className="w-7 h-7 rounded-full flex items-center justify-center font-bold text-primary hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed"
                                  aria-label="Remove a room"
                                >
                                  -
                                </button>
                                <span className="text-xs font-bold text-primary truncate">
                                  {currentQty} room{currentQty !== 1 ? "s" : ""}
                                </span>
                                <button
                                  type="button"
                                  disabled={isSoldOut || currentQty >= maxCap}
                                  onClick={() =>
                                    setRoomQuantities((prev) => ({
                                      ...prev,
                                      [option.id]: Math.min(maxCap, (prev[option.id] || 0) + 1),
                                    }))
                                  }
                                  className="w-7 h-7 rounded-full flex items-center justify-center font-bold text-primary hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed"
                                  aria-label="Add a room"
                                >
                                  +
                                </button>
                              </div>

                              <button
                                type="button"
                                disabled={isSoldOut}
                                onClick={() => {
                                  setSelectedVariantId(option.id);
                                  if (currentQty === 0) {
                                    setRoomQuantities((prev) => ({ ...prev, [option.id]: 1 }));
                                  }
                                }}
                                className={cn(
                                  "w-full py-2.5 rounded-full font-bold text-sm transition-all",
                                  isSoldOut
                                    ? "bg-border text-muted-foreground/70 cursor-not-allowed"
                                    : "bg-primary text-primary-foreground hover:opacity-90"
                                )}
                              >
                                {isSoldOut ? "Sold out" : isSelected ? "Selected" : "Book"}
                              </button>
                              {!isSoldOut && (
                                <p className="text-center text-xs text-muted-foreground">You won&apos;t be charged yet</p>
                              )}
                              {isLastFew && (
                                <p className="text-center text-[11px] font-semibold text-destructive">Our last few!</p>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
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
              <div className="space-y-6">
                {(cancellationPolicy.length > 0 || groupSize !== null) && (
                  <div className="grid md:grid-cols-2 gap-4">
                    {cancellationPolicy.length > 0 && (
                      <CancellationPolicyCard policy={cancellationPolicy} />
                    )}
                    {groupSize !== null && <GroupSizeCard groupSize={groupSize} />}
                  </div>
                )}
                {listingPolicies(listing).length > 0 && (
                  <div className="pt-4 border-t border-border/60">
                    <PolicyChips items={listingPolicies(listing)} />
                  </div>
                )}
              </div>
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
          <div className="relative min-w-0">
            <div className="lg:sticky lg:top-[calc(var(--navbar-pinned-top)_+_1.5rem)] min-w-0 bg-card rounded-3xl border border-border p-6 shadow-xl shadow-primary/10 overflow-hidden">
              {/* Decorative top accent */}
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-primary to-secondary" />

              <div className="mb-6">
                <div className="text-sm font-bold text-muted-foreground mb-1">Price per night</div>
                <div className="text-2xl sm:text-3xl font-extrabold text-primary break-words">
                  {formatCurrency(
                    totalCalculatedPrice,
                    selectedVariant?.pricing?.currency ??
                    listing.from_price?.currency ??
                    normalizedListing.baseCurrency
                  )}
                </div>
                <div className="text-xs font-medium text-muted-foreground mt-1 flex flex-wrap items-center gap-1 min-w-0 break-words">
                  <Info className="w-3 h-3 shrink-0 text-primary" /> Includes taxes and fees
                </div>
              </div>

              {/* Editable Check-In & Check-Out Date Pickers */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
                <div className="p-2 border border-border rounded-lg bg-muted/40">
                  <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">Check-In</label>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground min-w-0">
                    <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                    <input
                      type="date"
                      value={checkInDate}
                      onChange={(e) => handleCheckInChange(e.target.value)}
                      className="w-full min-w-0 max-w-full bg-transparent border-0 font-bold text-xs text-foreground p-0 focus:outline-none cursor-pointer"
                    />
                  </div>
                </div>
                <div className="p-2 border border-border rounded-lg bg-muted/40">
                  <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">Check-Out</label>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground min-w-0">
                    <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                    <input
                      type="date"
                      value={checkOutDate}
                      min={checkInDate}
                      onChange={(e) => handleCheckOutChange(e.target.value)}
                      className="w-full min-w-0 max-w-full bg-transparent border-0 font-bold text-xs text-foreground p-0 focus:outline-none cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-border mb-6 bg-muted/40 flex flex-col gap-3">
                <div className="flex justify-between items-start gap-3 pb-3 border-b border-border min-w-0">
                  <div className="text-sm font-bold text-foreground shrink-0">Room Option</div>
                  <div className="text-sm font-semibold text-primary text-right truncate flex-1 min-w-0">
                    {roomOptionLabel}
                  </div>
                </div>
                <div className="flex flex-wrap justify-between items-center gap-2 min-w-0">
                  <div className="text-sm font-bold text-foreground shrink-0">Guests</div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setIsGuestCountManuallySet(true);
                        const next = Math.max(1, guestCount - 1);
                        setGuestCount(next);
                        setTravelers(next);
                      }}
                      className="w-6 h-6 shrink-0 rounded bg-border text-foreground/80 font-bold hover:bg-border text-xs flex items-center justify-center transition active:scale-95"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min={1}
                      value={guestCount}
                      onChange={(e) => {
                        setIsGuestCountManuallySet(true);
                        const val = parseInt(e.target.value, 10);
                        const next = isNaN(val) || val < 1 ? 1 : val;
                        setGuestCount(next);
                        setTravelers(next);
                      }}
                      className="w-12 h-6 shrink-0 min-w-0 text-center text-xs font-bold text-primary bg-card border border-border rounded focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                    <span className="text-xs font-bold text-muted-foreground shrink-0">Guest{guestCount !== 1 ? "s" : ""}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsGuestCountManuallySet(true);
                        const next = guestCount + 1;
                        setGuestCount(next);
                        setTravelers(next);
                      }}
                      className="w-6 h-6 shrink-0 rounded bg-border text-foreground/80 font-bold hover:bg-border text-xs flex items-center justify-center transition active:scale-95"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <button
                  disabled={allRoomsSoldOut || selectedRoomsSummary.length === 0}
                  onClick={() => {
                    if (!tripItem || allRoomsSoldOut) return;
                    const formattedTravelDate = checkInDate && checkOutDate ? `${checkInDate} to ${checkOutDate}` : checkInDate;
                    const totalSelectedRooms = selectedRoomsSummary.reduce((sum, item) => sum + item.qty, 0);
                    const itemWithMultiRooms = {
                      ...tripItem,
                      variantName: roomOptionLabel,
                      price: totalCalculatedPrice,
                      travelDate: formattedTravelDate,
                      travelDateEnd: checkOutDate,
                      travelDateRaw: formattedTravelDate,
                      checkInDate,
                      checkOutDate,
                      travelCount: Math.max(1, totalSelectedRooms),
                      passengers: guestCount,
                      selectedRooms: selectedRoomsSummary.map(r => ({
                        roomId: r.option.id,
                        roomName: r.option.name,
                        qty: r.qty,
                        price: r.option.price
                      }))
                    };
                    if (inCart) {
                      removeFromCart(tripItem.id);
                    } else {
                      setTravelers(guestCount);
                      addToCart(itemWithMultiRooms);
                      router.push("/cart");
                    }
                  }}
                  className={cn(
                    "w-full min-h-14 h-auto py-3 rounded-2xl flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center font-black uppercase text-[11px] sm:text-xs tracking-[0.12em] sm:tracking-[0.2em] transition-all active:scale-[0.98] shadow-xl shadow-primary/20",
                    allRoomsSoldOut
                      ? "bg-border text-muted-foreground/70 border border-border cursor-not-allowed shadow-none"
                      : inCart
                      ? "bg-[var(--forest-green)]/10 text-[color:var(--forest-green)] border border-[var(--forest-green)]/30 hover:bg-[var(--forest-green)]/15"
                      : "bg-primary text-primary-foreground hover:bg-secondary"
                  )}
                >
                  {allRoomsSoldOut ? (
                    "Sold Out for Selected Dates"
                  ) : inCart ? (
                    <>
                      <Check className="w-4 h-4 stroke-[3px]" /> Added to Booking
                    </>
                  ) : (
                    "Reserve Now"
                  )}
                </button>
                <div className="text-center text-xs font-medium text-muted-foreground">
                  You won't be charged yet
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-border space-y-3">
                <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground min-w-0">
                  <span className="shrink-0">Base rate</span>
                  <span className="font-semibold min-w-0 text-right break-words">{formatCurrency(
                    totalCalculatedPrice,
                    selectedVariant?.pricing?.currency ?? listing.from_price?.currency ?? normalizedListing.baseCurrency
                  )}</span>
                </div>
                <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground min-w-0">
                  <span className="shrink-0">Taxes</span>
                  <span className="font-semibold min-w-0 text-right break-words">$0.00</span>
                </div>
                <div className="flex items-center justify-between gap-3 text-base font-bold text-foreground pt-3 border-t border-border min-w-0">
                  <span className="shrink-0">Total</span>
                  <span className="min-w-0 text-right break-words">{formatCurrency(
                    totalCalculatedPrice,
                    selectedVariant?.pricing?.currency ?? listing.from_price?.currency ?? normalizedListing.baseCurrency
                  )}</span>
                </div>
              </div>

              {/* Easy Booking Trust Badge */}
              <div className="mt-4 p-3 bg-muted/40 rounded-lg border border-border/60 flex items-start gap-2.5 min-w-0">
                <ShieldCheck className="w-5 h-5 text-[color:var(--forest-green)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-foreground">Secure Reservation</h4>
                  <p className="text-[10px] text-muted-foreground leading-normal break-words">Your payment details are protected. Free cancellations are standard on most room bookings.</p>
                </div>
              </div>

            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
