"use client";

import React, { useCallback, useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { PackageInPageNav } from "@/components/packages/PackageInPageNav";
import { useTrip } from "@/context/TripContext";
import useEmblaCarousel from "embla-carousel-react";
import * as Accordion from "@radix-ui/react-accordion";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import {
  ArrowLeft,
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
function formatPrice(value: number): string {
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
  const prefixRegex = new RegExp(`^Day\\s*0?${dayNumber}[\\s\\-:]*`, 'i');
  const cleaned = title.replace(prefixRegex, '').trim();
  return cleaned ? `Day ${formatDayNumber(dayNumber)} — ${cleaned}` : `Day ${formatDayNumber(dayNumber)}`;
}

function getAccommodationLabel(day: any): string {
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
        const y = element.getBoundingClientRect().top + window.scrollY - 100; // offset for sticky header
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      <button
        onClick={() => router.push("/packages")}
        className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6"
        style={{ fontSize: "0.875rem" }}
      >
        <ArrowLeft className="w-4 h-4" /> Back to packages
      </button>

      {/* 1. HERO SECTION */}
      <div className="relative mb-8 rounded-3xl overflow-hidden shadow-2xl">
        <div className="overflow-hidden aspect-[21/9] bg-muted" ref={emblaRef}>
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

        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />
        <div className="absolute bottom-8 left-8 right-8 pointer-events-none">
          <div className="flex flex-wrap gap-2 mb-4">
            <span className="px-3 py-1 rounded-full bg-primary text-primary-foreground font-semibold" style={{ fontSize: "0.75rem" }}>
              {formatCategoryLabel(pkg.category)}
            </span>
            {pkg.tripStyle && (
              <span className="px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white font-medium" style={{ fontSize: "0.75rem" }}>
                {pkg.tripStyle}
              </span>
            )}
          </div>
          <h1 className="text-white mb-2 leading-tight" style={{ fontSize: "clamp(1.75rem, 5vw, 3rem)", fontWeight: 700 }}>
            {pkg.name}
          </h1>
          {pkg.summary && (
             <p className="text-white/90 max-w-2xl mb-4 font-medium" style={{ fontSize: "clamp(0.9rem, 2vw, 1.1rem)" }}>
               {pkg.summary}
             </p>
          )}
          <div className="flex flex-wrap items-center gap-6 text-white/80">
            <span className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary" /> 
              <span className="font-bold">
                {pkg.nights ? `${pkg.nights} Nights / ` : ""}{pkg.duration} Days
              </span> 
            </span>
            <span className="flex items-center gap-2">
              <Navigation className="w-5 h-5 text-primary" /> {pkg.route}
            </span>
          </div>
        </div>

        {hasMultiple && (
          <>
            <button onClick={scrollPrev} className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 backdrop-blur-md hover:bg-white/20 text-white flex items-center justify-center transition-all pointer-events-auto">
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button onClick={scrollNext} className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 backdrop-blur-md hover:bg-white/20 text-white flex items-center justify-center transition-all pointer-events-auto">
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}
      </div>

      <PackageInPageNav />

      <div className="grid lg:grid-cols-3 gap-12 mt-6">
        <div className="lg:col-span-2 space-y-12">
          
          {/* 3. OVERVIEW */}
          <div id="overview" className="scroll-mt-44 lg:scroll-mt-56">
            <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-border mb-8">
              <h2 className="text-2xl font-bold text-slate-900 mb-4">Overview</h2>
              <p className="text-slate-600 leading-relaxed text-lg">{pkg.description}</p>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex flex-col justify-center">
                <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider mb-1">Duration</div>
                <div className="text-sm font-semibold text-[#051f36]">{pkg.nights ? `${pkg.nights} Nights / ` : ""}{pkg.duration} Days</div>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex flex-col justify-center">
                <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider mb-1">Tour Type</div>
                <div className="text-sm font-semibold text-[#051f36]">{formatCategoryLabel(pkg.category)}</div>
              </div>
              {pkg.tripStyle && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex flex-col justify-center">
                  <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider mb-1">Pace / Style</div>
                  <div className="text-sm font-semibold text-[#051f36]">{pkg.tripStyle}</div>
                </div>
              )}
              {pkg.quickFacts?.privateTour !== undefined && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex flex-col justify-center">
                  <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider mb-1">Group Size</div>
                  <div className="text-sm font-semibold text-[#051f36]">{pkg.quickFacts.privateTour ? "Private Tour" : "Group Tour"}</div>
                </div>
              )}
              {pkg.startLocation && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex flex-col justify-center">
                  <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider mb-1">Starts In</div>
                  <div className="text-sm font-semibold text-[#051f36]">{pkg.startLocation}</div>
                </div>
              )}
              {pkg.endLocation && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex flex-col justify-center">
                  <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider mb-1">Ends In</div>
                  <div className="text-sm font-semibold text-[#051f36]">{pkg.endLocation}</div>
                </div>
              )}
            </div>
          </div>

          {/* 4. ROUTE FLOW */}
          {pkg.destinations && pkg.destinations.length > 0 && (
            <div id="route" className="scroll-mt-44 lg:scroll-mt-56 bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-border">
              <h2 className="text-2xl font-bold text-slate-900 mb-8">Journey Route</h2>
              
              <div className="relative">
                 <div className="absolute top-[20px] left-0 right-0 h-1 bg-[#051f36]/10 rounded-full hidden sm:block" />
                 <div className="flex flex-col sm:flex-row gap-6 sm:gap-2 justify-between relative z-10">
                   {pkg.destinations.map((dest, i) => (
                     <div key={i} className="flex sm:flex-col items-center gap-4 sm:gap-3 text-center group">
                        <div className="w-10 h-10 rounded-full bg-white border-2 border-[#051f36] flex items-center justify-center font-bold text-[#051f36] shadow-sm group-hover:bg-[#051f36] group-hover:text-white transition-colors shrink-0">
                          {i + 1}
                        </div>
                        <div className="text-sm font-bold text-slate-900">{dest.name}</div>
                     </div>
                   ))}
                 </div>
              </div>
            </div>
          )}

          {/* 5. HIGHLIGHTS */}
          {pkg.highlights && pkg.highlights.length > 0 && (
            <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-border">
              <h2 className="text-2xl font-bold text-slate-900 mb-6">Package Highlights</h2>
              <ul className="grid sm:grid-cols-2 gap-y-4 gap-x-6">
                {pkg.highlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm font-medium text-slate-700">
                    <Check className="w-4 h-4 text-[#051f36] shrink-0 mt-0.5" />
                    {h}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* 6. DETAILED ITINERARY */}
          <div id="itinerary" className="scroll-mt-44 lg:scroll-mt-56">
            <h2 className="text-2xl font-bold text-slate-900 mb-6">Detailed Itinerary</h2>
            
            {hasStructured ? (
              <>
                {/* Horizontal Day Selector */}
                <div className="flex overflow-x-auto pb-4 mb-6 gap-2 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                  {structuredDays.map(day => {
                    const dayId = `day-${day.day}`;
                    const isActive = activeDay === dayId;
                    return (
                      <button
                        key={day.day}
                        onClick={() => handleDayClick(dayId)}
                        className={`shrink-0 h-10 px-5 rounded-full text-sm font-bold transition-all border ${
                          isActive 
                            ? "bg-[#051f36] border-[#051f36] text-white shadow-sm" 
                            : "bg-white border-border text-slate-500 hover:bg-slate-50"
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
                      <Accordion.Item key={day.day} value={dayId} id={dayId} className="bg-white rounded-3xl border border-border shadow-sm overflow-hidden scroll-mt-32 data-[state=open]:border-[#051f36]/40 transition-colors">
                        <Accordion.Trigger className="w-full text-left px-5 py-5 sm:px-6 sm:py-6 group hover:bg-[#051f36]/[0.02] transition-colors focus:outline-none">
                          <div className="flex items-start sm:items-center justify-between gap-4">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-4 w-full pr-2">
                              <div className="w-12 h-12 rounded-full bg-[#051f36]/10 text-[#051f36] flex items-center justify-center font-bold shrink-0 group-data-[state=open]:bg-[#051f36] group-data-[state=open]:text-white transition-colors">
                                {formatDayNumber(day.day)}
                              </div>
                              <div className="flex-1">
                                <h3 className="text-lg font-bold text-slate-900 leading-tight group-hover:text-[#051f36] group-data-[state=open]:text-[#051f36] transition-colors mb-1.5">
                                  {formatDayTitle(day.day, day.title)}
                                </h3>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground font-medium">
                                  {day.destination && (
                                    <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> {day.destination}</span>
                                  )}
                                  {transSummary && (
                                    <span className="flex items-center gap-1.5"><Car className="w-3.5 h-3.5" /> {transSummary}</span>
                                  )}
                                  {accLabel && (
                                    <span className="flex items-center gap-1.5 line-clamp-1"><BedDouble className="w-3.5 h-3.5 shrink-0" /> Overnight: {accLabel}</span>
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
                              <div className="mb-6 mt-4 flex items-center gap-2 text-primary font-bold text-sm">
                                <Car className="w-4 h-4" /> Transfer: {transSummary}
                              </div>
                            )}
                            
                            {/* Date / Overview */}
                            {day.dateLabel && (
                              <p className="text-sm font-bold text-muted-foreground mb-2">{day.dateLabel}</p>
                            )}
                            {day.overview ? (
                              <p className="text-foreground/80 leading-relaxed mb-8">{day.overview}</p>
                            ) : day.blocks && day.blocks.length > 0 ? (
                              <p className="text-foreground/80 leading-relaxed mb-8">
                                {day.blocks.map(b => cleanBlockTitle(b.title)).filter(Boolean).join(". ")}.
                              </p>
                            ) : null}

                            {/* Blocks */}
                            {day.blocks && day.blocks.length > 0 && (
                              <div className="space-y-6 mb-8">
                                {day.blocks.map((block, bi) => (
                                  <div key={bi} className="flex gap-4 items-start">
                                    <div className="w-10 h-10 rounded-2xl bg-secondary flex items-center justify-center shrink-0">
                                      <BlockIcon type={block.type} />
                                    </div>
                                    <div className="flex-1">
                                      <div className="flex flex-wrap items-center gap-2 mb-1">
                                        <h4 className="font-bold text-foreground">{cleanBlockTitle(block.title)}</h4>
                                        {block.badges?.map(b => (
                                          <span key={b} className="px-2 py-0.5 bg-primary/10 text-primary text-[10px] font-bold rounded-full uppercase tracking-wider">{b}</span>
                                        ))}
                                      </div>
                                      {block.description && (
                                        <p className="text-sm text-muted-foreground leading-relaxed">{block.description}</p>
                                      )}
                                      {(block.fromLabel || block.toLabel) && block.type !== 'transfer' && (
                                        <div className="mt-2 text-xs font-bold text-primary flex items-center gap-2">
                                          <Navigation className="w-3 h-3" />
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
                            {day.accommodation && (day.accommodation.hotelName || day.accommodation.note) && (
                              <div className="mt-8">
                                <div className="flex items-start sm:items-center gap-4 bg-muted/20 border border-border/50 rounded-2xl p-5">
                                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-1 sm:mt-0">
                                    <BedDouble className="w-5 h-5 text-primary" />
                                  </div>
                                  <div className="flex-1">
                                    <p className="text-[10px] font-black text-primary uppercase tracking-widest mb-1">Overnight Stay</p>
                                    <p className="font-bold text-foreground text-lg mb-1.5">
                                      {day.accommodation.hotelName || "Accommodation TBC"}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
                                      {day.accommodation.roomType && (
                                        <span className="flex items-center gap-1.5"><Tag className="w-3.5 h-3.5"/> Room: <span className="font-medium text-foreground">{day.accommodation.roomType}</span></span>
                                      )}
                                      {day.accommodation.mealBasis && (
                                        <span className="flex items-center gap-1.5"><Utensils className="w-3.5 h-3.5"/> Meals: <span className="font-medium text-foreground">{day.accommodation.mealBasis}</span></span>
                                      )}
                                    </div>
                                    {day.accommodation.note && (
                                      <p className="text-sm text-muted-foreground mt-3 italic bg-white p-3 rounded-xl border border-border/50">{day.accommodation.note}</p>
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
                    <Accordion.Item key={day.day} value={dayId} id={dayId} className="bg-white rounded-3xl border border-border shadow-sm overflow-hidden scroll-mt-32 data-[state=open]:border-[#051f36]/40 transition-colors">
                      <Accordion.Trigger className="flex items-center gap-4 w-full px-5 py-5 sm:px-6 sm:py-6 text-left hover:bg-[#051f36]/[0.02] transition-colors group">
                        <div className="w-12 h-12 rounded-full bg-[#051f36]/10 text-[#051f36] flex items-center justify-center font-bold shrink-0 group-data-[state=open]:bg-[#051f36] group-data-[state=open]:text-white transition-colors">
                          {formatDayNumber(day.day)}
                        </div>
                        <div className="flex-1">
                           <span className="font-bold text-lg leading-tight block mb-1">{formatDayTitle(day.day, day.title)}</span>
                           <span className="text-sm text-muted-foreground line-clamp-1">{day.description}</span>
                        </div>
                        <ChevronDown className="w-5 h-5 text-muted-foreground transition-transform duration-300 group-data-[state=open]:rotate-180" />
                      </Accordion.Trigger>
                      <Accordion.Content className="overflow-hidden data-[state=open]:animate-[accordion-down_200ms_ease-out] data-[state=closed]:animate-[accordion-up_200ms_ease-out]">
                        <div className="px-6 pb-6 pt-2 text-foreground/80 leading-relaxed">
                          {day.description}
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
            <div id="hotels" className="scroll-mt-44 lg:scroll-mt-56 bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-border mt-12 mb-12">
              <h2 className="text-2xl font-bold text-slate-900 mb-6">Where You'll Stay</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {packageHotels.map((hotel, i) => (
                  <div key={i} className="flex gap-4 p-5 rounded-2xl border border-slate-200 bg-slate-50 hover:border-[#051f36]/30 transition-colors">
                    <div className="w-12 h-12 rounded-full bg-[#051f36]/10 flex items-center justify-center shrink-0">
                       <BedDouble className="w-5 h-5 text-[#051f36]" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 mb-1.5 leading-tight">{hotel.hotelName || "Accommodation TBC"}</h3>
                      <div className="space-y-1.5 text-xs font-semibold text-slate-600">
                         {hotel.roomType && <div className="flex items-center gap-1.5"><Tag className="w-3.5 h-3.5" /> {hotel.roomType}</div>}
                         {hotel.mealBasis && <div className="flex items-center gap-1.5"><Utensils className="w-3.5 h-3.5" /> {hotel.mealBasis}</div>}
                         <div className="flex items-center gap-1.5"><Star className="w-3.5 h-3.5 text-amber-500" /> Comfort Level</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TRANSPORT INCLUDED */}
          <div id="transport" className="scroll-mt-44 lg:scroll-mt-56 bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-border mb-12">
            <h2 className="text-2xl font-bold text-slate-900 mb-6">Transport Included</h2>
            <div className="grid sm:grid-cols-2 gap-4">
               <div className="flex items-start gap-4 p-5 bg-slate-50 rounded-2xl border border-slate-100">
                 <div className="w-10 h-10 rounded-full bg-[#051f36]/10 flex items-center justify-center shrink-0 mt-0.5">
                   <Car className="w-5 h-5 text-[#051f36]" />
                 </div>
                 <div>
                   <div className="text-sm font-bold text-slate-900 mb-1">Private Vehicle</div>
                   <div className="text-xs text-slate-500 font-medium leading-relaxed">Air-conditioned comfort throughout the entire journey.</div>
                 </div>
               </div>
               <div className="flex items-start gap-4 p-5 bg-slate-50 rounded-2xl border border-slate-100">
                 <div className="w-10 h-10 rounded-full bg-[#051f36]/10 flex items-center justify-center shrink-0 mt-0.5">
                   <Users className="w-5 h-5 text-[#051f36]" />
                 </div>
                 <div>
                   <div className="text-sm font-bold text-slate-900 mb-1">Chauffeur Guide</div>
                   <div className="text-xs text-slate-500 font-medium leading-relaxed">Professional, English-speaking dedicated guide.</div>
                 </div>
               </div>
               {pkg.quickFacts?.airportTransferIncluded && (
                 <div className="flex items-start gap-4 p-5 bg-slate-50 rounded-2xl border border-slate-100">
                   <div className="w-10 h-10 rounded-full bg-[#051f36]/10 flex items-center justify-center shrink-0 mt-0.5">
                     <Plane className="w-5 h-5 text-[#051f36]" />
                   </div>
                   <div>
                     <div className="text-sm font-bold text-slate-900 mb-1">Airport Transfers</div>
                     <div className="text-xs text-slate-500 font-medium leading-relaxed">Pickup and drop-off directly at the airport.</div>
                   </div>
                 </div>
               )}
               <div className="flex items-start gap-4 p-5 bg-slate-50 rounded-2xl border border-slate-100">
                 <div className="w-10 h-10 rounded-full bg-[#051f36]/10 flex items-center justify-center shrink-0 mt-0.5">
                   <ShieldCheck className="w-5 h-5 text-[#051f36]" />
                 </div>
                 <div>
                   <div className="text-sm font-bold text-slate-900 mb-1">All Transport Costs</div>
                   <div className="text-xs text-slate-500 font-medium leading-relaxed">Fuel, parking, highway tolls are fully covered.</div>
                 </div>
               </div>
            </div>
          </div>

          {/* 7. INCLUDED / EXCLUDED */}
          <div id="inclusions" className="scroll-mt-44 lg:scroll-mt-56 grid md:grid-cols-2 gap-6 bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-border mb-12">
            <div>
              <h3 className="text-slate-900 font-bold text-lg mb-6 flex items-center gap-2">
                <Check className="w-5 h-5 text-emerald-600" /> What's Included
              </h3>
              <ul className="space-y-3">
                {pkg.includes.map((item, i) => (
                  <li key={i} className="flex items-start gap-3 text-slate-700 text-sm font-medium">
                    <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" /> {item}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-slate-900 font-bold text-lg mb-6 flex items-center gap-2">
                <X className="w-5 h-5 text-rose-500" /> What's Excluded
              </h3>
              <ul className="space-y-3">
                {pkg.exclusions?.length > 0 ? (
                  pkg.exclusions.map((item, i) => (
                    <li key={i} className="flex items-start gap-3 text-slate-700 text-sm font-medium">
                      <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" /> {item}
                    </li>
                  ))
                ) : (
                  <li className="text-slate-500 text-sm font-medium italic">No exclusions specified</li>
                )}
              </ul>
            </div>
          </div>

          {/* REVIEWS SECTION */}
          <div id="reviews" className="scroll-mt-44 lg:scroll-mt-56 bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-border mb-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-4">
              <h2 className="text-2xl font-bold text-slate-900">Traveler Reviews</h2>
              <div className="flex items-center gap-4">
                <div className="flex flex-col text-right">
                  <span className="text-sm font-bold text-[#051f36]">Excellent</span>
                  <span className="text-xs text-slate-500 font-medium">24 verified reviews</span>
                </div>
                <div className="bg-[#051f36] text-white w-12 h-12 flex items-center justify-center rounded-xl text-xl font-extrabold shadow-md">
                  4.9
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-y-6 gap-x-8 mb-8 pb-8 border-b border-slate-100">
              {[
                { label: "Itinerary", score: 4.9 },
                { label: "Guide", score: 5.0 },
                { label: "Transport", score: 4.8 },
                { label: "Value", score: 4.7 }
              ].map((metric) => (
                <div key={metric.label}>
                  <div className="flex justify-between text-sm font-bold text-slate-700 mb-2">
                    <span>{metric.label}</span>
                    <span>{metric.score.toFixed(1)}</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#051f36] rounded-full"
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
                <div key={i} className="p-6 rounded-2xl border border-slate-200 bg-slate-50 relative overflow-hidden group hover:border-[#051f36]/20 transition-all">
                  <div className="flex items-center gap-1 mb-3">
                    {[...Array(5)].map((_, j) => (
                      <Star key={j} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-sm text-slate-700 font-medium italic mb-4 leading-relaxed">"{review.quote}"</p>
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-slate-900">— {review.author}</div>
                    <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">{review.category}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* FAQ SECTION */}
          <div id="faq" className="scroll-mt-44 lg:scroll-mt-56 bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-border">
            <h2 className="text-2xl font-bold text-slate-900 mb-6">Frequently Asked Questions</h2>
            <Accordion.Root type="single" collapsible className="space-y-4">
              {[
                { q: "Is airport pickup included?", a: "Yes, airport pickup and drop-off are fully included in all our packages." },
                { q: "Can this package be customized?", a: "Absolutely! You can use the 'Get Custom Quote' button to request modifications to the itinerary, hotels, or duration." },
                { q: "Is this a private tour?", a: "Yes, this is a private tour exclusively for you and your group with a dedicated chauffeur guide." },
                { q: "Are hotels and meals included?", a: "Accommodation is included as per the itinerary. Breakfast is included at all hotels, and you can request to add half-board (dinner) during the quote process." },
                { q: "What is the booking process?", a: "Once you submit your booking request, our team will confirm availability and send you a secure payment link to finalize your reservation." }
              ].map((faq, i) => (
                <Accordion.Item key={i} value={`faq-${i}`} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                  <Accordion.Trigger className="w-full flex items-center justify-between p-5 text-left font-bold text-slate-900 hover:text-[#051f36] transition-colors group focus:outline-none">
                    {faq.q}
                    <ChevronDown className="w-5 h-5 text-slate-400 group-data-[state=open]:rotate-180 transition-transform shrink-0 ml-4" />
                  </Accordion.Trigger>
                  <Accordion.Content className="overflow-hidden data-[state=open]:animate-[accordion-down_200ms_ease-out] data-[state=closed]:animate-[accordion-up_200ms_ease-out]">
                    <div className="px-5 pb-5 pt-1 text-sm text-slate-600 font-medium leading-relaxed">
                      {faq.a}
                    </div>
                  </Accordion.Content>
                </Accordion.Item>
              ))}
            </Accordion.Root>
          </div>
          
        </div>

        {/* 8. SIDEBAR - STICKY BOOKING CARD */}
        <div className="space-y-6">
          <div className="sticky top-24 space-y-6">
            <div className="bg-white rounded-[32px] border border-border p-8 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 pointer-events-none" />
              
              <div className="mb-6">
                <span className="text-muted-foreground font-bold text-xs uppercase tracking-widest">Starts from</span>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="text-4xl font-black text-primary">{formatPrice(pkg.basePrice)}</span>
                  <span className="text-muted-foreground font-medium">/ person</span>
                </div>
              </div>

              <div className="space-y-4 mb-8 pt-6 border-t border-border">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground font-bold uppercase tracking-tighter text-[10px]">Duration</span>
                  <span className="font-bold">{pkg.duration} Days {pkg.nights ? `/ ${pkg.nights} Nights` : ""}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground font-bold uppercase tracking-tighter text-[10px]">Trip Style</span>
                  <span className="font-bold">{pkg.tripStyle || "Standard"}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground font-bold uppercase tracking-tighter text-[10px]">Category</span>
                  <span className="font-bold">{formatCategoryLabel(pkg.category)}</span>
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
                  className="w-full h-14 flex items-center justify-center gap-3 bg-[#051f36] text-white rounded-2xl font-bold hover:bg-[#0a2f4c] hover:shadow-lg hover:shadow-[#051f36]/20 transition-all active:scale-[0.98]"
                >
                  <Navigation className="w-5 h-5" /> Book It Now
                </button>
                <button
                  onClick={() => {
                    router.push("/booking/contact?type=package_quote");
                  }}
                  className="w-full h-14 flex items-center justify-center gap-3 border-2 border-[#051f36] text-[#051f36] rounded-2xl font-bold hover:bg-[#051f36] hover:text-white transition-all"
                >
                  <MessageCircle className="w-5 h-5" /> Get Custom Quote
                </button>
              </div>

              <div className="mt-6 flex items-center gap-2 justify-center text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                <ShieldCheck className="w-4 h-4 text-emerald-600" /> Secure booking via Tour Ceylon
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
