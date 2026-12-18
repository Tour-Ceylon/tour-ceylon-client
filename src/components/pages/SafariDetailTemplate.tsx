"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTrip } from "@/context/TripContext";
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
  BookingUnit,
  GuestReviewResponse,
  ListingAddOnResponse,
  ListingResponse,
  ReviewMetricResponse,
} from "@/lib/api/types";
import {
  formatCurrency,
  listingToTripItem,
} from "@/lib/mappers/listings";
import { getListingAvailability } from "@/lib/api/services";
import { cn } from "@/components/ui/utils";
import { Button } from "@/components/ui/button";
import {
  DetailInPageNav,
  type InPageNavItem,
} from "@/components/detail/DetailInPageNav";
import {
  DetailTopBar,
  PAGE_HEADER,
  PAGE_HEADER_BADGE,
  PAGE_HEADER_BADGE_SOFT,
  PAGE_HEADER_BADGE_ROW,
  PAGE_HEADER_META,
  PAGE_HEADER_META_ICON,
  PAGE_HEADER_TITLE,
} from "@/components/detail/DetailHero";
import { PhotoGallery, type PhotoGalleryImage } from "@/components/detail/PhotoGallery";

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
  bookingUnit: BookingUnit;
  price: number;
  currency: string;
  capacityMax: number;
  timeSlot: string;
  durationLabel: string;
  description: string;
  includesParkFees: boolean;
  slotType: string;
  hasExplicitSlot?: boolean;
}

/** Safari's sections, in the order they appear on the page. Wildlife and the
 *  map render conditionally; the nav tolerates a missing target. */
const SAFARI_NAV_ITEMS: readonly InPageNavItem[] = [
  { id: "wildlife", label: "Wildlife" },
  { id: "sessions", label: "Sessions" },
  { id: "packages", label: "Packages" },
  { id: "location", label: "Location" },
  { id: "about",    label: "About" },
];

function SafariInPageNav() {
  return <DetailInPageNav items={SAFARI_NAV_ITEMS} />;
}

