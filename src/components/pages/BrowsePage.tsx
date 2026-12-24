"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DateRange } from "react-day-picker";
import { ResultCard } from "@/components/ResultCard";
import { useTrip } from "@/context/TripContext";
import { X, ChevronDown, ArrowUpDown, SlidersHorizontal, LayoutGrid, List } from "lucide-react";
import { SearchHeader } from "@/components/SearchHeader";
import { PageHero } from "@/components/PageHero";
import {
  NoResultsState,
  ErrorState,
  SkeletonCardGrid,
  SlowNetworkBanner,
  useSlowRequest,
} from "@/components/states";
import { DynamicFiltersPanel, type FiltersState } from "@/components/DynamicFiltersPanel";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/components/ui/utils";
import { searchListings } from "@/lib/api/services";
import type { ListingResponse } from "@/lib/api/types";
import {
  searchParamToBrowseTab,
  shouldIncludeListingInBrowseTab,
  toUsdAmount,
  type BrowseTab,
} from "@/lib/mappers/listings";
import { TransportPage } from "@/components/pages/TransportPage";

const DEFAULT_FILTERS: FiltersState = {
  priceRange: [0, 5000],
  rating: null,
  propertyTypes: [],
  nationalParks: [],
  wildlife: [],
  vehicleTypes: [],
  amenities: [],
  difficulty: [],
};

