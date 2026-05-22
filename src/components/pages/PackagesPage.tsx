"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PackageResultCard } from "@/components/PackageResultCard";
import { useTrip } from "@/context/TripContext";
import { X, ChevronDown, ArrowUpDown, SlidersHorizontal, Globe, LayoutGrid, List } from "lucide-react";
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
import { getClientPackages } from "@/lib/api/services";
import type { PackageResponse } from "@/lib/api/types";
import { formatCategoryLabel } from "@/lib/mappers/packages";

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

export function PackagesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isMounted, setIsMounted] = useState(false);
  const [filters, setFilters] = useState<FiltersState>(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState<string>("recommended");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [packages, setPackages] = useState<PackageResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Search Header State
  const [searchLocation, setSearchLocation] = useState("");
  const [searchDateRange, setSearchDateRange] = useState<{ from?: Date; to?: Date } | undefined>();
  const [searchAdults, setSearchAdults] = useState(2);
  const [searchChildren, setSearchChildren] = useState(0);
  const [searchRooms, setSearchRooms] = useState(1);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMounted) return;
    const fetchPackages = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await getClientPackages();
        setPackages(response);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load packages");
        setPackages([]);
      } finally {
        setIsLoading(false);
      }
    };

    void fetchPackages();
  }, [isMounted]);

  const filteredResults = useMemo(() => {
    return packages.filter((pkg) => {
      // Price Filter
      const price = pkg.basePrice || 0;
      if (price < filters.priceRange[0] || price > filters.priceRange[1]) return false;

      // Category Filter (reusing propertyTypes for packages)
      if (filters.propertyTypes.length > 0) {
        if (!filters.propertyTypes.some(cat => pkg.category?.toLowerCase() === cat.toLowerCase())) {
            return false;
        }
      }

      // Location Filter (Search Header)
      if (searchLocation) {
        const loc = searchLocation.toLowerCase();
        const matchesLocation = 
            pkg.name?.toLowerCase().includes(loc) || 
            pkg.route?.toLowerCase().includes(loc) ||
            pkg.destinations?.some(d => d.name?.toLowerCase().includes(loc));
        if (!matchesLocation) return false;
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === "price-low") {
        return (a.basePrice || 0) - (b.basePrice || 0);
      }
      if (sortBy === "price-high") {
        return (b.basePrice || 0) - (a.basePrice || 0);
      }
      return 0;
    });
  }, [filters, packages, sortBy, searchLocation, searchDateRange, searchAdults, searchChildren, searchRooms]);

  const handleFilterChange = (newFilters: FiltersState) => setFilters(newFilters);
  const handleClearAll = () => setFilters(DEFAULT_FILTERS);

  const handleHeaderSearch = (params: { location: string; date?: { from?: Date; to?: Date }; adults: number; children: number; rooms: number }) => {
    setSearchLocation(params.location);
    setSearchDateRange(params.date);
    setSearchAdults(params.adults);
    setSearchChildren(params.children);
    setSearchRooms(params.rooms);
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

  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      {/* Hero Section */}
      <div className="bg-white border-b border-border/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
          <section>
            <span className="text-primary font-black uppercase tracking-[0.3em] text-[10px] mb-1 md:mb-2 block">
              Curated Itineraries
            </span>
            <h1 className="text-4xl md:text-7xl font-black text-[#1A1A1A] tracking-tighter leading-[1] md:leading-[0.85] max-w-4xl">
              Complete holiday <br/>
              <span className="text-primary uppercase">packages</span>
            </h1>
            <p className="mt-2 md:mt-4 text-muted-foreground font-bold uppercase text-[10px] tracking-[0.2em] opacity-60 line-clamp-1">
              All-inclusive journeys designed for Every traveler
            </p>
          </section>
        </div>
      </div>

      <SearchHeader 
        activeTab="Packages" 
        onSearch={handleHeaderSearch}
        className="py-2" 
      />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 md:py-8">
        <section className="mb-4">
            <div className="flex items-center justify-between border-b border-border/50 pb-4">
                <div className="flex items-center gap-4">
                    <span className="text-[11px] font-black uppercase tracking-widest text-muted-foreground/70">
                        {filteredResults.length} {filteredResults.length === 1 ? "Package" : "Packages"} Found
                    </span>
                </div>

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
                                Sort By: {sortBy.replace("-", " ")}
                                <ChevronDown className="w-3.5 h-3.5 opacity-50" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="rounded-2xl p-2 shadow-2xl border-none min-w-[200px]">
                            <DropdownMenuItem onClick={() => setSortBy("recommended")} className="rounded-xl font-bold text-xs p-3">Recommended</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setSortBy("price-low")} className="rounded-xl font-bold text-xs p-3">Price: Low to High</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setSortBy("price-high")} className="rounded-xl font-bold text-xs p-3">Price: High to Low</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>
        </section>

        <div className="grid lg:grid-cols-5 gap-8 items-start">
          <aside className="hidden lg:block lg:col-span-1 sticky top-32">
            <DynamicFiltersPanel 
              activeTab="Packages"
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
                            activeTab="Packages"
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
                {filteredResults.map((pkg) => (
                  <PackageResultCard
                    key={pkg.id}
                    packageData={pkg}
                    viewMode={viewMode}
                    onClick={() => router.push(`/packages/${pkg.id}`)}
                  />
                ))}
              </div>
            )}

            {!isLoading && !error && filteredResults.length === 0 && (
              <div className="text-center py-32 bg-white rounded-[3rem] border-2 border-dashed border-border/60">
                <div className="bg-primary/5 size-20 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Globe className="size-8 text-primary" />
                </div>
                <p className="text-2xl font-black text-foreground mb-3 tracking-tight">No packages found</p>
                <p className="text-muted-foreground max-w-xs mx-auto mb-10 font-bold uppercase text-[10px] tracking-widest leading-loose">
                  Try adjusting your filters or searching for specific destination names.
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
