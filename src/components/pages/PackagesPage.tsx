"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DateRange } from "react-day-picker";
import { format, isValid, parse } from "date-fns";
import { PageHero } from "@/components/PageHero";
import { SearchHeader } from "@/components/SearchHeader";
import { 
  Globe, 
  ArrowRight, 
  LayoutGrid, 
  List, 
  ArrowUpDown, 
  ChevronDown, 
  SlidersHorizontal, 
  FilterX, 
  Clock, 
  MapPin, 
  Check, 
  Compass,
  Sparkles,
  X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { 
  Accordion, 
  AccordionContent, 
  AccordionItem, 
  AccordionTrigger 
} from "@/components/ui/accordion";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { 
  Sheet, 
  SheetContent, 
  SheetHeader, 
  SheetTitle, 
  SheetTrigger 
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/components/ui/utils";
import { getClientTourCategories } from "@/lib/api/services";
import { formatCurrency, toUsdAmount } from "@/lib/mappers/listings";
import type { CurrencyCode } from "@/lib/api/types";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import {
  EMPTY_PACKAGE_SEARCH,
  SEARCH_DATE_FORMAT,
  formatDateRangeLabel,
  formatTravelersLabel,
  hasAnyPackageCriteria,
  matchesLocation,
  packageSearchHref,
  parsePackageSearch,
  type PackageSearchCriteria,
} from "@/lib/search/packageSearch";

// Filter configuration constants
const DURATION_BRACKETS = [
  { id: "1-4", label: "1 – 4 Days", sub: "Short Breaks" },
  { id: "5-8", label: "5 – 8 Days", sub: "Classic Itineraries" },
  { id: "9-14", label: "9 – 14 Days", sub: "Grand Tours" },
  { id: "15+", label: "15+ Days", sub: "Epic Journeys" },
];

const TOUR_PACES = [
  { id: "leisurely", label: "Relaxed & Leisurely" },
  { id: "moderate", label: "Moderate Adventure" },
  { id: "active", label: "Active & Challenging" },
];

const PACE_MATCHERS: Record<string, RegExp> = {
  leisurely: /couple\s*friendly|easy|relaxed|leisurely|gentle|slow/i,
  moderate: /moderate|balanced/i,
  active: /challenging|active\s*adventure|active|strenuous|hard/i,
};

const KEY_INCLUSIONS = [
  { id: "guide", label: "Private Chauffeur & Guide" },
  { id: "safari", label: "Safari Included" },
  { id: "train", label: "Scenic Train Ride" },
  { id: "hotel", label: "Luxury Stays" },
  { id: "meals", label: "All Meals" },
];

const INCLUSION_MATCHERS: Record<string, RegExp> = {
  guide: /guide|chauffeur|driver/i,
  safari: /safari|jeep|national\s*park|wildlife/i,
  train: /train|rail/i,
  hotel: /hotel|accommodation|stay|resort|boutique/i,
  meals: /meal|breakfast|lunch|dinner|half\s*board|full\s*board/i,
};

function extractTextItem(item: any): string {
  if (typeof item === "string") return item;
  if (item && typeof item === "object") {
    return `${item.title || ""} ${item.name || ""} ${item.text || ""} ${item.description || ""}`;
  }
  return "";
}

function packageMatchesCategory(pkg: any, catId: string): boolean {
  const target = String(catId || "").trim().toLowerCase();
  if (!target) return false;
  const primary = String(pkg.categoryId || pkg.tour_detail?.category_id || "").trim().toLowerCase();
  if (primary === target) return true;
  const additional: unknown[] = Array.isArray(pkg.additionalCategories)
    ? pkg.additionalCategories
    : Array.isArray(pkg.tour_detail?.additional_categories)
    ? pkg.tour_detail.additional_categories
    : [];
  return additional.some((c) => String(c || "").trim().toLowerCase() === target);
}

/**
 * One active search criterion, removable.
 *
 * `informational` marks a criterion that is CARRIED BUT NOT FILTERING — dates
 * and party size, which the catalogue has no data to filter on (see
 * lib/search/packageSearch for the measurements behind that). Rather than
 * silently pretending those narrow the list, such a chip is drawn in a muted
 * outline and says so on hover and to a screen reader.
 */
function CriteriaChip({
  label,
  onRemove,
  informational = false,
}: {
  label: string;
  onRemove: () => void;
  informational?: boolean;
}) {
  const note = informational ? "not filtered — shown for reference" : undefined;

  return (
    <span
      title={note}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-bold",
        informational
          ? "border-dashed border-border bg-transparent text-muted-foreground"
          : "border-transparent bg-primary/10 text-primary"
      )}
    >
      {label}
      {informational && (
        <span className="text-[9px] font-black uppercase tracking-widest opacity-70">
          not filtered
        </span>
      )}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label}${note ? ` (${note})` : ""}`}
        className="ml-0.5 rounded-md p-0.5 transition-colors hover:bg-foreground/10"
      >
        <X className="h-3 w-3" />
      </button>
    </span>
  );
}

export function PackagesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [categories, setCategories] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /* SEARCH CRITERIA LIVE IN THE URL, not in state.
     That is what makes a search survive a refresh and makes a link shareable,
     and it is the same contract the homepage hero writes — see
     lib/search/packageSearch. Everything below is derived from it; the only
     writer is `applyCriteria`.
     The sidebar's own filters (price, duration, pace, inclusions) remain local
     state on purpose: they are a browsing aid rather than the search itself. */
  const criteria = useMemo(
    () => parsePackageSearch(searchParams),
    [searchParams]
  );

  const applyCriteria = useCallback(
    (next: PackageSearchCriteria) => {
      /* replace, not push: refining a search should not stack history entries
         the back button has to walk through one chip at a time. */
      router.replace(packageSearchHref(next), { scroll: false });
    },
    [router]
  );

  const searchLocation = criteria.location;
  const searchDateRange = useMemo<DateRange | undefined>(() => {
    if (!criteria.start && !criteria.end) return undefined;
    const toDate = (iso: string | null) => {
      if (!iso) return undefined;
      const parsed = parse(iso, SEARCH_DATE_FORMAT, new Date());
      return isValid(parsed) ? parsed : undefined;
    };
    return { from: toDate(criteria.start), to: toDate(criteria.end) };
  }, [criteria.start, criteria.end]);

  const searchAdults = criteria.adults ?? 2;
  const searchChildren = criteria.children ?? 0;

  /* Rooms is a Stays concept; the packages tab never shows the control, so it
     is a constant here rather than a param in the contract. */
  const searchRooms = 1;

  /* Chip text. Null when the criterion is absent, which is also what decides
     whether the chip renders at all. */
  const dateChipLabel = formatDateRangeLabel(criteria.start, criteria.end);
  const travelersChipLabel = formatTravelersLabel(
    criteria.adults,
    criteria.children
  );

  // View Mode & Sorting State
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [sortBy, setSortBy] = useState<string>("recommended");

  // Dynamic USD price ceiling derived from the actual catalog (LKR converted at 320 LKR/USD)
  const { maxCatalogPrice } = useMemo(() => {
    const allPkgs = categories.flatMap((c) => c.packages || []);
    const usdPrices = allPkgs
      .map((p: any) => {
        const raw = Number(p.basePrice || p.base_price || p.from_price?.amount || 0);
        const cur = p.base_currency || p.baseCurrency || p.from_price?.currency || "LKR";
        return toUsdAmount(raw, cur);
      })
      .filter((n: number) => Number.isFinite(n) && n > 0);
    const highest = usdPrices.length > 0 ? Math.max(...usdPrices) : 3000;
    const step = 100;
    const ceiling = Math.max(500, Math.ceil(highest / step) * step);
    return { maxCatalogPrice: ceiling };
  }, [categories]);

  const sliderStep = maxCatalogPrice > 5000 ? 100 : 50;

  // Filters State (null => untouched, so all packages show regardless of currency scale)
  const [customPriceRange, setCustomPriceRange] = useState<[number, number] | null>(null);
  const priceRange: [number, number] = customPriceRange ?? [0, maxCatalogPrice];
  const [selectedDurations, setSelectedDurations] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedPaces, setSelectedPaces] = useState<string[]>([]);
  const [selectedInclusions, setSelectedInclusions] = useState<string[]>([]);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const data = await getClientTourCategories();
        setCategories(data);
      } catch (err: any) {
        console.error("Packages Fetch Error:", err);
        setError(err?.message || "Failed to load tour packages.");
      } finally {
        setIsLoading(false);
      }
    };
    fetchCategories();
  }, []);

  /* Clears BOTH halves: the URL criteria and the local sidebar filters. */
  const handleClearAll = useCallback(() => {
    applyCriteria(EMPTY_PACKAGE_SEARCH);
    setCustomPriceRange(null);
    setSelectedDurations([]);
    setSelectedCategories([]);
    setSelectedPaces([]);
    setSelectedInclusions([]);
  }, [applyCriteria]);

  const hasActiveFilters = useMemo(() => {
    return (
      hasAnyPackageCriteria(criteria) ||
      (customPriceRange !== null && (customPriceRange[0] > 0 || customPriceRange[1] < maxCatalogPrice)) ||
      selectedDurations.length > 0 ||
      selectedCategories.length > 0 ||
      selectedPaces.length > 0 ||
      selectedInclusions.length > 0
    );
  }, [
    criteria,
    customPriceRange,
    maxCatalogPrice,
    selectedDurations,
    selectedCategories,
    selectedPaces,
    selectedInclusions,
  ]);

  // Toggle filter helper
  const toggleArrayItem = (list: string[], item: string, setter: (val: string[]) => void) => {
    if (list.includes(item)) {
      setter(list.filter((x) => x !== item));
    } else {
      setter([...list, item]);
    }
  };

  const hasTravelersFilter = criteria.adults !== null || criteria.children !== null;
  const totalRequestedGuests = (criteria.adults ?? 0) + (criteria.children ?? 0);

  // Evaluation for individual package
  const matchesPackage = (pkg: any) => {
    // 1. Location filter
    if (!matchesLocation(pkg, searchLocation)) {
      return false;
    }

    // 1b. Travelers / group size filter
    if (hasTravelersFilter && totalRequestedGuests > 0) {
      const groupSizeMin = Number(pkg.groupSizeMin ?? pkg.tour_detail?.group_size_min ?? 0);
      const groupSizeMax = Number(pkg.groupSizeMax ?? pkg.tour_detail?.group_size_max ?? 0);
      if (groupSizeMin > 0 && totalRequestedGuests < groupSizeMin) return false;
      if (groupSizeMax > 0 && totalRequestedGuests > groupSizeMax) return false;
    }

    // 2. Price filter (compared in USD; only constrains when the user actively adjusted the slider)
    if (customPriceRange !== null) {
      const rawPrice = Number(pkg.basePrice || pkg.base_price || pkg.from_price?.amount || 0);
      const cur = pkg.base_currency || pkg.baseCurrency || pkg.from_price?.currency || "LKR";
      const priceUsd = toUsdAmount(rawPrice, cur);
      if (priceUsd > 0) {
        if (priceUsd < customPriceRange[0] || priceUsd > customPriceRange[1]) return false;
      }
    }

    // 3. Duration filter
    if (selectedDurations.length > 0) {
      const days = pkg.days || 1;
      const matchesDuration = selectedDurations.some((bracket) => {
        if (bracket === "1-4") return days >= 1 && days <= 4;
        if (bracket === "5-8") return days >= 5 && days <= 8;
        if (bracket === "9-14") return days >= 9 && days <= 14;
        if (bracket === "15+") return days >= 15;
        return false;
      });
      if (!matchesDuration) return false;
    }

    // 4. Pace filter (aligned with Portal V2 difficultyLevel values)
    if (selectedPaces.length > 0) {
      const paceString = `${pkg.tripStyle || ""} ${pkg.tour_detail?.difficulty_level || ""} ${pkg.audienceTag || ""}`;
      const matchesPace = selectedPaces.some((p) => {
        const matcher = PACE_MATCHERS[p];
        return matcher ? matcher.test(paceString) : paceString.toLowerCase().includes(p);
      });
      if (!matchesPace) return false;
    }

    // 5. Inclusions filter
    if (selectedInclusions.length > 0) {
      const incl = (pkg.includes || []).map(extractTextItem);
      const high = (pkg.highlights || []).map(extractTextItem);
      const dayMeals = (pkg.itinerary || []).flatMap((d: any) =>
        Array.isArray(d?.meals) ? d.meals.map(extractTextItem) : []
      );
      const allText = [...incl, ...high, ...dayMeals].join(" ");
      const matchesInc = selectedInclusions.some((inc) => {
        const matcher = INCLUSION_MATCHERS[inc];
        return matcher ? matcher.test(allText) : allText.toLowerCase().includes(inc);
      });
      if (!matchesInc) return false;
    }

    return true;
  };

  // Deduplicated full catalog for cross-category matching (primary + additionalCategories)
  const allUniquePackages = useMemo(() => {
    const map = new Map<string, any>();
    for (const cat of categories) {
      for (const pkg of cat.packages || []) {
        if (pkg?.id && !map.has(pkg.id)) {
          map.set(pkg.id, pkg);
        }
      }
    }
    return Array.from(map.values());
  }, [categories]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const cat of categories) {
      counts[cat.id] = allUniquePackages.filter((pkg) =>
        packageMatchesCategory(pkg, cat.id)
      ).length;
    }
    return counts;
  }, [categories, allUniquePackages]);

  // Sorting function
  const sortPackages = (pkgs: any[]) => {
    return [...pkgs].sort((a, b) => {
      const priceA = toUsdAmount(
        Number(a.basePrice || a.base_price || a.from_price?.amount || 0),
        a.base_currency || a.baseCurrency || a.from_price?.currency || "LKR"
      );
      const priceB = toUsdAmount(
        Number(b.basePrice || b.base_price || b.from_price?.amount || 0),
        b.base_currency || b.baseCurrency || b.from_price?.currency || "LKR"
      );
      const daysA = a.days || 1;
      const daysB = b.days || 1;

      if (sortBy === "price-low") return priceA - priceB;
      if (sortBy === "price-high") return priceB - priceA;
      if (sortBy === "duration-short") return daysA - daysB;
      if (sortBy === "duration-long") return daysB - daysA;
      return 0; // recommended preserves original order
    });
  };

  // Process categories and their packages
  const processedCategories = useMemo(() => {
    if (selectedCategories.length === 0) {
      return categories
        .map((category) => {
          const matchingPkgs = (category.packages || []).filter(matchesPackage);
          return {
            ...category,
            packages: sortPackages(matchingPkgs),
          };
        })
        .filter((category) => category.packages.length > 0);
    }

    const assignedIds = new Set<string>();
    const selectedCategorySet = new Set(selectedCategories);
    const selectedCatObjects = categories.filter((c) => selectedCategorySet.has(c.id));

    return selectedCatObjects
      .map((category) => {
        const matchingPkgs = allUniquePackages.filter((pkg) => {
          if (assignedIds.has(pkg.id)) return false;
          if (!packageMatchesCategory(pkg, category.id)) return false;
          // If the package's primary category is also selected, prefer placing it there
          const primaryId = String(pkg.categoryId || pkg.tour_detail?.category_id || "");
          if (primaryId && primaryId !== category.id && selectedCategorySet.has(primaryId)) {
            return false;
          }
          if (!matchesPackage(pkg)) return false;
          assignedIds.add(pkg.id);
          return true;
        });
        return {
          ...category,
          packages: sortPackages(matchingPkgs),
        };
      })
      .filter((category) => category.packages.length > 0);
  }, [
    categories,
    allUniquePackages,
    selectedCategories,
    searchLocation,
    hasTravelersFilter,
    totalRequestedGuests,
    priceRange,
    selectedDurations,
    selectedPaces,
    selectedInclusions,
    sortBy,
  ]);

  const totalMatchingPackages = useMemo(() => {
    return processedCategories.reduce((acc, cat) => acc + cat.packages.length, 0);
  }, [processedCategories]);

  // Error state
  if (error) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
        <Globe className="w-12 h-12 text-muted-foreground mb-4" />
        <h2 className="text-2xl font-black text-foreground mb-2">Something went wrong</h2>
        <p className="text-muted-foreground mb-6">{error}</p>
        <Button onClick={() => window.location.reload()} variant="outline">
          Try Again
        </Button>
      </div>
    );
  }

  // Filter Sidebar Content Component
  const renderFilterControls = () => (
    <div className="flex flex-col gap-4 pb-8">
      {/* Header */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-lg font-black text-foreground tracking-tight">Filters</h2>
          <p className="text-[9px] text-muted-foreground font-black uppercase tracking-widest mt-0.5">
            {totalMatchingPackages} {totalMatchingPackages === 1 ? "Result" : "Results"}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleClearAll}
          className="text-primary hover:text-primary hover:bg-primary/5 font-black text-[9px] uppercase tracking-widest h-7 px-2"
        >
          <FilterX className="w-3 h-3 mr-1.5" />
          Clear All
        </Button>
      </div>

      <Accordion type="multiple" defaultValue={["price", "categories", "duration"]} className="w-full">
        {/* Price Range */}
        <AccordionItem value="price" className="border-b border-border/50">
          <AccordionTrigger className="hover:no-underline py-3">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-foreground/80">
              Price Range
            </span>
          </AccordionTrigger>
          <AccordionContent className="pt-1 pb-4 px-1">
            <div className="space-y-6">
              <div className="flex items-center justify-between mb-3">
                <div className="p-2.5 bg-muted/30 rounded-xl border border-transparent flex-1">
                  <span className="text-[9px] font-black uppercase text-muted-foreground/60 block mb-0.5">
                    Min
                  </span>
                  <span className="font-black text-xs text-foreground">
                    {formatCurrency(priceRange[0], "USD")}
                  </span>
                </div>
                <div className="w-2 h-[1px] bg-border mx-2" />
                <div className="p-2.5 bg-muted/30 rounded-xl border border-transparent flex-1">
                  <span className="text-[9px] font-black uppercase text-muted-foreground/60 block mb-0.5">
                    Max
                  </span>
                  <span className="font-black text-xs text-foreground">
                    {formatCurrency(priceRange[1], "USD")}
                  </span>
                </div>
              </div>
              <Slider
                min={0}
                max={maxCatalogPrice}
                step={sliderStep}
                value={priceRange}
                onValueChange={(val) => setCustomPriceRange(val as [number, number])}
                className="mt-6"
              />
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Tour Categories */}
        <AccordionItem value="categories" className="border-b border-border/50">
          <AccordionTrigger className="hover:no-underline py-3">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-foreground/80">
              Tour Category
            </span>
          </AccordionTrigger>
          <AccordionContent className="pb-4">
            <div className="grid grid-cols-1 gap-1">
              {categories.map((cat) => {
                const isChecked = selectedCategories.includes(cat.id);
                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between p-2 rounded-xl hover:bg-muted/30 transition-all cursor-pointer group"
                    onClick={() => toggleArrayItem(selectedCategories, cat.id, setSelectedCategories)}
                  >
                    <div className="flex items-center space-x-2.5 min-w-0 pr-2">
                      <Checkbox
                        id={`cat-${cat.id}`}
                        checked={isChecked}
                        className="rounded-md h-4 w-4 border-2 border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                      />
                      <Label
                        htmlFor={`cat-${cat.id}`}
                        className="text-xs font-bold text-foreground/90 cursor-pointer group-hover:text-primary transition-colors tracking-tight truncate"
                      >
                        {cat.name}
                      </Label>
                    </div>
                    <span className="text-[10px] font-bold text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-lg shrink-0">
                      {categoryCounts[cat.id] ?? cat.packages?.length ?? 0}
                    </span>
                  </div>
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Trip Duration */}
        <AccordionItem value="duration" className="border-b border-border/50">
          <AccordionTrigger className="hover:no-underline py-3">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-foreground/80">
              Duration
            </span>
          </AccordionTrigger>
          <AccordionContent className="pb-4">
            <div className="grid grid-cols-1 gap-1">
              {DURATION_BRACKETS.map((d) => {
                const isChecked = selectedDurations.includes(d.id);
                return (
                  <div
                    key={d.id}
                    className="flex items-center space-x-2.5 p-2 rounded-xl hover:bg-muted/30 transition-all cursor-pointer group"
                    onClick={() => toggleArrayItem(selectedDurations, d.id, setSelectedDurations)}
                  >
                    <Checkbox
                      id={`dur-${d.id}`}
                      checked={isChecked}
                      className="rounded-md h-4 w-4 border-2 border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                    />
                    <div className="flex flex-col">
                      <Label
                        htmlFor={`dur-${d.id}`}
                        className="text-xs font-bold text-foreground/90 cursor-pointer group-hover:text-primary transition-colors"
                      >
                        {d.label}
                      </Label>
                      <span className="text-[9px] text-muted-foreground font-semibold">
                        {d.sub}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Tour Pace / Style */}
        <AccordionItem value="pace" className="border-b border-border/50">
          <AccordionTrigger className="hover:no-underline py-3">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-foreground/80">
              Tour Pace
            </span>
          </AccordionTrigger>
          <AccordionContent className="pb-4">
            <div className="grid grid-cols-1 gap-1">
              {TOUR_PACES.map((p) => {
                const isChecked = selectedPaces.includes(p.id);
                return (
                  <div
                    key={p.id}
                    className="flex items-center space-x-2.5 p-2 rounded-xl hover:bg-muted/30 transition-all cursor-pointer group"
                    onClick={() => toggleArrayItem(selectedPaces, p.id, setSelectedPaces)}
                  >
                    <Checkbox
                      id={`pace-${p.id}`}
                      checked={isChecked}
                      className="rounded-md h-4 w-4 border-2 border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                    />
                    <Label
                      htmlFor={`pace-${p.id}`}
                      className="text-xs font-bold text-foreground/90 cursor-pointer group-hover:text-primary transition-colors"
                    >
                      {p.label}
                    </Label>
                  </div>
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Key Inclusions */}
        <AccordionItem value="inclusions" className="border-b border-border/50">
          <AccordionTrigger className="hover:no-underline py-3">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-foreground/80">
              Inclusions & Highlights
            </span>
          </AccordionTrigger>
          <AccordionContent className="pb-4">
            <div className="grid grid-cols-1 gap-1">
              {KEY_INCLUSIONS.map((inc) => {
                const isChecked = selectedInclusions.includes(inc.id);
                return (
                  <div
                    key={inc.id}
                    className="flex items-center space-x-2.5 p-2 rounded-xl hover:bg-muted/30 transition-all cursor-pointer group"
                    onClick={() => toggleArrayItem(selectedInclusions, inc.id, setSelectedInclusions)}
                  >
                    <Checkbox
                      id={`inc-${inc.id}`}
                      checked={isChecked}
                      className="rounded-md h-4 w-4 border-2 border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                    />
                    <Label
                      htmlFor={`inc-${inc.id}`}
                      className="text-xs font-bold text-foreground/90 cursor-pointer group-hover:text-primary transition-colors"
                    >
                      {inc.label}
                    </Label>
                  </div>
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* 1. HERO SECTION */}
      <PageHero
        category="Packages"
        eyebrow="Curated Itineraries"
        titleLead="Complete holiday"
        titleEmphasis="packages"
        subtitle="All-inclusive journeys designed for every traveler"
      />

      {/* 2. FLOATING SEARCH HEADER (UNDER HERO) */}
      <SearchHeader
        activeTab="Packages"
        location={searchLocation}
        date={searchDateRange}
        adults={searchAdults}
        children={searchChildren}
        rooms={searchRooms}
        onSearch={(params) => {
          /* Into the URL, not into state — the URL is the source of truth and
             everything above is derived from it. */
          applyCriteria({
            ...EMPTY_PACKAGE_SEARCH,
            location: params.location,
            start: params.date?.from
              ? format(params.date.from, SEARCH_DATE_FORMAT)
              : null,
            end: params.date?.to
              ? format(params.date.to, SEARCH_DATE_FORMAT)
              : null,
            adults: params.adults,
            children: params.children,
          });
        }}
        className="py-2"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
        {/* 3. TOOLBAR (RESULTS COUNT + VIEW MODE TOGGLE + SORT DROPDOWN) */}
        <section className="mb-6">
          <div className="flex items-center justify-between border-b border-border/50 pb-4">
            {/* Left: Result Count & Active Filters Indicator */}
            <div className="flex items-center gap-3">
              <p className="text-[11px] font-black uppercase tracking-widest text-muted-foreground/70">
                {totalMatchingPackages} {totalMatchingPackages === 1 ? "Package" : "Packages"} Available
              </p>
              {hasActiveFilters && (
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="bg-primary/10 text-primary font-bold text-[10px] px-2 py-0.5 rounded-lg border-none">
                    Filtered
                  </Badge>
                  {/* Only when the chips row below is absent — it carries its
                      own Clear all, and the two call the same handler, so
                      showing both put two identical links side by side. */}
                  {!hasAnyPackageCriteria(criteria) && (
                    <button
                      onClick={handleClearAll}
                      className="text-[10px] font-bold text-muted-foreground hover:text-primary transition-colors underline"
                    >
                      Clear All
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Right: Mobile Filter Button + Grid/List Toggle + Sort Dropdown */}
            <div className="flex items-center gap-2">
              {/* Mobile Filter Drawer */}
              <div className="lg:hidden">
                <Sheet open={isMobileFilterOpen} onOpenChange={setIsMobileFilterOpen}>
                  <SheetTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="font-black text-[10px] uppercase tracking-widest px-3 h-9 gap-1.5"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      Filters
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="w-[310px] sm:w-[380px] p-6 overflow-y-auto">
                    <SheetHeader className="mb-4">
                      <SheetTitle className="text-left font-black text-xl">Package Filters</SheetTitle>
                    </SheetHeader>
                    {renderFilterControls()}
                  </SheetContent>
                </Sheet>
              </div>

              {/* Grid / List View Toggle */}
              <div className="hidden sm:flex items-center bg-muted/60 rounded-xl p-1 gap-0.5">
                <button
                  id="package-view-grid-btn"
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
                  id="package-view-list-btn"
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

              {/* Sort Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="font-black text-[10px] uppercase tracking-widest px-3.5 h-9 gap-2"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" />
                    Sort: {sortBy.replace("-", " ")}
                    <ChevronDown className="w-3.5 h-3.5 opacity-50" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="rounded-2xl p-2 shadow-2xl border-none min-w-[200px]">
                  <DropdownMenuItem
                    onClick={() => setSortBy("recommended")}
                    className="rounded-xl font-bold text-xs p-3 cursor-pointer"
                  >
                    Recommended
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setSortBy("price-low")}
                    className="rounded-xl font-bold text-xs p-3 cursor-pointer"
                  >
                    Price: Low to High
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setSortBy("price-high")}
                    className="rounded-xl font-bold text-xs p-3 cursor-pointer"
                  >
                    Price: High to Low
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setSortBy("duration-short")}
                    className="rounded-xl font-bold text-xs p-3 cursor-pointer"
                  >
                    Duration: Short to Long
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setSortBy("duration-long")}
                    className="rounded-xl font-bold text-xs p-3 cursor-pointer"
                  >
                    Duration: Long to Short
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </section>

        {/* 3b. ACTIVE SEARCH CRITERIA, as removable chips.
               Only the URL criteria appear here — the sidebar's own filters
               have their own controls and their own Clear All. Removing a chip
               rewrites the URL, which is what re-filters the list. */}
        {hasAnyPackageCriteria(criteria) && (
          <section className="mb-6 flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/70">
              Searching
            </span>

            {criteria.location.trim() && (
              <CriteriaChip
                label={criteria.location.trim()}
                onRemove={() => applyCriteria({ ...criteria, location: "" })}
              />
            )}

            {dateChipLabel && (
              <CriteriaChip
                informational
                label={dateChipLabel}
                onRemove={() =>
                  applyCriteria({ ...criteria, start: null, end: null })
                }
              />
            )}

            {travelersChipLabel && (
              <CriteriaChip
                label={travelersChipLabel}
                onRemove={() =>
                  applyCriteria({ ...criteria, adults: null, children: null })
                }
              />
            )}

            <button
              type="button"
              onClick={handleClearAll}
              className="ml-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground underline transition-colors hover:text-primary"
            >
              Clear all
            </button>
          </section>
        )}

        {/* 4. MAIN LAYOUT: SIDEBAR + PACKAGES SEPARATED BY CATEGORY */}
        <div className="grid lg:grid-cols-5 gap-8 items-start">
          {/* Desktop Left Filter Sidebar */}
          <aside className="hidden lg:block lg:col-span-1 sticky top-[calc(var(--header-offset)_+_5.5rem)]">
            {renderFilterControls()}
          </aside>

          <main className="lg:col-span-4">
            {isLoading ? (
              <div className="space-y-12">
                {[1, 2].map((i) => (
                  <div key={i} className="space-y-6">
                    <div className="flex items-center gap-3 border-b border-border/40 pb-4">
                      <Skeleton className="h-8 w-60 rounded-xl" />
                      <Skeleton className="h-6 w-20 rounded-lg" />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                      {[1, 2, 3].map((j) => (
                        <Skeleton key={j} className="h-80 w-full rounded-3xl" />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : processedCategories.length === 0 ? (
              <div className="rounded-[2.5rem] border-2 border-dashed border-border/60 py-20 px-6 flex flex-col items-center justify-center text-center">
                <Globe className="w-12 h-12 text-muted-foreground/30 mb-4" />
                <h3 className="text-xl font-black text-foreground mb-2">
                  {criteria.location.trim()
                    ? `No packages match “${criteria.location.trim()}”`
                    : "No matching packages found"}
                </h3>
                <p className="text-sm text-muted-foreground max-w-md mb-6">
                  {criteria.location.trim()
                    ? "Clear filters or try a broader search — a region or a single city works better than a full itinerary."
                    : "We couldn't find any tour packages matching your filters. Try widening your price range or clearing filters."}
                </p>
                <Button onClick={handleClearAll} variant="outline" className="font-bold text-xs uppercase tracking-widest">
                  Clear Filters
                </Button>
              </div>
            ) : (
              <div className="space-y-16">
                {processedCategories.map((category) => (
                  <section key={category.id} className="space-y-6">
                    {/* Category Title Header */}
                    <div className="flex items-center gap-3 border-b border-border/40 pb-3">
                      <h2 className="text-2xl md:text-3xl font-black text-foreground tracking-tight">
                        {category.name}
                      </h2>
                      <Badge className="bg-primary/10 text-primary border-none font-black text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-lg">
                        {category.packages.length} {category.packages.length === 1 ? "Package" : "Packages"}
                      </Badge>
                    </div>

                    {/* Category Packages: Grid or List */}
                    {viewMode === "grid" ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                        {category.packages.map((pkg: any) => (
                          <div
                            key={pkg.id}
                            className="card-interactive group cursor-pointer flex flex-col h-full overflow-hidden border border-border shadow-sm hover:shadow-xl transition-all bg-card hover:border-primary/40"
                            onClick={() => router.push(`/packages/${pkg.id}`)}
                          >
                            {/* Card Image */}
                            <div className="relative aspect-[4/3] bg-muted overflow-hidden">
                              <ImageWithFallback
                                src={pkg.card_image || pkg.hero_image || ""}
                                alt={pkg.title}
                                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                              />
                              <div className="absolute top-3 left-3 md:top-4 md:left-4 flex gap-2">
                                <div className="bg-card/95 backdrop-blur-md shadow-xl border border-border/40 px-3 py-1.5 text-[9px] md:text-[10px] uppercase tracking-widest rounded-xl font-black text-foreground">
                                  {pkg.durationLabel || `${pkg.days} Days / ${pkg.nights} Nights`}
                                </div>
                              </div>
                              {pkg.audienceTag && (
                                <div className="absolute top-3 right-3 md:top-4 md:right-4">
                                  <div className="bg-primary/90 text-primary-foreground backdrop-blur-md px-3 py-1.5 text-[9px] md:text-[10px] uppercase tracking-widest rounded-xl font-black shadow-md">
                                    {pkg.audienceTag}
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Card Content */}
                            <div className="p-5 md:p-6 flex flex-col flex-1">
                              <div className="mb-3 space-y-1.5">
                                <h3 className="font-black text-foreground whitespace-normal line-clamp-2 leading-tight group-hover:text-primary transition-colors text-base md:text-lg tracking-tight">
                                  {pkg.title}
                                </h3>
                                {pkg.subtitle && (
                                  <p className="text-xs md:text-sm text-muted-foreground whitespace-normal line-clamp-2 leading-relaxed">
                                    {pkg.subtitle}
                                  </p>
                                )}
                              </div>

                              {/* Route Summary */}
                              {pkg.signatureDestinations && pkg.signatureDestinations.length > 0 && (
                                <div className="mb-4 text-xs font-semibold text-muted-foreground/90 flex items-start gap-1.5">
                                  <span className="text-primary font-bold shrink-0">Route:</span>
                                  <span className="line-clamp-1">{pkg.signatureDestinations.slice(0, 4).join(" • ")}</span>
                                </div>
                              )}

                              {/* Card Bottom: Price + CTA */}
                              <div className="mt-auto pt-4 flex items-center justify-between border-t border-border/50">
                                <div className="flex flex-col">
                                  {pkg.basePrice ? (
                                    <>
                                      <span className="text-lg md:text-xl font-black text-primary leading-none tracking-tight">
                                        {formatCurrency(Number(pkg.basePrice), (pkg.base_currency || pkg.baseCurrency || "LKR") as CurrencyCode)}
                                      </span>
                                      <span className="text-[10px] text-muted-foreground font-black uppercase tracking-widest mt-1">
                                        / person
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-xs font-black text-primary uppercase tracking-widest">
                                      {pkg.tourType || "Private Tour"}
                                    </span>
                                  )}
                                </div>

                                <Button size="sm" className="px-3">
                                  <span className="text-[10px] font-black uppercase tracking-widest">View Details</span>
                                  <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      /* List View Mode */
                      <div className="space-y-4">
                        {category.packages.map((pkg: any) => (
                          <div
                            key={pkg.id}
                            className="card-interactive group cursor-pointer flex flex-col sm:flex-row overflow-hidden border border-border shadow-sm hover:shadow-xl transition-all bg-card hover:border-primary/40"
                            onClick={() => router.push(`/packages/${pkg.id}`)}
                          >
                            {/* Left Image */}
                            <div className="relative w-full sm:w-72 md:w-80 shrink-0 aspect-[4/3] sm:aspect-auto min-h-[200px] bg-muted overflow-hidden">
                              <ImageWithFallback
                                src={pkg.card_image || pkg.hero_image || ""}
                                alt={pkg.title}
                                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                              />
                              <div className="absolute top-3 left-3 flex gap-2">
                                <div className="bg-card/95 backdrop-blur-md shadow-xl border border-border/40 px-3 py-1.5 text-[10px] uppercase tracking-widest rounded-xl font-black text-foreground">
                                  {pkg.durationLabel || `${pkg.days} Days / ${pkg.nights} Nights`}
                                </div>
                              </div>
                              {pkg.audienceTag && (
                                <div className="absolute top-3 right-3 sm:right-auto sm:left-3 sm:top-12">
                                  <div className="bg-primary/90 text-primary-foreground backdrop-blur-md px-3 py-1.5 text-[10px] uppercase tracking-widest rounded-xl font-black shadow-md">
                                    {pkg.audienceTag}
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Right Content */}
                            <div className="p-5 md:p-6 flex flex-col justify-between flex-1">
                              <div>
                                <div className="flex items-center justify-between gap-4 mb-2">
                                  <h3 className="font-black text-foreground whitespace-normal line-clamp-1 leading-tight group-hover:text-primary transition-colors text-lg md:text-xl tracking-tight">
                                    {pkg.title}
                                  </h3>
                                  <span className="hidden sm:inline-block text-[10px] font-black uppercase tracking-widest text-primary/80 bg-primary/10 px-2.5 py-1 rounded-lg shrink-0">
                                    {pkg.tourType || "Private Tour"}
                                  </span>
                                </div>

                                {pkg.subtitle && (
                                  <p className="text-xs md:text-sm text-muted-foreground whitespace-normal line-clamp-2 leading-relaxed mb-3">
                                    {pkg.subtitle}
                                  </p>
                                )}

                                {/* Route */}
                                {pkg.signatureDestinations && pkg.signatureDestinations.length > 0 && (
                                  <div className="mb-3 text-xs font-semibold text-muted-foreground flex items-center gap-2">
                                    <span className="text-primary font-bold shrink-0">Route:</span>
                                    <span className="line-clamp-1">{pkg.signatureDestinations.join(" → ")}</span>
                                  </div>
                                )}

                                {/* Highlights */}
                                {pkg.highlights && pkg.highlights.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5 mb-4">
                                    {pkg.highlights.slice(0, 3).map((h: string, idx: number) => (
                                      <span
                                        key={idx}
                                        className="text-[10px] font-bold bg-muted/60 text-muted-foreground px-2.5 py-1 rounded-lg"
                                      >
                                        ✓ {h}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Bottom Price & Action */}
                              <div className="pt-4 flex items-center justify-between border-t border-border/50">
                                <div className="flex items-baseline gap-2">
                                  {pkg.basePrice ? (
                                    <>
                                      <span className="text-xl md:text-2xl font-black text-primary leading-none tracking-tight">
                                        {formatCurrency(Number(pkg.basePrice), (pkg.base_currency || pkg.baseCurrency || "LKR") as CurrencyCode)}
                                      </span>
                                      <span className="text-[10px] text-muted-foreground font-black uppercase tracking-widest">
                                        / person
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-xs font-black text-muted-foreground uppercase tracking-widest">
                                      Custom Quote
                                    </span>
                                  )}
                                </div>

                                <Button size="sm">
                                  <span className="uppercase tracking-widest font-black text-[10px]">View Details</span>
                                  <ArrowRight className="w-3.5 h-3.5 ml-2" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                ))}
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
