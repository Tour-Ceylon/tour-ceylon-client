"use client";

import React, { useCallback, useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { PackageInPageNav } from "@/components/packages/PackageInPageNav";
import {
  DetailHero,
  DetailTopBar,
  HERO_BADGE,
  HERO_BADGE_GLASS,
  HERO_BADGE_ROW,
  HERO_META,
  HERO_META_ICON,
  HERO_SUBTITLE,
  HERO_TITLE,
} from "@/components/detail/DetailHero";
import { useTrip } from "@/context/TripContext";
import useEmblaCarousel from "embla-carousel-react";
import * as Accordion from "@radix-ui/react-accordion";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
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
  Tag
} from "lucide-react";
import { ApiError } from "@/lib/api/client";
import { getClientPackageById } from "@/lib/api/services";
import type { PackageResponse, PackageDayBlock } from "@/lib/api/types";
import { formatCategoryLabel, normalizePackage } from "@/lib/mappers/packages";

// Helper Functions
function formatPrice(value?: number | null): string {
  if (value === undefined || value === null || isNaN(value) || value <= 0) {
    return "Custom Quote";
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDayNumber(day: number): string {
  return String(day).padStart(2, "0");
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
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });
  const [selectedIndex, setSelectedIndex] = useState(0);
  
  // State for the Day Accordion navigation
  const [activeDay, setActiveDay] = useState<string>("");

  useEffect(() => {
    if (!id) return;

    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await getClientPackageById(id);
        setPkg(data);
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

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setSelectedIndex(emblaApi.selectedScrollSnap());
    emblaApi.on("select", onSelect);
    return () => { emblaApi.off("select", onSelect); };
  }, [emblaApi]);

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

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
        <button
          onClick={() => router.push("/packages")}
          className="text-primary mt-3 hover:underline"
          style={{ fontSize: "0.875rem" }}
        >
          Back to packages
        </button>
      </div>
    );
  }

  const normalizedPackage = normalizePackage(pkg);
  const durationDays = typeof (pkg.duration as any) === "object" && (pkg.duration as any) !== null
    ? ((pkg.duration as any).days || 1)
    : pkg.duration;

  const galleryImages =
    normalizedPackage.gallery.length > 0
      ? normalizedPackage.gallery
      : normalizedPackage.image
      ? [
          {
            id: "hero",
            url: normalizedPackage.image,
            alt: normalizedPackage.imageAlt,
            sortOrder: 0,
            isPrimary: true,
          },
        ]
      : [];

  const hasMultiple = galleryImages.length > 1;

  return (
    <div className="min-h-screen bg-background">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      <DetailTopBar label="Back to packages" onClick={() => router.push("/packages")} />

      {/* 1. HERO SECTION — the shared banner every detail page now uses. */}
      <DetailHero
        image={
          <div className="overflow-hidden h-full" ref={emblaRef}>
            <div className="flex h-full">
              {galleryImages.map((img) => (
                <div key={img.id} className="relative flex-none w-full h-full">
                  <ImageWithFallback
                    src={img.url}
                    alt={img.alt}
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        }
      >
        <div className={HERO_BADGE_ROW}>
          <span className={HERO_BADGE}>{formatCategoryLabel(pkg.category)}</span>
          {pkg.tripStyle && (
            <span className={HERO_BADGE_GLASS}>{pkg.tripStyle}</span>
          )}
        </div>
        <h1 className={HERO_TITLE}>{pkg.name}</h1>
        {pkg.summary && <p className={`${HERO_SUBTITLE} mt-2`}>{pkg.summary}</p>}
        <div className={`${HERO_META} mt-2 sm:mt-4`}>
          <span className="flex items-center gap-2">
            <Calendar className={HERO_META_ICON} />
            <span className="font-bold min-w-0 break-words">
              {pkg.nights ? `${pkg.nights} Nights / ` : ""}{durationDays} Days
            </span>
          </span>
          <span className="flex items-start sm:items-center gap-2">
            <Navigation className={`${HERO_META_ICON} mt-0.5 sm:mt-0`} />
            <span className="min-w-0 break-words">{pkg.route}</span>
          </span>
        </div>
      </DetailHero>

      {/* Carousel controls. They used to float on the photo; moved below it so
          they never sit on top of the overlaid title. */}
      {hasMultiple && (
        <div className="flex items-center justify-end gap-2 -mt-1 mb-6">
          <button
            onClick={scrollPrev}
            aria-label="Previous photo"
            className="w-10 h-10 rounded-full bg-card border border-border text-primary hover:bg-primary hover:text-primary-foreground flex items-center justify-center transition-all shadow-sm"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={scrollNext}
            aria-label="Next photo"
            className="w-10 h-10 rounded-full bg-card border border-border text-primary hover:bg-primary hover:text-primary-foreground flex items-center justify-center transition-all shadow-sm"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}
      <div className="grid lg:grid-cols-3 gap-8 lg:gap-12 mt-6">
        <div className="lg:col-span-2 min-w-0 space-y-12">
          <PackageInPageNav />
          
          {/* 3. OVERVIEW */}
          <div id="overview" className="scroll-mt-[var(--navbar-pinned-anchor)]">
            <div className="bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border mb-8">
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
              {pkg.quickFacts?.privateTour !== undefined && (
                <div className="bg-muted/40 p-4 rounded-xl border border-border/60 flex flex-col justify-center">
                  <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider mb-1">Group Size</div>
                  <div className="text-sm font-semibold text-primary break-words">{pkg.quickFacts.privateTour ? "Private Tour" : "Group Tour"}</div>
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
            <div id="route" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border">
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
            <div className="bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border">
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
                    
                    return (
                      <Accordion.Item key={day.day} value={dayId} id={dayId} className="bg-card rounded-3xl border border-border shadow-sm overflow-hidden scroll-mt-[var(--navbar-pinned-anchor)] data-[state=open]:border-primary/40 transition-colors">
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
                                    <p className="text-[10px] font-black text-primary uppercase tracking-widest mb-1">Overnight Stay</p>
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
                    <Accordion.Item key={day.day} value={dayId} id={dayId} className="bg-card rounded-3xl border border-border shadow-sm overflow-hidden scroll-mt-[var(--navbar-pinned-anchor)] data-[state=open]:border-primary/40 transition-colors">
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
            <div id="hotels" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border mt-12 mb-12">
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

          {/* TRANSPORT INCLUDED */}
          <div id="transport" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border mb-12">
            <h2 className="text-2xl font-bold text-foreground mb-6">Transport Included</h2>
            <div className="grid sm:grid-cols-2 gap-4">
               <div className="flex items-start gap-4 p-5 bg-muted/40 rounded-2xl border border-border/60">
                 <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                   <Car className="w-5 h-5 text-primary" />
                 </div>
                 <div className="min-w-0">
                   <div className="text-sm font-bold text-foreground mb-1 break-words">Private Vehicle</div>
                   <div className="text-xs text-muted-foreground font-medium leading-relaxed">Air-conditioned comfort throughout the entire journey.</div>
                 </div>
               </div>
               <div className="flex items-start gap-4 p-5 bg-muted/40 rounded-2xl border border-border/60">
                 <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                   <Users className="w-5 h-5 text-primary" />
                 </div>
                 <div className="min-w-0">
                   <div className="text-sm font-bold text-foreground mb-1 break-words">Chauffeur Guide</div>
                   <div className="text-xs text-muted-foreground font-medium leading-relaxed">Professional, English-speaking dedicated guide.</div>
                 </div>
               </div>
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

          {/* 7. INCLUDED / EXCLUDED */}
          <div id="inclusions" className="scroll-mt-[var(--navbar-pinned-anchor)] grid md:grid-cols-2 gap-6 bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border mb-12">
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

          {/* REVIEWS SECTION */}
          <div id="reviews" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border mb-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-4">
              <h2 className="text-2xl font-bold text-foreground">Traveler Reviews</h2>
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex flex-col text-right min-w-0">
                  <span className="text-sm font-bold text-primary">Excellent</span>
                  <span className="text-xs text-muted-foreground font-medium">24 verified reviews</span>
                </div>
                <div className="bg-primary text-primary-foreground w-12 h-12 shrink-0 flex items-center justify-center rounded-xl text-xl font-extrabold shadow-md">
                  4.9
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-y-6 gap-x-4 sm:gap-x-8 mb-8 pb-8 border-b border-border/60">
              {[
                { label: "Itinerary", score: 4.9 },
                { label: "Guide", score: 5.0 },
                { label: "Transport", score: 4.8 },
                { label: "Value", score: 4.7 }
              ].map((metric) => (
                <div key={metric.label}>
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

            <div className="grid sm:grid-cols-2 gap-4">
              {[
                { author: "Sarah M.", category: "Couples Tour", quote: "Absolutely incredible experience. The guide was knowledgeable and the hotels were fantastic." },
                { author: "David & Emma", category: "Family Vacation", quote: "Perfectly organized from start to finish. Sri Lanka is beautiful and this tour covered all the best spots." }
              ].map((review, i) => (
                <div key={i} className="p-6 rounded-2xl border border-border bg-muted/40 relative overflow-hidden group hover:border-primary/20 transition-all">
                  <div className="flex items-center gap-1 mb-3">
                    {[...Array(5)].map((_, j) => (
                      <Star key={j} className="w-3.5 h-3.5 fill-accent text-accent" />
                    ))}
                  </div>
                  <p className="text-sm text-foreground/80 font-medium italic mb-4 leading-relaxed">"{review.quote}"</p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-foreground min-w-0 break-words">— {review.author}</div>
                    <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">{review.category}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* FAQ SECTION */}
          <div id="faq" className="scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border">
            <h2 className="text-2xl font-bold text-foreground mb-6">Frequently Asked Questions</h2>
            <Accordion.Root type="single" collapsible className="space-y-4">
              {[
                { q: "Is airport pickup included?", a: "Yes, airport pickup and drop-off are fully included in all our packages." },
                { q: "Can this package be customized?", a: "Absolutely! You can use the 'Get Custom Quote' button to request modifications to the itinerary, hotels, or duration." },
                { q: "Is this a private tour?", a: "Yes, this is a private tour exclusively for you and your group with a dedicated chauffeur guide." },
                { q: "Are hotels and meals included?", a: "Accommodation is included as per the itinerary. Breakfast is included at all hotels, and you can request to add half-board (dinner) during the quote process." },
                { q: "What is the booking process?", a: "Once you submit your booking request, our team will confirm availability and send you a secure payment link to finalize your reservation." }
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
            <div className="bg-card rounded-3xl border border-border p-6 shadow-xl shadow-primary/10 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 pointer-events-none" />
              
              <div className="mb-6">
                <span className="text-muted-foreground font-bold text-xs uppercase tracking-widest">Starts from</span>
                <div className="flex flex-wrap items-baseline gap-x-1 gap-y-0 mt-1 min-w-0">
                  <span className="text-3xl sm:text-4xl font-black text-primary min-w-0 break-words">{formatPrice(pkg.basePrice)}</span>
                  <span className="text-muted-foreground font-medium">/ person</span>
                </div>
              </div>

              <div className="space-y-4 mb-8 pt-6 border-t border-border">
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

              <div className="space-y-3">
                <button
                  onClick={() => {
                    addToCart({
                      id: pkg.id,
                      type: "package",
                      title: pkg.name,
                      baseCurrency: "USD",
                      price: pkg.basePrice,
                      image: normalizedPackage.image,
                      location: pkg.route || "Sri Lanka"
                    });
                    router.push("/booking/contact?type=package");
                  }}
                  className="w-full min-h-14 h-auto py-3 rounded-2xl flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center font-black uppercase text-[11px] sm:text-xs tracking-[0.12em] sm:tracking-[0.2em] transition-all active:scale-[0.98] shadow-xl shadow-primary/20 bg-primary text-primary-foreground hover:bg-secondary"
                >
                  <Navigation className="w-5 h-5" /> Book It Now
                </button>
                <button
                  onClick={() => {
                    router.push("/booking/contact?type=package_quote");
                  }}
                  className="w-full min-h-14 h-auto py-3 rounded-2xl flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center font-black uppercase text-[11px] sm:text-xs tracking-[0.12em] sm:tracking-[0.2em] transition-all active:scale-[0.98] border-2 border-primary text-primary hover:bg-primary hover:text-primary-foreground"
                >
                  <MessageCircle className="w-5 h-5" /> Get Custom Quote
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2 justify-center text-center text-[10px] font-bold text-muted-foreground uppercase tracking-wider sm:tracking-widest">
                <ShieldCheck className="w-4 h-4 text-[color:var(--forest-green)]" /> Secure booking via Tour Ceylon
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    </div>
  );
}
