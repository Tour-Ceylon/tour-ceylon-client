"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { PackageInPageNav } from "@/components/packages/PackageInPageNav";
import {
  DetailTopBar,
  PAGE_HEADER,
  PAGE_HEADER_BADGE,
  PAGE_HEADER_BADGE_SOFT,
  PAGE_HEADER_BADGE_ROW,
  PAGE_HEADER_META,
  PAGE_HEADER_META_ICON,
  PAGE_HEADER_SUBTITLE,
  PAGE_HEADER_TITLE,
} from "@/components/detail/DetailHero";
import { PhotoGallery, type PhotoGalleryImage } from "@/components/detail/PhotoGallery";
import { useTrip } from "@/context/TripContext";
import * as Accordion from "@radix-ui/react-accordion";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import {
  Calendar,
  Check,
  ChevronDown,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Clock,
  Navigation,
  Star,
  Users,
  Plane,
  PlaneTakeoff,
  Car,
  Compass,
  Binoculars,
  BedDouble,
  Utensils,
  Sun,
  Info,
  X,
  Tag,
  AlertTriangle,
  Backpack,
  Baby,
  Accessibility,
  FileText
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import {
  getClientPackageById,
  getGuestReviewsByListing,
  getListingAvailability,
  getReviewMetricsByListing,
} from "@/lib/api/services";
import type {
  CurrencyCode,
  GuestReviewResponse,
  PackageResponse,
  PackageDayBlock,
  ReviewMetricResponse,
} from "@/lib/api/types";
import { formatCategoryLabel, normalizePackage } from "@/lib/mappers/packages";
import { formatCurrency } from "@/lib/mappers/listings";
import { TAX_LABEL } from "@/lib/pricing/bookingTotals";
import {
  calculateTourPackagePrice,
  formatRoomAllocationLabel,
  getActivePaxTiers,
  lowestStartingTourRate,
  normalizeTourPricingConfig,
  resolveActiveHotelTier,
  suggestDefaultTourRooms,
  type TourRoomAllocation,
} from "@/lib/pricing/tourPricing";

// Helper Functions
function formatPrice(value?: number | null, currency = "USD"): string {
  if (value === undefined || value === null || isNaN(value) || value <= 0) {
    return "Custom Quote";
  }
  return formatCurrency(value, currency as CurrencyCode);
}

function formatDayNumber(day: number): string {
  return String(day).padStart(2, "0");
}

function formatLocalIsoDate(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function addDaysIso(isoDate: string, daysToAdd: number): string {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  dt.setUTCDate(dt.getUTCDate() + Math.max(0, daysToAdd));
  return dt.toISOString().slice(0, 10);
}

function normalizeDayStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item === "string") return item.trim();
      if (item && typeof item === "object") {
        const obj = item as Record<string, any>;
        return String(obj.title || obj.name || obj.label || obj.text || "").trim();
      }
      return "";
    })
    .filter(Boolean);
}

