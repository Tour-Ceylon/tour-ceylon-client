"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ResultCard } from "@/components/ResultCard";
import { useTrip } from "@/context/TripContext";
import { Heart, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { searchListings } from "@/lib/api/services";
import type { ListingResponse } from "@/lib/api/types";
import {
  formatCurrency,
  listingHighlights,
  listingPolicies,
  listingToTripItem,
  normalizeListing,
  searchParamToBrowseTab,
  shouldIncludeListingInBrowseTab,
  type BrowseTab,
} from "@/lib/mappers/listings";

const FILTER_CHIPS = [
  "Free cancellation",
  "Great for families",
  "Near landmark",
  "Top rated",
  "Budget-friendly",
  "Breakfast included",
];

const BROWSE_COPY: Record<
  BrowseTab,
  { eyebrow: string; summary: string }
> = {
  Stays: {
    eyebrow: "Handpicked stays",
    summary:
      "Browse hotels, villas, and boutique escapes chosen for comfort, location, and smooth trip planning.",
  },
  Experiences: {
    eyebrow: "Local experiences",
    summary:
      "Discover memorable activities led by local operators, from cultural moments to scenic day adventures.",
  },
  Safaris: {
    eyebrow: "Wildlife adventures",
    summary:
      "Explore safari-ready experiences with standout routes, sightings, and trusted local partners.",
  },
  Transport: {
    eyebrow: "Easy transfers",
    summary:
      "Compare reliable transport options for airport pickups, intercity rides, and smooth route planning.",
  },
  Guides: {
    eyebrow: "Expert guidance",
    summary:
      "Find knowledgeable guides who add local insight, flexibility, and confidence to every stop on your trip.",
  },
};

export function BrowsePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { shortlist, removeFromShortlist, addToCart } = useTrip();
  const [activeTab, setActiveTab] = useState<BrowseTab>("Stays");
  const [activeFilters, setActiveFilters] = useState<string[]>([]);
  const [showShortlist, setShowShortlist] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [results, setResults] = useState<ListingResponse[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    setActiveTab(searchParamToBrowseTab(tabParam));
  }, [searchParams]);

  useEffect(() => {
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
              is_active: true,
              page: 1,
              per_page: 40,
            })
          )
        );

        const combinedResults = responses.flatMap((response) => response.listings);
        setResults(
          combinedResults.filter((listing) =>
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
  }, [activeTab]);

  const filteredResults = useMemo(() => {
    if (activeFilters.length === 0) return results;

    return results.filter((listing) => {
      const policies = listingPolicies(listing).map((item) => item.toLowerCase());
      return activeFilters.every((filter) =>
        policies.some((policy) => policy.includes(filter.toLowerCase()))
      );
    });
  }, [activeFilters, results]);

  const activeCategoryCopy = BROWSE_COPY[activeTab];

  const toggleFilter = (filter: string) => {
    setActiveFilters((prev) =>
      prev.includes(filter)
        ? prev.filter((item) => item !== filter)
        : [...prev, filter]
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      <section className="mb-6">
        <p
          className="mb-2 flex items-center gap-2 text-primary"
          style={{ fontSize: "0.8125rem", fontWeight: 600 }}
        >
          <Sparkles className="h-4 w-4" />
          {activeCategoryCopy.eyebrow}
        </p>
        <h1 style={{ fontSize: "clamp(1.8rem, 4vw, 2.6rem)", fontWeight: 600 }}>
          Browse & discover {activeTab.toLowerCase()}
        </h1>
        <p
          className="mt-3 max-w-xl text-muted-foreground"
          style={{ fontSize: "0.9375rem", lineHeight: 1.7 }}
        >
          {activeCategoryCopy.summary}
        </p>
      </section>

      <div className="grid lg:grid-cols-4 gap-6">
        <div className="hidden lg:block">
          <div className="bg-white rounded-2xl border border-border p-5 sticky top-24">
            <h3 className="mb-4" style={{ fontSize: "0.9375rem", fontWeight: 500 }}>
              Filters
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {FILTER_CHIPS.map((filter) => (
                <button
                  key={filter}
                  onClick={() => toggleFilter(filter)}
                  className={`px-2.5 py-1 rounded-full transition-colors ${
                    activeFilters.includes(filter)
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:bg-accent"
                  }`}
                  style={{ fontSize: "0.6875rem" }}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:hidden flex gap-2 -mt-2 mb-2">
          <button
            onClick={() => setShowFilters((prev) => !prev)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border hover:bg-muted"
            style={{ fontSize: "0.8125rem" }}
          >
            <SlidersHorizontal className="w-4 h-4" /> Filters
          </button>
          <button
            onClick={() => setShowShortlist((prev) => !prev)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border hover:bg-muted lg:hidden"
            style={{ fontSize: "0.8125rem" }}
          >
            <Heart className="w-4 h-4" /> Shortlist ({shortlist.length})
          </button>
        </div>

        {showFilters && (
          <div className="lg:hidden bg-white rounded-2xl border border-border p-4 -mt-2">
            <div className="flex flex-wrap gap-1.5">
              {FILTER_CHIPS.map((filter) => (
                <button
                  key={filter}
                  onClick={() => toggleFilter(filter)}
                  className={`px-3 py-1.5 rounded-full transition-colors ${
                    activeFilters.includes(filter)
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                  style={{ fontSize: "0.8125rem" }}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="lg:col-span-2">
          {isLoading && (
            <div className="text-center py-16 text-muted-foreground">
              <p style={{ fontSize: "1rem" }}>Loading listings...</p>
            </div>
          )}

          {!isLoading && error && (
            <div className="text-center py-16 text-destructive">
              <p style={{ fontSize: "1rem" }}>{error}</p>
            </div>
          )}

          {!isLoading && !error && (
            <div className="grid sm:grid-cols-2 gap-4">
              {filteredResults.map((listing) => {
                const normalizedListing = normalizeListing(listing);

                return (
                  <ResultCard
                    key={listing.id}
                    item={listingToTripItem(listing)}
                    typeLabel={normalizedListing.typeLabel}
                    description={normalizedListing.description}
                    rating={normalizedListing.rating ?? undefined}
                    highlights={listingHighlights(listing)}
                    policies={listingPolicies(listing)}
                    onClick={() => router.push(`/detail/${listing.id}`)}
                  />
                );
              })}
            </div>
          )}

          {!isLoading && !error && filteredResults.length === 0 && (
            <div className="text-center py-16 text-muted-foreground">
              <p style={{ fontSize: "1rem" }}>No results in this category yet</p>
              <p style={{ fontSize: "0.8125rem" }}>
                Try a different tab or adjust your filters
              </p>
            </div>
          )}
        </div>

        <div className="hidden lg:block">
          <div className="bg-white rounded-2xl border border-border p-5 sticky top-24">
            <div className="flex items-center gap-2 mb-4">
              <Heart className="w-4 h-4 text-primary" />
              <h3 style={{ fontSize: "0.9375rem", fontWeight: 500 }}>
                Shortlist ({shortlist.length})
              </h3>
            </div>
            {shortlist.length === 0 ? (
              <p className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>
                Save items you like by clicking the heart icon
              </p>
            ) : (
              <div className="space-y-3">
                {shortlist.map((item) => (
                  <div key={item.id} className="flex gap-3 items-start">
                    <div className="w-14 h-14 rounded-lg overflow-hidden bg-muted shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="truncate" style={{ fontSize: "0.8125rem", fontWeight: 500 }}>
                        {item.title}
                      </p>
                      <p className="text-primary" style={{ fontSize: "0.8125rem" }}>
                        {formatCurrency(item.price, item.baseCurrency)}
                      </p>
                      <div className="flex gap-1.5 mt-1">
                        <button
                          onClick={() => addToCart(item)}
                          className="text-primary hover:underline"
                          style={{ fontSize: "0.6875rem" }}
                        >
                          Add to trip
                        </button>
                        <button
                          onClick={() => removeFromShortlist(item.id)}
                          className="text-muted-foreground hover:text-destructive"
                          style={{ fontSize: "0.6875rem" }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {showShortlist && (
          <div className="lg:hidden fixed inset-x-0 bottom-0 bg-white border-t border-border rounded-t-2xl shadow-xl p-5 z-40 max-h-[50vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 style={{ fontSize: "1rem", fontWeight: 500 }}>
                Shortlist ({shortlist.length})
              </h3>
              <button
                onClick={() => setShowShortlist(false)}
                className="p-1 hover:bg-muted rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {shortlist.length === 0 ? (
              <p className="text-muted-foreground" style={{ fontSize: "0.875rem" }}>
                No saved items yet
              </p>
            ) : (
              <div className="space-y-3">
                {shortlist.map((item) => (
                  <div
                    key={item.id}
                    className="flex gap-3 items-center p-2 rounded-xl border border-border"
                  >
                    <div className="w-12 h-12 rounded-lg overflow-hidden bg-muted shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="truncate" style={{ fontSize: "0.8125rem" }}>
                        {item.title}
                      </p>
                      <p className="text-primary" style={{ fontSize: "0.8125rem" }}>
                        {formatCurrency(item.price, item.baseCurrency)}
                      </p>
                    </div>
                    <button
                      onClick={() => addToCart(item)}
                      className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground shrink-0"
                      style={{ fontSize: "0.75rem" }}
                    >
                      Add
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
