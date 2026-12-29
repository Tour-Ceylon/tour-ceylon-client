"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import MiniMap from "@/components/maps/mini-map";
import { ListingReviewsSection } from "@/components/reviews/ListingReviewsSection";
import {
  AlertCircle,
  Backpack,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  Clock,
  CloudSun,
  Compass,
  Globe,
  Heart,
  Info,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Ticket,
  Users,
  X,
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
  ListingAddOnsSection,
  groupListingAddOns,
  sumSelectedAddOns,
  type SelectedAddOn,
} from "@/components/ListingAddOnsSection";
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
  variantId?: string;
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

/** Current Sri Lanka (UTC+5:30, no DST) calendar date and minutes since midnight. */
function getSriLankaNow(): { dateStr: string; minutesSinceMidnight: number } {
  const slMs = Date.now() + 330 * 60 * 1000;
  const slDate = new Date(slMs);
  const year = slDate.getUTCFullYear();
  const month = String(slDate.getUTCMonth() + 1).padStart(2, "0");
  const day = String(slDate.getUTCDate()).padStart(2, "0");
  return {
    dateStr: `${year}-${month}-${day}`,
    minutesSinceMidnight: slDate.getUTCHours() * 60 + slDate.getUTCMinutes(),
  };
}

/** Parse a slot start time ("06:00", "14:30", "Morning (06:00 AM)", "Afternoon (02:30 PM)") into minutes since midnight. */
function parseSlotStartMinutes(
  startTime?: string | null,
  fallbackText?: string | null
): number | null {
  const candidates = [startTime, fallbackText].filter(
    (v): v is string => typeof v === "string" && v.trim().length > 0
  );
  for (const raw of candidates) {
    const ampmMatch = raw.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (ampmMatch) {
      let hh = Number(ampmMatch[1]);
      const mm = Number(ampmMatch[2]);
      const meridiem = ampmMatch[3].toUpperCase();
      if (hh >= 1 && hh <= 12 && mm >= 0 && mm <= 59) {
        if (meridiem === "AM") {
          hh = hh === 12 ? 0 : hh;
        } else {
          hh = hh === 12 ? 12 : hh + 12;
        }
        return hh * 60 + mm;
      }
    }
    const h24Match = raw.match(/\b(\d{1,2}):(\d{2})\b/);
    if (h24Match) {
      const hh = Number(h24Match[1]);
      const mm = Number(h24Match[2]);
      if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
        return hh * 60 + mm;
      }
    }
  }
  const combined = candidates.join(" ").toLowerCase();
  if (combined.includes("morning") || combined.includes("full day") || combined.includes("fullday")) {
    return 6 * 60;
  }
  if (combined.includes("afternoon") || combined.includes("evening")) {
    return 14 * 60 + 30;
  }
  return null;
}

function formatDurationMinutes(minutes?: number | null): string | null {
  const mins = Number(minutes);
  if (!Number.isFinite(mins) || mins <= 0) return null;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs > 0 && rem > 0) return `${hrs} hr ${rem} min`;
  if (hrs > 0) return `${hrs} ${hrs === 1 ? "Hour" : "Hours"}`;
  return `${rem} mins`;
}