function formatDuration(minutes?: number | null): string {
  if (!minutes || minutes <= 0) return "";
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function cleanBlockTitle(title: string): string {
  if (!title) return "";
  let cleaned = title.trim();
  if (cleaned.toLowerCase().startsWith("new ")) {
    cleaned = cleaned.substring(4);
  }
  if (cleaned.toLowerCase().endsWith("block")) {
    cleaned = cleaned.substring(0, cleaned.length - 5);
  }
  // Add space before camelCase words
  cleaned = cleaned.replace(/([a-z])([A-Z])/g, "$1 $2");
  return cleaned.trim();
}

function formatDayTitle(dayNumber: number, title: string): string {
  if (!title) return `Day ${formatDayNumber(dayNumber)}`;
  const prefixRegex = new RegExp(`^Day\\s*0?${dayNumber}[\\s\\-—:]*`, 'i');
  let cleaned = title.replace(prefixRegex, '').trim();
  // Normalize legacy separators into clean standard pipe format
  cleaned = cleaned.replace(/\s*(?:->|–|—)\s*/g, ' | ');
  cleaned = cleaned.replace(/\s*\|\s*/g, ' | ');
  return cleaned ? `Day ${formatDayNumber(dayNumber)} — ${cleaned}` : `Day ${formatDayNumber(dayNumber)}`;
}

function getAccommodationLabel(day: any): string {
  if (day.overnight && typeof day.overnight === "string" && day.overnight.trim()) {
    return day.overnight.trim();
  }
  if (!day.accommodation) return "";
  return day.accommodation.hotelName || day.accommodation.note || "Accommodation TBC";
}

function getTransferSummary(day: any): string {
  const transferBlock = day.blocks?.find((b: any) => b.type === "transfer" || b.fromLabel || b.toLabel);
  if (transferBlock) {
    let summary = "";
    if (transferBlock.fromLabel && transferBlock.toLabel) {
      summary = `${transferBlock.fromLabel} → ${transferBlock.toLabel}`;
    } else if (transferBlock.fromLabel) {
      summary = `From ${transferBlock.fromLabel}`;
    } else if (transferBlock.toLabel) {
      summary = `To ${transferBlock.toLabel}`;
    }
    
    if (transferBlock.durationMinutes) {
      const dur = formatDuration(transferBlock.durationMinutes);
      summary = summary ? `${summary} • ${dur}` : dur;
    }
    if (summary) return summary;
  }
  return day.transferLabel || "";
}

const BlockIcon = ({ type }: { type: PackageDayBlock["type"] }) => {
  switch (type) {
    case "arrival": return <Plane className="w-4 h-4" />;
    case "departure": return <PlaneTakeoff className="w-4 h-4" />;
    case "transfer": return <Car className="w-4 h-4" />;
    case "sightseeing": return <MapPin className="w-4 h-4" />;
    case "activity": return <Compass className="w-4 h-4" />;
    case "safari": return <Binoculars className="w-4 h-4" />;
    case "hotel": return <BedDouble className="w-4 h-4" />;
    case "meal": return <Utensils className="w-4 h-4" />;
    case "leisure": return <Sun className="w-4 h-4" />;
    case "info": return <Info className="w-4 h-4" />;
    default: return <Info className="w-4 h-4" />;
  }
};

export function PackageDetailPage() {
  const params = useParams();
  const id = params?.id as string;
  const router = useRouter();
  const { addToCart } = useTrip();

  const [pkg, setPkg] = useState<PackageResponse | null>(null);
  const [reviews, setReviews] = useState<GuestReviewResponse[]>([]);
  const [metrics, setMetrics] = useState<ReviewMetricResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // State for the Day Accordion navigation
  const [activeDay, setActiveDay] = useState<string>("");

  // Interactive Pax & Room selection state for tiered LKR tour pricing
  const [selectedStartDate, setSelectedStartDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return formatLocalIsoDate(d);
  });
  const [selectedPax, setSelectedPax] = useState<number>(2);
  const [paxInput, setPaxInput] = useState<string>("2");
  const [selectedHotelTierId, setSelectedHotelTierId] = useState<string>("");
  const [selectedRooms, setSelectedRooms] = useState<TourRoomAllocation>({
    single: 0,
    double: 1,
    triple: 0,
  });
  const [showTierTable, setShowTierTable] = useState<boolean>(false);
  const [availabilityStatus, setAvailabilityStatus] = useState<
    "idle" | "checking" | "available" | "unavailable"
  >("idle");

  const tourPricingConfig = useMemo(
    () => normalizeTourPricingConfig((pkg as any)?.pricingConfig ?? (pkg as any)?.tour_detail?.pricing_config),
    [pkg]
  );

  const activeHotelTier = useMemo(
    () => (tourPricingConfig ? resolveActiveHotelTier(tourPricingConfig, selectedHotelTierId) : null),
    [tourPricingConfig, selectedHotelTierId]
  );

  const activePaxTiers = useMemo(
    () => (tourPricingConfig ? getActivePaxTiers(tourPricingConfig, activeHotelTier?.id) : []),
    [tourPricingConfig, activeHotelTier]
  );

  const durationDays = useMemo(() => {
    if (!pkg) return 1;
    if (typeof (pkg.duration as any) === "object" && (pkg.duration as any) !== null) {
      return Math.max(1, Number((pkg.duration as any).days) || 1);
    }
    return Math.max(1, Number(pkg.duration) || 1);
  }, [pkg]);

  const bookingCutoffHours = useMemo(() => {
    const extra = (pkg as any)?.extraDetails ?? (pkg as any)?.tour_detail?.extra_details ?? {};
    const raw = extra?.bookingCutoffHours ?? extra?.booking_cutoff_hours;
    if (raw === undefined || raw === null || raw === "") return 24;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 24;
  }, [pkg]);

  const minStartDate = useMemo(() => {
    const d = new Date(Date.now() + bookingCutoffHours * 3600 * 1000);
    return formatLocalIsoDate(d);
  }, [bookingCutoffHours]);

  useEffect(() => {
    if (selectedStartDate < minStartDate) {
      setSelectedStartDate(minStartDate);
    }
  }, [minStartDate, selectedStartDate]);

  const tourEndDate = useMemo(
    () => addDaysIso(selectedStartDate, Math.max(0, durationDays - 1)),
    [selectedStartDate, durationDays]
  );

  useEffect(() => {
    if (!pkg?.id || !selectedStartDate || !/^\d{4}-\d{2}-\d{2}$/.test(selectedStartDate)) {
      setAvailabilityStatus("idle");
      return;
    }
    let cancelled = false;
    setAvailabilityStatus("checking");
    getListingAvailability(String(pkg.id), selectedStartDate, tourEndDate)
      .then((res) => {
        if (cancelled) return;
        const hasBlocked = Boolean(
          res?.nights?.some((n) => {
            const st = String(n.status || "").toUpperCase();
            return n.available_units <= 0 || st === "SOLD_OUT" || st === "BLOCKED";
          })
        );
        setAvailabilityStatus(hasBlocked ? "unavailable" : "available");
      })
      .catch(() => {
        if (!cancelled) setAvailabilityStatus("idle");
      });
    return () => {
      cancelled = true;
    };
  }, [pkg?.id, selectedStartDate, tourEndDate]);

  const groupSizeMin = useMemo(() => {
    const raw = (pkg as any)?.groupSizeMin ?? (pkg as any)?.tour_detail?.group_size_min;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : null;
  }, [pkg]);

  const groupSizeMax = useMemo(() => {
    const raw = (pkg as any)?.groupSizeMax ?? (pkg as any)?.tour_detail?.group_size_max;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : null;
  }, [pkg]);

  const effectiveMinPax = groupSizeMin ?? 1;
  const effectiveMaxPax = useMemo(() => {
    const limits: number[] = [];
    if (groupSizeMax !== null) limits.push(groupSizeMax);
    if (tourPricingConfig?.maxOnlinePax) limits.push(tourPricingConfig.maxOnlinePax);
    return limits.length > 0 ? Math.min(...limits) : 500;
  }, [groupSizeMax, tourPricingConfig?.maxOnlinePax]);

  // Sync default hotel star tier when package loads
  useEffect(() => {
    if (!tourPricingConfig || !tourPricingConfig.hotelTiers.length) return;
    if (!tourPricingConfig.hotelTiers.some((ht) => ht.id === selectedHotelTierId)) {
      setSelectedHotelTierId(tourPricingConfig.hotelTiers[0].id);
    }
  }, [tourPricingConfig, selectedHotelTierId]);

  // Update pax and auto-fit rooms synchronously in one batch to prevent 1-frame warning flicker
  const applyPaxChange = (nextPax: number, syncInput = true) => {
    const clamped = Math.max(effectiveMinPax, Math.min(effectiveMaxPax, nextPax));
    setSelectedPax(clamped);
    if (syncInput) setPaxInput(String(clamped));
    if (tourPricingConfig) {
      setSelectedRooms(suggestDefaultTourRooms(clamped, tourPricingConfig));
    }
  };

  // Clamp pax to groupSizeMin/Max and auto-suggest valid rooms once package loads
  useEffect(() => {
    if (!pkg) return;
    const clamped = Math.max(effectiveMinPax, Math.min(effectiveMaxPax, selectedPax));
    if (clamped !== selectedPax) {
      setSelectedPax(clamped);
      setPaxInput(String(clamped));
    }
    if (tourPricingConfig) {
      setSelectedRooms(suggestDefaultTourRooms(clamped, tourPricingConfig));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pkg?.id, effectiveMinPax, effectiveMaxPax, tourPricingConfig]);

  const tourPriceBreakdown = useMemo(() => {
    if (!tourPricingConfig) return null;
    return calculateTourPackagePrice(tourPricingConfig, selectedPax, selectedRooms, activeHotelTier?.id);
  }, [tourPricingConfig, selectedPax, selectedRooms, activeHotelTier]);

  useEffect(() => {
    if (!id) return;

    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await getClientPackageById(id);
        setPkg(data);
        const resolvedId = data?.id || id;
        const [reviewsResult, metricsResult] = await Promise.allSettled([
          getGuestReviewsByListing(resolvedId),
          getReviewMetricsByListing(resolvedId),
        ]);
        setReviews(reviewsResult.status === "fulfilled" ? reviewsResult.value : []);
        setMetrics(metricsResult.status === "fulfilled" ? metricsResult.value : []);
        if (data.structuredItinerary && data.structuredItinerary.length > 0) {
          setActiveDay(`day-${data.structuredItinerary[0].day}`);
        } else if (data.itinerary && data.itinerary.length > 0) {
          setActiveDay(`day-${data.itinerary[0].day}`);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          setError("This package is unavailable or inactive.");
        } else {
          setError(err instanceof Error ? err.message : "Failed to load package");
        }
        setPkg(null);
      } finally {
        setIsLoading(false);
      }
    };

    void load();
  }, [id]);


  const handleDayClick = (dayId: string) => {
    setActiveDay(dayId);
    setTimeout(() => {
      const element = document.getElementById(dayId);
      if (element) {
        /* Same rule as the in-page nav: take the stop position from the
           element's own scroll-margin-top rather than a literal. The 100px
           this replaces predated the navbar's collapsed height and left the
           day tucked behind both the navbar and the section nav. */
        const offset = parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
        const y = element.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top: y, behavior: "smooth" });
      }
    }, 50);
  };

  const structuredDays = pkg?.structuredItinerary ?? [];
  const hasStructured = structuredDays.length > 0;

  const packageHotels = useMemo(() => {
    if (!hasStructured) return [];
    const hotelsMap = new Map();
    structuredDays.forEach(day => {
      if (day.accommodation && (day.accommodation.hotelName || day.accommodation.note)) {
         const key = day.accommodation.hotelName || day.accommodation.note;
         if (!hotelsMap.has(key)) {
           hotelsMap.set(key, { ...day.accommodation, day: day.day });
         }
      } else if (day.overnight && typeof day.overnight === "string" && day.overnight.trim()) {
         const key = day.overnight.trim();
         if (!hotelsMap.has(key)) {
           hotelsMap.set(key, { hotelName: `Overnight in ${key}`, day: day.day });
         }
      }
    });
    return Array.from(hotelsMap.values());
  }, [hasStructured, structuredDays]);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20 text-center text-muted-foreground">
        Loading package details...
      </div>
    );
  }

  if (error || !pkg) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20 text-center">
        <p className="text-destructive" style={{ fontSize: "1rem" }}>
          {error || "Package not found"}
        </p>
        <Button
          variant="link"
          onClick={() => router.push("/packages")}
          className="h-auto p-0 mt-3"
          style={{ fontSize: "0.875rem" }}
        >
          Back to packages
        </Button>
      </div>
    );
  }

  const normalizedPackage = normalizePackage(pkg);
  const pkgAny = pkg as any;
  const whatToBringList: string[] = Array.isArray(pkgAny.whatToBring)
    ? pkgAny.whatToBring.map((item: any) => String(item || "").trim()).filter(Boolean)
    : [];
  const hasTransportData = Boolean(
    pkg.quickFacts?.airportTransferIncluded ||
      pkgAny.pickupLocation ||
      pkgAny.dropoffLocation ||
      pkgAny.meetingPoint ||
      pkgAny.pickupAvailable ||
      pkgAny.dropoffAvailable ||
      pkgAny.pickupNotes ||
      pkgAny.dropoffNotes ||
      pkgAny.transportIncluded ||
      pkgAny.tour_detail?.pickup_location ||
      pkgAny.tour_detail?.dropoff_location ||
      (pkg.includes ?? []).some((item: any) => {
        const text =
          typeof item === "string"
            ? item
            : String(item?.title || item?.name || item?.text || "");
        return /transport|vehicle|chauffeur|driver|airport|transfer/i.test(text);
      })
  );
  const hasPoliciesData = Boolean(
    whatToBringList.length > 0 ||
      pkgAny.childPolicy ||
      pkgAny.accessibilityInfo ||
      pkgAny.cancellationPolicy
  );
  const visibleSections = [
    "overview",
    ...(pkg.destinations && pkg.destinations.length > 0 ? ["route"] : []),
    "itinerary",
    ...(packageHotels.length > 0 ? ["hotels"] : []),
    ...(hasTransportData ? ["transport"] : []),
    "inclusions",
    ...(hasPoliciesData ? ["policies"] : []),
    ...(reviews.length > 0 || metrics.length > 0 ? ["reviews"] : []),
    "faq",
  ];
  const isDateUnavailable = availabilityStatus === "unavailable";
  const groupSizeSummary = (() => {
    const tourLabel = pkgAny.tourType || (pkg.quickFacts?.privateTour === false ? "Small Group Tour" : "Private Tour");
    if (groupSizeMin && groupSizeMax) {
      return `${tourLabel} (${groupSizeMin}–${groupSizeMax} guests)`;
    }
    if (groupSizeMin) {
      return `${tourLabel} (Min ${groupSizeMin} guests)`;
    }
    if (groupSizeMax) {
      return `${tourLabel} (Up to ${groupSizeMax} guests)`;
    }
    return tourLabel;
  })();

  /* The photos, mapped here rather than taken from `normalizedPackage.gallery`.
     The package shim builds `gallery` as an array of URL *strings*
     (services.ts, shimListingToPackage) while `normalizePackageGallery` expects
     objects with a `url`, so the normalised gallery comes back empty and the
     page would show only the cover image — one photo out of the six the API
     returns for every tour. Reading the raw field here keeps the mappers
     untouched. Both shapes are handled in case that is ever reconciled. */
  const galleryPhotos: PhotoGalleryImage[] = (() => {
    const raw = ((pkg as any).gallery ?? []) as unknown[];
    const mapped = raw
      .map((item, index): PhotoGalleryImage | null => {
        if (typeof item === "string") {
          return item.trim() ? { id: `photo-${index}`, url: item, alt: null } : null;
        }
        const media = item as Record<string, any> | null;
        const url = media?.url || media?.secure_url;
        if (!url) return null;
        return {
          id: String(media?.id ?? `photo-${index}`),
          url,
          alt: media?.alt_text ?? media?.alt ?? null,
        };
      })
      .filter((photo): photo is PhotoGalleryImage => photo !== null);

    if (mapped.length > 0) return mapped;
    return normalizedPackage.image
      ? [{ id: "cover", url: normalizedPackage.image, alt: null }]
      : [];
  })();

  return (
    <div className="min-h-screen bg-background">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      <DetailTopBar label="Back to packages" onClick={() => router.push("/packages")} />

      {/* 1. HEADER — the same badges, name, summary and route facts the hero
          overlaid on the photograph, now on the page background. */}
      <div className={PAGE_HEADER}>
        <div className={PAGE_HEADER_BADGE_ROW}>
          <span className={PAGE_HEADER_BADGE}>{formatCategoryLabel(pkg.category)}</span>
          {pkg.tripStyle && <span className={PAGE_HEADER_BADGE_SOFT}>{pkg.tripStyle}</span>}
        </div>
        <h1 className={PAGE_HEADER_TITLE}>{pkg.name}</h1>
        {pkg.summary && <p className={PAGE_HEADER_SUBTITLE}>{pkg.summary}</p>}
        <div className={PAGE_HEADER_META}>
          <span className="flex items-center gap-2 min-w-0">
            <Calendar className={PAGE_HEADER_META_ICON} />
            <span className="font-bold text-foreground min-w-0 break-words">
              {pkg.nights ? `${pkg.nights} Nights / ` : ""}{durationDays} Days
            </span>
          </span>
          <span className="flex items-start sm:items-center gap-2 min-w-0">
            <Navigation className={`${PAGE_HEADER_META_ICON} mt-0.5 sm:mt-0`} />
            <span className="min-w-0 break-words">{pkg.route}</span>
          </span>
        </div>
      </div>

      {/* 2. GALLERY — the shared one, replacing the single hero photograph and
          the Embla carousel that paged it. */}
      <div className="mb-6">
        <PhotoGallery images={galleryPhotos} title={pkg.name} />
      </div>

      <div className="grid lg:grid-cols-3 gap-8 lg:gap-12 mt-6">
        <div className="lg:col-span-2 min-w-0 space-y-12">
          <PackageInPageNav visibleSections={visibleSections} />
          
          {/* 3. OVERVIEW */}
          <div id="overview" className="scroll-mt-[var(--navbar-pinned-anchor)]">
            <div className="bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border mb-8">
              <h2 className="text-2xl font-bold text-foreground mb-4">Overview</h2>
              <p className="text-muted-foreground leading-relaxed text-lg">{pkg.description}</p>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-muted/40 p-4 rounded-xl border border-border/60 flex flex-col justify-center">
                <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider mb-1">Duration</div>
                <div className="text-sm font-semibold text-primary break-words">
                  {pkg.nights ? `${pkg.nights} Nights / ` : ""}{durationDays} Days
                </div>
              </div>
              <div className="bg-muted/40 p-4 rounded-xl border border-border/60 flex flex-col justify-center">
                <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider mb-1">Tour Type</div>
                <div className="text-sm font-semibold text-primary break-words">{formatCategoryLabel(pkg.category)}</div>
              </div>
              {pkg.tripStyle && (
                <div className="bg-muted/40 p-4 rounded-xl border border-border/60 flex flex-col justify-center">
                  <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider mb-1">Pace / Style</div>
                  <div className="text-sm font-semibold text-primary break-words">{pkg.tripStyle}</div>
                </div>
              )}
              {(pkg.quickFacts?.privateTour !== undefined || pkgAny.tourType || groupSizeMin || groupSizeMax) && (
                <div className="bg-muted/40 p-4 rounded-xl border border-border/60 flex flex-col justify-center">
                  <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider mb-1">Group Size</div>
                  <div className="text-sm font-semibold text-primary break-words">{groupSizeSummary}</div>
                </div>
              )}
              {pkgAny.guideType && (
                <div className="bg-muted/40 p-4 rounded-xl border border-border/60 flex flex-col justify-center">
                  <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider mb-1">Guide & Languages</div>
                  <div className="text-sm font-semibold text-primary break-words">{pkgAny.guideType}</div>
                </div>
              )}
              {pkg.startLocation && (
                <div className="bg-muted/40 p-4 rounded-xl border border-border/60 flex flex-col justify-center">
                  <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider mb-1">Starts In</div>
                  <div className="text-sm font-semibold text-primary break-words">{pkg.startLocation}</div>
                </div>
              )}
              {pkg.endLocation && (
                <div className="bg-muted/40 p-4 rounded-xl border border-border/60 flex flex-col justify-center">
                  <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider mb-1">Ends In</div>
                  <div className="text-sm font-semibold text-primary break-words">{pkg.endLocation}</div>
                </div>
              )}
            </div>
          </div>

          {/* 4. ROUTE FLOW */}
          {pkg.destinations && pkg.destinations.length > 0 && (
            <div id="route" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border">
              <h2 className="text-2xl font-bold text-foreground mb-8">Journey Route</h2>
              
              <div className="relative">
                 <div className="absolute top-[20px] left-0 right-0 h-1 bg-primary/10 rounded-full hidden sm:block" />
                 <div className="flex flex-col sm:flex-row sm:flex-wrap gap-6 sm:gap-x-2 sm:gap-y-6 justify-between relative z-10">
                   {pkg.destinations.map((dest, i) => (
                     <div key={i} className="flex sm:flex-col items-center gap-4 sm:gap-3 text-center group min-w-0 sm:grow sm:basis-24">
                        <div className="w-10 h-10 rounded-full bg-card border-2 border-primary flex items-center justify-center font-bold text-primary shadow-sm group-hover:bg-primary group-hover:text-primary-foreground transition-colors shrink-0">
                          {i + 1}
                        </div>
                        <div className="text-sm font-bold text-foreground min-w-0 break-words">{dest.name}</div>
                     </div>
                   ))}
                 </div>
              </div>
            </div>
          )}

          {/* 5. HIGHLIGHTS */}
          {pkg.highlights && pkg.highlights.length > 0 && (
            <div className="bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border">
              <h2 className="text-2xl font-bold text-foreground mb-6">Package Highlights</h2>
              <ul className="grid sm:grid-cols-2 gap-y-4 gap-x-6">
                {pkg.highlights.map((h, i) => {
                  const hObj = h as any;
                  const title = typeof hObj === "object" && hObj !== null ? hObj.title || hObj.name || "" : String(h);
                  const desc = typeof hObj === "object" && hObj !== null ? hObj.description : null;
                  return (
                    <li key={i} className="flex items-start gap-3 text-sm font-medium text-foreground/80 min-w-0 break-words">
                      <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-foreground">{title}</span>
                        {desc && <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{desc}</p>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* 6. DETAILED ITINERARY */}
          <div id="itinerary" className="scroll-mt-[var(--navbar-pinned-anchor)]">
            <h2 className="text-2xl font-bold text-foreground mb-6">Detailed Itinerary</h2>
            
            {hasStructured ? (
              <>
                {/* Horizontal Day Selector */}
                <div className="flex min-w-0 max-w-full overflow-x-auto pb-4 mb-6 gap-2 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                  {structuredDays.map(day => {
                    const dayId = `day-${day.day}`;
                    const isActive = activeDay === dayId;
                    return (
                      <button
                        key={day.day}
                        onClick={() => handleDayClick(dayId)}
                        className={`shrink-0 h-10 px-5 rounded-full text-sm font-bold transition-all border ${
                          isActive 
                            ? "bg-primary border-primary text-primary-foreground shadow-sm" 
                            : "bg-card border-border text-muted-foreground hover:bg-muted/40"
                        }`}
                      >
                        Day {formatDayNumber(day.day)}
                      </button>
                    );
                  })}
                </div>

                <Accordion.Root type="single" value={activeDay} onValueChange={setActiveDay} collapsible className="space-y-4">
                  {structuredDays.map((day) => {
                    const dayId = `day-${day.day}`;
                    const accLabel = getAccommodationLabel(day);
                    const transSummary = getTransferSummary(day);
                    const dayMeals = normalizeDayStringList((day as any).meals);
                    const dayActivities = normalizeDayStringList((day as any).activities);
                    
                    return (
                      <Accordion.Item key={day.day} value={dayId} id={dayId} className="bg-card rounded-[var(--radius-card)] border border-border shadow-sm overflow-hidden scroll-mt-[var(--navbar-pinned-anchor)] data-[state=open]:border-primary/40 transition-colors">
                        <Accordion.Trigger className="w-full text-left px-5 py-5 sm:px-6 sm:py-6 group hover:bg-primary/[0.02] transition-colors focus:outline-none">
                          <div className="flex items-start sm:items-center justify-between gap-4">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-4 w-full min-w-0 pr-2">
                              <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold shrink-0 group-data-[state=open]:bg-primary group-data-[state=open]:text-primary-foreground transition-colors">
                                {formatDayNumber(day.day)}
                              </div>
                              <div className="flex-1 min-w-0">
                                <h3 className="text-lg font-bold text-foreground leading-tight break-words group-hover:text-primary group-data-[state=open]:text-primary transition-colors mb-1.5">
                                  {formatDayTitle(day.day, day.title)}
                                </h3>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground font-medium min-w-0 [&>*]:min-w-0 [&>*]:max-w-full">
                                  {day.destination && (
                                    <span className="flex items-center gap-1.5 min-w-0"><MapPin className="w-3.5 h-3.5 shrink-0" /> <span className="min-w-0 break-words">{day.destination}</span></span>
                                  )}
                                  {transSummary && (
                                    <span className="flex items-center gap-1.5 min-w-0"><Car className="w-3.5 h-3.5 shrink-0" /> <span className="min-w-0 break-words">{transSummary}</span></span>
                                  )}
                                  {accLabel && (
                                    <span className="flex items-center gap-1.5 min-w-0"><BedDouble className="w-3.5 h-3.5 shrink-0" /> <span className="min-w-0 truncate">Overnight: {accLabel}</span></span>
                                  )}
                                  {dayMeals.length > 0 && (
                                    <span className="flex items-center gap-1.5 min-w-0"><Utensils className="w-3.5 h-3.5 shrink-0" /> <span className="min-w-0 break-words">{dayMeals.join(", ")}</span></span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <ChevronDown className="w-5 h-5 text-muted-foreground transition-transform duration-300 group-data-[state=open]:rotate-180 shrink-0 mt-3 sm:mt-0" />
                          </div>
                        </Accordion.Trigger>
                        
                        <Accordion.Content className="overflow-hidden data-[state=open]:animate-[accordion-down_200ms_ease-out] data-[state=closed]:animate-[accordion-up_200ms_ease-out]">
                          <div className="px-5 pb-8 pt-2 sm:px-8 border-t border-border/50">
                            
                            {/* Route / Transfer explicitly */}
                            {transSummary && (
                              <div className="mb-6 mt-4 flex flex-wrap items-center gap-2 text-primary font-bold text-sm min-w-0 break-words">
                                <Car className="w-4 h-4 shrink-0" /> Transfer: {transSummary}
                              </div>
                            )}
                            
                            {/* Date / Overview */}
                            {day.dateLabel && (
                              <p className="text-sm font-bold text-muted-foreground mb-2">{day.dateLabel}</p>
                            )}
                            {(() => {
                              const dayText = day.description || day.overview;
                              if (dayText) {
                                return (
                                  <div className="text-foreground/85 leading-relaxed text-[15px] mb-6 space-y-3 font-normal">
                                    {dayText.split(/\n+/).map((para: string, pi: number) => (
                                      <p key={pi}>{para.trim()}</p>
                                    ))}
                                  </div>
                                );
                              }
                              if (day.blocks && day.blocks.length > 0) {
                                return (
                                  <p className="text-foreground/80 leading-relaxed mb-6">
                                    {day.blocks.map(b => cleanBlockTitle(b.title)).filter(Boolean).join(". ")}
                                  </p>
                                );
                              }
                              return null;
                            })()}

                            {/* Meals Included Badges */}
                            {dayMeals.length > 0 && (
                              <div className="mb-6 flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider mr-1">
                                  <Utensils className="w-3.5 h-3.5 text-primary shrink-0" />
                                  Meals:
                                </span>
                                {dayMeals.map((meal, mi) => (
                                  <span
                                    key={`${meal}-${mi}`}
                                    className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20"
                                  >
                                    {meal}
                                  </span>
                                ))}
                              </div>
                            )}

                            {/* Key Activities / Stops */}
                            {dayActivities.length > 0 && (
                              <div className="mb-6 p-4 rounded-2xl bg-muted/30 border border-border/60">
                                <div className="flex items-center gap-2 text-xs font-bold text-foreground uppercase tracking-wider mb-3">
                                  <Compass className="w-4 h-4 text-primary shrink-0" />
                                  <span>Key Activities & Stops</span>
                                </div>
                                <ul className="grid sm:grid-cols-2 gap-2.5">
                                  {dayActivities.map((act, ai) => (
                                    <li key={ai} className="flex items-start gap-2 text-sm text-foreground/85 font-medium min-w-0 break-words">
                                      <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                                      <span className="min-w-0 break-words">{act}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {/* Blocks */}
                            {day.blocks && day.blocks.length > 0 && (
                              <div className="space-y-6 mb-8">
                                {day.blocks.map((block, bi) => (
                                  <div key={bi} className="flex gap-4 items-start">
                                    <div className="w-10 h-10 rounded-2xl bg-secondary flex items-center justify-center shrink-0">
                                      <BlockIcon type={block.type} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex flex-wrap items-center gap-2 mb-1 min-w-0">
                                        <h4 className="font-bold text-foreground min-w-0 break-words">{cleanBlockTitle(block.title)}</h4>
                                        {block.badges?.map(b => (
                                          <span key={b} className="px-2 py-0.5 bg-primary/10 text-primary text-[10px] font-bold rounded-full uppercase tracking-wider">{b}</span>
                                        ))}
                                      </div>
                                      {block.description && (
                                        <p className="text-sm text-muted-foreground leading-relaxed break-words">{block.description}</p>
                                      )}
                                      {(block.fromLabel || block.toLabel) && block.type !== 'transfer' && (
                                        <div className="mt-2 text-xs font-bold text-primary flex flex-wrap items-center gap-2 min-w-0 break-words">
                                          <Navigation className="w-3 h-3 shrink-0" />
                                          {block.fromLabel} {block.toLabel ? `→ ${block.toLabel}` : ""}
                                          {block.durationMinutes && <span className="text-muted-foreground font-normal">({formatDuration(block.durationMinutes)})</span>}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Overnight Stay */}
                            {(day.overnight || (day.accommodation && (day.accommodation.hotelName || day.accommodation.note))) && (
                              <div className="mt-8">
                                <div className="flex items-start sm:items-center gap-4 bg-muted/20 border border-border/50 rounded-2xl p-5">
                                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-1 sm:mt-0">
                                    <BedDouble className="w-5 h-5 text-primary" />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2 mb-1">
                                      <p className="text-[10px] font-black text-primary uppercase tracking-widest">Overnight Stay</p>
                                      {activeHotelTier && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary">
                                          <Star className="w-2.5 h-2.5 fill-accent text-accent" />
                                          {activeHotelTier.stars}★ Hotel
                                        </span>
                                      )}
                                    </div>
                                    <p className="font-bold text-foreground text-lg mb-1.5 break-words">
                                      {day.overnight || day.accommodation?.hotelName || "Accommodation TBC"}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground min-w-0 [&>*]:min-w-0 [&>*]:max-w-full [&>*]:break-words">
                                      {day.accommodation?.roomType && (
                                        <span className="flex items-center gap-1.5"><Tag className="w-3.5 h-3.5 shrink-0"/> Room: <span className="font-medium text-foreground">{day.accommodation.roomType}</span></span>
                                      )}
                                      {day.accommodation?.mealBasis && (
                                        <span className="flex items-center gap-1.5"><Utensils className="w-3.5 h-3.5 shrink-0"/> Meals: <span className="font-medium text-foreground">{day.accommodation.mealBasis}</span></span>
                                      )}
                                    </div>
                                    {day.accommodation?.note && (
                                      <p className="text-sm text-muted-foreground mt-3 italic bg-card p-3 rounded-xl border border-border/50 break-words">{day.accommodation.note}</p>
                                    )}
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Media */}
                            {day.media && day.media.length > 0 && (
                              <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 gap-4">
                                {day.media.map((m, i) => (
                                  <div key={i} className="aspect-[4/3] rounded-2xl overflow-hidden bg-muted relative shadow-sm">
                                    <ImageWithFallback
                                      src={m.url}
                                      alt={m.altText || `Day ${day.day} highlight`}
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </Accordion.Content>
                      </Accordion.Item>
                    );
                  })}
                </Accordion.Root>
              </>
            ) : (
              <Accordion.Root type="single" value={activeDay} onValueChange={setActiveDay} collapsible className="space-y-4">
                {pkg.itinerary.map((day) => {
                  const dayId = `day-${day.day}`;
                  return (
                    <Accordion.Item key={day.day} value={dayId} id={dayId} className="bg-card rounded-[var(--radius-card)] border border-border shadow-sm overflow-hidden scroll-mt-[var(--navbar-pinned-anchor)] data-[state=open]:border-primary/40 transition-colors">
                      <Accordion.Trigger className="flex items-center gap-4 w-full px-5 py-5 sm:px-6 sm:py-6 text-left hover:bg-primary/[0.02] transition-colors group">
                        <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold shrink-0 group-data-[state=open]:bg-primary group-data-[state=open]:text-primary-foreground transition-colors">
                          {formatDayNumber(day.day)}
                        </div>
                        <div className="flex-1 min-w-0">
                           <span className="font-bold text-lg leading-tight block mb-1 break-words">{formatDayTitle(day.day, day.title)}</span>
                           <span className="text-sm text-muted-foreground line-clamp-1">{day.description}</span>
                        </div>
                        <ChevronDown className="w-5 h-5 shrink-0 text-muted-foreground transition-transform duration-300 group-data-[state=open]:rotate-180" />
                      </Accordion.Trigger>
                      <Accordion.Content className="overflow-hidden data-[state=open]:animate-[accordion-down_200ms_ease-out] data-[state=closed]:animate-[accordion-up_200ms_ease-out]">
                        <div className="px-6 pb-6 pt-2 text-foreground/80 leading-relaxed">
                          <p>{day.description}</p>
                          {normalizeDayStringList((day as any).meals).length > 0 && (
                            <div className="mt-4 flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground uppercase tracking-wider mr-1">
                                <Utensils className="w-3.5 h-3.5 text-primary shrink-0" />
                                Meals:
                              </span>
                              {normalizeDayStringList((day as any).meals).map((meal, mi) => (
                                <span
                                  key={`${meal}-${mi}`}
                                  className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20"
                                >
                                  {meal}
                                </span>
                              ))}
                            </div>
                          )}
                          {normalizeDayStringList((day as any).activities).length > 0 && (
                            <div className="mt-4 p-4 rounded-2xl bg-muted/30 border border-border/60">
                              <div className="flex items-center gap-2 text-xs font-bold text-foreground uppercase tracking-wider mb-2.5">
                                <Compass className="w-4 h-4 text-primary shrink-0" />
                                <span>Key Activities & Stops</span>
                              </div>
                              <ul className="grid sm:grid-cols-2 gap-2">
                                {normalizeDayStringList((day as any).activities).map((act, ai) => (
                                  <li key={ai} className="flex items-start gap-2 text-sm text-foreground/85 font-medium min-w-0 break-words">
                                    <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                                    <span className="min-w-0 break-words">{act}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {day.overnight && (
                            <div className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-primary bg-primary/10 border border-primary/20 px-3.5 py-1.5 rounded-full">
                              <BedDouble className="w-3.5 h-3.5" />
                              <span>Overnight Stay: {day.overnight}</span>
                            </div>
                          )}
                        </div>
                      </Accordion.Content>
                    </Accordion.Item>
                  );
                })}
              </Accordion.Root>
            )}
          </div>

          {/* HOTELS INCLUDED */}
          {packageHotels.length > 0 && (
            <div id="hotels" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border mt-12 mb-12">
              <h2 className="text-2xl font-bold text-foreground mb-6">Where You'll Stay</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {packageHotels.map((hotel, i) => (
                  <div key={i} className="flex gap-4 p-5 rounded-2xl border border-border bg-muted/40 hover:border-primary/30 transition-colors">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                       <BedDouble className="w-5 h-5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-foreground mb-1.5 leading-tight break-words">{hotel.hotelName || "Accommodation TBC"}</h3>
                      <div className="space-y-1.5 text-xs font-semibold text-muted-foreground min-w-0">
                         {hotel.roomType && <div className="flex items-center gap-1.5 min-w-0"><Tag className="w-3.5 h-3.5 shrink-0" /> <span className="min-w-0 break-words">{hotel.roomType}</span></div>}
                         {hotel.mealBasis && <div className="flex items-center gap-1.5 min-w-0"><Utensils className="w-3.5 h-3.5 shrink-0" /> <span className="min-w-0 break-words">{hotel.mealBasis}</span></div>}
                         <div className="flex items-center gap-1.5 min-w-0"><Star className="w-3.5 h-3.5 shrink-0 text-accent" /> Comfort Level</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TRANSPORT & LOGISTICS — only render when transport/pickup/dropoff/meeting data is present */}
          {hasTransportData && (
            <div id="transport" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border mb-12">
              <h2 className="text-2xl font-bold text-foreground mb-6">Transport & Logistics</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="flex items-start gap-4 p-5 bg-muted/40 rounded-2xl border border-border/60">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                    <Car className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-foreground mb-1 break-words">
                      {pkgAny.tourType === "Small Group Tour" ? "Air-Conditioned Transport" : "Private Vehicle"}
                    </div>
                    <div className="text-xs text-muted-foreground font-medium leading-relaxed">
                      Air-conditioned comfort throughout the entire journey.
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-4 p-5 bg-muted/40 rounded-2xl border border-border/60">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                    <Users className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-foreground mb-1 break-words">Chauffeur Guide</div>
                    <div className="text-xs text-muted-foreground font-medium leading-relaxed break-words">
                      {pkgAny.guideType || "Professional, English-speaking dedicated guide."}
                    </div>
                  </div>
                </div>
                {pkgAny.meetingPoint && (
                  <div className="flex items-start gap-4 p-5 bg-muted/40 rounded-2xl border border-border/60">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                      <MapPin className="w-5 h-5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-foreground mb-1 break-words">Meeting Point</div>
                      <div className="text-xs text-muted-foreground font-medium leading-relaxed break-words">{pkgAny.meetingPoint}</div>
                    </div>
                  </div>
                )}
                {(pkgAny.pickupAvailable || pkgAny.pickupNotes) && (
                  <div className="flex items-start gap-4 p-5 bg-muted/40 rounded-2xl border border-border/60">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                      <Navigation className="w-5 h-5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-foreground mb-1 break-words">Pickup</div>
                      <div className="text-xs text-muted-foreground font-medium leading-relaxed break-words">
                        {pkgAny.pickupNotes || "Hotel or airport pickup available."}
                      </div>
                    </div>
                  </div>
                )}
                {(pkgAny.dropoffAvailable || pkgAny.dropoffNotes) && (
                  <div className="flex items-start gap-4 p-5 bg-muted/40 rounded-2xl border border-border/60">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                      <PlaneTakeoff className="w-5 h-5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-foreground mb-1 break-words">Drop-off</div>
                      <div className="text-xs text-muted-foreground font-medium leading-relaxed break-words">
                        {pkgAny.dropoffNotes || "Hotel or airport drop-off available."}
                      </div>
                    </div>
                  </div>
                )}
                {pkg.quickFacts?.airportTransferIncluded && (
                  <div className="flex items-start gap-4 p-5 bg-muted/40 rounded-2xl border border-border/60">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                      <Plane className="w-5 h-5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-foreground mb-1 break-words">Airport Transfers</div>
                      <div className="text-xs text-muted-foreground font-medium leading-relaxed">Pickup and drop-off directly at the airport.</div>
                    </div>
                  </div>
                )}
                <div className="flex items-start gap-4 p-5 bg-muted/40 rounded-2xl border border-border/60">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                    <ShieldCheck className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-foreground mb-1 break-words">All Transport Costs</div>
                    <div className="text-xs text-muted-foreground font-medium leading-relaxed">Fuel, parking, highway tolls are fully covered.</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 7. INCLUDED / EXCLUDED */}
          <div id="inclusions" className="scroll-mt-[var(--navbar-pinned-anchor)] grid md:grid-cols-2 gap-6 bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border mb-12">
            <div>
              <h3 className="text-foreground font-bold text-lg mb-6 flex items-center gap-2">
                <Check className="w-5 h-5 text-[color:var(--forest-green)]" /> What's Included
              </h3>
              <ul className="space-y-3">
                {pkg.includes.map((item, i) => {
                  const itm = item as any;
                  const text = typeof itm === "object" && itm !== null ? itm.title || itm.name || itm.text || JSON.stringify(itm) : String(item);
                  return (
                    <li key={i} className="flex items-start gap-3 text-foreground/80 text-sm font-medium min-w-0 break-words">
                      <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[var(--forest-green)] shrink-0" /> {text}
                    </li>
                  );
                })}
              </ul>
            </div>
            <div>
              <h3 className="text-foreground font-bold text-lg mb-6 flex items-center gap-2">
                <X className="w-5 h-5 text-destructive" /> What's Excluded
              </h3>
              <ul className="space-y-3">
                {(() => {
                  const pkgAny = pkg as any;
                  const exclusionsList: any[] = pkgAny.exclusions?.length > 0 ? pkgAny.exclusions : (pkgAny.excluded?.length > 0 ? pkgAny.excluded : pkgAny.excludes || []);
                  if (exclusionsList.length === 0) {
                    return <li className="text-muted-foreground text-sm font-medium italic">No exclusions specified</li>;
                  }
                  return exclusionsList.map((item: any, i: number) => {
                    const itm = item as any;
                    const text = typeof itm === "object" && itm !== null ? itm.title || itm.name || itm.text || JSON.stringify(itm) : String(item);
                    return (
                      <li key={i} className="flex items-start gap-3 text-foreground/80 text-sm font-medium min-w-0 break-words">
                        <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-destructive shrink-0" /> {text}
                      </li>
                    );
                  });
                })()}
              </ul>
            </div>
          </div>

          {/* 7b. KNOW BEFORE YOU GO & POLICIES */}
          {hasPoliciesData && (
            <div id="policies" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border mb-12">
              <h2 className="text-2xl font-bold text-foreground mb-6">Know Before You Go & Policies</h2>
              <div className="grid md:grid-cols-2 gap-6">
                {whatToBringList.length > 0 && (
                  <div className="p-5 bg-muted/40 rounded-2xl border border-border/60">
                    <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                      <Backpack className="w-4 h-4 text-primary shrink-0" /> What to Bring
                    </h3>
                    <ul className="space-y-2">
                      {whatToBringList.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-xs font-medium text-foreground/80 min-w-0 break-words">
                          <Check className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {pkgAny.cancellationPolicy && (
                  <div className="p-5 bg-muted/40 rounded-2xl border border-border/60">
                    <h3 className="text-sm font-bold text-foreground mb-2 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-primary shrink-0" /> Cancellation Policy
                    </h3>
                    <p className="text-xs text-muted-foreground font-medium leading-relaxed break-words">
                      {pkgAny.cancellationPolicy}
                    </p>
                  </div>
                )}
                {pkgAny.childPolicy && (
                  <div className="p-5 bg-muted/40 rounded-2xl border border-border/60">
                    <h3 className="text-sm font-bold text-foreground mb-2 flex items-center gap-2">
                      <Baby className="w-4 h-4 text-primary shrink-0" /> Child Policy
                    </h3>
                    <p className="text-xs text-muted-foreground font-medium leading-relaxed break-words">
                      {pkgAny.childPolicy}
                    </p>
                  </div>
                )}
                {pkgAny.accessibilityInfo && (
                  <div className="p-5 bg-muted/40 rounded-2xl border border-border/60">
                    <h3 className="text-sm font-bold text-foreground mb-2 flex items-center gap-2">
                      <Accessibility className="w-4 h-4 text-primary shrink-0" /> Accessibility Information
                    </h3>
                    <p className="text-xs text-muted-foreground font-medium leading-relaxed break-words">
                      {pkgAny.accessibilityInfo}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* REVIEWS SECTION — only render when real reviews or metrics exist */}
          {(reviews.length > 0 || metrics.length > 0) && (() => {
            const avgScore =
              metrics.length > 0
                ? metrics.reduce((acc, m) => acc + (Number(m.score) || 0), 0) / metrics.length
                : reviews.reduce((acc, r) => acc + Number((r as any).rating ?? (r as any).score ?? 5), 0) /
                  reviews.length;
            return (
              <div id="reviews" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border mb-12">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-4">
                  <h2 className="text-2xl font-bold text-foreground">Traveler Reviews</h2>
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="flex flex-col text-right min-w-0">
                      <span className="text-sm font-bold text-primary">Guest Rating</span>
                      <span className="text-xs text-muted-foreground font-medium">
                        {reviews.length} verified {reviews.length === 1 ? "review" : "reviews"}
                      </span>
                    </div>
                    {Number.isFinite(avgScore) && avgScore > 0 && (
                      <div className="bg-primary text-primary-foreground w-12 h-12 shrink-0 flex items-center justify-center rounded-xl text-xl font-extrabold shadow-md">
                        {avgScore.toFixed(1)}
                      </div>
                    )}
                  </div>
                </div>

                {metrics.length > 0 && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-y-6 gap-x-4 sm:gap-x-8 mb-8 pb-8 border-b border-border/60">
                    {metrics.map((metric) => (
                      <div key={metric.id}>
                        <div className="flex justify-between gap-2 text-sm font-bold text-foreground/80 mb-2">
                          <span>{metric.label}</span>
                          <span>{metric.score.toFixed(1)}</span>
                        </div>
                        <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full"
                            style={{ width: `${(metric.score / 5) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {reviews.length > 0 && (
                  <div className="grid sm:grid-cols-2 gap-4">
                    {reviews.slice(0, 4).map((review) => {
                      const rawRating = Number((review as any).rating ?? (review as any).score ?? 5);
                      const starCount = Number.isFinite(rawRating)
                        ? Math.max(1, Math.min(5, Math.round(rawRating)))
                        : 5;
                      return (
                        <div key={review.id} className="p-6 rounded-2xl border border-border bg-muted/40 relative overflow-hidden group hover:border-primary/20 transition-all">
                          <div className="flex items-center gap-1 mb-3">
                            {[...Array(5)].map((_, j) => (
                              <Star
                                key={j}
                                className={`w-3.5 h-3.5 ${j < starCount ? "fill-accent text-accent" : "text-muted-foreground/30"}`}
                              />
                            ))}
                          </div>
                          <p className="text-sm text-foreground/80 font-medium italic mb-4 leading-relaxed">"{review.quote}"</p>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs font-bold text-foreground min-w-0 break-words">— {review.author}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* FAQ SECTION */}
          <div id="faq" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border">
            <h2 className="text-2xl font-bold text-foreground mb-6">Frequently Asked Questions</h2>
            <Accordion.Root type="single" collapsible className="space-y-4">
              {[
                ...(pkg.quickFacts?.airportTransferIncluded
                  ? [{ q: "Is airport pickup included?", a: "Yes, airport pickup and drop-off are included in this package." }]
                  : []),
                { q: "Can this package be customized?", a: "Absolutely! You can use the 'Get Custom Quote' button to request modifications to the itinerary, hotels, or duration." },
                { q: "Is this a private tour?", a: pkg.quickFacts?.privateTour === false ? "This tour may include shared group segments. Check the itinerary or request a custom quote for a private arrangement." : "Yes, this is a private tour exclusively for you and your group with a dedicated chauffeur guide." },
                { q: "Are hotels and meals included?", a: "Accommodation is included as per the itinerary. Check the What's Included section for meal plan details, or request meal upgrades via a custom quote." },
                { q: "How does booking work?", a: "Pick your dates and travellers, then pay online at checkout. Your confirmation arrives by email." }
              ].map((faq, i) => (
                <Accordion.Item key={i} value={`faq-${i}`} className="bg-card rounded-2xl border border-border overflow-hidden shadow-sm">
                  <Accordion.Trigger className="w-full flex items-center justify-between gap-2 p-5 text-left font-bold text-foreground hover:text-primary transition-colors group focus:outline-none">
                    <span className="min-w-0 break-words">{faq.q}</span>
                    <ChevronDown className="w-5 h-5 text-muted-foreground/70 group-data-[state=open]:rotate-180 transition-transform shrink-0" />
                  </Accordion.Trigger>
                  <Accordion.Content className="overflow-hidden data-[state=open]:animate-[accordion-down_200ms_ease-out] data-[state=closed]:animate-[accordion-up_200ms_ease-out]">
                    <div className="px-5 pb-5 pt-1 text-sm text-muted-foreground font-medium leading-relaxed">
                      {faq.a}
                    </div>
                  </Accordion.Content>
                </Accordion.Item>
              ))}
            </Accordion.Root>
          </div>
          
        </div>

        {/* 8. SIDEBAR - STICKY BOOKING CARD */}
        <div className="min-w-0 space-y-6">
          <div className="lg:sticky lg:top-[calc(var(--navbar-pinned-top)_+_1.5rem)] space-y-6">
            <div className="bg-card rounded-[var(--radius-card)] border border-border p-6 shadow-xl shadow-primary/10 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 pointer-events-none" />
              
              <div className="mb-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground font-bold text-xs uppercase tracking-widest">Starts from</span>
                  {tourPricingConfig && activePaxTiers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setShowTierTable((v) => !v)}
                      className="text-[11px] font-bold text-primary hover:underline inline-flex items-center gap-1"
                    >
                      {showTierTable ? "Hide group rates" : "Group rates"}
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showTierTable ? "rotate-180" : ""}`} />
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0 mt-1 min-w-0">
                  <span className="text-3xl sm:text-4xl font-black text-primary min-w-0 break-words">
                    {tourPricingConfig
                      ? formatCurrency(
                          lowestStartingTourRate(tourPricingConfig, activeHotelTier?.id),
                          tourPricingConfig.currency as CurrencyCode
                        )
                      : formatPrice(pkg.basePrice, normalizedPackage.currency)}
                  </span>
                  <span className="text-muted-foreground font-medium text-sm">
                    / person{tourPricingConfig?.hasAccommodation ? " (2 sharing)" : ""}
                  </span>
                </div>

                {tourPricingConfig && showTierTable && (
                  <div className="mt-3 p-3 rounded-xl border border-border bg-muted/40 space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                      {activeHotelTier ? `${activeHotelTier.name} · ` : ""}Per-Person Rate by Group Size
                    </p>
                    {activePaxTiers.map((tier) => {
                      const active =
                        selectedPax >= tier.minPax && (tier.maxPax === null || selectedPax <= tier.maxPax);
                      const paxLabel =
                        tier.maxPax === null
                          ? `${tier.minPax}+ Guests`
                          : tier.minPax === tier.maxPax
                            ? `${tier.minPax} ${tier.minPax === 1 ? "Guest" : "Guests"}`
                            : `${tier.minPax}–${tier.maxPax} Guests`;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => applyPaxChange(tier.minPax)}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                            active
                              ? "bg-primary text-primary-foreground font-bold"
                              : "hover:bg-card text-foreground font-medium"
                          }`}
                        >
                          <span className="truncate">{paxLabel}</span>
                          <span className="shrink-0 font-extrabold">
                            {formatCurrency(tier.pricePerPerson, tourPricingConfig.currency as CurrencyCode)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-3 mb-5 pt-4 border-t border-border">
                <div className="flex justify-between items-center gap-3 text-sm">
                  <span className="text-muted-foreground font-bold uppercase tracking-tighter text-[10px] shrink-0">Duration</span>
                  <span className="font-bold min-w-0 text-right break-words">{durationDays} Days {pkg.nights ? `/ ${pkg.nights} Nights` : ""}</span>
                </div>
                <div className="flex justify-between items-center gap-3 text-sm">
                  <span className="text-muted-foreground font-bold uppercase tracking-tighter text-[10px] shrink-0">Trip Style</span>
                  <span className="font-bold min-w-0 text-right break-words">{pkg.tripStyle || "Standard"}</span>
                </div>
                <div className="flex justify-between items-center gap-3 text-sm">
                  <span className="text-muted-foreground font-bold uppercase tracking-tighter text-[10px] shrink-0">Category</span>
                  <span className="font-bold min-w-0 text-right break-words">{formatCategoryLabel(pkg.category)}</span>
                </div>
              </div>

              {tourPricingConfig && (
                <div className="space-y-4 mb-6 pt-4 border-t border-border">
                  {/* 1. Start Date — matches Stay BookingSidebar date box */}
                  <div className="p-2.5 border border-border rounded-xl bg-muted/40">
                    <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">
                      Tour Start Date
                    </label>
                    <div className="flex items-center gap-2 text-xs font-semibold text-foreground min-w-0">
                      <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                      <input
                        type="date"
                        value={selectedStartDate}
                        min={minStartDate}
                        onChange={(e) => {
                          const next = e.target.value;
                          if (next) setSelectedStartDate(next < minStartDate ? minStartDate : next);
                        }}
                        className="w-full min-w-0 max-w-full bg-transparent border-0 font-bold text-xs text-foreground p-0 focus:outline-none cursor-pointer"
                      />
                    </div>
                  </div>

                  {isDateUnavailable && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>Selected departure date is unavailable. Please choose another start date.</span>
                    </div>
                  )}

                  {/* 1b. Hotel Star Tier Selector (3★ / 4★ / 5★) */}
                  {tourPricingConfig.hasAccommodation && tourPricingConfig.hotelTiers.length > 0 && (
                    <div className="p-3.5 rounded-xl border border-border bg-muted/40 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                          <Star className="w-3.5 h-3.5 fill-accent text-accent shrink-0" />
                          Hotel Category
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          Verified Stays
                        </span>
                      </div>
                      <div
                        className={`grid gap-1.5 ${
                          tourPricingConfig.hotelTiers.length === 1
                            ? "grid-cols-1"
                            : tourPricingConfig.hotelTiers.length === 2
                              ? "grid-cols-2"
                              : "grid-cols-3"
                        }`}
                      >
                        {tourPricingConfig.hotelTiers.map((ht) => {
                          const isSelected = activeHotelTier?.id === ht.id;
                          return (
                            <button
                              key={ht.id}
                              type="button"
                              onClick={() => setSelectedHotelTierId(ht.id)}
                              className={`px-2 py-2 rounded-lg border text-center transition-all ${
                                isSelected
                                  ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                  : "bg-card text-foreground border-border hover:border-primary/40"
                              }`}
                            >
                              <div className="text-xs font-extrabold leading-tight">{ht.stars}★</div>
                              <div
                                className={`text-[10px] font-semibold leading-tight mt-0.5 truncate ${
                                  isSelected ? "text-primary-foreground/85" : "text-muted-foreground"
                                }`}
                              >
                                {ht.name.replace(/^\d★\s*/, "")}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* 2. Travelers & Room Selection Panel — matches Stay & Safari card styling */}
                  <div className="p-4 rounded-xl border border-border bg-muted/40 space-y-3.5">
                    {/* Travelers Count */}
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-primary shrink-0" />
                          Travelers (Pax)
                        </div>
                        {tourPriceBreakdown && (
                          <p className="text-[11px] font-medium text-muted-foreground mt-0.5 truncate">
                            {formatCurrency(tourPriceBreakdown.tierRatePerPerson, tourPricingConfig.currency as CurrencyCode)} / person
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => applyPaxChange(selectedPax - 1)}
                          disabled={selectedPax <= effectiveMinPax}
                          className="w-7 h-7 rounded bg-card border border-border text-foreground/80 font-bold text-xs hover:bg-muted flex items-center justify-center transition duration-200 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                          aria-label="Decrease travelers"
                        >
                          −
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={paxInput}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, "").slice(0, 3);
                            setPaxInput(digits);
                            if (digits !== "") {
                              const parsed = parseInt(digits, 10);
                              if (parsed >= effectiveMinPax) {
                                applyPaxChange(parsed, false);
                              }
                            }
                          }}
                          onBlur={() => {
                            const parsed = parseInt(paxInput, 10);
                            if (!Number.isFinite(parsed) || parsed < effectiveMinPax) {
                              applyPaxChange(effectiveMinPax, true);
                            } else {
                              applyPaxChange(parsed, true);
                            }
                          }}
                          aria-label="Number of travelers"
                          className="w-11 h-7 rounded bg-card border border-border text-center text-xs font-extrabold text-primary transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                        />
                        <button
                          type="button"
                          onClick={() => applyPaxChange(selectedPax + 1)}
                          disabled={selectedPax >= effectiveMaxPax}
                          className="w-7 h-7 rounded bg-card border border-border text-foreground/80 font-bold text-xs hover:bg-muted flex items-center justify-center transition duration-200 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                          aria-label="Increase travelers"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Room Allocation (Single / Double / Triple) */}
                    {tourPricingConfig.hasAccommodation && tourPriceBreakdown && (
                      <div className="pt-3 border-t border-border space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                            <BedDouble className="w-3.5 h-3.5 text-primary shrink-0" />
                            Room Configuration
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            2 / room base
                          </span>
                        </div>

                        <p className="text-[11px] leading-relaxed text-muted-foreground">
                          Standard pricing is based on <strong className="text-foreground">2 guests sharing a room</strong>. Select your preferred room setup below.
                        </p>

                        {(() => {
                          const remainingBeds = Math.max(0, selectedPax - tourPriceBreakdown.assignedBeds);
                          const setRoomTyped = (key: "single" | "double" | "triple", bedsPerRoom: number, raw: string) => {
                            const digits = raw.replace(/\D/g, "").slice(0, 3);
                            const parsed = digits === "" ? 0 : parseInt(digits, 10);
                            setSelectedRooms((r) => {
                              const otherBeds =
                                (key === "single" ? 0 : r.single) +
                                (key === "double" ? 0 : r.double * 2) +
                                (key === "triple" ? 0 : r.triple * 3);
                              const maxAllowed = Math.max(0, Math.floor((selectedPax - otherBeds) / bedsPerRoom));
                              return { ...r, [key]: Math.min(parsed, maxAllowed) };
                            });
                          };
                          return (
                            <div className="space-y-2.5">
                              {tourPricingConfig.allowSingle && (
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <div className="min-w-0">
                                    <p className="font-bold text-foreground">Single Room (1 guest)</p>
                                    <p className="text-[11px] text-muted-foreground">Private single occupancy</p>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedRooms((r) => ({ ...r, single: Math.max(0, r.single - 1) }))}
                                      disabled={selectedRooms.single <= 0}
                                      className="w-7 h-7 rounded bg-card border border-border text-foreground/80 font-bold text-xs hover:bg-muted flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed"
                                      aria-label="Decrease single rooms"
                                    >
                                      −
                                    </button>
                                    <input
                                      type="text"
                                      inputMode="numeric"
                                      pattern="[0-9]*"
                                      value={selectedRooms.single}
                                      onFocus={(e) => e.currentTarget.select()}
                                      onChange={(e) => setRoomTyped("single", 1, e.target.value)}
                                      aria-label="Single rooms count"
                                      className="w-11 h-7 rounded bg-card border border-border text-center text-xs font-extrabold text-primary focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSelectedRooms((r) =>
                                          r.single + r.double * 2 + r.triple * 3 + 1 <= selectedPax
                                            ? { ...r, single: r.single + 1 }
                                            : r
                                        )
                                      }
                                      disabled={remainingBeds < 1}
                                      className="w-7 h-7 rounded bg-card border border-border text-foreground/80 font-bold text-xs hover:bg-muted flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed"
                                      aria-label="Increase single rooms"
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>
                              )}

                              {tourPricingConfig.allowDouble && (
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <div className="min-w-0">
                                    <p className="font-bold text-foreground">Double / Twin Room (2 guests)</p>
                                    <p className="text-[11px] text-muted-foreground">2 guests sharing</p>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedRooms((r) => ({ ...r, double: Math.max(0, r.double - 1) }))}
                                      disabled={selectedRooms.double <= 0}
                                      className="w-7 h-7 rounded bg-card border border-border text-foreground/80 font-bold text-xs hover:bg-muted flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed"
                                      aria-label="Decrease double rooms"
                                    >
                                      −
                                    </button>
                                    <input
                                      type="text"
                                      inputMode="numeric"
                                      pattern="[0-9]*"
                                      value={selectedRooms.double}
                                      onFocus={(e) => e.currentTarget.select()}
                                      onChange={(e) => setRoomTyped("double", 2, e.target.value)}
                                      aria-label="Double rooms count"
                                      className="w-11 h-7 rounded bg-card border border-border text-center text-xs font-extrabold text-primary focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSelectedRooms((r) =>
                                          r.single + r.double * 2 + r.triple * 3 + 2 <= selectedPax
                                            ? { ...r, double: r.double + 1 }
                                            : r
                                        )
                                      }
                                      disabled={remainingBeds < 2}
                                      className="w-7 h-7 rounded bg-card border border-border text-foreground/80 font-bold text-xs hover:bg-muted flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed"
                                      aria-label="Increase double rooms"
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>
                              )}

                              {tourPricingConfig.allowTriple && (
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <div className="min-w-0">
                                    <p className="font-bold text-foreground">Triple Room (3 guests)</p>
                                    <p className="text-[11px] text-muted-foreground">3 guests sharing</p>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedRooms((r) => ({ ...r, triple: Math.max(0, r.triple - 1) }))}
                                      disabled={selectedRooms.triple <= 0}
                                      className="w-7 h-7 rounded bg-card border border-border text-foreground/80 font-bold text-xs hover:bg-muted flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed"
                                      aria-label="Decrease triple rooms"
                                    >
                                      −
                                    </button>
                                    <input
                                      type="text"
                                      inputMode="numeric"
                                      pattern="[0-9]*"
                                      value={selectedRooms.triple}
                                      onFocus={(e) => e.currentTarget.select()}
                                      onChange={(e) => setRoomTyped("triple", 3, e.target.value)}
                                      aria-label="Triple rooms count"
                                      className="w-11 h-7 rounded bg-card border border-border text-center text-xs font-extrabold text-primary focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSelectedRooms((r) =>
                                          r.single + r.double * 2 + r.triple * 3 + 3 <= selectedPax
                                            ? { ...r, triple: r.triple + 1 }
                                            : r
                                        )
                                      }
                                      disabled={remainingBeds < 3}
                                      className="w-7 h-7 rounded bg-card border border-border text-foreground/80 font-bold text-xs hover:bg-muted flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed"
                                      aria-label="Increase triple rooms"
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        <div
                          className={`min-h-[38px] text-[11px] font-semibold px-3 py-2 rounded-lg border flex items-center justify-between gap-2 transition-all duration-300 ease-out ${
                            tourPriceBreakdown.roomsValid
                              ? "bg-[var(--forest-green)]/10 border-[var(--forest-green)]/25 text-[color:var(--forest-green)]"
                              : "bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300"
                          }`}
                        >
                          <span className="flex items-center min-w-0">
                            <span
                              className={`inline-flex items-center overflow-hidden transition-all duration-300 ease-out shrink-0 ${
                                tourPriceBreakdown.roomsValid
                                  ? "w-5 opacity-100 scale-100"
                                  : "w-0 opacity-0 scale-75"
                              }`}
                            >
                              <Check className="w-3.5 h-3.5 shrink-0" />
                            </span>
                            <span className="truncate transition-opacity duration-300 ease-out">
                              {tourPriceBreakdown.roomsValid
                                ? `${selectedPax} ${selectedPax > 1 ? "guests" : "guest"} · ${formatRoomAllocationLabel(selectedRooms)}`
                                : `Assign ${selectedPax - tourPriceBreakdown.assignedBeds} more ${selectedPax - tourPriceBreakdown.assignedBeds > 1 ? "guests" : "guest"} to rooms`}
                            </span>
                          </span>
                          <button
                            type="button"
                            tabIndex={tourPriceBreakdown.roomsValid ? -1 : 0}
                            aria-hidden={tourPriceBreakdown.roomsValid}
                            onClick={() => setSelectedRooms(suggestDefaultTourRooms(selectedPax, tourPricingConfig))}
                            className={`text-[11px] font-bold underline whitespace-nowrap shrink-0 transition-all duration-300 ease-out overflow-hidden ${
                              tourPriceBreakdown.roomsValid
                                ? "max-w-0 opacity-0 translate-x-1 pointer-events-none"
                                : "max-w-[72px] opacity-100 translate-x-0 hover:opacity-80"
                            }`}
                          >
                            Auto-fit
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 3. Clean Customer Price Summary (USD) OR Custom Quote Notice */}
                  {tourPriceBreakdown ? (
                    <div className="space-y-2 pt-1 text-xs">
                      <div className="flex justify-between gap-2 text-muted-foreground">
                        <span>
                          Per person{activeHotelTier ? ` (${activeHotelTier.stars}★)` : ""}
                        </span>
                        <span className="font-bold text-foreground shrink-0">
                          {formatCurrency(tourPriceBreakdown.perPersonBeforeTax, tourPricingConfig.currency as CurrencyCode)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2 text-muted-foreground">
                        <span>
                          {selectedPax} {selectedPax > 1 ? "travelers" : "traveler"} ×{" "}
                          {formatCurrency(tourPriceBreakdown.perPersonBeforeTax, tourPricingConfig.currency as CurrencyCode)}
                        </span>
                        <span className="font-bold text-foreground shrink-0">
                          {formatCurrency(tourPriceBreakdown.subtotal, tourPricingConfig.currency as CurrencyCode)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2 text-muted-foreground">
                        <span>{TAX_LABEL}</span>
                        <span className="font-bold text-foreground shrink-0">
                          {formatCurrency(tourPriceBreakdown.taxes, tourPricingConfig.currency as CurrencyCode)}
                        </span>
                      </div>
                      <div className="flex justify-between items-baseline gap-2 pt-2.5 border-t border-border text-sm">
                        <span className="font-extrabold text-foreground">Total</span>
                        <div className="text-right">
                          <span className="text-xl font-black text-primary">
                            {formatCurrency(tourPriceBreakdown.grandTotal, tourPricingConfig.currency as CurrencyCode)}
                          </span>
                          <p className="text-[10px] text-muted-foreground font-semibold">
                            {formatCurrency(tourPriceBreakdown.perPersonWithTax, tourPricingConfig.currency as CurrencyCode)} / person incl. taxes
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-muted/60 border border-border p-3.5 text-xs text-muted-foreground leading-relaxed">
                      For groups of <strong className="text-foreground">{selectedPax} travelers</strong>, request a tailored group quote below for the best private coach & hotel rates.
                    </div>
                  )}
                </div>
              )}

              {!tourPricingConfig && Number(pkg.basePrice) > 0 && (
                <div className="space-y-3 mb-5 pt-4 border-t border-border">
                  <div className="p-2.5 border border-border rounded-xl bg-muted/40">
                    <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">
                      Tour Start Date
                    </label>
                    <div className="flex items-center gap-2 text-xs font-semibold text-foreground min-w-0">
                      <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                      <input
                        type="date"
                        value={selectedStartDate}
                        min={minStartDate}
                        onChange={(e) => {
                          const next = e.target.value;
                          if (next) setSelectedStartDate(next < minStartDate ? minStartDate : next);
                        }}
                        className="w-full min-w-0 max-w-full bg-transparent border-0 font-bold text-xs text-foreground p-0 focus:outline-none cursor-pointer"
                      />
                    </div>
                  </div>
                  {isDateUnavailable && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>Selected departure date is unavailable. Please choose another start date.</span>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-3">
                {(tourPricingConfig ? Boolean(tourPriceBreakdown) : Number(pkg.basePrice) > 0) && (
                  <Button
                    disabled={
                      isDateUnavailable ||
                      Boolean(tourPricingConfig && tourPriceBreakdown && !tourPriceBreakdown.roomsValid)
                    }
                    onClick={() => {
                      if (tourPricingConfig && tourPriceBreakdown) {
                        const roomText = tourPricingConfig.hasAccommodation
                          ? formatRoomAllocationLabel(selectedRooms)
                          : "No hotel accommodation";
                        const tierPrefix = activeHotelTier ? `${activeHotelTier.name} · ` : "";
                        addToCart({
                          id: pkg.id,
                          listingId: pkg.id,
                          type: "package",
                          title: pkg.name,
                          baseCurrency: (tourPricingConfig.currency || "LKR") as CurrencyCode,
                          price: tourPriceBreakdown.subtotal,
                          bookingUnit: "per_package",
                          travelCount: selectedPax,
                          travelDate: selectedStartDate,
                          travelDateEnd: tourEndDate,
                          allowPayAtProperty: false,
                          paymentPolicy: "full_online_payment",
                          roomAllocation: tourPricingConfig.hasAccommodation ? selectedRooms : undefined,
                          hotelTierId: activeHotelTier?.id,
                          hotelTierName: activeHotelTier?.name,
                          variantName: `${tierPrefix}${selectedPax} Traveler${selectedPax > 1 ? "s" : ""}${roomText ? ` · ${roomText}` : ""}`,
                          image: normalizedPackage.image,
                          location: pkg.route || "Sri Lanka",
                        });
                      } else {
                        addToCart({
                          id: pkg.id,
                          listingId: pkg.id,
                          type: "package",
                          title: pkg.name,
                          baseCurrency: normalizedPackage.currency as CurrencyCode,
                          price: pkg.basePrice,
                          travelCount: selectedPax,
                          travelDate: selectedStartDate,
                          travelDateEnd: tourEndDate,
                          allowPayAtProperty: false,
                          paymentPolicy: "full_online_payment",
                          image: normalizedPackage.image,
                          location: pkg.route || "Sri Lanka",
                        });
                      }
                      router.push("/booking/contact?type=package");
                    }}
                    className="w-full min-h-14 h-auto py-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-[11px] sm:text-xs tracking-[0.12em] sm:tracking-[0.2em] shadow-xl shadow-primary/20"
                  >
                    <Navigation className="w-5 h-5" /> Book It Now
                  </Button>
                )}
                <Button
                  variant="secondary"
                  onClick={() => {
                    const roomQuery =
                      tourPricingConfig?.hasAccommodation && formatRoomAllocationLabel(selectedRooms)
                        ? `&rooms=${encodeURIComponent(formatRoomAllocationLabel(selectedRooms))}`
                        : "";
                    router.push(
                      `/quote?listingId=${encodeURIComponent(String(pkg.id))}&title=${encodeURIComponent(pkg.name)}&currency=${encodeURIComponent(
                        tourPricingConfig ? tourPricingConfig.currency : normalizedPackage.currency
                      )}&pax=${selectedPax}&date=${encodeURIComponent(selectedStartDate)}${roomQuery}`
                    );
                  }}
                  className="w-full min-h-14 h-auto py-3"
                >
                  <MessageCircle className="w-5 h-5" /> Get Custom Quote
                </Button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2 justify-center text-center text-[10px] font-bold text-muted-foreground uppercase tracking-wider sm:tracking-widest">
                <ShieldCheck className="w-4 h-4 text-[color:var(--forest-green)]" /> Secure booking via Travel Ready Tours
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    </div>
  );
}
