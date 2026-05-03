"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import { MapPin, Calendar, ArrowRight, Search, Filter, Globe } from "lucide-react";
import { getClientPackages } from "@/lib/api/services";
import type { PackageResponse } from "@/lib/api/types";
import { formatCategoryLabel, packageToCardView } from "@/lib/mappers/packages";

export function PackagesPage() {
  const router = useRouter();
  const [activeCategory, setActiveCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [packages, setPackages] = useState<PackageResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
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

    void load();
  }, []);

  const categoryChips = useMemo(() => {
    const unique = Array.from(new Set(packages.map((pkg) => pkg.category))).sort();
    return [
      { key: "all", label: "All Packages", icon: Globe },
      ...unique.map((category) => ({
        key: category,
        label: formatCategoryLabel(category),
        icon: Globe,
      })),
    ];
  }, [packages]);

  const filtered = useMemo(() => {
    const mapped = packages.map(packageToCardView);
    return mapped.filter((pkg) => {
      const matchesCategory =
        activeCategory === "all" || pkg.category === activeCategory;
      const matchesSearch =
        !searchQuery ||
        pkg.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pkg.route.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pkg.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (pkg.summary || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (pkg.destinationNames || []).some(d => d.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (pkg.highlights || []).some(h => h.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, packages, searchQuery]);

  return (
    <div className="min-h-screen">
      

      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-6 relative z-10">
        {/* Search bar */}
        <div className="relative mb-3">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search packages by name, route or description…"
            className="w-full pl-10 pr-4 py-3 rounded-xl border border-border bg-white text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            style={{ fontSize: "0.875rem" }}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
              style={{ fontSize: "0.75rem" }}
            >
              ✕
            </button>
          )}
        </div>

        {/* Category chips */}
        <div className="bg-white rounded-2xl border border-border p-3 flex gap-2 overflow-x-auto">
          {categoryChips.map((category) => {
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
              No active packages found matching your criteria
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
                    alt={pkg.imageAlt}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                  <div className="absolute top-3 left-3">
                    <span
                      className="px-2.5 py-1 rounded-full bg-white/90 text-foreground/80"
                      style={{ fontSize: "0.6875rem", fontWeight: 500 }}
                    >
                      {pkg.categoryLabel}
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-3 right-3">
                    <h3 className="text-white" style={{ fontSize: "1.125rem", fontWeight: 600 }}>
                      {pkg.name}
                    </h3>
                  </div>
                </div>

                <div className="p-5">
                  {pkg.summary && (
                    <p
                      className="text-foreground font-medium mb-2 line-clamp-1"
                      style={{ fontSize: "0.875rem" }}
                    >
                      {pkg.summary}
                    </p>
                  )}
                  <p
                    className="text-muted-foreground mb-3 line-clamp-2"
                    style={{ fontSize: "0.8125rem", lineHeight: 1.6 }}
                  >
                    {pkg.description}
                  </p>

                  <div className="flex items-center gap-3 mb-3 flex-wrap">
                    <span
                      className="flex items-center gap-1 text-primary font-medium"
                      style={{ fontSize: "0.8125rem" }}
                    >
                      <Calendar className="w-3.5 h-3.5" /> {pkg.durationLabel} {pkg.nightsLabel ? `/ ${pkg.nightsLabel}` : ""}
                    </span>
                    <span
                      className="flex items-center gap-1 text-muted-foreground"
                      style={{ fontSize: "0.8125rem" }}
                    >
                      <MapPin className="w-3.5 h-3.5" /> {pkg.route}
                    </span>
                  </div>

                  {pkg.destinationNames.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {pkg.destinationNames.slice(0, 3).map((name) => (
                        <span
                          key={name}
                          className="px-2 py-0.5 bg-primary/10 text-primary rounded-full font-medium"
                          style={{ fontSize: "0.6875rem" }}
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {pkg.highlights.slice(0, 3).map((highlight) => (
                      <span
                        key={highlight}
                        className="px-2 py-0.5 bg-secondary text-secondary-foreground rounded-full"
                        style={{ fontSize: "0.6875rem" }}
                      >
                        {highlight}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-border">
                    <div>
                      <span className="text-muted-foreground" style={{ fontSize: "0.6875rem" }}>
                        From
                      </span>
                      <p className="text-primary" style={{ fontSize: "1.25rem", fontWeight: 600 }}>
                        ${pkg.basePrice}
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
                      View details <ArrowRight className="w-4 h-4" />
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
