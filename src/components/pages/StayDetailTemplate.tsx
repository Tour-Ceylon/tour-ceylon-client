"use client";

import { useMemo, useState, useEffect } from "react";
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
      (sum, item) => sum + (item.option.maxGuests || 2) * item.qty,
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
    <div className="min-h-screen bg-white font-sans text-slate-800 antialiased">
      {/* Top Nav Breadcrumb Area */}
      <div className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#051f36] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" /> Back to Search
          </button>
          <div className="flex items-center gap-4">
            <button
              onClick={() => {
                if (!tripItem) return;
                if (isSaved) removeFromShortlist(tripItem.id);
                else addToShortlist(tripItem);
              }}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-full border transition-all text-sm font-semibold",
                isSaved
                  ? "border-rose-200 bg-rose-50 text-rose-600"
                  : "border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700"
              )}
            >
              <Heart className={cn("w-4 h-4", isSaved && "fill-rose-500")} />
              {isSaved ? "Saved" : "Save"}
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">

        {/* 1. Hero Section */}
        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="px-2.5 py-1 bg-[#051f36]/10 text-[#051f36] text-xs font-bold uppercase tracking-wider rounded-md">
                  {listing.hotel_detail?.property_type
                    ? toTitleCase(listing.hotel_detail.property_type)
                    : "Stay"}
                </span>
                {typeof normalizedListing.rating === "number" && (
                  <div className="flex items-center gap-1 bg-[#051f36] text-white px-2 py-1 rounded-md text-sm font-bold">
                    {normalizedListing.rating.toFixed(1)} <Star className="w-3.5 h-3.5 fill-white" />
                  </div>
                )}
                {typeof normalizedListing.reviewCount === "number" && (
                  <span className="text-sm font-medium text-slate-500 underline decoration-slate-300 underline-offset-4">
                    {normalizedListing.reviewCount} verified reviews
                  </span>
                )}
              </div>
              <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight mb-2">
                {listing.title}
              </h1>
              <div className="flex items-center gap-1.5 text-slate-600 text-sm font-medium">
                <MapPin className="w-4 h-4 text-[#051f36]" />
                {normalizedListing.location}
                <span className="mx-2 text-slate-300">•</span>
                <button
                  onClick={() => document.getElementById('location')?.scrollIntoView({ behavior: 'smooth' })}
                  className="text-[#051f36] hover:underline font-semibold"
                >
                  View on map
                </button>
              </div>
            </div>

            <div className="flex flex-col items-end gap-2 text-right">
              <div className="text-sm text-slate-500 font-medium">Price starts from</div>
              <div className="text-3xl font-extrabold text-[#051f36]">
                {formatCurrency(minRoomPrice, normalizedListing.baseCurrency)}
              </div>
              <button
                onClick={() => {
                  document.getElementById('rooms')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="bg-[#051f36] hover:bg-[#0a2f4c] text-white px-6 py-3 rounded-lg font-bold shadow-lg shadow-[#051f36]/20 transition-all active:scale-95"
              >
                Select Room
              </button>
            </div>
          </div>

          {/* Categorized Photo Gallery Tabs */}
          <div className="flex gap-2 border-b border-slate-200 pb-3 mb-4 overflow-x-auto no-scrollbar">
            {[
              { id: "all", label: "All Photos", count: normalizedListing?.mediaGallery?.length || 0 },
              { id: "rooms", label: "Rooms & Suites", count: Math.ceil((normalizedListing?.mediaGallery?.length || 0) / 2) },
              { id: "interior", label: "Property & Interior", count: Math.ceil((normalizedListing?.mediaGallery?.length || 0) / 3) }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActivePhotoTab(tab.id)}
                className={cn(
                  "px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap",
                  activePhotoTab === tab.id
                    ? "bg-[#051f36] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                )}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          {/* Gallery View */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2 md:h-[450px] rounded-2xl overflow-hidden shadow-sm">
            <div className="md:col-span-3 relative h-[300px] md:h-full group cursor-pointer">
              <ImageWithFallback
                src={activeMedia?.url ?? normalizedListing.image}
                alt={activeMedia?.alt ?? normalizedListing.imageAlt}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.01]"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-6 text-white">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider mb-1 bg-[#051f36]/80 backdrop-blur w-max px-2.5 py-0.5 rounded">
                  <ImageIcon className="w-3.5 h-3.5" /> Featured Image
                </span>
                <p className="text-sm font-semibold opacity-90">{activeMedia?.alt ?? normalizedListing.imageAlt}</p>
              </div>
            </div>
            <div className="hidden md:flex flex-col gap-2 h-full overflow-y-auto no-scrollbar pb-2 pr-1">
              {filteredGallery.map((mediaItem: any) => (
                <button
                  key={mediaItem.id}
                  onClick={() => setSelectedMediaId(mediaItem.id)}
                  className={cn(
                    "relative h-[142px] w-full shrink-0 overflow-hidden rounded-lg transition-all border-2",
                    mediaItem.id === selectedMediaId
                      ? "border-[#051f36] opacity-100"
                      : "border-transparent opacity-75 hover:opacity-100"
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
        </div>

        {/* 2. Sticky Sub Navigation (Agoda style) */}
        <StayInPageNav />

        <div className="grid lg:grid-cols-3 gap-8 mt-6">
          <div className="lg:col-span-2 space-y-8">

            {/* 3. Overview Section */}
            <div id="overview" className="scroll-mt-32 space-y-6">
              <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-slate-100">
                <h2 className="text-xl font-bold text-slate-900 mb-4">About this property</h2>
                {normalizedListing.description && (
                  <p className="text-slate-600 leading-relaxed font-medium">
                    {normalizedListing.description}
                  </p>
                )}

                {highlights.length > 0 && (
                  <div className="mt-6 pt-6 border-t border-slate-100">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-4">Property Highlights</h3>
                    <div className="flex flex-wrap gap-2">
                      {highlights.map((item) => (
                        <span key={item} className="px-3 py-1.5 bg-[#051f36]/5 text-[#051f36] text-xs font-bold uppercase tracking-wider rounded-lg border border-slate-100">
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Host/Property Information */}
              <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-[#051f36]/10 flex items-center justify-center font-bold text-[#051f36] text-lg">
                    TC
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
                      Managed by Tour Ceylon Stay <UserCheck className="w-4 h-4 text-emerald-600" />
                    </h3>
                    <p className="text-xs text-slate-500">Premium verified accommodation host since 2022</p>
                  </div>
                </div>
                <div className="flex items-center gap-6 border-t sm:border-t-0 sm:border-l border-slate-100 pt-3 sm:pt-0 sm:pl-6">
                  <div className="text-center">
                    <div className="text-sm font-extrabold text-[#051f36]">100%</div>
                    <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Response Rate</div>
                  </div>
                  <div className="text-center">
                    <div className="text-sm font-extrabold text-[#051f36]">&lt; 1 hour</div>
                    <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Response Time</div>
                  </div>
                </div>
              </div>

              {/* Why Guests Love This Property */}
              <StayWhyLoveSection />
            </div>

            {/* 4. Amenities Section */}
            <div id="amenities" className="scroll-mt-32">
              <StayCategorizedAmenities amenities={listing.hotel_detail?.amenities ?? []} />
            </div>

            {/* 5. Room Types Section */}
            <div id="rooms" className="scroll-mt-32 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-slate-100">
              <h2 className="text-xl font-bold text-slate-900 mb-2">Available Rooms</h2>
              <p className="text-sm text-slate-500 mb-6 font-medium">Select your room option below. All options are fully inclusive of taxes & stay benefits.</p>

              <div className="space-y-4">
                {hotelRoomOptions.map((option) => {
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

                  return (
                    <div
                      key={option.id}
                      className={cn(
                        "flex flex-col md:flex-row gap-6 p-5 rounded-xl border-2 transition-all relative overflow-hidden",
                        isSoldOut
                          ? "border-slate-200 bg-slate-50 opacity-80"
                          : isSelected
                          ? "border-[#051f36] bg-[#051f36]/[0.02]"
                          : "border-slate-200 hover:border-slate-300"
                      )}
                    >
                      {/* Left: Room Details */}
                      <div className="flex-1 space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-lg font-bold text-slate-900">{option.name}</h3>
                          <div className="flex items-center gap-2">
                            <span className={cn(
                              "px-2 py-0.5 text-[11px] font-bold rounded",
                              isSoldOut ? "bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-600"
                            )}>
                              {isSoldOut ? "0 Available (Sold Out)" : `${maxCap} Available (${listedCount} Listed)`}
                            </span>
                            {option.isRecommended && !isSoldOut && (
                              <span className="px-2.5 py-1 bg-[#051f36]/10 text-[#051f36] text-xs font-bold uppercase tracking-wider rounded">
                                Popular Choice
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-4 text-sm font-medium text-slate-600">
                          {option.occupancyLabel && (
                            <div className="flex items-center gap-1.5">
                              <Users className="w-4 h-4 text-[#051f36]" />
                              <span>{option.maxGuests ? `Up to ${option.maxGuests} Guests` : option.occupancyLabel}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-1.5">
                            <BedDouble className="w-4 h-4 text-[#051f36]" />
                            <span>
                              {(() => {
                                if (!option.bedConfiguration || !option.bedConfiguration.hasBeds) {
                                  return option.bookingLabel || "1 Bed";
                                }
                                const beds = option.bedConfiguration.beds || 0;
                                const breakdown = option.bedConfiguration.breakdown || {};
                                const details = Object.entries(breakdown)
                                  .filter(([_, count]) => (count as number) > 0)
                                  .map(([type, count]) => `${count} ${type.charAt(0).toUpperCase() + type.slice(1)}`)
                                  .join(", ");
                                return details || `${beds} Bed${beds !== 1 ? "s" : ""}`;
                              })()}
                            </span>
                          </div>
                          {option.size && (
                            <div className="flex items-center gap-1.5">
                              <div className="w-4 h-4 text-[#051f36] flex items-center justify-center border border-current rounded-sm text-[7px] font-bold">m²</div>
                              <span>{option.size} {option.sizeUnit || "sqm"}</span>
                            </div>
                          )}
                          {option.bathroom && (option.bathroom.hasPrivateBathroom || option.bathroom.hasSharedBathroom) && (
                            <div className="flex items-center gap-1.5">
                              <Droplets className="w-4 h-4 text-[#051f36]" />
                              <span>{option.bathroom.hasPrivateBathroom ? "Private Bathroom" : "Shared Bathroom"}</span>
                            </div>
                          )}
                        </div>

                        {/* Availability Calendar Indicators */}
                        {isSoldOut ? (
                          <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-100 text-rose-800 text-xs px-2.5 py-1 rounded font-bold">
                            <span className="w-2 h-2 rounded-full bg-rose-600" />
                            Sold Out / Blocked for Selected Dates
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs px-2.5 py-1 rounded font-bold">
                            <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                            Only {maxCap} Available for Selected Dates
                          </div>
                        )}

                        <ul className="space-y-1.5 mt-2">
                          <li className="flex items-center gap-2 text-sm text-emerald-700 font-semibold">
                            <Check className="w-4 h-4 text-emerald-600" /> Free cancellation before check-in
                          </li>
                          <li className="flex items-center gap-2 text-sm text-emerald-700 font-semibold">
                            <Check className="w-4 h-4 text-emerald-600" /> Pay at property accepted
                          </li>
                        </ul>
                      </div>

                      {/* Right: Price and CTA */}
                      <div className="md:w-[220px] flex flex-col justify-end md:items-end gap-3 md:border-l border-slate-200 md:pl-6 pt-4 md:pt-0">
                        <div className="text-left md:text-right w-full">
                          <div className="text-2xl font-extrabold text-[#051f36]">
                            {formatCurrency(option.price * (currentQty || 1), option.currency)}
                          </div>
                          <div className="text-xs text-slate-500 font-medium">
                            Includes taxes & fees {(currentQty || 1) > 1 ? `(${currentQty} rooms)` : ""}
                          </div>
                        </div>

                        {/* Room Quantity Selector */}
                        <div className="flex items-center justify-between border border-slate-200 rounded-lg p-1 w-full bg-slate-50">
                          <button
                            type="button"
                            disabled={isSoldOut || currentQty <= 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              setRoomQuantities(prev => ({
                                ...prev,
                                [option.id]: Math.max(0, (prev[option.id] || 0) - 1)
                              }));
                            }}
                            className="w-7 h-7 rounded flex items-center justify-center bg-white border border-slate-200 text-slate-700 font-bold hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            -
                          </button>
                          <span className="text-xs font-bold text-slate-900">
                            {currentQty} Room{currentQty !== 1 ? "s" : ""}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRoomQuantities(prev => ({
                                ...prev,
                                [option.id]: Math.min(maxCap, (prev[option.id] || 0) + 1)
                              }));
                            }}
                            disabled={isSoldOut || currentQty >= maxCap}
                            className="w-7 h-7 rounded flex items-center justify-center bg-white border border-slate-200 text-slate-700 font-bold hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            +
                          </button>
                        </div>

                        <button
                          disabled={isSoldOut}
                          onClick={() => {
                            if (!isSoldOut) {
                              setSelectedVariantId(option.id);
                              if (currentQty === 0) {
                                setRoomQuantities(prev => ({ ...prev, [option.id]: 1 }));
                              }
                            }
                          }}
                          className={cn(
                            "w-full py-2.5 rounded-lg font-bold transition-all text-sm shadow-sm",
                            isSoldOut
                              ? "bg-slate-200 text-slate-400 border border-slate-200 cursor-not-allowed"
                              : isSelected
                              ? "bg-[#051f36] text-white border border-[#051f36]"
                              : "bg-transparent border border-[#051f36] text-[#051f36] hover:bg-[#051f36] hover:text-white"
                          )}
                        >
                          {isSoldOut ? "Sold Out" : isSelected ? "Room Selected" : "Select Option"}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* 8. Reviews Section */}
            <div id="reviews" className="scroll-mt-32 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-slate-100">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-slate-900">Guest Reviews</h2>
                {typeof normalizedListing.rating === "number" && (
                  <div className="flex items-center gap-2">
                    <div className="flex flex-col text-right">
                      <span className="text-sm font-bold text-[#051f36]">Excellent Stay</span>
                      <span className="text-xs text-slate-500">{normalizedListing.reviewCount} verified reviews</span>
                    </div>
                    <div className="bg-[#051f36] text-white w-12 h-12 flex items-center justify-center rounded-xl text-lg font-extrabold">
                      {normalizedListing.rating.toFixed(1)}
                    </div>
                  </div>
                )}
              </div>

              {metrics.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-y-4 gap-x-8 mb-8 pb-8 border-b border-slate-100">
                  {metrics.map((metric) => (
                    <div key={metric.id}>
                      <div className="flex justify-between text-sm font-bold text-slate-700 mb-1">
                        <span>{metric.label}</span>
                        <span>{metric.score.toFixed(1)}</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#051f36] rounded-full"
                          style={{ width: `${(metric.score / 5) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                {reviews.slice(0, 4).map((review) => (
                  <div key={review.id} className="p-5 rounded-xl border border-slate-200 bg-slate-50 relative overflow-hidden group hover:border-[#051f36]/20 transition-all">
                    <div className="flex items-center gap-1 mb-2">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className="w-3 h-3 fill-amber-400 text-amber-400" />
                      ))}
                    </div>
                    <p className="text-sm text-slate-700 font-medium italic mb-3">"{review.quote}"</p>
                    <div className="text-xs font-bold text-slate-500">— {review.author}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* 6. Location Section */}
            <div id="location" className="scroll-mt-32 space-y-6">
              <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-slate-100">
                <h2 className="text-xl font-bold text-slate-900 mb-6">Location</h2>
                {typeof listing.latitude === "number" && typeof listing.longitude === "number" && (
                  <div className="h-[350px] rounded-xl overflow-hidden border border-slate-200 mb-6">
                    <MiniMap latitude={listing.latitude} longitude={listing.longitude} />
                  </div>
                )}
                {locationFacts.length > 0 && (
                  <div className="grid sm:grid-cols-2 gap-4 mt-6">
                    {locationFacts.map((fact) => (
                      <div key={fact.label} className="flex flex-col">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{fact.label}</span>
                        <span className="text-sm font-semibold text-slate-900">{fact.value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Nearby Attractions component */}
              <StayNearbySection />
            </div>

            {/* 7. Policies Section */}
            <div id="policies" className="scroll-mt-32 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-slate-100">
              <h2 className="text-xl font-bold text-slate-900 mb-6">House Rules & Policies</h2>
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
                  <div className="pt-4 border-t border-slate-100">
                    <PolicyChips items={listingPolicies(listing)} />
                  </div>
                )}
              </div>
            </div>

            {/* 9. Similar Stays Section */}
            {similarStays.length > 0 && (
              <div id="similar" className="scroll-mt-32 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-slate-100">
                <h2 className="text-xl font-bold text-slate-900 mb-6">Similar Properties You Might Like</h2>
                <div className="grid sm:grid-cols-3 gap-4">
                  {similarStays.map((stay) => (
                    <button
                      key={stay.id}
                      onClick={() => router.push(`/detail/${stay.id}`)}
                      className="group text-left rounded-xl border border-slate-200 overflow-hidden hover:border-[#051f36]/30 hover:shadow-md transition-all"
                    >
                      <div className="h-40 overflow-hidden bg-slate-100">
                        <ImageWithFallback
                          src={stay.image}
                          alt={stay.imageAlt}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <h3 className="text-sm font-bold text-slate-900 leading-tight line-clamp-2">
                            {stay.title}
                          </h3>
                          {typeof stay.rating === "number" && (
                            <div className="flex items-center gap-1 bg-[#051f36] text-white px-1.5 py-0.5 rounded text-xs font-bold shrink-0">
                              {stay.rating.toFixed(1)}
                              <Star className="w-2.5 h-2.5 fill-white" />
                            </div>
                          )}
                        </div>
                        {stay.location && (
                          <div className="flex items-center gap-1 text-xs text-slate-500 font-medium mb-3">
                            <MapPin className="w-3 h-3 text-[#051f36]" />
                            {stay.location}
                          </div>
                        )}
                        <div className="flex items-baseline gap-1">
                          <span className="text-base font-extrabold text-[#051f36]">
                            {formatCurrency(stay.price, stay.baseCurrency)}
                          </span>
                          <span className="text-xs text-slate-500 font-medium">/ night</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

          </div>

          {/* Sticky Booking Card (Desktop) */}
          <div className="hidden lg:block relative">
            <div className="sticky top-32 bg-white rounded-2xl shadow-xl shadow-[#051f36]/10 border border-slate-200 p-6 overflow-hidden">
              {/* Decorative top accent */}
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#051f36] to-blue-600" />

              <div className="mb-6">
                <div className="text-sm font-bold text-slate-500 mb-1">Price per night</div>
                <div className="text-3xl font-extrabold text-[#051f36]">
                  {formatCurrency(
                    totalCalculatedPrice,
                    selectedVariant?.pricing?.currency ??
                    listing.from_price?.currency ??
                    normalizedListing.baseCurrency
                  )}
                </div>
                <div className="text-xs font-medium text-slate-500 mt-1 flex items-center gap-1">
                  <Info className="w-3 h-3 text-[#051f36]" /> Includes taxes and fees
                </div>
              </div>

              {/* Editable Check-In & Check-Out Date Pickers */}
              <div className="grid grid-cols-2 gap-2 mb-4">
                <div className="p-2 border border-slate-200 rounded-lg bg-slate-50">
                  <label className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block mb-1">Check-In</label>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <Calendar className="w-3.5 h-3.5 text-[#051f36] shrink-0" />
                    <input
                      type="date"
                      value={checkInDate}
                      onChange={(e) => handleCheckInChange(e.target.value)}
                      className="w-full bg-transparent border-0 font-bold text-xs text-slate-800 p-0 focus:outline-none cursor-pointer"
                    />
                  </div>
                </div>
                <div className="p-2 border border-slate-200 rounded-lg bg-slate-50">
                  <label className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block mb-1">Check-Out</label>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                    <Calendar className="w-3.5 h-3.5 text-[#051f36] shrink-0" />
                    <input
                      type="date"
                      value={checkOutDate}
                      min={checkInDate}
                      onChange={(e) => handleCheckOutChange(e.target.value)}
                      className="w-full bg-transparent border-0 font-bold text-xs text-slate-800 p-0 focus:outline-none cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 mb-6 bg-slate-50 flex flex-col gap-3">
                <div className="flex justify-between items-start pb-3 border-b border-slate-200">
                  <div className="text-sm font-bold text-slate-900 shrink-0">Room Option</div>
                  <div className="text-sm font-semibold text-[#051f36] text-right truncate max-w-[170px]">
                    {roomOptionLabel}
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <div className="text-sm font-bold text-slate-900">Guests</div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsGuestCountManuallySet(true);
                        const next = Math.max(1, guestCount - 1);
                        setGuestCount(next);
                        setTravelers(next);
                      }}
                      className="w-6 h-6 rounded bg-slate-200 text-slate-700 font-bold hover:bg-slate-300 text-xs flex items-center justify-center transition active:scale-95"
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
                      className="w-12 h-6 text-center text-xs font-bold text-[#051f36] bg-white border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-[#051f36]"
                    />
                    <span className="text-xs font-bold text-slate-600">Guest{guestCount !== 1 ? "s" : ""}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsGuestCountManuallySet(true);
                        const next = guestCount + 1;
                        setGuestCount(next);
                        setTravelers(next);
                      }}
                      className="w-6 h-6 rounded bg-slate-200 text-slate-700 font-bold hover:bg-slate-300 text-xs flex items-center justify-center transition active:scale-95"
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
                      addToCart(itemWithMultiRooms);
                      router.push("/cart");
                    }
                  }}
                  className={cn(
                    "w-full h-12 rounded-lg flex items-center justify-center gap-2 font-bold transition-all shadow-md active:scale-[0.98]",
                    allRoomsSoldOut
                      ? "bg-slate-200 text-slate-400 border border-slate-200 cursor-not-allowed shadow-none"
                      : inCart
                      ? "bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100"
                      : "bg-[#051f36] text-white hover:bg-[#0a2f4c] shadow-[#051f36]/20"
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
                <div className="text-center text-xs font-medium text-slate-500">
                  You won't be charged yet
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between text-sm text-slate-600">
                  <span>Base rate</span>
                  <span className="font-semibold">{formatCurrency(
                    totalCalculatedPrice,
                    selectedVariant?.pricing?.currency ?? listing.from_price?.currency ?? normalizedListing.baseCurrency
                  )}</span>
                </div>
                <div className="flex items-center justify-between text-sm text-slate-600">
                  <span>Taxes</span>
                  <span className="font-semibold">$0.00</span>
                </div>
                <div className="flex items-center justify-between text-base font-bold text-slate-900 pt-3 border-t border-slate-200">
                  <span>Total</span>
                  <span>{formatCurrency(
                    totalCalculatedPrice,
                    selectedVariant?.pricing?.currency ?? listing.from_price?.currency ?? normalizedListing.baseCurrency
                  )}</span>
                </div>
              </div>

              {/* Easy Booking Trust Badge */}
              <div className="mt-4 p-3 bg-slate-50 rounded-lg border border-slate-100 flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Secure Reservation</h4>
                  <p className="text-[10px] text-slate-500 leading-normal">Your payment details are protected. Free cancellations are standard on most room bookings.</p>
                </div>
              </div>

            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
