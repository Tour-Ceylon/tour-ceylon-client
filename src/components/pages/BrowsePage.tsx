"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DateRange } from "react-day-picker";
import { ResultCard } from "@/components/ResultCard";
import { useTrip } from "@/context/TripContext";
import { X, ChevronDown, ArrowUpDown, SlidersHorizontal, LayoutGrid, List } from "lucide-react";
import { SearchHeader } from "@/components/SearchHeader";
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
  type BrowseTab,
} from "@/lib/mappers/listings";
import { TransportPage } from "@/components/pages/TransportPage";

const DEFAULT_FILTERS: FiltersState = {
  priceRange: [0, 100000],
  rating: null,
  propertyTypes: [],
  nationalParks: [],
  wildlife: [],
  vehicleTypes: [],
  amenities: [],
  difficulty: [],
};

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
        if (activeTab === "Guides") {
          setResults([]);
          return;
        }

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
      // 2. Existing filters
      const fromPrice = listing.from_price?.amount ?? 0;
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
      }

      if (activeTab === "Safaris") {
        if (filters.nationalParks.length > 0) {
            const park = listing.safari_detail?.national_park?.toLowerCase() || "";
            if (!filters.nationalParks.some(p => park.includes(p.toLowerCase()))) return false;
        }
        if (filters.difficulty.length > 0) {
            const diff = listing.safari_detail?.difficulty_level?.toLowerCase() || "";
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
        return (a.from_price?.amount || 0) - (b.from_price?.amount || 0);
      }
      if (sortBy === "price-high") {
        return (b.from_price?.amount || 0) - (a.from_price?.amount || 0);
      }
      if (sortBy === "rating") {
        return (b.hotel_detail?.star_rating || 0) - (a.hotel_detail?.star_rating || 0);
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

  if (!isMounted) {
    return (
        <div className="min-h-screen bg-[#FAFAFA]">
            <div className="bg-white border-b border-border/40 pb-16">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
                    <div className="h-6 w-32 bg-gray-100 animate-pulse rounded mb-4" />
                    <div className="h-20 w-full max-w-lg bg-gray-100 animate-pulse rounded mb-4" />
                    <div className="h-4 w-64 bg-gray-100 animate-pulse rounded" />
                </div>
            </div>
        </div>
    );
  }

  if (activeTab === "Transport") {
    return <TransportPage />;
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      {/* Hero Section */}
      <div className="bg-white border-b border-border/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
          <section>
            <span className="text-primary font-black uppercase tracking-[0.3em] text-[10px] mb-1 md:mb-2 block">
              Sri Lanka Discovery
            </span>
            <h1 className="text-4xl md:text-7xl font-black text-[#1A1A1A] tracking-tighter leading-[1] md:leading-[0.85] max-w-4xl">
              Find your perfect <br/>
              <span className={cn("uppercase", activeTab === "Safaris" ? "text-[#051f36]" : "text-primary")}>
                {activeTab.toLowerCase()}
              </span>
            </h1>
            <p className="mt-2 md:mt-4 text-muted-foreground font-bold uppercase text-[10px] tracking-[0.2em] opacity-60 line-clamp-1">
              Curated by local experts for unforgettable journeys
            </p>
          </section>
        </div>
      </div>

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
                          ? "bg-white shadow-sm text-primary"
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
                          ? "bg-white shadow-sm text-primary"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                      aria-label="List view"
                    >
                      <List className="w-4 h-4" />
                    </button>
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="rounded-xl border-2 font-black text-[10px] uppercase tracking-widest px-4 h-9 gap-2">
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
          <aside className="hidden lg:block lg:col-span-1 sticky top-32">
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
                    <Button variant="outline" className="flex-1 h-12 rounded-2xl font-black text-xs uppercase tracking-widest gap-2 bg-white border-2">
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
                    <Button variant="outline" className="flex-1 h-12 rounded-2xl border-2 font-black text-xs uppercase tracking-widest gap-2 bg-white">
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
              <div className={cn(
                "gap-6",
                viewMode === "grid"
                  ? "grid sm:grid-cols-2 xl:grid-cols-3"
                  : "flex flex-col"
              )}>
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className={cn(
                    "space-y-4",
                    viewMode === "list" && "flex gap-5"
                  )}>
                    <Skeleton className={cn(
                      viewMode === "grid" ? "aspect-[4/3] rounded-[2rem]" : "w-56 h-40 shrink-0 rounded-2xl"
                    )} />
                    <div className="flex-1 space-y-3 pt-1">
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-4/5" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {!isLoading && error && (
              <div className="text-center py-16 text-destructive">
                <p>{error}</p>
              </div>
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
                    onClick={() => router.push(`/detail/${listing.id}`)}
                  />
                ))}
              </div>
            )}

            {!isLoading && !error && filteredResults.length === 0 && (
              <div className="text-center py-32 bg-white rounded-[3rem] border-2 border-dashed border-border/60">
                <div className="bg-primary/5 size-20 rounded-full flex items-center justify-center mx-auto mb-6">
                  <X className="size-8 text-primary" />
                </div>
                <p className="text-2xl font-black text-foreground mb-3 tracking-tight">No results found</p>
                <p className="text-muted-foreground max-w-xs mx-auto mb-10 font-bold opacity-70 uppercase text-[10px] tracking-widest">
                  Try adjusting your filters to find what you're looking for.
                </p>
                <Button 
                  onClick={handleClearAll}
                  className="rounded-2xl h-14 px-10 font-black uppercase tracking-widest shadow-xl shadow-primary/20"
                >
                  Clear all filters
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