function formatWeatherPolicy(policy?: string | null): string | null {
  if (!policy || typeof policy !== "string") return null;
  const trimmed = policy.trim();
  if (!trimmed) return null;
  const map: Record<string, string> = {
    full_refund_or_reschedule: "Full refund or free reschedule in bad weather",
    reschedule_only: "Free reschedule in bad weather",
    rain_or_shine: "Operates rain or shine",
    partial_refund: "Partial refund or reschedule in bad weather",
    no_refund: "No refund for weather changes",
  };
  if (map[trimmed.toLowerCase()]) return map[trimmed.toLowerCase()];
  if (/^[a-z0-9_]+$/.test(trimmed)) {
    const words = trimmed.replace(/_/g, " ");
    return words.charAt(0).toUpperCase() + words.slice(1);
  }
  return trimmed;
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

function SafariInPageNav({ hasAddOns }: { hasAddOns: boolean }) {
  const items = hasAddOns
    ? [
        ...SAFARI_NAV_ITEMS.slice(0, 3),
        { id: "addons", label: "Add-ons" },
        ...SAFARI_NAV_ITEMS.slice(3),
      ]
    : SAFARI_NAV_ITEMS;
  return <DetailInPageNav items={items} />;
}

export function SafariDetailTemplate({
  listing,
  normalizedListing,
  reviews,
  metrics,
  addOns,
  selectedVariantId,
  setSelectedVariantId,
  /* `selectedMediaId` / `setSelectedMediaId` stay in the props contract the
     detail templates share, but this page no longer uses either: PhotoGallery
     owns which photo is showing. */
}: SafariDetailTemplateProps) {
  const router = useRouter();
  const { addToCart, cart, addToShortlist, removeFromShortlist, shortlist, setTravelers } = useTrip();

  const safariDetail = listing.safari_detail;
  const extraDetails = useMemo(
    () => ((safariDetail as any)?.extra_details ?? {}) as Record<string, any>,
    [safariDetail]
  );
  const isGuideIncluded = safariDetail?.guide_included !== false;

  const bookingCutoffHours = useMemo(() => {
    const rawCutoff = extraDetails.bookingCutoffHours ?? extraDetails.bookingCutoffTime;
    const parsed = Number(
      typeof rawCutoff === "string"
        ? rawCutoff.match(/\d+(\.\d+)?/)?.[0] ?? NaN
        : rawCutoff
    );
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [extraDetails]);

  const rawPaymentPolicy = String(extraDetails.paymentPolicy || "").trim();
  const allowPayAtProperty = !["full_online_payment", "online_only", "online_payment"].includes(
    rawPaymentPolicy.toLowerCase()
  );

  const [safariDate, setSafariDate] = useState<string>(() => {
    const slNow = getSriLankaNow();
    const [y, m, d] = slNow.dateStr.split("-").map(Number);
    const tomorrow = new Date(Date.UTC(y, m - 1, d + 1));
    return tomorrow.toISOString().slice(0, 10);
  });

  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>("");
  const [passengerCount, setPassengerCount] = useState<number>(2);
  const [jeepCount, setJeepCount] = useState<number>(1);
  const [selectedAddOns, setSelectedAddOns] = useState<SelectedAddOn[]>([]);
  const { generalAddOns } = useMemo(() => groupListingAddOns(addOns ?? []), [addOns]);
  const addOnsTotal = useMemo(() => sumSelectedAddOns(selectedAddOns), [selectedAddOns]);

  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [isDateAvailable, setIsDateAvailable] = useState<boolean>(true);
  const [availableUnits, setAvailableUnits] = useState<number | null>(null);
  const [availabilityWarning, setAvailabilityWarning] = useState<string | null>(null);

  // Derive Safari Options strictly from live listing.variants
  const safariOptions = useMemo<SafariOption[]>(() => {
    const rawVariants = Array.isArray(listing.variants) ? listing.variants : [];
    const defaultParkFees =
      typeof extraDetails.inclusions?.parkFees === "boolean"
        ? extraDetails.inclusions.parkFees
        : true;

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
          variantId: v.id,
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
            (isGuideIncluded
              ? `Game drive with licensed naturalist guide (${isPerPerson ? "Per Seat" : "Private Jeep"}).`
              : `Game drive with licensed safari driver & 4x4 vehicle (${isPerPerson ? "Per Seat" : "Private Jeep"}).`),
          includesParkFees:
            typeof matchedPkg?.includesParkFees === "boolean"
              ? matchedPkg.includesParkFees
              : defaultParkFees,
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
        variantId: undefined,
        name: listing.title || "Safari Game Drive",
        type: "private_jeep",
        bookingUnit: "per_vehicle",
        price: basePrice,
        currency,
        capacityMax: listing.safari_detail?.group_size_max || 6,
        timeSlot: "Morning (06:00 AM)",
        durationLabel: "4 Hours (06:00 AM – 10:00 AM)",
        description: listing.description || "Safari game drive with licensed park operator.",
        includesParkFees: defaultParkFees,
        slotType: "Morning",
      },
    ];
  }, [listing, normalizedListing, extraDetails, isGuideIncluded]);

  // Dynamic vendor-created time slots (fallback to unique slots from safariOptions)
  const vendorTimeSlots = useMemo(() => {
    const rawSlotSource = Array.isArray(extraDetails.timeSlots)
      ? extraDetails.timeSlots
      : Array.isArray(extraDetails.safariTimeSlots)
      ? extraDetails.safariTimeSlots
      : [];
    const rawSlots: any[] = rawSlotSource.filter((s: any) => s && s.enabled !== false);
    if (rawSlots.length > 0) {
      return rawSlots.map((s: any, idx: number) => {
        const timeText = s.durationLabel || s.label || `${s.startTime || ""} – ${s.endTime || ""}`;
        const label = s.label || s.category || "Safari Session";
        return {
          key: s.id || s.label || `slot_${idx}`,
          title: `${s.category || "Safari"} Session`,
          time: timeText,
          label,
          startTime: s.startTime as string | undefined,
          startMinutes: parseSlotStartMinutes(s.startTime, `${label} ${timeText}`),
        };
      });
    }
    const seen = new Map<
      string,
      { key: string; title: string; time: string; label: string; startTime?: string; startMinutes: number | null }
    >();
    safariOptions.forEach((opt) => {
      const k = opt.slotType || opt.timeSlot || "Morning";
      if (!seen.has(k)) {
        const titlePart = (opt.timeSlot || k).split(" (")[0];
        const timeText = opt.durationLabel || opt.timeSlot || k;
        const label = opt.timeSlot || k;
        seen.set(k, {
          key: k,
          title: `${titlePart} Session`,
          time: timeText,
          label,
          startMinutes: parseSlotStartMinutes(undefined, `${label} ${timeText}`),
        });
      }
    });
    return Array.from(seen.values());
  }, [extraDetails, safariOptions]);

  // Enforce bookingCutoffHours in Sri Lanka time (UTC+5:30) when selectedDate === today
  const slNow = getSriLankaNow();
  const isSelectedDateToday = safariDate === slNow.dateStr;

  const isSlotCutoffClosed = (slot: { startMinutes: number | null }): boolean => {
    if (!isSelectedDateToday) return false;
    if (slot.startMinutes === null) return false;
    const minutesUntilStart = slot.startMinutes - slNow.minutesSinceMidnight;
    return minutesUntilStart < bookingCutoffHours * 60;
  };

  const firstOpenSlot = vendorTimeSlots.find((s) => !isSlotCutoffClosed(s));
  const allSlotsClosedByCutoff =
    vendorTimeSlots.length > 0 && vendorTimeSlots.every((s) => isSlotCutoffClosed(s));

  const activeTimeSlotKey = (() => {
    const requested = vendorTimeSlots.find((s) => s.key === selectedTimeSlot);
    if (requested && !isSlotCutoffClosed(requested)) return requested.key;
    if (firstOpenSlot) return firstOpenSlot.key;
    return requested?.key || vendorTimeSlots[0]?.key || "";
  })();
  const activeTimeSlotObj =
    vendorTimeSlots.find((s) => s.key === activeTimeSlotKey) || vendorTimeSlots[0];
  const selectedSlotClosedByCutoff = activeTimeSlotObj
    ? isSlotCutoffClosed(activeTimeSlotObj)
    : false;

  // Only filter by slotId if ALL packages have explicit slot assignments, or match packages without slotId to every slot
  const filteredOptions = useMemo(() => {
    if (!activeTimeSlotKey) return safariOptions;
    const allHaveExplicitSlot =
      safariOptions.length > 0 && safariOptions.every((opt) => opt.hasExplicitSlot);
    const anyHasExplicitSlot = safariOptions.some((opt) => opt.hasExplicitSlot);
    if (!anyHasExplicitSlot) return safariOptions;
    const activeLabel = (activeTimeSlotObj?.label || "").toLowerCase();
    const activeKeyLower = activeTimeSlotKey.toLowerCase();
    const matched = safariOptions.filter((opt) => {
      if (!allHaveExplicitSlot && !opt.hasExplicitSlot) return true;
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

  const isSharedSeat =
    selectedOption.type === "shared_seat" || selectedOption.bookingUnit === "per_person";
  const effectiveCapacityPerJeep = Math.max(1, selectedOption.capacityMax || 6);
  const maxPassengers = Math.max(effectiveCapacityPerJeep * 4, 24);
  const minJeeps = isSharedSeat
    ? 1
    : Math.max(1, Math.ceil(passengerCount / effectiveCapacityPerJeep));

  // Keep passengerCount within bounds and default jeepCount to minJeeps when requirements change
  useEffect(() => {
    setPassengerCount((prev) => Math.min(prev, maxPassengers));
  }, [maxPassengers]);

  useEffect(() => {
    setJeepCount(minJeeps);
  }, [minJeeps]);

  const liveTotalPrice =
    (isSharedSeat ? selectedOption.price * passengerCount : selectedOption.price * jeepCount) + addOnsTotal;

  useEffect(() => {
    if (!listing.id || !safariDate) return;
    const [y, m, d] = safariDate.split("-").map(Number);
    const nextDate = new Date(Date.UTC(y, m - 1, d + 1));
    const nextDateStr = nextDate.toISOString().slice(0, 10);
    const selectedSlot = activeTimeSlotObj?.label || activeTimeSlotKey || undefined;

    let cancelled = false;
    setCheckingAvailability(true);
    setAvailabilityWarning(null);
    getListingAvailability(listing.id, safariDate, nextDateStr, {
      variantId: selectedOption?.variantId,
      timeSlot: selectedSlot,
    })
      .then((res) => {
        if (cancelled) return;
        const night = res?.nights?.[0];
        if (night) {
          const avail =
            night.available_units > 0 &&
            night.status !== "SOLD_OUT" &&
            night.status !== "blocked";
          setIsDateAvailable(avail);
          setAvailableUnits(night.available_units);
        } else {
          setIsDateAvailable(true);
          setAvailableUnits(null);
        }
        setAvailabilityWarning(null);
      })
      .catch(() => {
        if (cancelled) return;
        setAvailableUnits(null);
        setAvailabilityWarning(
          "Live availability could not be verified right now — final availability will be confirmed at checkout."
        );
      })
      .finally(() => {
        if (!cancelled) setCheckingAvailability(false);
      });

    return () => {
      cancelled = true;
    };
  }, [listing.id, safariDate, selectedOption?.variantId, activeTimeSlotObj?.label, activeTimeSlotKey]);

  const insufficientJeeps =
    !isSharedSeat &&
    typeof availableUnits === "number" &&
    availableUnits > 0 &&
    jeepCount > availableUnits;
  const canBook =
    isDateAvailable &&
    !checkingAvailability &&
    !selectedSlotClosedByCutoff &&
    !allSlotsClosedByCutoff &&
    !insufficientJeeps;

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
            {isGuideIncluded ? "✓ Includes Naturalist & Vehicle" : "✓ Includes 4x4 Jeep & Driver"}
          </span>
        </div>

        {/* Section tabs — the same sticky sub-nav Package and Stays use, now
            that this page has five distinct sections to move between. */}
        {/* Main Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-6">
          {/* Left Column: Details, Wildlife, Time Slots & Options */}
          <div className="lg:col-span-2 min-w-0 space-y-6">
            <SafariInPageNav hasAddOns={generalAddOns.length > 0} />
            
            {/* Wildlife Spotter Highlights Card (only if configured) */}
            {wildlifeHighlights.length > 0 && (
              <div id="wildlife" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border">
                <div className="flex items-start sm:items-center gap-2 mb-4 min-w-0">
                  <Compass className="w-5 h-5 shrink-0 mt-1 sm:mt-0 text-accent" />
                  <h2 className="text-2xl font-bold text-foreground min-w-0 break-words">Target Wildlife Species Highlights</h2>
                </div>
                <p className="text-xs text-muted-foreground mb-4 leading-relaxed">
                  {isGuideIncluded
                    ? `Experienced naturalist guides lead this game drive through key animal territories in ${nationalParkName}.`
                    : `Experienced safari drivers navigate this game drive through key animal territories in ${nationalParkName}.`}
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
                  const closedByCutoff = isSlotCutoffClosed(slot);
                  const isSelected = activeTimeSlotKey === slot.key && !closedByCutoff;
                  return (
                    <button
                      key={slot.key}
                      type="button"
                      disabled={closedByCutoff}
                      onClick={() => {
                        if (closedByCutoff) return;
                        setSelectedTimeSlot(slot.key);
                        if (matchingPkg) {
                          setSelectedVariantId(matchingPkg.id);
                        }
                      }}
                      className={cn(
                        "p-4 rounded-xl border-2 text-left transition-all relative",
                        closedByCutoff
                          ? "border-border bg-muted/30 opacity-60 cursor-not-allowed"
                          : isSelected
                          ? "border-primary bg-muted/40 shadow-md ring-2 ring-primary/10 cursor-pointer"
                          : "border-border hover:border-border bg-card cursor-pointer"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-foreground text-sm break-words">{slot.title}</h3>
                        {closedByCutoff && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-800 border border-amber-500/30 shrink-0">
                            Cutoff passed
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground font-medium mt-1 break-words">{slot.time}</p>
                    </button>
                  );
                })}
              </div>
              {isSelectedDateToday && bookingCutoffHours > 0 && (
                <p className="text-[11px] text-muted-foreground mt-3 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 shrink-0" />
                  Same-day sessions require booking at least {bookingCutoffHours}h before departure (Sri Lanka time).
                </p>
              )}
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
                          <div className="mt-1.5 mb-2">
                            {opt.includesParkFees ? (
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-md border bg-[var(--forest-green)]/10 text-[color:var(--forest-green)] border-[var(--forest-green)]/30">
                                <Ticket className="w-3.5 h-3.5 shrink-0" />
                                Park Entrance Tickets Included
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-md border bg-amber-500/10 text-amber-800 border-amber-500/30">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                Park Entrance Fees Payable at Gate
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed max-w-full sm:max-w-xl break-words">{opt.description}</p>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground font-semibold mt-3 min-w-0">
                            <span className="flex items-center gap-1 min-w-0 break-words">
                              <Users className="w-3.5 h-3.5 shrink-0 text-foreground/80" /> Max {opt.capacityMax} Passengers / Jeep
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

            {generalAddOns.length > 0 && (
              <div id="addons" className="scroll-mt-[var(--navbar-pinned-anchor)]">
                <ListingAddOnsSection
                  generalAddOns={generalAddOns}
                  roomAddOns={[]}
                  selectedAddOns={selectedAddOns}
                  onChange={setSelectedAddOns}
                />
              </div>
            )}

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

            {/* Description & Stored Safari Details */}
            {(() => {
              const includedItems = Array.isArray(safariDetail?.included_items)
                ? safariDetail.included_items.filter(Boolean)
                : [];
              const excludedItems = Array.isArray(safariDetail?.excluded_items)
                ? safariDetail.excluded_items.filter(Boolean)
                : [];
              const whatToBring = Array.isArray(safariDetail?.what_to_bring)
                ? safariDetail.what_to_bring.filter(Boolean)
                : [];
              const languages = Array.isArray(safariDetail?.languages)
                ? safariDetail.languages.filter(Boolean)
                : [];
              const pickupNotes = safariDetail?.pickup_notes?.trim() || "";
              const ageRestriction = safariDetail?.age_restriction?.trim() || "";
              const durationText = formatDurationMinutes(safariDetail?.duration_minutes);
              const bestSeason = safariDetail?.best_season?.trim() || "";
              const accessibilityInfo = safariDetail?.accessibility_info?.trim() || "";
              const weatherPolicyText = formatWeatherPolicy(extraDetails.weatherPolicy);

              const hasAnyAboutDetail =
                Boolean(normalizedListing.description) ||
                includedItems.length > 0 ||
                excludedItems.length > 0 ||
                whatToBring.length > 0 ||
                languages.length > 0 ||
                Boolean(pickupNotes) ||
                Boolean(ageRestriction) ||
                Boolean(durationText) ||
                Boolean(bestSeason) ||
                Boolean(accessibilityInfo) ||
                Boolean(weatherPolicyText);

              if (!hasAnyAboutDetail) return null;

              const quickFacts: Array<{ icon: typeof Clock; label: string; value: string }> = [];
              if (durationText) quickFacts.push({ icon: Clock, label: "Duration", value: durationText });
              if (bestSeason) quickFacts.push({ icon: Sun, label: "Best Season", value: bestSeason });
              if (languages.length > 0) quickFacts.push({ icon: Globe, label: "Languages", value: languages.join(", ") });
              if (ageRestriction) quickFacts.push({ icon: Users, label: "Age Restriction", value: ageRestriction });
              if (weatherPolicyText) quickFacts.push({ icon: CloudSun, label: "Weather Policy", value: weatherPolicyText });

              return (
                <div id="about" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border space-y-6">
                  <div>
                    <h2 className="text-2xl font-bold text-foreground mb-3">About this Game Drive</h2>
                    {normalizedListing.description && (
                      <p className="text-sm text-foreground/80 leading-relaxed break-words">
                        {normalizedListing.description}
                      </p>
                    )}
                  </div>

                  {quickFacts.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2 border-t border-border">
                      {quickFacts.map((fact) => {
                        const Icon = fact.icon;
                        return (
                          <div
                            key={fact.label}
                            className="p-3.5 rounded-xl bg-muted/40 border border-border/60 min-w-0"
                          >
                            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                              <Icon className="w-3.5 h-3.5 text-primary shrink-0" />
                              <span>{fact.label}</span>
                            </div>
                            <p className="text-xs font-bold text-foreground break-words">{fact.value}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {(includedItems.length > 0 || excludedItems.length > 0) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-border">
                      {includedItems.length > 0 && (
                        <div className="space-y-2.5 min-w-0">
                          <h3 className="text-sm font-bold text-foreground">What&apos;s Included</h3>
                          <ul className="space-y-2">
                            {includedItems.map((item, idx) => (
                              <li key={`${item}-${idx}`} className="flex items-start gap-2 text-xs text-foreground/80">
                                <Check className="w-4 h-4 text-[color:var(--forest-green)] shrink-0 mt-0.5" />
                                <span className="break-words">{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {excludedItems.length > 0 && (
                        <div className="space-y-2.5 min-w-0">
                          <h3 className="text-sm font-bold text-foreground">What&apos;s Excluded</h3>
                          <ul className="space-y-2">
                            {excludedItems.map((item, idx) => (
                              <li key={`${item}-${idx}`} className="flex items-start gap-2 text-xs text-muted-foreground">
                                <X className="w-4 h-4 text-destructive/70 shrink-0 mt-0.5" />
                                <span className="break-words">{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {pickupNotes && (
                    <div className="pt-4 border-t border-border space-y-2">
                      <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-primary shrink-0" />
                        Meeting &amp; Pickup Instructions
                      </h3>
                      <p className="text-xs text-foreground/80 leading-relaxed break-words">{pickupNotes}</p>
                    </div>
                  )}

                  {whatToBring.length > 0 && (
                    <div className="pt-4 border-t border-border space-y-2.5">
                      <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                        <Backpack className="w-4 h-4 text-primary shrink-0" />
                        What to Bring
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {whatToBring.map((item, idx) => (
                          <span
                            key={`${item}-${idx}`}
                            className="px-3 py-1 bg-muted/40 border border-border rounded-lg text-xs font-semibold text-foreground/80 break-words"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {accessibilityInfo && (
                    <div className="pt-4 border-t border-border space-y-2">
                      <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                        <Info className="w-4 h-4 text-primary shrink-0" />
                        Accessibility Information
                      </h3>
                      <p className="text-xs text-foreground/80 leading-relaxed break-words">{accessibilityInfo}</p>
                    </div>
                  )}
                </div>
              );
            })()}

            <ListingReviewsSection
              listingId={listing.id}
              listingTitle={listing.title}
              reviews={reviews}
              metrics={metrics}
              heading="Safari Reviews"
              verifiedLabel="Verified Safari"
            />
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
                  {formatCurrency(liveTotalPrice, selectedOption.currency as any)}
                </div>
                <p className="text-[11px] text-muted-foreground font-semibold mt-0.5">
                  {isSharedSeat
                    ? `${passengerCount} Guest${passengerCount === 1 ? "" : "s"} × ${formatCurrency(selectedOption.price, selectedOption.currency as any)} / seat`
                    : jeepCount > 1
                    ? `${jeepCount} Jeeps × ${formatCurrency(selectedOption.price, selectedOption.currency as any)} / vehicle`
                    : `${formatCurrency(selectedOption.price, selectedOption.currency as any)} per vehicle`}
                  {addOnsTotal > 0 ? ` + add-ons ${formatCurrency(addOnsTotal, selectedOption.currency as any)}` : ""}
                </p>
                <div className="mt-3">
                  {selectedOption.includesParkFees ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-md border bg-[var(--forest-green)]/10 text-[color:var(--forest-green)] border-[var(--forest-green)]/30">
                      <Ticket className="w-3.5 h-3.5 shrink-0" />
                      Park Entrance Tickets Included
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-md border bg-amber-500/10 text-amber-800 border-amber-500/30">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      Park Entrance Fees Payable at Gate
                    </span>
                  )}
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
                    min={slNow.dateStr}
                    value={safariDate}
                    onChange={(e) => setSafariDate(e.target.value)}
                    className="w-full min-w-0 max-w-full h-11 lg:h-10 px-3 rounded-[var(--radius-control)] border border-border font-semibold text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  {checkingAvailability ? (
                    <p className="text-[11px] text-muted-foreground mt-1.5 flex items-center gap-1">
                      <Clock className="w-3 h-3 animate-spin" /> Checking date availability...
                    </p>
                  ) : allSlotsClosedByCutoff || selectedSlotClosedByCutoff ? (
                    <p className="text-[11px] text-amber-800 font-semibold mt-1.5 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 shrink-0" /> Booking cutoff passed for today&apos;s sessions — please pick another date.
                    </p>
                  ) : availabilityWarning ? (
                    <p className="text-[11px] text-amber-800 font-semibold mt-1.5 flex items-start gap-1">
                      <AlertCircle className="w-3 h-3 shrink-0 mt-0.5" /> <span>{availabilityWarning}</span>
                    </p>
                  ) : !isDateAvailable ? (
                    <p className="text-[11px] text-destructive font-bold mt-1.5 flex items-center gap-1">
                      ✕ Fully booked / blocked on selected date
                    </p>
                  ) : insufficientJeeps ? (
                    <p className="text-[11px] text-destructive font-bold mt-1.5 flex items-center gap-1">
                      ✕ Only {availableUnits} jeep{availableUnits === 1 ? "" : "s"} available on this date
                    </p>
                  ) : (
                    <p className="text-[11px] text-[color:var(--forest-green)] font-semibold mt-1.5 flex items-center gap-1">
                      <Check className="w-3 h-3" /> Available
                      {typeof availableUnits === "number" && availableUnits > 0 ? ` (${availableUnits} left)` : ""}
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
                          const next = Math.min(maxPassengers, passengerCount + 1);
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

                {!isSharedSeat && (
                  <div>
                    <label className="text-xs font-bold text-foreground/80 mb-1 flex flex-wrap items-center gap-1.5 min-w-0 break-words">
                      <Car className="w-3.5 h-3.5 shrink-0 text-muted-foreground" /> Number of Safari Jeeps
                    </label>
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-border bg-muted/40 min-w-0">
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-foreground block">
                          {jeepCount} {jeepCount === 1 ? "Jeep" : "Jeeps"}
                        </span>
                        <span className="text-[10px] text-muted-foreground font-medium block">
                          Up to {effectiveCapacityPerJeep} guests / jeep
                          {minJeeps > 1 ? ` • Min ${minJeeps} required` : ""}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={jeepCount <= minJeeps}
                          onClick={() => setJeepCount((prev) => Math.max(minJeeps, prev - 1))}
                          className="w-7 h-7 shrink-0 rounded bg-card border border-border text-foreground/80 font-bold hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
                        >
                          -
                        </button>
                        <span className="text-xs font-extrabold text-primary min-w-[30px] text-center">
                          {jeepCount}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const maxJeeps =
                              typeof availableUnits === "number" && availableUnits > 0
                                ? Math.max(minJeeps, availableUnits)
                                : Math.max(minJeeps, 10);
                            setJeepCount((prev) => Math.min(maxJeeps, prev + 1));
                          }}
                          className="w-7 h-7 shrink-0 rounded bg-card border border-border text-foreground/80 font-bold hover:bg-muted flex items-center justify-center"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="space-y-3">
                <Button
                  disabled={!canBook}
                  onClick={() => {
                    if (!tripItem || !canBook) return;
                    const slotLabel = activeTimeSlotObj?.label || selectedOption.timeSlot;
                    const itemWithSafariDetails = {
                      ...tripItem,
                      variantId: selectedOption.variantId || selectedOption.id,
                      variantName: `${selectedOption.name} (${slotLabel})`,
                      bookingUnit: selectedOption.bookingUnit,
                      selectedTimeSlot: slotLabel,
                      price: selectedOption.price,
                      baseCurrency: selectedOption.currency as any,
                      travelDate: safariDate,
                      travelDateConfirmed: true,
                      travelCount: isSharedSeat ? passengerCount : 1,
                      passengers: passengerCount,
                      jeepCount: isSharedSeat ? undefined : jeepCount,
                      selectedAddOns: selectedAddOns.length > 0 ? selectedAddOns : undefined,
                      allowPayAtProperty,
                      paymentPolicy: rawPaymentPolicy || undefined,
                      unitPriceMinor: Math.round(selectedOption.price * 100),
                    };
                    addToCart(itemWithSafariDetails);
                    router.push("/cart");
                  }}
                  withFill={canBook}
                  className={cn(
                    "w-full min-h-14 h-auto py-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-[11px] sm:text-xs tracking-[0.12em] sm:tracking-[0.2em] shadow-xl shadow-primary/20",
                    !canBook && "bg-muted text-muted-foreground cursor-not-allowed border border-border"
                  )}
                >
                  {allSlotsClosedByCutoff || selectedSlotClosedByCutoff
                    ? "Cutoff Passed for Selected Date"
                    : !isDateAvailable
                    ? "Sold Out On This Date"
                    : insufficientJeeps
                    ? "Not Enough Jeeps Available"
                    : inCart
                    ? "Update Safari & Continue"
                    : "Book Safari Jeep"}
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
                const presetLabels: Record<string, string> = {
                  flexible_24h: "Free Cancellation up to 24 hours",
                  moderate_48h: "Free Cancellation up to 48 hours",
                  standard_7d: "Free Cancellation up to 7 days",
                  non_refundable: "Non-refundable booking",
                };
                const cancelText =
                  safariDetail?.cancellation_policy?.trim() ||
                  presetLabels[String(extraDetails.cancellationPreset || "")] ||
                  "Free Cancellation up to 24 hours";
                const weatherText = formatWeatherPolicy(extraDetails.weatherPolicy);
                const pickupAreas: string[] = Array.isArray(extraDetails.pickupAreas)
                  ? extraDetails.pickupAreas
                  : Array.isArray(extraDetails.pickupTowns)
                  ? extraDetails.pickupTowns
                  : [];

                return (
                  <div className="mt-6 pt-4 border-t border-border space-y-2 text-xs text-muted-foreground min-w-0">
                    <div className="flex items-start gap-2 min-w-0">
                      <ShieldCheck className="w-4 h-4 text-[color:var(--forest-green)] shrink-0" />
                      <span className="min-w-0 break-words">{cancelText}</span>
                    </div>
                    <div className="flex items-start gap-2 min-w-0">
                      <Check className="w-4 h-4 text-primary shrink-0" />
                      <span className="min-w-0 break-words">
                        {isGuideIncluded
                          ? "Verified 4x4 Jeep with Naturalist Guide"
                          : "Verified 4x4 Safari Jeep & Driver"}
                      </span>
                    </div>
                    {weatherText && (
                      <div className="flex items-start gap-2 min-w-0">
                        <CloudSun className="w-4 h-4 text-primary shrink-0" />
                        <span className="min-w-0 break-words">{weatherText}</span>
                      </div>
                    )}
                    {extraDetails.parkGate && (
                      <div className="flex items-start gap-2 min-w-0">
                        <Check className="w-4 h-4 text-primary shrink-0" />
                        <span className="min-w-0 break-words">Park Gate: {extraDetails.parkGate}</span>
                      </div>
                    )}
                    {bookingCutoffHours > 0 && (
                      <div className="flex items-start gap-2 min-w-0">
                        <Check className="w-4 h-4 text-primary shrink-0" />
                        <span className="min-w-0 break-words">Book at least {bookingCutoffHours}h before departure</span>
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
