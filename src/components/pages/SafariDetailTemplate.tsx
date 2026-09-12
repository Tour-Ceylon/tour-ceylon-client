"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import MiniMap from "@/components/maps/mini-map";
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Heart,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import type {
  GuestReviewResponse,
  ListingAddOnResponse,
  ListingResponse,
  ReviewMetricResponse,
} from "@/lib/api/types";
import {
  formatCurrency,
  listingToTripItem,
} from "@/lib/mappers/listings";
import { cn } from "@/components/ui/utils";

interface SafariDetailTemplateProps {
  listing: ListingResponse;
  normalizedListing: any;
  reviews: GuestReviewResponse[];
  metrics: ReviewMetricResponse[];
  addOns: ListingAddOnResponse[];
  selectedVariantId: string | null;
  setSelectedVariantId: (id: string | null) => void;
  selectedMediaId: string | null;
  setSelectedMediaId: (id: string | null) => void;
}

export interface SafariOption {
  id: string;
  name: string;
  type: "private_jeep" | "shared_seat" | "full_day";
  price: number;
  currency: string;
  capacityMax: number;
  timeSlot: string;
  durationLabel: string;
  description: string;
  includesParkFees: boolean;
  slotType: "Morning" | "Afternoon" | "Full Day";
}

export function SafariDetailTemplate({
  listing,
  normalizedListing,
  reviews,
  metrics,
  selectedVariantId,
  setSelectedVariantId,
  selectedMediaId,
  setSelectedMediaId,
}: SafariDetailTemplateProps) {
  const router = useRouter();
  const { addToCart, removeFromCart, cart, addToShortlist, removeFromShortlist, shortlist, setTravelers } = useTrip();

  const [safariDate, setSafariDate] = useState<string>(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().slice(0, 10);
  });

  const [selectedTimeSlot, setSelectedTimeSlot] = useState<"Morning" | "Afternoon" | "Full Day">("Morning");
  const [passengerCount, setPassengerCount] = useState<number>(2);

  // Derive Safari Options strictly from live listing.variants
  const safariOptions = useMemo<SafariOption[]>(() => {
    const rawVariants = Array.isArray(listing.variants) ? listing.variants : [];

    if (rawVariants.length > 0) {
      return rawVariants.map((v: any, idx: number) => {
        const nameLower = (v.name || "").toLowerCase();

        let slotType: "Morning" | "Afternoon" | "Full Day" = "Morning";
        let timeSlot = "Morning (06:00 AM)";
        let durationLabel = "4 Hours (06:00 AM – 10:00 AM)";

        if (nameLower.includes("afternoon") || nameLower.includes("evening") || nameLower.includes("02:30")) {
          slotType = "Afternoon";
          timeSlot = "Afternoon (02:30 PM)";
          durationLabel = "4 Hours (02:30 PM – 06:30 PM)";
        } else if (nameLower.includes("full day") || nameLower.includes("fullday") || nameLower.includes("12 hr")) {
          slotType = "Full Day";
          timeSlot = "Full Day (06:00 AM)";
          durationLabel = "12 Hours (06:00 AM – 06:00 PM)";
        } else if (nameLower.includes("morning") || nameLower.includes("06:00")) {
          slotType = "Morning";
          timeSlot = "Morning (06:00 AM)";
          durationLabel = "4 Hours (06:00 AM – 10:00 AM)";
        } else {
          if (idx % 3 === 1) {
            slotType = "Afternoon";
            timeSlot = "Afternoon (02:30 PM)";
            durationLabel = "4 Hours (02:30 PM – 06:30 PM)";
          } else if (idx % 3 === 2) {
            slotType = "Full Day";
            timeSlot = "Full Day (06:00 AM)";
            durationLabel = "12 Hours (06:00 AM – 06:00 PM)";
          }
        }

        const bookingUnit = (v.booking_unit || "").toLowerCase();
        const pkgType: "private_jeep" | "shared_seat" | "full_day" =
          slotType === "Full Day"
            ? "full_day"
            : bookingUnit === "per_person" || bookingUnit === "per_seat"
            ? "shared_seat"
            : "private_jeep";

        return {
          id: v.id,
          name: v.name || `Jeep Package ${idx + 1}`,
          type: pkgType,
          price: v.pricing?.amount ?? listing.from_price?.amount ?? normalizedListing.price ?? 0,
          currency: v.pricing?.currency ?? listing.base_currency ?? "USD",
          capacityMax: v.capacity_max || 6,
          timeSlot,
          durationLabel,
          description: `Game drive with licensed naturalist guide (${bookingUnit === "per_person" ? "Per Seat" : "Private Jeep"}).`,
          includesParkFees: true,
          slotType,
        };
      });
    }

    const basePrice = listing.from_price?.amount || normalizedListing.price || 0;
    const currency = listing.from_price?.currency || listing.base_currency || "USD";

    return [
      {
        id: listing.id,
        name: listing.title || "Safari Game Drive",
        type: "private_jeep",
        price: basePrice,
        currency,
        capacityMax: listing.safari_detail?.group_size_max || 6,
        timeSlot: "Morning (06:00 AM)",
        durationLabel: "4 Hours (06:00 AM – 10:00 AM)",
        description: listing.description || "Safari game drive with licensed park operator.",
        includesParkFees: true,
        slotType: "Morning",
      },
    ];
  }, [listing, normalizedListing]);

  // Derive options filtered by the currently selected session slot (Morning, Afternoon, Full Day)
  const filteredOptions = useMemo(() => {
    const matching = safariOptions.filter((opt) => opt.slotType === selectedTimeSlot);
    return matching.length > 0 ? matching : safariOptions;
  }, [safariOptions, selectedTimeSlot]);

  // Keep selected option aligned with filtered options for selected time slot
  const selectedOption = useMemo(() => {
    if (selectedVariantId && filteredOptions.some((opt) => opt.id === selectedVariantId)) {
      return filteredOptions.find((opt) => opt.id === selectedVariantId)!;
    }
    return filteredOptions[0] || safariOptions[0];
  }, [filteredOptions, safariOptions, selectedVariantId]);

  const tripItem = useMemo(
    () => listingToTripItem(listing),
    [listing]
  );

  const inCart = tripItem ? cart.some((item) => item.id === tripItem.id) : false;
  const isSaved = tripItem ? shortlist.some((item) => item.id === tripItem.id) : false;

  const activeMedia = useMemo(() => {
    if (!normalizedListing || normalizedListing.mediaGallery.length === 0) return null;
    return (
      normalizedListing.mediaGallery.find((item: any) => item.id === selectedMediaId) ??
      normalizedListing.mediaGallery[0]
    );
  }, [normalizedListing, selectedMediaId]);

  // Wildlife Species Highlights (real data from API)
  const wildlifeHighlights = useMemo<string[]>(() => {
    return (listing as any).safari_detail?.wildlife_highlights || [];
  }, [listing]);

  const nationalParkName = (listing as any).safari_detail?.national_park || listing.destination?.name || "National Park";

  // Real review stats calculation
  const reviewScore = useMemo(() => {
    if (metrics && metrics.length > 0) {
      const avg = metrics.reduce((acc, m) => acc + (m.score || 0), 0) / metrics.length;
      return avg.toFixed(1);
    }
    if (reviews && reviews.length > 0) {
      const avg = reviews.reduce((acc, r) => acc + ((r as any).rating || (r as any).score || 5), 0) / reviews.length;
      return avg.toFixed(1);
    }
    return null;
  }, [metrics, reviews]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={() => router.back()}
            className="text-xs font-bold text-slate-600 hover:text-slate-900 transition flex items-center gap-1 bg-white border border-slate-200 px-3 py-1.5 rounded-lg shadow-sm"
          >
            ← Back to Search
          </button>
        </div>
        {/* Title Header Card */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 mb-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold rounded-md flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Licensed Park Operator
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mb-2">
                {listing.title}
              </h1>
              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600">
                {reviewScore ? (
                  <div className="flex items-center gap-1 text-slate-900 font-bold">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                    <span>{reviewScore}</span>
                    <span className="text-slate-400 font-normal">({reviews.length} review{reviews.length > 1 ? "s" : ""})</span>
                  </div>
                ) : (
                  <span className="px-2.5 py-0.5 bg-slate-100 text-slate-600 text-xs font-bold rounded-md">
                    New Listing
                  </span>
                )}
                <span>•</span>
                <div className="flex items-center gap-1 text-slate-700">
                  <MapPin className="w-4 h-4 text-amber-600" />
                  {nationalParkName}, Sri Lanka
                </div>
              </div>
            </div>

            {/* Price Header */}
            <div className="flex flex-col items-start lg:items-end gap-1 border-t lg:border-t-0 pt-4 lg:pt-0 border-slate-100">
              <div className="text-xs text-slate-500 font-bold uppercase tracking-wider">Rate for Selected Package</div>
              <div className="text-3xl font-extrabold text-[#051f36]">
                {formatCurrency(selectedOption.price, selectedOption.currency as any)}
              </div>
              <span className="text-[11px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                ✓ Includes Naturalist & Vehicle
              </span>
            </div>
          </div>

          {/* Photo Grid */}
          <div className="mt-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 h-[380px] rounded-xl overflow-hidden">
              <div className="md:col-span-2 h-full relative group cursor-pointer overflow-hidden">
                <ImageWithFallback
                  src={activeMedia?.url || normalizedListing.image}
                  alt={activeMedia?.alt || listing.title}
                  className="w-full h-full object-cover transition duration-500 group-hover:scale-105"
                />
              </div>
              <div className="hidden md:grid grid-cols-2 col-span-2 gap-3 h-full">
                {normalizedListing.mediaGallery.slice(1, 5).map((media: any, idx: number) => (
                  <div
                    key={media.id || idx}
                    onClick={() => setSelectedMediaId(media.id)}
                    className="relative h-full overflow-hidden group cursor-pointer"
                  >
                    <ImageWithFallback
                      src={media.url}
                      alt={media.alt || "Safari view"}
                      className="w-full h-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Main Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Details, Wildlife, Time Slots & Options */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Wildlife Spotter Highlights Card (only if configured) */}
            {wildlifeHighlights.length > 0 && (
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
                <div className="flex items-center gap-2 mb-4">
                  <Compass className="w-5 h-5 text-amber-600" />
                  <h2 className="text-lg font-bold text-slate-900">Target Wildlife Species Highlights</h2>
                </div>
                <p className="text-xs text-slate-600 mb-4 leading-relaxed">
                  Experienced naturalist guides lead this game drive through key animal territories in {nationalParkName}.
                </p>
                <div className="flex flex-wrap gap-2">
                  {wildlifeHighlights.map((animal: string) => (
                    <span
                      key={animal}
                      className="px-3 py-1.5 bg-amber-50 text-amber-900 border border-amber-200 rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      {animal}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Session Time Slot Selection */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-[#051f36]" />
                  Select Game Drive Session Slot
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  {
                    key: "Morning",
                    title: "Morning Drive",
                    time: "06:00 AM – 10:00 AM",
                  },
                  {
                    key: "Afternoon",
                    title: "Afternoon Drive",
                    time: "02:30 PM – 06:30 PM",
                  },
                  {
                    key: "Full Day",
                    title: "Full Day Safari",
                    time: "06:00 AM – 06:00 PM",
                  },
                ].map((slot) => {
                  const matchingPkg = safariOptions.find((opt) => opt.slotType === slot.key) || safariOptions[0];
                  const isSelected = selectedTimeSlot === slot.key;
                  return (
                    <button
                      key={slot.key}
                      onClick={() => {
                        setSelectedTimeSlot(slot.key as any);
                        if (matchingPkg) {
                          setSelectedVariantId(matchingPkg.id);
                        }
                      }}
                      className={cn(
                        "p-4 rounded-xl border-2 text-left transition-all cursor-pointer relative",
                        isSelected
                          ? "border-[#051f36] bg-slate-50 shadow-md ring-2 ring-[#051f36]/10"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      )}
                    >
                      <h3 className="font-bold text-slate-900 text-sm">{slot.title}</h3>
                      <p className="text-xs text-slate-600 font-medium mt-1">{slot.time}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Safari Jeep Options List filtered by Session Slot */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Available Safari Jeep Packages</h2>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Showing available vehicles for {selectedTimeSlot} Session slot
                  </p>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 bg-slate-100 text-[#051f36] rounded-md border border-slate-200">
                  {filteredOptions.length} Option{filteredOptions.length === 1 ? "" : "s"} Available
                </span>
              </div>
              <div className="space-y-4">
                {filteredOptions.map((opt) => {
                  const isSelected = opt.id === selectedOption.id;
                  return (
                    <div
                      key={opt.id}
                      onClick={() => {
                        setSelectedVariantId(opt.id);
                      }}
                      className={cn(
                        "p-5 rounded-xl border-2 transition-all cursor-pointer",
                        isSelected
                          ? "border-[#051f36] bg-slate-50 shadow-md"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      )}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-extrabold text-slate-900 text-base">{opt.name}</h3>
                            {isSelected && (
                              <span className="bg-[#051f36] text-white text-[10px] font-bold px-2 py-0.5 rounded">
                                Selected Package
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed max-w-xl">{opt.description}</p>
                          <div className="flex items-center gap-4 text-xs text-slate-500 font-semibold mt-3">
                            <span className="flex items-center gap-1">
                              <Users className="w-3.5 h-3.5 text-slate-700" /> Max {opt.capacityMax} Passengers
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-slate-700" /> {opt.durationLabel}
                            </span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-2xl font-black text-[#051f36]">
                            {formatCurrency(opt.price, opt.currency as any)}
                          </div>
                          <span className="text-[10px] text-slate-500 font-bold block">
                            {opt.type === "shared_seat" ? "Per Seat Rate" : "Vehicle Rate"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Location Map Component */}
            {typeof listing.latitude === "number" && typeof listing.longitude === "number" && (
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-amber-600" />
                    Park Location & Meeting Point Map
                  </h2>
                </div>
                <div className="h-[320px] rounded-xl overflow-hidden border border-slate-200">
                  <MiniMap latitude={listing.latitude} longitude={listing.longitude} />
                </div>
              </div>
            )}

            {/* Description */}
            {normalizedListing.description && (
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-4">
                <h2 className="text-lg font-bold text-slate-900">About this Game Drive</h2>
                <p className="text-sm text-slate-700 leading-relaxed">{normalizedListing.description}</p>
              </div>
            )}
          </div>

          {/* Right Column: Sticky Booking Sidebar */}
          <div className="space-y-6">
            <div className="sticky top-24 bg-white rounded-2xl p-6 shadow-xl border border-slate-200">
              <div className="pb-4 border-b border-slate-200 mb-5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">
                  Selected Safari Package
                </span>
                <h3 className="text-base font-extrabold text-slate-900">{selectedOption.name}</h3>
                <div className="text-2xl font-black text-[#051f36] mt-2">
                  {formatCurrency(selectedOption.price, selectedOption.currency as any)}
                </div>
              </div>

              {/* Date & Traveler Controls */}
              <div className="space-y-4 mb-6">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" /> Safari Date
                  </label>
                  <input
                    type="date"
                    min={new Date().toISOString().slice(0, 10)}
                    value={safariDate}
                    onChange={(e) => setSafariDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 font-semibold text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#051f36]"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-slate-500" /> Passengers / Travelers
                  </label>
                  <div className="flex items-center justify-between p-2.5 rounded-lg border border-slate-300 bg-slate-50">
                    <span className="text-xs font-bold text-slate-800">Traveler Count</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const next = Math.max(1, passengerCount - 1);
                          setPassengerCount(next);
                          setTravelers(next);
                        }}
                        className="w-7 h-7 rounded bg-white border border-slate-300 text-slate-700 font-bold hover:bg-slate-100 flex items-center justify-center"
                      >
                        -
                      </button>
                      <span className="text-xs font-extrabold text-[#051f36] min-w-[30px] text-center">
                        {passengerCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = Math.min(selectedOption.capacityMax, passengerCount + 1);
                          setPassengerCount(next);
                          setTravelers(next);
                        }}
                        className="w-7 h-7 rounded bg-white border border-slate-300 text-slate-700 font-bold hover:bg-slate-100 flex items-center justify-center"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3">
                <button
                  onClick={() => {
                    if (!tripItem) return;
                    const itemWithSafariDetails = {
                      ...tripItem,
                      variantId: selectedOption.id,
                      variantName: `${selectedOption.name} (${selectedOption.timeSlot})`,
                      price: selectedOption.price,
                      baseCurrency: selectedOption.currency as any,
                      travelDate: safariDate,
                      travelCount: 1,
                      passengers: passengerCount,
                      unitPriceMinor: Math.round(selectedOption.price * 100),
                    };
                    if (inCart) {
                      removeFromCart(tripItem.id);
                    } else {
                      addToCart(itemWithSafariDetails);
                      router.push("/cart");
                    }
                  }}
                  className={cn(
                    "w-full h-12 rounded-xl flex items-center justify-center gap-2 font-bold text-xs uppercase tracking-wider transition-all shadow-md active:scale-95",
                    inCart
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                      : "bg-[#051f36] text-white hover:bg-[#0a2f4c]"
                  )}
                >
                  {inCart ? "✓ Added to Trip Cart" : "Book Safari Jeep"}
                </button>

                <button
                  onClick={() => {
                    if (isSaved) {
                      removeFromShortlist(tripItem.id);
                    } else {
                      addToShortlist(tripItem);
                    }
                  }}
                  className="w-full h-10 rounded-xl border border-slate-300 font-bold text-xs text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-2"
                >
                  <Heart className={cn("w-4 h-4", isSaved && "fill-rose-500 text-rose-500")} />
                  {isSaved ? "Saved to Shortlist" : "Save to Shortlist"}
                </button>
              </div>

              {/* Trust Badges */}
              <div className="mt-6 pt-4 border-t border-slate-200 space-y-2 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Free Cancellation up to 48 hours</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Verified 4x4 Jeep with Naturalist Guide</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
