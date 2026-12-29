"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTrip, type SelectedAddOnItem } from "@/context/TripContext";
import MiniMap from "@/components/maps/mini-map";
import { ListingReviewsSection } from "@/components/reviews/ListingReviewsSection";
import {
  AlertCircle,
  Backpack,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CloudSun,
  ExternalLink,
  Globe,
  Heart,
  Info,
  MapPin,
  ShieldCheck,
  Star,
  Users,
  X,
  Zap,
} from "lucide-react";
import type {
  BookingUnit,
  GuestReviewResponse,
  ListingAddOnResponse,
  ListingResponse,
  ReviewMetricResponse,
} from "@/lib/api/types";
import { formatCurrency, listingToTripItem } from "@/lib/mappers/listings";
import { getListingAvailability } from "@/lib/api/services";
import { cn } from "@/components/ui/utils";
import { Button } from "@/components/ui/button";
import { ListingAddOnsSection } from "@/components/ListingAddOnsSection";
import { DetailInPageNav, type InPageNavItem } from "@/components/detail/DetailInPageNav";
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

interface ExperienceDetailTemplateProps {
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

const DAY_KEYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Current Sri Lanka (UTC+5:30, no DST) calendar date and minutes since midnight. */
function getSriLankaNow(): { dateStr: string; minutesSinceMidnight: number } {
  const slDate = new Date(Date.now() + 330 * 60 * 1000);
  const y = slDate.getUTCFullYear();
  const m = String(slDate.getUTCMonth() + 1).padStart(2, "0");
  const d = String(slDate.getUTCDate()).padStart(2, "0");
  return {
    dateStr: `${y}-${m}-${d}`,
    minutesSinceMidnight: slDate.getUTCHours() * 60 + slDate.getUTCMinutes(),
  };
}

function addDaysStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function weekdayOf(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return DAY_KEYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** "06:00", "2:30 PM", "Morning (06:00 AM)" -> minutes since midnight. */
function parseSlotStartMinutes(...candidates: Array<string | null | undefined>): number | null {
  for (const raw of candidates) {
    if (!raw || typeof raw !== "string") continue;
    const ampm = raw.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (ampm) {
      let hh = Number(ampm[1]);
      const mm = Number(ampm[2]);
      const pm = ampm[3].toUpperCase() === "PM";
      if (hh >= 1 && hh <= 12 && mm <= 59) {
        hh = pm ? (hh === 12 ? 12 : hh + 12) : hh === 12 ? 0 : hh;
        return hh * 60 + mm;
      }
    }
    const h24 = raw.match(/\b(\d{1,2}):(\d{2})\b/);
    if (h24) {
      const hh = Number(h24[1]);
      const mm = Number(h24[2]);
      if (hh <= 23 && mm <= 59) return hh * 60 + mm;
    }
  }
  return null;
}

function formatDuration(minutes?: number | null): string | null {
  const mins = Number(minutes);
  if (!Number.isFinite(mins) || mins <= 0) return null;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs > 0 && rem > 0) return `${hrs} hr ${rem} min`;
  if (hrs > 0) return `${hrs} ${hrs === 1 ? "Hour" : "Hours"}`;
  return `${rem} mins`;
}

function formatWeatherPolicy(policy?: string | null): string | null {
  if (!policy || typeof policy !== "string" || !policy.trim()) return null;
  const trimmed = policy.trim();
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


interface ExperienceOption {
  id: string;
  variantId?: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  childPrice: number | null;
  capacityMin: number;
  capacityMax: number;
  bookingUnit: BookingUnit;
  durationLabel: string;
  slots: string[];
}

interface ExperienceSlot {
  key: string;
  label: string;
  startMinutes: number | null;
}

export function ExperienceDetailTemplate({
  listing,
  normalizedListing,
  reviews,
  metrics,
  addOns,
  selectedVariantId,
  setSelectedVariantId,
}: ExperienceDetailTemplateProps) {
  const router = useRouter();
  const { addToCart, cart, addToShortlist, removeFromShortlist, shortlist, setTravelers } = useTrip();

  const detail = listing.activity_detail;
  const extra = useMemo(() => ((detail as any)?.extra_details ?? {}) as Record<string, any>, [detail]);

  const bookingCutoffHours = useMemo(() => {
    const raw = extra.bookingCutoffHours ?? extra.bookingCutoffTime;
    const parsed = Number(typeof raw === "string" ? raw.match(/\d+(\.\d+)?/)?.[0] ?? NaN : raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [extra]);

  const operatingDays: string[] = Array.isArray(extra.operatingDays) ? extra.operatingDays : DAY_KEYS;

  const rawPaymentPolicy = String(extra.paymentPolicy || "").trim();
  const allowPayAtProperty = !["full_payment", "full_online_payment", "online_only", "online_payment"].includes(
    rawPaymentPolicy.toLowerCase()
  );
  const instantConfirmation = extra.instantConfirmation !== false;

  const slNow = getSriLankaNow();
  const [experienceDate, setExperienceDate] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const fromParam = new URLSearchParams(window.location.search).get("from");
      if (fromParam && /^\d{4}-\d{2}-\d{2}$/.test(fromParam) && fromParam >= getSriLankaNow().dateStr) {
        return fromParam;
      }
    }
    return addDaysStr(getSriLankaNow().dateStr, 1);
  });
  const [selectedSlotKey, setSelectedSlotKey] = useState<string>("");
  const [adults, setAdults] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const raw = Number(new URLSearchParams(window.location.search).get("adults"));
      if (Number.isFinite(raw) && raw >= 1 && raw <= 50) return Math.floor(raw);
    }
    return 2;
  });
  const [children, setChildren] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const raw = Number(new URLSearchParams(window.location.search).get("children"));
      if (Number.isFinite(raw) && raw >= 0 && raw <= 50) return Math.floor(raw);
    }
    return 0;
  });
  const [selectedAddOns, setSelectedAddOns] = useState<SelectedAddOnItem[]>([]);

  const [checking, setChecking] = useState(false);
  const [isDateAvailable, setIsDateAvailable] = useState(true);
  const [availableUnits, setAvailableUnits] = useState<number | null>(null);
  const [availabilityWarning, setAvailabilityWarning] = useState<string | null>(null);

  const options = useMemo<ExperienceOption[]>(() => {
    const variants = Array.isArray(listing.variants) ? listing.variants : [];
    const savedPackages: any[] = Array.isArray(extra.packages) ? extra.packages : [];
    const basePrice = listing.from_price?.amount ?? normalizedListing.price ?? 0;
    const baseCurrency = listing.from_price?.currency ?? listing.base_currency ?? "USD";
    const fallbackDuration = formatDuration(detail?.duration_minutes) || "";

    if (variants.length === 0) {
      return [
        {
          id: listing.id,
          variantId: undefined,
          name: listing.title,
          description: listing.description || "",
          price: basePrice,
          currency: baseCurrency,
          childPrice: null,
          capacityMin: detail?.group_size_min || 1,
          capacityMax: detail?.group_size_max || 20,
          bookingUnit: "per_person",
          durationLabel: fallbackDuration,
          slots: [],
        },
      ];
    }

    return variants.map((v: any, idx: number) => {
      const vname = String(v.name || "").trim().toLowerCase();
      const pkg =
        savedPackages.find((p) => p?.name && String(p.name).trim().toLowerCase() === vname) ||
        savedPackages[idx];
      const rawChild = pkg?.childPrice ?? pkg?.child_price;
      const childNum = rawChild === null || rawChild === undefined || rawChild === "" ? NaN : Number(rawChild);
      const unit = String(v.booking_unit || "per_person").toLowerCase();
      return {
        id: v.id,
        variantId: v.id,
        name: v.name || `Option ${idx + 1}`,
        description: pkg?.description || v.description || "",
        price: v.pricing?.amount ?? basePrice,
        currency: v.pricing?.currency ?? baseCurrency,
        childPrice: Number.isFinite(childNum) && childNum >= 0 ? childNum : null,
        capacityMin: Math.max(1, v.capacity_min || detail?.group_size_min || 1),
        capacityMax: Math.max(1, v.capacity_max || detail?.group_size_max || 20),
        bookingUnit: (unit === "per_group" || unit === "per_package" || unit === "per_vehicle"
          ? unit
          : "per_person") as BookingUnit,
        durationLabel: pkg?.durationLabel || fallbackDuration,
        slots: Array.isArray(pkg?.timeSlots) ? pkg.timeSlots.filter(Boolean) : [],
      };
    });
  }, [listing, normalizedListing, extra, detail]);

  const selectedOption = useMemo(
    () => options.find((o) => o.id === selectedVariantId) || options[0],
    [options, selectedVariantId]
  );
  const isPerPerson = selectedOption.bookingUnit === "per_person";
  const childPriceActive = isPerPerson && selectedOption.childPrice !== null;

  const allSlots = useMemo<ExperienceSlot[]>(() => {
    const raw: any[] = Array.isArray(extra.experienceTimeSlots)
      ? extra.experienceTimeSlots.filter((s: any) => s && s.enabled !== false)
      : [];
    let slots: ExperienceSlot[] = raw.map((s, idx) => {
      const label = s.label || s.startTime || `Slot ${idx + 1}`;
      return {
        key: String(s.id || label),
        label: String(label),
        startMinutes: parseSlotStartMinutes(s.startTime, label),
      };
    });
    if (slots.length === 0 && Array.isArray(extra.departureTimes)) {
      slots = extra.departureTimes.filter(Boolean).map((t: string) => ({
        key: t,
        label: t,
        startMinutes: parseSlotStartMinutes(t),
      }));
    }
    if (slots.length === 0 && detail?.start_time) {
      slots = [
        {
          key: detail.start_time,
          label: detail.start_time,
          startMinutes: parseSlotStartMinutes(detail.start_time),
        },
      ];
    }
    return slots;
  }, [extra, detail]);

  // Only the slots this package runs in (package.timeSlots lists slot labels/ids); all if unrestricted.
  const slots = useMemo(() => {
    if (selectedOption.slots.length === 0) return allSlots;
    const wanted = selectedOption.slots.map((s) => String(s).toLowerCase());
    const matched = allSlots.filter(
      (s) => wanted.includes(s.key.toLowerCase()) || wanted.includes(s.label.toLowerCase())
    );
    return matched.length > 0 ? matched : allSlots;
  }, [allSlots, selectedOption]);

  const isToday = experienceDate === slNow.dateStr;
  const isSlotClosed = (slot: ExperienceSlot) =>
    isToday &&
    slot.startMinutes !== null &&
    slot.startMinutes - slNow.minutesSinceMidnight < bookingCutoffHours * 60;

  const activeSlot =
    slots.find((s) => s.key === selectedSlotKey && !isSlotClosed(s)) ||
    slots.find((s) => !isSlotClosed(s)) ||
    slots[0];
  const allSlotsClosed = slots.length > 0 && slots.every(isSlotClosed);

  const dateOperates = operatingDays.includes(weekdayOf(experienceDate));
  // Whole-day cutoff for experiences without a slot (e.g. only a start_time)
  const dateWithinCutoff =
    slots.length === 0 && bookingCutoffHours > 0 && isToday && detail?.start_time
      ? (parseSlotStartMinutes(detail.start_time) ?? 24 * 60) - slNow.minutesSinceMidnight < bookingCutoffHours * 60
      : false;

  const travelers = adults + (childPriceActive ? children : 0);
  const minTravelers = isPerPerson ? selectedOption.capacityMin : 1;
  const maxTravelers = Math.max(minTravelers, selectedOption.capacityMax);

  // Keep counters inside the package's limits when the option changes.
  useEffect(() => {
    setAdults((a) => Math.min(Math.max(a, 1), maxTravelers));
    setChildren((c) => (childPriceActive ? Math.min(c, Math.max(0, maxTravelers - 1)) : 0));
  }, [maxTravelers, childPriceActive]);

  const addOnsTotal = selectedAddOns.reduce((s, a) => s + a.price * Math.max(1, a.quantity), 0);
  const baseTotal = isPerPerson
    ? selectedOption.price * adults + (childPriceActive ? (selectedOption.childPrice as number) * children : 0)
    : selectedOption.price;
  const liveTotal = baseTotal + addOnsTotal;

  useEffect(() => {
    if (!listing.id || !experienceDate) return;
    let cancelled = false;
    setChecking(true);
    getListingAvailability(listing.id, experienceDate, addDaysStr(experienceDate, 1), {
      variantId: selectedOption.variantId,
      timeSlot: activeSlot?.label,
    })
      .then((res) => {
        if (cancelled) return;
        const night = res?.nights?.[0];
        if (night) {
          setIsDateAvailable(
            night.available_units > 0 && night.status !== "SOLD_OUT" && night.status !== "blocked"
          );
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
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [listing.id, experienceDate, selectedOption.variantId, activeSlot?.label]);

  const insufficientSpots =
    isPerPerson &&
    typeof availableUnits === "number" &&
    availableUnits > 0 &&
    availableUnits < travelers &&
    availableUnits < selectedOption.capacityMax;

  const belowMinimum = isPerPerson && travelers < minTravelers;
  const canBook =
    dateOperates &&
    isDateAvailable &&
    !checking &&
    !allSlotsClosed &&
    !dateWithinCutoff &&
    !insufficientSpots &&
    !belowMinimum;

  const tripItem = useMemo(() => listingToTripItem(listing), [listing]);
  const inCart = tripItem ? cart.some((item) => item.id === tripItem.id) : false;
  const isSaved = tripItem ? shortlist.some((item) => item.id === tripItem.id) : false;

  const galleryImages = useMemo<PhotoGalleryImage[]>(
    () =>
      ((normalizedListing?.mediaGallery ?? []) as any[])
        .filter((item) => Boolean(item?.url))
        .map((item) => ({ id: item.id, url: item.url, alt: item.alt })),
    [normalizedListing]
  );

  const reviewScore = useMemo(() => {
    if (typeof normalizedListing?.rating === "number") return normalizedListing.rating.toFixed(1);
    if (metrics?.length) return (metrics.reduce((a, m) => a + (m.score || 0), 0) / metrics.length).toFixed(1);
    if (reviews?.length) {
      return (
        reviews.reduce((a, r) => a + ((r as any).rating || (r as any).score || 5), 0) / reviews.length
      ).toFixed(1);
    }
    return null;
  }, [metrics, reviews, normalizedListing]);

  const included = (detail?.included_items ?? []).filter(Boolean);
  const excluded = (detail?.excluded_items ?? []).filter(Boolean);
  const whatToBring = (detail?.what_to_bring ?? []).filter(Boolean);
  const languages = (detail?.languages ?? []).filter(Boolean);
  const highlights = (detail?.highlights ?? []).filter(Boolean);
  const itinerary: any[] = Array.isArray(extra.itinerary) ? extra.itinerary : [];
  const pickupTowns: string[] = Array.isArray(extra.pickupTowns) ? extra.pickupTowns.filter(Boolean) : [];
  const returnPoint = extra.returnSameAsMeeting === false ? String(extra.returnPoint || "").trim() : "";
  const weatherText = formatWeatherPolicy(extra.weatherPolicy);
  const durationText = formatDuration(detail?.duration_minutes);
  const meetingPoint = detail?.meeting_point?.trim() || "";
  const meetingInstructions = String(extra.meetingInstructions || "").trim();
  const mapsUrl =
    typeof listing.latitude === "number" && typeof listing.longitude === "number"
      ? `https://www.google.com/maps?q=${listing.latitude},${listing.longitude}`
      : meetingPoint
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(meetingPoint)}`
      : null;

  const hasLocationSection =
    (typeof listing.latitude === "number" && typeof listing.longitude === "number") || Boolean(meetingPoint);
  const navItems: InPageNavItem[] = [
    { id: "options", label: "Options" },
    ...(addOns.length > 0 ? [{ id: "addons", label: "Add-ons" }] : []),
    ...(itinerary.length > 0 ? [{ id: "itinerary", label: "Itinerary" }] : []),
    ...(hasLocationSection ? [{ id: "location", label: "Location" }] : []),
    { id: "about", label: "About" },
  ];

  const presetLabels: Record<string, string> = {
    flexible_24h: "Free cancellation up to 24 hours",
    moderate_48h: "Free cancellation up to 48 hours",
    standard_7d: "Free cancellation up to 7 days",
    non_refundable: "Non-refundable booking",
  };
  const cancelText =
    detail?.cancellation_policy?.trim() ||
    presetLabels[String(extra.cancellationPreset || "")] ||
    "Free cancellation up to 24 hours";

  const quickFacts: Array<{ icon: typeof Clock; label: string; value: string }> = [];
  if (durationText) quickFacts.push({ icon: Clock, label: "Duration", value: durationText });
  if (languages.length) quickFacts.push({ icon: Globe, label: "Languages", value: languages.join(", ") });
  if (detail?.age_restriction) quickFacts.push({ icon: Users, label: "Age Restriction", value: detail.age_restriction });
  if (detail?.difficulty_level)
    quickFacts.push({ icon: Zap, label: "Difficulty", value: String(detail.difficulty_level) });
  if (weatherText) quickFacts.push({ icon: CloudSun, label: "Weather Policy", value: weatherText });
  const rawHeight = extra.safetyRequirements?.minHeightCm ?? extra.safetyRequirements?.minHeight ?? extra.safetyRequirements?.heightRestriction;
  const safetyHeight = rawHeight && /^\d+(\.\d+)?$/.test(String(rawHeight)) ? `${rawHeight} cm minimum` : rawHeight;
  if (safetyHeight) quickFacts.push({ icon: Info, label: "Height Restriction", value: String(safetyHeight) });

  const handleBook = () => {
    if (!tripItem || !canBook) return;
    const slotLabel = activeSlot?.label;
    addToCart({
      ...tripItem,
      variantId: selectedOption.variantId || selectedOption.id,
      variantName: slotLabel ? `${selectedOption.name} (${slotLabel})` : selectedOption.name,
      bookingUnit: selectedOption.bookingUnit,
      selectedTimeSlot: slotLabel,
      price: selectedOption.price,
      baseCurrency: selectedOption.currency as any,
      travelDate: experienceDate,
      travelDateConfirmed: true,
      travelCount: isPerPerson ? travelers : 1,
      adultCount: isPerPerson ? adults : undefined,
      childCount: childPriceActive ? children : 0,
      childPrice: childPriceActive ? (selectedOption.childPrice as number) : undefined,
      selectedAddOns: selectedAddOns.length > 0 ? selectedAddOns : undefined,
      allowPayAtProperty,
      paymentPolicy: rawPaymentPolicy || undefined,
      unitPriceMinor: Math.round(selectedOption.price * 100),
    });
    setTravelers(isPerPerson ? travelers : 1);
    router.push("/cart");
  };

  const counter = (value: number, onChange: (n: number) => void, min: number, max: number) => (
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className="w-7 h-7 shrink-0 rounded bg-card border border-border text-foreground/80 font-bold hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
      >
        -
      </button>
      <span className="text-xs font-extrabold text-primary min-w-[30px] text-center">{value}</span>
      <button
        type="button"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className="w-7 h-7 shrink-0 rounded bg-card border border-border text-foreground/80 font-bold hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
      >
        +
      </button>
    </div>
  );

  const statusLine = checking ? (
    <p className="text-[11px] text-muted-foreground mt-1.5 flex items-center gap-1">
      <Clock className="w-3 h-3 animate-spin" /> Checking date availability...
    </p>
  ) : !dateOperates ? (
    <p className="text-[11px] text-destructive font-bold mt-1.5 flex items-center gap-1">
      ✕ Not operating on {weekdayOf(experienceDate)}s. Runs: {operatingDays.join(", ")}
    </p>
  ) : allSlotsClosed || dateWithinCutoff ? (
    <p className="text-[11px] text-amber-800 font-semibold mt-1.5 flex items-center gap-1">
      <AlertCircle className="w-3 h-3 shrink-0" /> Booking cutoff passed for today — please pick another date.
    </p>
  ) : availabilityWarning ? (
    <p className="text-[11px] text-amber-800 font-semibold mt-1.5 flex items-start gap-1">
      <AlertCircle className="w-3 h-3 shrink-0 mt-0.5" /> <span>{availabilityWarning}</span>
    </p>
  ) : !isDateAvailable ? (
    <p className="text-[11px] text-destructive font-bold mt-1.5">✕ Fully booked / blocked on selected date</p>
  ) : insufficientSpots ? (
    <p className="text-[11px] text-destructive font-bold mt-1.5">
      ✕ Only {availableUnits} spot{availableUnits === 1 ? "" : "s"} left on this date
    </p>
  ) : (
    <p className="text-[11px] text-[color:var(--forest-green)] font-semibold mt-1.5 flex items-center gap-1">
      <Check className="w-3 h-3" /> Available
      {typeof availableUnits === "number" && availableUnits > 0 ? ` (${availableUnits} left)` : ""}
    </p>
  );

  const card = "bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border";

  return (
    <div className="min-h-screen bg-background text-foreground pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        <DetailTopBar label="Back to search" onClick={() => router.back()} />

        <div className={PAGE_HEADER}>
          <div className={PAGE_HEADER_BADGE_ROW}>
            <span className={PAGE_HEADER_BADGE}>
              {detail?.activity_type ? String(detail.activity_type).replace(/_/g, " ") : "Experience"}
            </span>
            {instantConfirmation && (
              <span className={PAGE_HEADER_BADGE_SOFT}>
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-primary" /> Instant confirmation
              </span>
            )}
          </div>
          <h1 className={PAGE_HEADER_TITLE}>{listing.title}</h1>
          <div className={PAGE_HEADER_META}>
            {reviewScore ? (
              <span className="flex flex-wrap items-center gap-2 min-w-0">
                <Star className={cn(PAGE_HEADER_META_ICON, "fill-accent text-accent")} />
                <span className="font-bold text-foreground">{reviewScore}</span>
                {reviews.length > 0 && (
                  <span>
                    ({reviews.length} review{reviews.length > 1 ? "s" : ""})
                  </span>
                )}
              </span>
            ) : (
              <span className={PAGE_HEADER_BADGE_SOFT}>New Listing</span>
            )}
            <span className="flex items-start sm:items-center gap-2 min-w-0">
              <MapPin className={cn(PAGE_HEADER_META_ICON, "mt-0.5 sm:mt-0")} />
              <span className="min-w-0 break-words">{normalizedListing.location}</span>
            </span>
          </div>
        </div>

        <div className="mb-6">
          <PhotoGallery images={galleryImages} title={listing.title} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-6">
          <div className="lg:col-span-2 min-w-0 space-y-6">
            <DetailInPageNav items={navItems} />

            {highlights.length > 0 && (
              <div className={card}>
                <h2 className="text-2xl font-bold text-foreground mb-3">Highlights</h2>
                <ul className="space-y-2">
                  {highlights.map((h, i) => (
                    <li key={`${h}-${i}`} className="flex items-start gap-2 text-sm text-foreground/80">
                      <Check className="w-4 h-4 text-[color:var(--forest-green)] shrink-0 mt-0.5" />
                      <span className="break-words">{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Options + time slots */}
            <div id="options" className={cn("scroll-mt-[var(--navbar-pinned-anchor)]", card)}>
              <h2 className="text-2xl font-bold text-foreground mb-4 break-words">Choose your option</h2>
              <div className="space-y-4">
                {options.map((opt) => {
                  const isSelected = opt.id === selectedOption.id;
                  return (
                    <div
                      key={opt.id}
                      onClick={() => setSelectedVariantId(opt.id)}
                      className={cn(
                        "p-5 rounded-xl border-2 transition-all cursor-pointer",
                        isSelected ? "border-primary bg-muted/40 shadow-md" : "border-border bg-card hover:border-primary/40"
                      )}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <h3 className="font-extrabold text-foreground text-base break-words">{opt.name}</h3>
                            {isSelected && (
                              <span className="bg-primary text-primary-foreground text-[10px] font-bold px-2 py-0.5 rounded">
                                Selected
                              </span>
                            )}
                          </div>
                          {opt.description && (
                            <p className="text-xs text-muted-foreground leading-relaxed break-words">{opt.description}</p>
                          )}
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground font-semibold mt-3">
                            <span className="flex items-center gap-1">
                              <Users className="w-3.5 h-3.5 shrink-0" />
                              {opt.bookingUnit === "per_person"
                                ? `${opt.capacityMin}–${opt.capacityMax} guests`
                                : `Up to ${opt.capacityMax} guests`}
                            </span>
                            {opt.durationLabel && (
                              <span className="flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 shrink-0" /> {opt.durationLabel}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-left sm:text-right sm:shrink-0">
                          <div className="text-2xl font-black text-primary break-words">
                            {formatCurrency(opt.price, opt.currency as any)}
                          </div>
                          <span className="text-[10px] text-muted-foreground font-bold block">
                            {opt.bookingUnit === "per_person" ? "Per adult" : "Per group"}
                          </span>
                          {opt.bookingUnit === "per_person" && opt.childPrice !== null && (
                            <span className="text-[10px] text-muted-foreground font-bold block">
                              Child {formatCurrency(opt.childPrice, opt.currency as any)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {slots.length > 0 && (
                <div className="mt-6 pt-5 border-t border-border">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-2 mb-3">
                    <Clock className="w-4 h-4 text-primary" /> Select a start time
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {slots.map((slot) => {
                      const closed = isSlotClosed(slot);
                      const selected = activeSlot?.key === slot.key && !closed;
                      return (
                        <button
                          key={slot.key}
                          type="button"
                          disabled={closed}
                          onClick={() => setSelectedSlotKey(slot.key)}
                          className={cn(
                            "p-3 rounded-xl border-2 text-left transition-all",
                            closed
                              ? "border-border bg-muted/30 opacity-60 cursor-not-allowed"
                              : selected
                              ? "border-primary bg-muted/40 shadow-md ring-2 ring-primary/10 cursor-pointer"
                              : "border-border bg-card hover:border-primary/40 cursor-pointer"
                          )}
                        >
                          <span className="font-bold text-foreground text-sm break-words block">{slot.label}</span>
                          {closed ? (
                            <span className="text-[10px] font-bold text-amber-800">Cutoff passed</span>
                          ) : selected && typeof availableUnits === "number" && !checking ? (
                            <span className="text-[10px] font-semibold text-muted-foreground">
                              {availableUnits} spot{availableUnits === 1 ? "" : "s"} left
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                  {isToday && bookingCutoffHours > 0 && (
                    <p className="text-[11px] text-muted-foreground mt-3 flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5 shrink-0" />
                      Same-day bookings close {bookingCutoffHours}h before the start time (Sri Lanka time).
                    </p>
                  )}
                </div>
              )}
            </div>

            {addOns.length > 0 && (
              <div id="addons" className="scroll-mt-[var(--navbar-pinned-anchor)]">
                <ListingAddOnsSection
                  generalAddOns={addOns}
                  roomAddOns={[]}
                  selectedAddOns={selectedAddOns}
                  onChange={setSelectedAddOns}
                />
              </div>
            )}

            {itinerary.length > 0 && (
              <div id="itinerary" className={cn("scroll-mt-[var(--navbar-pinned-anchor)]", card)}>
                <h2 className="text-2xl font-bold text-foreground mb-4">Itinerary</h2>
                <ol className="space-y-4">
                  {itinerary.map((stop, i) => (
                    <li key={i} className="flex gap-3 min-w-0">
                      <span className="w-7 h-7 shrink-0 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                        {i + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-foreground break-words">
                          {stop.title || stop.name || stop.label || `Stop ${i + 1}`}
                          {stop.duration ? <span className="text-muted-foreground font-medium"> · {stop.duration}</span> : null}
                        </p>
                        {stop.description && (
                          <p className="text-xs text-muted-foreground mt-0.5 break-words">{stop.description}</p>
                        )}
                        {stop.admissionTicket && (
                          <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded bg-muted text-primary border border-border">
                            Admission ticket: {String(stop.admissionTicket).replace(/_/g, " ")}
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {(typeof listing.latitude === "number" && typeof listing.longitude === "number") || meetingPoint ? (
              <div id="location" className={cn("scroll-mt-[var(--navbar-pinned-anchor)]", card)}>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-accent" /> Meeting point &amp; location
                  </h2>
                  {mapsUrl && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                    >
                      Open in Google Maps <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
                {meetingPoint && <p className="text-sm font-semibold text-foreground mb-1 break-words">{meetingPoint}</p>}
                {meetingInstructions && (
                  <p className="text-xs text-foreground/80 leading-relaxed mb-3 break-words">{meetingInstructions}</p>
                )}
                {returnPoint && (
                  <p className="text-xs text-muted-foreground mb-3 break-words">Return point: {returnPoint}</p>
                )}
                {pickupTowns.length > 0 && (
                  <p className="text-xs text-muted-foreground mb-3 break-words">
                    Pickup available from: {pickupTowns.join(", ")}
                  </p>
                )}
                {typeof listing.latitude === "number" && typeof listing.longitude === "number" && (
                  <div className="h-[320px] rounded-[var(--radius-card)] overflow-hidden border border-border">
                    <MiniMap latitude={listing.latitude} longitude={listing.longitude} />
                  </div>
                )}
              </div>
            ) : null}

            <div id="about" className={cn("scroll-mt-[var(--navbar-pinned-anchor)] space-y-6", card)}>
              <div>
                <h2 className="text-2xl font-bold text-foreground mb-3">About this experience</h2>
                {normalizedListing.description && (
                  <p className="text-sm text-foreground/80 leading-relaxed break-words">{normalizedListing.description}</p>
                )}
              </div>

              {quickFacts.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2 border-t border-border">
                  {quickFacts.map((fact) => {
                    const Icon = fact.icon;
                    return (
                      <div key={fact.label} className="p-3.5 rounded-xl bg-muted/40 border border-border/60 min-w-0">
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

              {(included.length > 0 || excluded.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-border">
                  {included.length > 0 && (
                    <div className="space-y-2.5 min-w-0">
                      <h3 className="text-sm font-bold text-foreground">What&apos;s Included</h3>
                      <ul className="space-y-2">
                        {included.map((item, i) => (
                          <li key={`${item}-${i}`} className="flex items-start gap-2 text-xs text-foreground/80">
                            <Check className="w-4 h-4 text-[color:var(--forest-green)] shrink-0 mt-0.5" />
                            <span className="break-words">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {excluded.length > 0 && (
                    <div className="space-y-2.5 min-w-0">
                      <h3 className="text-sm font-bold text-foreground">What&apos;s Excluded</h3>
                      <ul className="space-y-2">
                        {excluded.map((item, i) => (
                          <li key={`${item}-${i}`} className="flex items-start gap-2 text-xs text-muted-foreground">
                            <X className="w-4 h-4 text-destructive/70 shrink-0 mt-0.5" />
                            <span className="break-words">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {whatToBring.length > 0 && (
                <div className="pt-4 border-t border-border space-y-2.5">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                    <Backpack className="w-4 h-4 text-primary shrink-0" /> What to Bring
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {whatToBring.map((item, i) => (
                      <span
                        key={`${item}-${i}`}
                        className="px-3 py-1 bg-muted/40 border border-border rounded-lg text-xs font-semibold text-foreground/80 break-words"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {detail?.accessibility_info?.trim() && (
                <div className="pt-4 border-t border-border space-y-2">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                    <Info className="w-4 h-4 text-primary shrink-0" /> Accessibility Information
                  </h3>
                  <p className="text-xs text-foreground/80 leading-relaxed break-words">{detail.accessibility_info}</p>
                </div>
              )}

              {detail?.availability_notes?.trim() && (
                <div className="pt-4 border-t border-border space-y-2">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-primary shrink-0" /> Availability Notes
                  </h3>
                  <p className="text-xs text-foreground/80 leading-relaxed break-words">{detail.availability_notes}</p>
                </div>
              )}
            </div>

            <ListingReviewsSection
              listingId={listing.id}
              listingTitle={listing.title}
              reviews={reviews}
              metrics={metrics}
              heading="Guest Reviews"
              verifiedLabel="Verified Experience"
            />
          </div>

          {/* Sticky booking sidebar */}
          <div className="min-w-0 space-y-6">
            <div className="lg:sticky lg:top-[calc(var(--navbar-pinned-top)_+_1.5rem)] min-w-0 bg-card rounded-[var(--radius-card)] border border-border p-6 shadow-xl shadow-primary/10">
              <div className="pb-4 border-b border-border mb-5">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                  Selected option
                </span>
                <h3 className="text-base font-extrabold text-foreground break-words">{selectedOption.name}</h3>
                <div className="text-2xl font-black text-primary mt-2 break-words">
                  {formatCurrency(liveTotal, selectedOption.currency as any)}
                </div>
                <p className="text-[11px] text-muted-foreground font-semibold mt-0.5 break-words">
                  {isPerPerson
                    ? `${adults} adult${adults === 1 ? "" : "s"} × ${formatCurrency(selectedOption.price, selectedOption.currency as any)}` +
                      (childPriceActive && children > 0
                        ? ` + ${children} child${children === 1 ? "" : "ren"} × ${formatCurrency(selectedOption.childPrice as number, selectedOption.currency as any)}`
                        : "") +
                      (addOnsTotal > 0 ? ` + add-ons ${formatCurrency(addOnsTotal, selectedOption.currency as any)}` : "")
                    : `${formatCurrency(selectedOption.price, selectedOption.currency as any)} per group` +
                      (addOnsTotal > 0 ? ` + add-ons ${formatCurrency(addOnsTotal, selectedOption.currency as any)}` : "")}
                </p>
              </div>

              <div className="space-y-4 mb-6">
                <div>
                  <label className="text-xs font-bold text-foreground/80 mb-1 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 shrink-0 text-muted-foreground" /> Date
                  </label>
                  <input
                    type="date"
                    min={isToday || bookingCutoffHours < 24 ? slNow.dateStr : addDaysStr(slNow.dateStr, Math.ceil(bookingCutoffHours / 24))}
                    value={experienceDate}
                    onChange={(e) => e.target.value && setExperienceDate(e.target.value)}
                    className="w-full min-w-0 max-w-full h-11 lg:h-10 px-3 rounded-[var(--radius-control)] border border-border font-semibold text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  {statusLine}
                </div>

                {slots.length > 0 && activeSlot && (
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-border bg-muted/40 text-xs">
                    <span className="font-bold text-foreground flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-muted-foreground" /> Start time
                    </span>
                    <span className="font-extrabold text-primary break-words text-right">{activeSlot.label}</span>
                  </div>
                )}

                {isPerPerson ? (
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-foreground/80 mb-1 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 shrink-0 text-muted-foreground" /> Travelers
                    </label>
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-border bg-muted/40">
                      <span className="text-xs font-bold text-foreground">Adults</span>
                      {counter(adults, setAdults, 1, Math.max(1, maxTravelers - (childPriceActive ? children : 0)))}
                    </div>
                    {childPriceActive && (
                      <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-border bg-muted/40">
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-foreground block">Children</span>
                          <span className="text-[10px] text-muted-foreground font-medium">
                            {formatCurrency(selectedOption.childPrice as number, selectedOption.currency as any)} each
                          </span>
                        </div>
                        {counter(children, setChildren, 0, Math.max(0, maxTravelers - adults))}
                      </div>
                    )}
                    <p className="text-[10px] text-muted-foreground font-medium">
                      {minTravelers > 1 ? `Minimum ${minTravelers} guests · ` : ""}Up to {maxTravelers} guests
                    </p>
                    {belowMinimum && (
                      <p className="text-[11px] text-destructive font-bold">✕ Minimum {minTravelers} guests required</p>
                    )}
                  </div>
                ) : (
                  <div className="p-2.5 rounded-lg border border-border bg-muted/40 text-xs font-semibold text-foreground">
                    Private booking · up to {selectedOption.capacityMax} guests
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <Button
                  disabled={!canBook}
                  onClick={handleBook}
                  withFill={canBook}
                  className={cn(
                    "w-full min-h-14 h-auto py-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-[11px] sm:text-xs tracking-[0.12em] sm:tracking-[0.2em] shadow-xl shadow-primary/20",
                    !canBook && "bg-muted text-muted-foreground cursor-not-allowed border border-border"
                  )}
                >
                  {!dateOperates
                    ? "Not Operating On This Day"
                    : allSlotsClosed || dateWithinCutoff
                    ? "Cutoff Passed for Selected Date"
                    : !isDateAvailable
                    ? "Sold Out On This Date"
                    : insufficientSpots
                    ? "Not Enough Spots Available"
                    : belowMinimum
                    ? "Below Minimum Group Size"
                    : inCart
                    ? "Update Experience & Continue"
                    : instantConfirmation
                    ? "Book Experience"
                    : "Request Booking"}
                </Button>

                <Button
                  variant="secondary"
                  onClick={() => (isSaved ? removeFromShortlist(tripItem.id) : addToShortlist(tripItem))}
                  withFill={!isSaved}
                  className="w-full min-h-11 lg:min-h-10 h-auto py-2"
                >
                  <Heart className={cn("w-4 h-4", isSaved && "fill-destructive text-destructive")} />
                  {isSaved ? "Saved to Shortlist" : "Save to Shortlist"}
                </Button>
              </div>

              <div className="mt-6 pt-4 border-t border-border space-y-2 text-xs text-muted-foreground min-w-0">
                <div className="flex items-start gap-2 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-[color:var(--forest-green)] shrink-0" />
                  <span className="min-w-0 break-words">{cancelText}</span>
                </div>
                {!allowPayAtProperty && (
                  <div className="flex items-start gap-2 min-w-0">
                    <Check className="w-4 h-4 text-primary shrink-0" />
                    <span className="min-w-0 break-words">Online payment required to book</span>
                  </div>
                )}
                {!instantConfirmation && (
                  <div className="flex items-start gap-2 min-w-0">
                    <Info className="w-4 h-4 text-primary shrink-0" />
                    <span className="min-w-0 break-words">The host confirms your request after booking</span>
                  </div>
                )}
                {weatherText && (
                  <div className="flex items-start gap-2 min-w-0">
                    <CloudSun className="w-4 h-4 text-primary shrink-0" />
                    <span className="min-w-0 break-words">{weatherText}</span>
                  </div>
                )}
                {bookingCutoffHours > 0 && (
                  <div className="flex items-start gap-2 min-w-0">
                    <Check className="w-4 h-4 text-primary shrink-0" />
                    <span className="min-w-0 break-words">Book at least {bookingCutoffHours}h before the start</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