function formatLocalDateParam(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function BrowsePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isMounted, setIsMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<BrowseTab>("Stays");
  const [filters, setFilters] = useState<FiltersState>(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState<string>("recommended");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [results, setResults] = useState<ListingResponse[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  /* True once the fetch has been running unusually long. */
  const isSlowRequest = useSlowRequest(isLoading);
  const [error, setError] = useState<string | null>(null);

  // Search Header State
  const [searchLocation, setSearchLocation] = useState("");
  const [searchDateRange, setSearchDateRange] = useState<DateRange | undefined>();
  const [searchAdults, setSearchAdults] = useState(2);
  const [searchChildren, setSearchChildren] = useState(0);
  const [searchRooms, setSearchRooms] = useState(1);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMounted) return;
    
    // Sync state from URL params
    const location = searchParams.get("location") || "";
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const adults = parseInt(searchParams.get("adults") || "2");
    const children = parseInt(searchParams.get("children") || "0");
    const rooms = parseInt(searchParams.get("rooms") || "1");

    setSearchLocation(location);
    if (from || to) {
      setSearchDateRange({
        from: from ? new Date(from) : undefined,
        to: to ? new Date(to) : undefined,
      });
    } else {
      setSearchDateRange(undefined);
    }
    setSearchAdults(adults);
    setSearchChildren(children);
    setSearchRooms(rooms);

    const tabParam = searchParams.get("tab");
    setActiveTab(searchParamToBrowseTab(tabParam));
  }, [searchParams, isMounted]);

  useEffect(() => {
    if (!isMounted) return;
    const fetchListings = async () => {
      setIsLoading(true);
      setError(null);
      try {

        const listingTypes: ListingResponse["listing_type"][] =
          activeTab === "Experiences"
            ? ["experience"]
            : activeTab === "Safaris"
              ? ["safari"]
              : activeTab === "Stays"
                ? ["hotel"]
                : activeTab === "Transport"
                  ? ["transfer"]
                  : [];

        const responses = await Promise.all(
          listingTypes.map((listingType) =>
            searchListings({
              listing_type: listingType,
              location: searchLocation || undefined,
              start_date: searchDateRange?.from?.toISOString(),
              end_date: searchDateRange?.to
                ? searchDateRange.to.toISOString()
                : searchDateRange?.from
                  ? new Date(searchDateRange.from.getTime() + 86400000).toISOString()
                  : undefined,
              adults: searchAdults,
              children: searchChildren,
              rooms: searchRooms,
              is_active: true,
              page: 1,
              per_page: 100,
            })
          )
        );

        const combinedResults = responses.flatMap((response) => response.listings);
        
        // Deduplicate by ID
        const uniqueResults = Array.from(
          new Map(combinedResults.map((item) => [item.id, item])).values()
        );

        setResults(
          uniqueResults.filter((listing) =>
            shouldIncludeListingInBrowseTab(listing, activeTab)
          )
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load listings");
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    };

    void fetchListings();
  }, [activeTab, isMounted, searchLocation, searchDateRange, searchAdults, searchChildren, searchRooms]);

  const filteredResults = useMemo(() => {
    return results.filter((listing) => {
      // 2. Existing filters (normalized to USD at the site's 320 LKR/USD display rate)
      const fromPrice = toUsdAmount(
        listing.from_price?.amount ?? 0,
        listing.from_price?.currency || listing.base_currency || "LKR"
      );
      if (fromPrice > 0) {
        if (fromPrice < filters.priceRange[0] || fromPrice > filters.priceRange[1]) return false;
      }

      if (activeTab === "Stays") {
        if (filters.rating) {
            const rating = listing.hotel_detail?.star_rating ?? 0;
            if (rating < filters.rating) return false;
        }
        if (filters.propertyTypes.length > 0) {
            const pType = listing.hotel_detail?.property_type?.toLowerCase() || "";
            if (!filters.propertyTypes.some(t => pType.includes(t.toLowerCase()))) return false;
        }
        if (filters.amenities.length > 0) {
            const hotelAmenities = (listing.hotel_detail?.amenities ?? []).map((a) => String(a).toLowerCase());
            if (listing.hotel_detail?.wifi_available) hotelAmenities.push("wifi", "free wifi");
            if (listing.hotel_detail?.parking_available) hotelAmenities.push("parking", "free parking");
            const hasAllAmenities = filters.amenities.every((selected) => {
              const target = selected.toLowerCase();
              return hotelAmenities.some((a) => a.includes(target) || target.includes(a));
            });
            if (!hasAllAmenities) return false;
        }
      }

      if (activeTab === "Safaris") {
        if (filters.nationalParks.length > 0) {
            const park = listing.safari_detail?.national_park?.toLowerCase() || "";
            if (!filters.nationalParks.some(p => park.includes(p.toLowerCase()))) return false;
        }
        if (filters.wildlife.length > 0) {
            const highlights = ((listing.safari_detail as any)?.wildlife_highlights ?? []).map((w: any) => String(w).toLowerCase());
            const textFallback = `${listing.title || ""} ${listing.description || ""}`.toLowerCase();
            const matchesWildlife = filters.wildlife.some((species) => {
              const s = species.toLowerCase();
              return highlights.some((h: string) => h.includes(s)) || textFallback.includes(s);
            });
            if (!matchesWildlife) return false;
        }
        if (filters.difficulty.length > 0) {
            const diff = listing.safari_detail?.difficulty_level?.toLowerCase() || "";
            if (!filters.difficulty.some(d => diff.includes(d.toLowerCase()))) return false;
        }
      }

      if (activeTab === "Experiences") {
        if (filters.difficulty.length > 0) {
            const diff = String((listing.activity_detail as any)?.difficulty_level || "").toLowerCase();
            if (!filters.difficulty.some(d => diff.includes(d.toLowerCase()))) return false;
        }
      }

      if (activeTab === "Transport") {
        if (filters.vehicleTypes.length > 0) {
            const vTypes = listing.transfer_detail?.vehicle_types || [];
            const matches = filters.vehicleTypes.some(vt => 
                vTypes.some(v => v.toLowerCase().includes(vt.toLowerCase()))
            );
            if (!matches) return false;
        }
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === "price-low") {
        const aUsd = toUsdAmount(a.from_price?.amount || 0, a.from_price?.currency || a.base_currency || "LKR");
        const bUsd = toUsdAmount(b.from_price?.amount || 0, b.from_price?.currency || b.base_currency || "LKR");
        return aUsd - bUsd;
      }
      if (sortBy === "price-high") {
        const aUsd = toUsdAmount(a.from_price?.amount || 0, a.from_price?.currency || a.base_currency || "LKR");
        const bUsd = toUsdAmount(b.from_price?.amount || 0, b.from_price?.currency || b.base_currency || "LKR");
        return bUsd - aUsd;
      }
      if (sortBy === "rating") {
        const ratingOf = (item: ListingResponse) => {
          const raw = item as unknown as Record<string, unknown>;
          const reviewRating = Number(raw.average_rating ?? raw.rating ?? 0);
          if (Number.isFinite(reviewRating) && reviewRating > 0) return reviewRating;
          return item.hotel_detail?.star_rating || 0;
        };
        return ratingOf(b) - ratingOf(a);
      }
      return 0;
    });
  }, [filters, results, activeTab, sortBy, searchLocation]);

  const handleFilterChange = (newFilters: FiltersState) => setFilters(newFilters);
  const handleClearAll = () => setFilters(DEFAULT_FILTERS);

  const handleHeaderSearch = (params: { location: string; date?: DateRange; adults: number; children: number; rooms: number }) => {
    // Update local state to trigger fetchListings effect
    setSearchLocation(params.location);
    setSearchDateRange(params.date);
    setSearchAdults(params.adults);
    setSearchChildren(params.children);
    setSearchRooms(params.rooms);

    // Update URL params
    const newParams = new URLSearchParams(searchParams.toString());
    
    if (params.location) newParams.set("location", params.location);
    else newParams.delete("location");
    
    if (params.date?.from) newParams.set("from", params.date.from.toISOString());
    else newParams.delete("from");
    
    if (params.date?.to) newParams.set("to", params.date.to.toISOString());
    else newParams.delete("to");
    
    newParams.set("adults", params.adults.toString());
    newParams.set("children", params.children.toString());
    newParams.set("rooms", params.rooms.toString());
    
    router.push(`/browse?${newParams.toString()}`, { scroll: false });
  };

  const buildDetailUrl = (listingId: string): string => {
    const params = new URLSearchParams();
    if (searchDateRange?.from && !Number.isNaN(searchDateRange.from.getTime())) {
      params.set("from", formatLocalDateParam(searchDateRange.from));
    }
    if (searchDateRange?.to && !Number.isNaN(searchDateRange.to.getTime())) {
      params.set("to", formatLocalDateParam(searchDateRange.to));
    }
    if (searchAdults > 0) params.set("adults", String(searchAdults));
    if (searchChildren > 0) params.set("children", String(searchChildren));
    if (searchRooms > 0) params.set("rooms", String(searchRooms));
    const qs = params.toString();
    return qs ? `/detail/${listingId}?${qs}` : `/detail/${listingId}`;
  };

  if (!isMounted) {
    return (
        <div className="min-h-screen bg-background">
            <div className="bg-card border-b border-border/40 pb-16">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
                    <div className="h-6 w-32 bg-muted animate-pulse rounded mb-4" />
                    <div className="h-20 w-full max-w-lg bg-muted animate-pulse rounded mb-4" />
                    <div className="h-4 w-64 bg-muted animate-pulse rounded" />
                </div>
            </div>
        </div>
    );
  }

  if (activeTab === "Transport") {
    return <TransportPage />;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section — shared block, background chosen per category inside it. */}
      <PageHero category={activeTab} />

      <SearchHeader 
        activeTab={activeTab} 
        location={searchLocation}
        date={searchDateRange}
        adults={searchAdults}
        children={searchChildren}
        rooms={searchRooms}
        onSearch={handleHeaderSearch}
        className="py-2" 
      />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 md:py-8">
        <section className="mb-4">
            <div className="flex items-center justify-between border-b border-border/50 pb-4">
                {/* Left: result count */}
                <p className="text-[11px] font-black uppercase tracking-widest text-muted-foreground/70">
                  {filteredResults.length} {filteredResults.length === 1 ? "result" : "results"}
                </p>

                {/* Right: view toggle + sort */}
                <div className="flex items-center gap-2">
                  {/* Grid / List toggle */}
                  <div className="hidden sm:flex items-center bg-muted/60 rounded-xl p-1 gap-0.5">
                    <button
                      id="view-grid-btn"
                      onClick={() => setViewMode("grid")}
                      className={cn(
                        "p-2 rounded-lg transition-all duration-200",
                        viewMode === "grid"
                          ? "bg-card shadow-sm text-primary"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                      aria-label="Grid view"
                    >
                      <LayoutGrid className="w-4 h-4" />
                    </button>
                    <button
                      id="view-list-btn"
                      onClick={() => setViewMode("list")}
                      className={cn(
                        "p-2 rounded-lg transition-all duration-200",
                        viewMode === "list"
                          ? "bg-card shadow-sm text-primary"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                      aria-label="List view"
                    >
                      <List className="w-4 h-4" />
                    </button>
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="secondary" size="sm" className="font-black text-[10px] uppercase tracking-widest px-4 h-9 gap-2">
                        <ArrowUpDown className="w-3.5 h-3.5" />
                        Sort: {sortBy.replace("-", " ")}
                        <ChevronDown className="w-3.5 h-3.5 opacity-50" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="rounded-2xl p-2 shadow-2xl border-none min-w-[200px]">
                      <DropdownMenuItem onClick={() => setSortBy("recommended")} className="rounded-xl font-bold text-xs p-3">Recommended</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setSortBy("price-low")} className="rounded-xl font-bold text-xs p-3">Price: Low to High</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setSortBy("price-high")} className="rounded-xl font-bold text-xs p-3">Price: High to Low</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setSortBy("rating")} className="rounded-xl font-bold text-xs p-3">Rating</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
            </div>
        </section>

        <div className="grid lg:grid-cols-5 gap-8 items-start">
          <aside className="hidden lg:block lg:col-span-1 sticky top-[calc(var(--header-offset)_+_5.5rem)]">
            <DynamicFiltersPanel 
              activeTab={activeTab}
              filters={filters}
              onChange={handleFilterChange}
              onClearAll={handleClearAll}
              resultsCount={filteredResults.length}
            />
          </aside>

          {/* Mobile Filter & Sort Bar */}
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <Sheet>
                <SheetTrigger asChild>
                    <Button variant="secondary" className="flex-1 h-12 font-black text-xs uppercase tracking-widest gap-2 bg-card">
                        <SlidersHorizontal className="w-4 h-4" />
                        Filters
                    </Button>
                </SheetTrigger>
                <SheetContent side="bottom" className="h-[90vh] rounded-t-[3rem] p-6 pt-10 border-none px-4">
                    <SheetHeader className="hidden">
                        <SheetTitle>Filters</SheetTitle>
                    </SheetHeader>
                    <div className="overflow-y-auto h-full pb-10">
                        <DynamicFiltersPanel 
                            activeTab={activeTab}
                            filters={filters}
                            onChange={handleFilterChange}
                            onClearAll={handleClearAll}
                            resultsCount={filteredResults.length}
                        />
                    </div>
                </SheetContent>
            </Sheet>
            
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="secondary" className="flex-1 h-12 font-black text-xs uppercase tracking-widest gap-2 bg-card">
                        <ArrowUpDown className="w-4 h-4" />
                        Sort
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="rounded-[2rem] p-3 shadow-2xl border-none min-w-[240px] mt-2">
                    <DropdownMenuItem onClick={() => setSortBy("recommended")} className="rounded-xl font-bold text-sm p-4">Recommended</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setSortBy("price-low")} className="rounded-xl font-bold text-sm p-4">Price: Low to High</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setSortBy("price-high")} className="rounded-xl font-bold text-sm p-4">Price: High to Low</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setSortBy("rating")} className="rounded-xl font-bold text-sm p-4">Rating</DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="lg:col-span-4">
            {isLoading && (
              <>
                {isSlowRequest && (
                  <div className="mb-6">
                    <SlowNetworkBanner />
                  </div>
                )}
                <SkeletonCardGrid count={4} viewMode={viewMode} />
              </>
            )}

            {!isLoading && error && (
              <ErrorState
                title="We couldn't load results"
                description={error}
                actions={
                  <Button
                    onClick={() => window.location.reload()}
                    className="h-14 px-10 font-black uppercase tracking-widest shadow-xl shadow-primary/20"
                  >
                    Try again
                  </Button>
                }
              />
            )}

            {!isLoading && !error && (
              <div className={cn(
                "gap-6",
                viewMode === "grid"
                  ? "grid sm:grid-cols-2 xl:grid-cols-3"
                  : "flex flex-col"
              )}>
                {filteredResults.map((listing) => (
                  <ResultCard
                    key={listing.id}
                    listing={listing}
                    viewMode={viewMode}
                    onClick={() => router.push(buildDetailUrl(listing.id))}
                  />
                ))}
              </div>
            )}

            {!isLoading && !error && filteredResults.length === 0 && (
              <NoResultsState
                description="Try adjusting your filters to find what you're looking for."
                actions={
                  <Button
                    onClick={handleClearAll}
                    className="h-14 px-10 font-black uppercase tracking-widest shadow-xl shadow-primary/20"
                  >
                    Clear all filters
                  </Button>
                }
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
