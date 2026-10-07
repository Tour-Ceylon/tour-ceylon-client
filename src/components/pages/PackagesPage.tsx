"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHero } from "@/components/PageHero";
import { Globe, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getClientTourCategories } from "@/lib/api/services";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import { CardDescription } from "@/components/listing/CardMeta";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";

export function PackagesPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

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

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <PageHero
          category="Packages"
          eyebrow="Curated Itineraries"
          titleLead="Complete holiday"
          titleEmphasis="packages"
          subtitle="All-inclusive journeys designed for every traveler"
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-16">
          <Skeleton className="h-8 w-64 mb-6 rounded-lg" />
          <div className="flex gap-6 overflow-hidden">
            {[1, 2, 3].map((j) => (
              <Skeleton key={j} className="h-48 w-64 shrink-0 rounded-3xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
        <Globe className="w-12 h-12 text-muted-foreground mb-4" />
        <h2 className="text-2xl font-black text-foreground mb-2">Something went wrong</h2>
        <p className="text-muted-foreground mb-6">{error}</p>
        <Button onClick={() => window.location.reload()} variant="outline">Try Again</Button>
      </div>
    );
  }

  const activePackages = selectedCategory 
    ? categories.find(c => c.id === selectedCategory)?.packages || [] 
    : categories.flatMap(c => c.packages || []);

  return (
    <div className="min-h-screen bg-background pb-20">
      <PageHero
        category="Packages"
        eyebrow="Curated Itineraries"
        titleLead="Complete holiday"
        titleEmphasis="packages"
        subtitle="All-inclusive journeys designed for every traveler"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        {categories.length === 0 ? (
          <div className="text-center py-20">
            <Globe className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-2xl font-black text-foreground mb-2">No Packages Available</h2>
            <p className="text-muted-foreground">Check back later for new curated itineraries.</p>
          </div>
        ) : (
          <div className="space-y-16">
            
            {/* 1. TOUR TYPES (CATEGORIES) */}
            <section>
              <h2 className="text-2xl md:text-3xl font-black text-foreground tracking-tight mb-2">
                Looking for a specific trip?
              </h2>
              <p className="text-muted-foreground mb-8">Explore tour types, destinations, and more to start planning</p>
              
              <ScrollArea className="w-full whitespace-nowrap pb-6">
                <div className="flex w-max space-x-6 px-1">
                  {/* All Tours card */}
                  <div 
                    className={`group cursor-pointer shrink-0 w-[240px] md:w-[280px] rounded-3xl overflow-hidden relative transition-all ${!selectedCategory ? 'ring-4 ring-primary shadow-lg' : 'hover:scale-105 shadow-sm'}`}
                    onClick={() => setSelectedCategory(null)}
                  >
                    <div className="aspect-[4/3] bg-muted relative">
                      <ImageWithFallback
                        src={
                          categories.flatMap(c => c.packages || []).find(p => p.card_image || p.hero_image)?.card_image ||
                          "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=1600&h=900&fit=crop&auto=format"
                        }
                        alt="All Tours"
                        className="w-full h-full object-cover brightness-[0.85] transition-transform duration-700 group-hover:scale-110"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                      <div className="absolute bottom-4 left-4 right-4">
                        <h3 className="text-white font-black text-lg md:text-xl truncate shadow-sm mb-1">All Tours</h3>
                        <p className="text-white/80 text-xs font-bold uppercase tracking-widest">
                          {categories.reduce((acc, c) => acc + (c.packages?.length || 0), 0)} Total Packages
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 8 Tour Category Cards */}
                  {categories.map((category) => {
                    const coverImage =
                      category.heroImage ||
                      category.packages?.[0]?.card_image ||
                      category.packages?.[0]?.hero_image ||
                      "";
                    const isSelected = selectedCategory === category.id;
                    return (
                      <div
                        key={category.id}
                        className={`group cursor-pointer shrink-0 w-[240px] md:w-[280px] rounded-3xl overflow-hidden relative transition-all ${isSelected ? 'ring-4 ring-primary shadow-lg' : 'hover:scale-105 shadow-sm hover:shadow-md'}`}
                        onClick={() => setSelectedCategory(category.id)}
                      >
                        <div className="aspect-[4/3] bg-muted relative">
                          <ImageWithFallback
                            src={coverImage}
                            alt={category.name}
                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 brightness-[0.85]"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                          <div className="absolute bottom-4 left-4 right-4">
                            <h3 className="text-white font-black text-lg md:text-xl truncate shadow-sm mb-1">{category.name}</h3>
                            <p className="text-white/80 text-xs font-bold uppercase tracking-widest">{category.packages?.length || 0} Packages</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <ScrollBar orientation="horizontal" className="hidden md:flex" />
              </ScrollArea>
            </section>

            {/* 2. PACKAGES LISTING */}
            <section className="relative pt-8 border-t border-border/50">
              <div className="flex items-end justify-between mb-8">
                <div>
                  <h2 className="text-2xl md:text-3xl font-black text-foreground tracking-tight mb-2">
                    {selectedCategory ? categories.find(c => c.id === selectedCategory)?.name : "All Packages"}
                  </h2>
                  <p className="text-sm font-bold text-muted-foreground uppercase tracking-widest">
                    {activePackages.length} Packages Available
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {activePackages.map((pkg: any) => (
                  <div
                    key={pkg.id}
                    className="card-interactive group cursor-pointer flex flex-col h-full overflow-hidden border border-border shadow-sm hover:shadow-xl transition-all rounded-3xl bg-card hover:border-primary/40"
                    onClick={() => router.push(`/packages/${pkg.slug}`)}
                  >
                    {/* Top Image */}
                    <div className="relative aspect-[4/3] bg-muted overflow-hidden">
                      <ImageWithFallback
                        src={pkg.card_image || pkg.hero_image || ""}
                        alt={pkg.title}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                      />
                      <div className="absolute top-4 left-4 flex gap-2">
                        <div className="bg-card/95 backdrop-blur-md shadow-xl border border-border/40 px-3 py-1.5 text-[10px] uppercase tracking-widest rounded-xl font-black text-foreground">
                          {pkg.durationLabel || `${pkg.days} Days / ${pkg.nights} Nights`}
                        </div>
                      </div>
                      {pkg.audienceTag && (
                        <div className="absolute top-4 right-4">
                          <div className="bg-primary/90 text-primary-foreground backdrop-blur-md px-3 py-1.5 text-[10px] uppercase tracking-widest rounded-xl font-black shadow-md">
                            {pkg.audienceTag}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Content */}
                    <div className="p-6 flex flex-col flex-1">
                      <div className="mb-4 space-y-2">
                        <h3 className="font-black text-foreground whitespace-normal line-clamp-2 leading-tight group-hover:text-primary transition-colors text-lg md:text-xl tracking-tight">
                          {pkg.title}
                        </h3>
                        {pkg.subtitle && (
                          <p className="text-sm text-muted-foreground whitespace-normal line-clamp-2 leading-relaxed">
                            {pkg.subtitle}
                          </p>
                        )}
                      </div>

                      {/* Signature destinations */}
                      {pkg.signatureDestinations && pkg.signatureDestinations.length > 0 && (
                        <div className="mb-4 text-xs font-semibold text-muted-foreground/90 flex items-start gap-1.5">
                          <span className="text-primary font-bold">Route:</span>
                          <span className="line-clamp-1">{pkg.signatureDestinations.slice(0, 4).join(" • ")}</span>
                        </div>
                      )}
                      
                      <div className="mt-auto pt-4 flex items-center justify-between border-t border-border/50">
                        <div className="text-[11px] font-black text-primary uppercase tracking-widest">
                          {pkg.tourType || "Private Tour"}
                        </div>
                        <Button 
                          variant="ghost" 
                          className="group-hover:bg-primary group-hover:text-primary-foreground rounded-xl h-8 px-3 transition-colors"
                        >
                          <span className="text-[10px] font-black uppercase tracking-widest">View Details</span>
                          <ArrowRight className="w-3.5 h-3.5 ml-2" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
                
                {activePackages.length === 0 && (
                  <div className="col-span-full h-[300px] rounded-[2rem] border-2 border-dashed border-border/50 flex flex-col items-center justify-center text-center p-6 text-muted-foreground">
                    <Globe className="w-8 h-8 mb-3 opacity-20" />
                    <p className="font-bold text-sm">No packages currently available.</p>
                  </div>
                )}
              </div>
            </section>

          </div>
        )}
      </div>
    </div>
  );
}
