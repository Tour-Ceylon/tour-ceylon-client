"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import { MapPin, Calendar, ArrowRight, Search, Filter, Globe } from "lucide-react";
import { searchListings } from "@/lib/api/services";
import type { ListingResponse } from "@/lib/api/types";
import { listingToPackageView } from "@/lib/mappers/listings";

const CATEGORIES = [
  { key: "all", label: "All Packages", icon: Globe },
  { key: "tour", label: "Tour", icon: Globe },
];

export function PackagesPage() {
  const router = useRouter();
  const [activeCategory, setActiveCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [listings, setListings] = useState<ListingResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await searchListings({
          type: "tour",
          is_active: true,
          page: 1,
          per_page: 50,
        });
        setListings(response.listings);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load packages");
        setListings([]);
      } finally {
        setIsLoading(false);
      }
    };

    void load();
  }, []);

  const filtered = useMemo(() => {
    const mapped = listings.map(listingToPackageView);
    return mapped.filter((pkg) => {
      const matchesCategory =
        activeCategory === "all" || pkg.category === activeCategory;
      const matchesSearch =
        !searchQuery ||
        pkg.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pkg.route.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pkg.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, listings, searchQuery]);

  return (
    <div className="min-h-screen">
      <section className="bg-gradient-to-br from-secondary via-white to-accent/30 py-12 md:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 text-center">
          <h1
            className="text-foreground mb-3"
            style={{ fontSize: "clamp(1.75rem, 4vw, 2.25rem)", fontWeight: 600 }}
          >
            Curated Travel Packages
          </h1>
          <p
            className="text-muted-foreground max-w-2xl mx-auto mb-8"
            style={{ fontSize: "1.0625rem" }}
          >
            Live package-style tours sourced from client listings.
          </p>

          <div className="max-w-xl mx-auto relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search packages by name, destination..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-border bg-white focus:outline-primary"
              style={{ fontSize: "0.9375rem" }}
            />
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 -mt-6 relative z-10">
        <div className="bg-white rounded-2xl border border-border p-3 flex gap-2 overflow-x-auto">
          {CATEGORIES.map((category) => {
            const Icon = category.icon;
            return (
              <button
                key={category.key}
                onClick={() => setActiveCategory(category.key)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl whitespace-nowrap transition-colors ${
                  activeCategory === category.key
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-muted text-foreground/70"
                }`}
                style={{ fontSize: "0.875rem" }}
              >
                <Icon className="w-4 h-4" />
                {category.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        {isLoading && (
          <div className="text-center py-20 text-muted-foreground">
            Loading packages...
          </div>
        )}

        {!isLoading && error && (
          <div className="text-center py-20 text-destructive">{error}</div>
        )}

        {!isLoading && !error && filtered.length === 0 && (
          <div className="text-center py-20">
            <Filter className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
            <p className="text-muted-foreground" style={{ fontSize: "1rem" }}>
              No packages found matching your criteria
            </p>
            <button
              onClick={() => {
                setActiveCategory("all");
                setSearchQuery("");
              }}
              className="mt-3 text-primary hover:underline"
              style={{ fontSize: "0.875rem" }}
            >
              Clear filters
            </button>
          </div>
        )}

        {!isLoading && !error && filtered.length > 0 && (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((pkg) => (
              <div
                key={pkg.id}
                onClick={() => router.push(`/packages/${pkg.id}`)}
                className="bg-white rounded-2xl border border-border overflow-hidden hover:shadow-lg transition-all cursor-pointer group"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-muted">
                  <ImageWithFallback
                    src={pkg.image}
                    alt={pkg.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3">
                    <h3 className="text-white" style={{ fontSize: "1.125rem", fontWeight: 600 }}>
                      {pkg.title}
                    </h3>
                  </div>
                </div>

                <div className="p-5">
                  <p
                    className="text-muted-foreground mb-3 line-clamp-2"
                    style={{ fontSize: "0.8125rem", lineHeight: 1.6 }}
                  >
                    {pkg.description}
                  </p>

                  <div className="flex items-center gap-3 mb-4 flex-wrap">
                    <span
                      className="flex items-center gap-1 text-muted-foreground"
                      style={{ fontSize: "0.8125rem" }}
                    >
                      <Calendar className="w-3.5 h-3.5" /> {pkg.durationLabel}
                    </span>
                    <span
                      className="flex items-center gap-1 text-muted-foreground"
                      style={{ fontSize: "0.8125rem" }}
                    >
                      <MapPin className="w-3.5 h-3.5" /> {pkg.route}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {pkg.includes.slice(0, 3).map((includeItem) => (
                      <span
                        key={includeItem}
                        className="px-2 py-0.5 bg-secondary text-secondary-foreground rounded-full"
                        style={{ fontSize: "0.6875rem" }}
                      >
                        {includeItem}
                      </span>
                    ))}
                    {pkg.includes.length > 3 && (
                      <span
                        className="px-2 py-0.5 bg-muted text-muted-foreground rounded-full"
                        style={{ fontSize: "0.6875rem" }}
                      >
                        +{pkg.includes.length - 3} more
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-border">
                    <div>
                      <span className="text-muted-foreground" style={{ fontSize: "0.6875rem" }}>
                        From
                      </span>
                      <p className="text-primary" style={{ fontSize: "1.25rem", fontWeight: 600 }}>
                        ${pkg.price}
                        <span
                          className="text-muted-foreground"
                          style={{ fontSize: "0.75rem", fontWeight: 400 }}
                        >
                          {" "}
                          / person
                        </span>
                      </p>
                    </div>
                    <button
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
                      style={{ fontSize: "0.8125rem" }}
                    >
                      Customize <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