export function SafariDetailTemplate({
  listing,
  normalizedListing,
  reviews,
  metrics,
  selectedVariantId,
  setSelectedVariantId,
  /* `selectedMediaId` / `setSelectedMediaId` stay in the props contract the
     detail templates share, but this page no longer uses either: PhotoGallery
     owns which photo is showing. */
}: SafariDetailTemplateProps) {
  const router = useRouter();
  const { addToCart, removeFromCart, cart, addToShortlist, removeFromShortlist, shortlist, setTravelers } = useTrip();

  const [safariDate, setSafariDate] = useState<string>(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().slice(0, 10);
  });

  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>("");
  const [passengerCount, setPassengerCount] = useState<number>(2);

  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [isDateAvailable, setIsDateAvailable] = useState<boolean>(true);
  const [availableUnits, setAvailableUnits] = useState<number | null>(null);

  useEffect(() => {
    if (!listing.id || !safariDate) return;
    const curDate = new Date(safariDate);
    const nextDate = new Date(curDate);
    nextDate.setDate(nextDate.getDate() + 1);
    const nextDateStr = nextDate.toISOString().slice(0, 10);

    setCheckingAvailability(true);
    getListingAvailability(listing.id, safariDate, nextDateStr)
      .then((res) => {
        const night = res?.nights?.[0];
        if (night) {
          const avail = night.available_units > 0 && night.status !== "SOLD_OUT";
          setIsDateAvailable(avail);
          setAvailableUnits(night.available_units);
        } else {
          setIsDateAvailable(true);
          setAvailableUnits(null);
        }
      })
      .catch(() => {
        setIsDateAvailable(true);
        setAvailableUnits(null);
      })
      .finally(() => setCheckingAvailability(false));
  }, [listing.id, safariDate]);

  // Derive Safari Options strictly from live listing.variants
  const safariOptions = useMemo<SafariOption[]>(() => {
    const rawVariants = Array.isArray(listing.variants) ? listing.variants : [];

    if (rawVariants.length > 0) {
      return rawVariants.map((v: any, idx: number) => {
        const nameLower = (v.name || "").toLowerCase();

        let slotType: "Morning" | "Afternoon" | "Full Day" = "Morning";
        let timeSlot = "Morning (06:00 AM)";
        let durationLabel = "4 Hours (06:00 AM – 10:00 AM)";
        let nameHasExplicitSlot = false;

        if (nameLower.includes("afternoon") || nameLower.includes("evening") || nameLower.includes("02:30")) {
          slotType = "Afternoon";
          timeSlot = "Afternoon (02:30 PM)";
          durationLabel = "4 Hours (02:30 PM – 06:30 PM)";
          nameHasExplicitSlot = true;
        } else if (nameLower.includes("full day") || nameLower.includes("fullday") || nameLower.includes("12 hr")) {
          slotType = "Full Day";
          timeSlot = "Full Day (06:00 AM)";
          durationLabel = "12 Hours (06:00 AM – 06:00 PM)";
          nameHasExplicitSlot = true;
        } else if (nameLower.includes("morning") || nameLower.includes("06:00")) {
          slotType = "Morning";
          timeSlot = "Morning (06:00 AM)";
          durationLabel = "4 Hours (06:00 AM – 10:00 AM)";
          nameHasExplicitSlot = true;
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

        const rawUnit = (v.booking_unit || "").toLowerCase();
        const isPerPerson = rawUnit === "per_person" || rawUnit === "per_seat" || rawUnit === "shared_seat";
        const pkgType: "private_jeep" | "shared_seat" | "full_day" =
          isPerPerson
            ? "shared_seat"
            : slotType === "Full Day"
            ? "full_day"
            : "private_jeep";
        const resolvedBookingUnit: BookingUnit = isPerPerson ? "per_person" : "per_vehicle";

        const extraDetails = ((listing.safari_detail as any)?.extra_details ?? {}) as Record<string, any>;
        const savedJeepPackages: any[] = Array.isArray(extraDetails.jeepPackages)
          ? extraDetails.jeepPackages
          : Array.isArray(extraDetails.safariPackages)
          ? extraDetails.safariPackages
          : [];
        const matchedPkg =
          savedJeepPackages.find((p) => p?.name && (v.name || "").includes(p.name)) ||
          savedJeepPackages[idx];

        const resolvedTimeSlot = matchedPkg?.timeSlot || timeSlot;
        const resolvedSlotKey = matchedPkg?.slotId || resolvedTimeSlot || slotType;
        const hasExplicitSlot = Boolean(matchedPkg?.slotId || matchedPkg?.timeSlot || nameHasExplicitSlot);

        return {
          id: v.id,
          name: v.name || `Jeep Package ${idx + 1}`,
          type: pkgType,
          bookingUnit: resolvedBookingUnit,
          price: v.pricing?.amount ?? listing.from_price?.amount ?? normalizedListing.price ?? 0,
          currency: v.pricing?.currency ?? listing.base_currency ?? "USD",
          capacityMax: v.capacity_max || matchedPkg?.capacityMax || 6,
          timeSlot: resolvedTimeSlot,
          durationLabel: matchedPkg?.durationLabel || durationLabel,
          description:
            matchedPkg?.description ||
            `Game drive with licensed naturalist guide (${isPerPerson ? "Per Seat" : "Private Jeep"}).`,
          includesParkFees:
            typeof matchedPkg?.includesParkFees === "boolean" ? matchedPkg.includesParkFees : true,
          slotType: resolvedSlotKey,
          hasExplicitSlot,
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
        bookingUnit: "per_vehicle",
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

  // Dynamic vendor-created time slots (fallback to unique slots from safariOptions)
  const vendorTimeSlots = useMemo(() => {
    const extraDetails = ((listing.safari_detail as any)?.extra_details ?? {}) as Record<string, any>;
    const rawSlotSource = Array.isArray(extraDetails.timeSlots)
      ? extraDetails.timeSlots
      : Array.isArray(extraDetails.safariTimeSlots)
      ? extraDetails.safariTimeSlots
      : [];
    const rawSlots: any[] = rawSlotSource.filter((s: any) => s && s.enabled !== false);
    if (rawSlots.length > 0) {
      return rawSlots.map((s: any, idx: number) => ({
        key: s.id || s.label || `slot_${idx}`,
        title: `${s.category || "Safari"} Session`,
        time: s.durationLabel || s.label || `${s.startTime || ""} – ${s.endTime || ""}`,
        label: s.label || s.category || "Safari Session",
      }));
    }
    const seen = new Map<string, { key: string; title: string; time: string; label: string }>();
    safariOptions.forEach((opt) => {
      const k = opt.slotType || opt.timeSlot || "Morning";
      if (!seen.has(k)) {
        const titlePart = (opt.timeSlot || k).split(" (")[0];
        seen.set(k, {
          key: k,
          title: `${titlePart} Session`,
          time: opt.durationLabel || opt.timeSlot || k,
          label: opt.timeSlot || k,
        });
      }
    });
    return Array.from(seen.values());
  }, [listing.safari_detail, safariOptions]);

  const activeTimeSlotKey =
    selectedTimeSlot && vendorTimeSlots.some((s) => s.key === selectedTimeSlot)
      ? selectedTimeSlot
      : vendorTimeSlots[0]?.key || "";
  const activeTimeSlotObj = vendorTimeSlots.find((s) => s.key === activeTimeSlotKey) || vendorTimeSlots[0];

  // Filter options by selected slot when real slot assignments exist; otherwise keep all options selectable.
  const filteredOptions = useMemo(() => {
    const hasRealSlotAssignments = safariOptions.some((opt) => opt.hasExplicitSlot);
    if (!hasRealSlotAssignments || !activeTimeSlotKey) return safariOptions;
    const activeLabel = (activeTimeSlotObj?.label || "").toLowerCase();
    const activeKeyLower = activeTimeSlotKey.toLowerCase();
    const matched = safariOptions.filter((opt) => {
      const optSlot = (opt.slotType || "").toLowerCase();
      const optTime = (opt.timeSlot || "").toLowerCase();
      return (
        optSlot === activeKeyLower ||
        optTime === activeLabel ||
        (activeLabel && (optTime.includes(activeLabel) || activeLabel.includes(optTime))) ||
        (activeKeyLower && (optSlot.includes(activeKeyLower) || activeKeyLower.includes(optSlot)))
      );
    });
    return matched.length > 0 ? matched : safariOptions;
  }, [safariOptions, activeTimeSlotKey, activeTimeSlotObj]);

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

  /* The gallery, in the one shape PhotoGallery takes. `alt` is the stored alt
     text and is never rendered: the viewer shows it as a caption only when it
     reads like a sentence. */
  const galleryImages = useMemo<PhotoGalleryImage[]>(
    () =>
      ((normalizedListing?.mediaGallery ?? []) as any[])
        .filter((item) => Boolean(item?.url))
        .map((item) => ({ id: item.id, url: item.url, alt: item.alt })),
    [normalizedListing]
  );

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
    <div className="min-h-screen bg-background text-foreground pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        <DetailTopBar label="Back to search" onClick={() => router.back()} />

        {/* HEADER — the same badges, title and facts the hero overlaid on the
            photograph, now on the page background above the shared gallery. */}
        <div className={PAGE_HEADER}>
          <div className={PAGE_HEADER_BADGE_ROW}>
            <span className={PAGE_HEADER_BADGE}>
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Licensed Park Operator
            </span>
          </div>
          <h1 className={PAGE_HEADER_TITLE}>{listing.title}</h1>
          <div className={PAGE_HEADER_META}>
            {reviewScore ? (
              <span className="flex flex-wrap items-center gap-2 min-w-0">
                <Star className={cn(PAGE_HEADER_META_ICON, "fill-accent text-accent")} />
                <span className="font-bold text-foreground">{reviewScore}</span>
                <span>
                  ({reviews.length} review{reviews.length > 1 ? "s" : ""})
                </span>
              </span>
            ) : (
              <span className={PAGE_HEADER_BADGE_SOFT}>New Listing</span>
            )}
            <span className="flex items-start sm:items-center gap-2 min-w-0">
              <MapPin className={cn(PAGE_HEADER_META_ICON, "mt-0.5 sm:mt-0")} />
              <span className="min-w-0 break-words">{nationalParkName}, Sri Lanka</span>
            </span>
          </div>
        </div>

        {/* GALLERY — the shared one. It replaced the 21:9 banner and the strip
            below it, whose only effect was to swap the banner image. */}
        <div className="mb-6">
          <PhotoGallery images={galleryImages} title={listing.title} />
        </div>

        {/* Rate summary — unchanged content, now its own card instead of being
            wedged into the old title header. */}
        <div className="bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
          <div className="min-w-0">
            <div className="text-xs text-muted-foreground font-bold uppercase tracking-wider break-words">Rate for Selected Package</div>
            <div className="text-2xl sm:text-3xl font-extrabold text-primary min-w-0 break-words">
              {formatCurrency(selectedOption.price, selectedOption.currency as any)}
            </div>
          </div>
          <span className="text-[11px] text-[color:var(--forest-green)] font-bold bg-[var(--forest-green)]/10 px-2 py-0.5 rounded border border-[var(--forest-green)]/30 w-max max-w-full break-words">
            ✓ Includes Naturalist &amp; Vehicle
          </span>
        </div>

        {/* Section tabs — the same sticky sub-nav Package and Stays use, now
            that this page has five distinct sections to move between. */}
        {/* Main Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-6">
          {/* Left Column: Details, Wildlife, Time Slots & Options */}
          <div className="lg:col-span-2 min-w-0 space-y-6">
            <SafariInPageNav />
            
            {/* Wildlife Spotter Highlights Card (only if configured) */}
            {wildlifeHighlights.length > 0 && (
              <div id="wildlife" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border">
                <div className="flex items-start sm:items-center gap-2 mb-4 min-w-0">
                  <Compass className="w-5 h-5 shrink-0 mt-1 sm:mt-0 text-accent" />
                  <h2 className="text-2xl font-bold text-foreground min-w-0 break-words">Target Wildlife Species Highlights</h2>
                </div>
                <p className="text-xs text-muted-foreground mb-4 leading-relaxed">
                  Experienced naturalist guides lead this game drive through key animal territories in {nationalParkName}.
                </p>
                <div className="flex flex-wrap gap-2">
                  {wildlifeHighlights.map((animal: string) => (
                    <span
                      key={animal}
                      className="px-3 py-1.5 max-w-full bg-accent/10 text-accent-foreground border border-accent/30 rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm break-words"
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0 text-accent" />
                      {animal}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Session Time Slot Selection */}
            <div id="sessions" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold text-foreground flex items-start sm:items-center gap-2 min-w-0 break-words">
                  <Clock className="w-5 h-5 shrink-0 mt-1 sm:mt-0 text-primary" />
                  Select Game Drive Session Slot
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {vendorTimeSlots.map((slot) => {
                  const matchingPkg =
                    safariOptions.find((opt) => opt.slotType === slot.key || opt.timeSlot === slot.label) ||
                    safariOptions[0];
                  const isSelected = activeTimeSlotKey === slot.key;
                  return (
                    <button
                      key={slot.key}
                      onClick={() => {
                        setSelectedTimeSlot(slot.key);
                        if (matchingPkg) {
                          setSelectedVariantId(matchingPkg.id);
                        }
                      }}
                      className={cn(
                        "p-4 rounded-xl border-2 text-left transition-all cursor-pointer relative",
                        isSelected
                          ? "border-primary bg-muted/40 shadow-md ring-2 ring-primary/10"
                          : "border-border hover:border-border bg-card"
                      )}
                    >
                      <h3 className="font-bold text-foreground text-sm break-words">{slot.title}</h3>
                      <p className="text-xs text-muted-foreground font-medium mt-1 break-words">{slot.time}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Safari Jeep Options List filtered by Session Slot */}
            <div id="packages" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-4 min-w-0">
                <div className="min-w-0">
                  <h2 className="text-2xl font-bold text-foreground break-words">Available Safari Jeep Packages</h2>
                  <p className="text-xs text-muted-foreground font-medium mt-0.5 break-words">
                    Showing available vehicles for {activeTimeSlotObj?.title || "selected"} slot
                  </p>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 bg-muted text-primary rounded-md border border-border shrink-0 whitespace-nowrap">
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
                          ? "border-primary bg-muted/40 shadow-md"
                          : "border-border hover:border-border bg-card"
                      )}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1 min-w-0">
                            <h3 className="font-extrabold text-foreground text-base min-w-0 break-words">{opt.name}</h3>
                            {isSelected && (
                              <span className="bg-primary text-primary-foreground text-[10px] font-bold px-2 py-0.5 rounded">
                                Selected Package
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed max-w-full sm:max-w-xl break-words">{opt.description}</p>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground font-semibold mt-3 min-w-0">
                            <span className="flex items-center gap-1 min-w-0 break-words">
                              <Users className="w-3.5 h-3.5 shrink-0 text-foreground/80" /> Max {opt.capacityMax} Passengers
                            </span>
                            <span className="hidden sm:inline">•</span>
                            <span className="flex items-center gap-1 min-w-0 break-words">
                              <Clock className="w-3.5 h-3.5 shrink-0 text-foreground/80" /> {activeTimeSlotObj?.time || opt.durationLabel}
                            </span>
                          </div>
                        </div>
                        <div className="text-left sm:text-right sm:shrink-0 min-w-0">
                          <div className="text-2xl font-black text-primary break-words">
                            {formatCurrency(opt.price, opt.currency as any)}
                          </div>
                          <span className="text-[10px] text-muted-foreground font-bold block">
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
              <div id="location" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-2xl font-bold text-foreground flex items-start sm:items-center gap-2 min-w-0 break-words">
                    <MapPin className="w-5 h-5 shrink-0 mt-1 sm:mt-0 text-accent" />
                    Park Location & Meeting Point Map
                  </h2>
                </div>
                <div className="h-[320px] rounded-[var(--radius-card)] overflow-hidden border border-border">
                  <MiniMap latitude={listing.latitude} longitude={listing.longitude} />
                </div>
              </div>
            )}

            {/* Description */}
            {normalizedListing.description && (
              <div id="about" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border space-y-4">
                <h2 className="text-2xl font-bold text-foreground">About this Game Drive</h2>
                <p className="text-sm text-foreground/80 leading-relaxed break-words">{normalizedListing.description}</p>
              </div>
            )}
          </div>

          {/* Right Column: Sticky Booking Sidebar */}
          <div className="min-w-0 space-y-6">
            <div className="lg:sticky lg:top-[calc(var(--navbar-pinned-top)_+_1.5rem)] min-w-0 bg-card rounded-[var(--radius-card)] border border-border p-6 shadow-xl shadow-primary/10">
              <div className="pb-4 border-b border-border mb-5">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                  Selected Safari Package
                </span>
                <h3 className="text-base font-extrabold text-foreground break-words">{selectedOption.name}</h3>
                <div className="text-2xl font-black text-primary mt-2 break-words">
                  {formatCurrency(selectedOption.price, selectedOption.currency as any)}
                </div>
              </div>

              {/* Date & Traveler Controls */}
              <div className="space-y-4 mb-6">
                <div>
                  <label className="text-xs font-bold text-foreground/80 mb-1 flex flex-wrap items-center gap-1.5 min-w-0 break-words">
                    <Calendar className="w-3.5 h-3.5 shrink-0 text-muted-foreground" /> Safari Date
                  </label>
                  <input
                    type="date"
                    min={new Date().toISOString().slice(0, 10)}
                    value={safariDate}
                    onChange={(e) => setSafariDate(e.target.value)}
                    className="w-full min-w-0 max-w-full h-11 lg:h-10 px-3 rounded-[var(--radius-control)] border border-border font-semibold text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  {checkingAvailability ? (
                    <p className="text-[11px] text-muted-foreground mt-1.5 flex items-center gap-1">
                      <Clock className="w-3 h-3 animate-spin" /> Checking date availability...
                    </p>
                  ) : !isDateAvailable ? (
                    <p className="text-[11px] text-destructive font-bold mt-1.5 flex items-center gap-1">
                      ✕ Fully booked / blocked on selected date
                    </p>
                  ) : (
                    <p className="text-[11px] text-[color:var(--forest-green)] font-semibold mt-1.5 flex items-center gap-1">
                      <Check className="w-3 h-3" /> Available
                      {typeof availableUnits === "number" && availableUnits > 0 ? ` (${availableUnits} slots left)` : ""}
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-xs font-bold text-foreground/80 mb-1 flex flex-wrap items-center gap-1.5 min-w-0 break-words">
                    <Users className="w-3.5 h-3.5 shrink-0 text-muted-foreground" /> Passengers / Travelers
                  </label>
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-border bg-muted/40 min-w-0">
                    <span className="text-xs font-bold text-foreground min-w-0 break-words">Traveler Count</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const next = Math.max(1, passengerCount - 1);
                          setPassengerCount(next);
                          setTravelers(next);
                        }}
                        className="w-7 h-7 shrink-0 rounded bg-card border border-border text-foreground/80 font-bold hover:bg-muted flex items-center justify-center"
                      >
                        -
                      </button>
                      <span className="text-xs font-extrabold text-primary min-w-[30px] text-center">
                        {passengerCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = Math.min(selectedOption.capacityMax, passengerCount + 1);
                          setPassengerCount(next);
                          setTravelers(next);
                        }}
                        className="w-7 h-7 shrink-0 rounded bg-card border border-border text-foreground/80 font-bold hover:bg-muted flex items-center justify-center"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3">
                <Button
                  disabled={!isDateAvailable || checkingAvailability}
                  onClick={() => {
                    if (!tripItem || !isDateAvailable) return;
                    const isSharedSeat =
                      selectedOption.type === "shared_seat" ||
                      selectedOption.bookingUnit === "per_person";
                    const slotLabel = activeTimeSlotObj?.label || selectedOption.timeSlot;
                    const itemWithSafariDetails = {
                      ...tripItem,
                      variantId: selectedOption.id,
                      variantName: `${selectedOption.name} (${slotLabel})`,
                      bookingUnit: selectedOption.bookingUnit,
                      selectedTimeSlot: slotLabel,
                      price: selectedOption.price,
                      baseCurrency: selectedOption.currency as any,
                      travelDate: safariDate,
                      travelCount: isSharedSeat ? passengerCount : 1,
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
                  withFill={isDateAvailable && !inCart}
                  className={cn(
                    "w-full min-h-14 h-auto py-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-[11px] sm:text-xs tracking-[0.12em] sm:tracking-[0.2em] shadow-xl shadow-primary/20",
                    !isDateAvailable
                      ? "bg-muted text-muted-foreground cursor-not-allowed border border-border"
                      : inCart &&
                        "bg-[var(--forest-green)]/10 text-[color:var(--forest-green)] border border-[var(--forest-green)]/30 hover:bg-[var(--forest-green)]/15"
                  )}
                >
                  {inCart ? "✓ Added to Trip Cart" : !isDateAvailable ? "Sold Out On This Date" : "Book Safari Jeep"}
                </Button>

                <Button
                  variant="secondary"
                  onClick={() => {
                    if (isSaved) {
                      removeFromShortlist(tripItem.id);
                    } else {
                      addToShortlist(tripItem);
                    }
                  }}
                  withFill={!isSaved}
                  className="w-full min-h-11 lg:min-h-10 h-auto py-2"
                >
                  <Heart className={cn("w-4 h-4", isSaved && "fill-destructive text-destructive")} />
                  {isSaved ? "Saved to Shortlist" : "Save to Shortlist"}
                </Button>
              </div>

              {/* Trust Badges & Safari Practical Info */}
              {(() => {
                const extra = ((listing.safari_detail as any)?.extra_details ?? {}) as Record<string, any>;
                const presetLabels: Record<string, string> = {
                  flexible_24h: "Free Cancellation up to 24 hours",
                  moderate_48h: "Free Cancellation up to 48 hours",
                  standard_7d: "Free Cancellation up to 7 days",
                  non_refundable: "Non-refundable booking",
                };
                const cancelText =
                  listing.safari_detail?.cancellation_policy?.trim() ||
                  presetLabels[String(extra.cancellationPreset || "")] ||
                  "Free Cancellation up to 24 hours";
                const rawCutoff = extra.bookingCutoffHours ?? extra.bookingCutoffTime;
                const cutoffHours = Number(typeof rawCutoff === "string" ? parseFloat(rawCutoff) : rawCutoff);
                const pickupAreas: string[] = Array.isArray(extra.pickupAreas)
                  ? extra.pickupAreas
                  : Array.isArray(extra.pickupTowns)
                  ? extra.pickupTowns
                  : [];

                return (
                  <div className="mt-6 pt-4 border-t border-border space-y-2 text-xs text-muted-foreground min-w-0">
                    <div className="flex items-start gap-2 min-w-0">
                      <ShieldCheck className="w-4 h-4 text-[color:var(--forest-green)] shrink-0" />
                      <span className="min-w-0 break-words">{cancelText}</span>
                    </div>
                    <div className="flex items-start gap-2 min-w-0">
                      <Check className="w-4 h-4 text-primary shrink-0" />
                      <span className="min-w-0 break-words">Verified 4x4 Jeep with Naturalist Guide</span>
                    </div>
                    {extra.parkGate && (
                      <div className="flex items-start gap-2 min-w-0">
                        <Check className="w-4 h-4 text-primary shrink-0" />
                        <span className="min-w-0 break-words">Park Gate: {extra.parkGate}</span>
                      </div>
                    )}
                    {Number.isFinite(cutoffHours) && cutoffHours > 0 && (
                      <div className="flex items-start gap-2 min-w-0">
                        <Check className="w-4 h-4 text-primary shrink-0" />
                        <span className="min-w-0 break-words">Book at least {cutoffHours}h before departure</span>
                      </div>
                    )}
                    {pickupAreas.length > 0 && (
                      <div className="flex items-start gap-2 min-w-0">
                        <Check className="w-4 h-4 text-primary shrink-0" />
                        <span className="min-w-0 break-words">Pickup areas: {pickupAreas.join(", ")}</span>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
