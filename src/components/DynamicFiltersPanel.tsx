"use client";

import * as React from "react";
import { 
  Star, 
  MapPin, 
  Car, 
  Coffee, 
  Wind, 
  Clock, 
  Zap, 
  Users,
  Mountain,
  Heart,
  ChevronDown,
  FilterX,
  Globe,
  Navigation
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/components/ui/utils";
import type { BrowseTab } from "@/lib/mappers/listings";

export interface FiltersState {
  priceRange: [number, number];
  rating: number | null;
  propertyTypes: string[];
  nationalParks: string[];
  wildlife: string[];
  vehicleTypes: string[];
  amenities: string[];
  difficulty: string[];
}

interface DynamicFiltersPanelProps {
  activeTab: BrowseTab;
  filters: FiltersState;
  onChange: (filters: FiltersState) => void;
  onClearAll: () => void;
  resultsCount?: number;
}

export function DynamicFiltersPanel({ 
  activeTab, 
  filters, 
  onChange, 
  onClearAll,
  resultsCount 
}: DynamicFiltersPanelProps) {

  const updateFilters = (updates: Partial<FiltersState>) => {
    onChange({ ...filters, ...updates });
  };

  const toggleList = (list: keyof FiltersState, item: string) => {
    const currentList = filters[list] as string[];
    const newList = currentList.includes(item)
      ? currentList.filter(i => i !== item)
      : [...currentList, item];
    updateFilters({ [list]: newList });
  };

  return (
    <div className="flex flex-col gap-4 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h2 className="text-lg font-black text-foreground tracking-tight">Filters</h2>
          <p className="text-[9px] text-muted-foreground font-black uppercase tracking-widest mt-0.5">
            {resultsCount !== undefined ? `${resultsCount} Results` : "Refine Search"}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClearAll}
          className="text-primary font-black text-[9px] uppercase tracking-widest h-7 px-2"
        >
          <FilterX className="w-3 h-3 mr-1.5" />
          Clear
        </Button>
      </div>

      <Accordion type="multiple" className="w-full">
        
        {/* Price Range (Common) */}
        <AccordionItem value="price" className="border-b border-border/50">
          <AccordionTrigger className="hover:no-underline py-3">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-foreground/80">Price Range</span>
          </AccordionTrigger>
          <AccordionContent className="pt-1 pb-4 px-1">
            <div className="space-y-6">
              <div className="flex items-center justify-between mb-3">
                <div className="p-2.5 bg-muted/30 rounded-xl border border-transparent flex-1">
                  <span className="text-[9px] font-black uppercase text-muted-foreground/60 block mb-0.5">Min</span>
                  <span className="font-black text-xs text-foreground">${filters.priceRange[0].toLocaleString()}</span>
                </div>
                <div className="w-2 h-[1px] bg-border mx-2" />
                <div className="p-2.5 bg-muted/30 rounded-xl border border-transparent flex-1">
                  <span className="text-[9px] font-black uppercase text-muted-foreground/60 block mb-0.5">Max</span>
                  <span className="font-black text-xs text-foreground">${filters.priceRange[1].toLocaleString()}</span>
                </div>
              </div>
              <Slider
                min={0}
                max={5000}
                step={25}
                value={filters.priceRange}
                onValueChange={(val) => updateFilters({ priceRange: val as [number, number] })}
                className="mt-6"
              />
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Stays Specific */}
        {activeTab === "Stays" && (
          <>
            <AccordionItem value="rating" className="border-b border-border/50">
              <AccordionTrigger className="hover:no-underline py-3">
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-foreground/80">Star Rating</span>
              </AccordionTrigger>
              <AccordionContent className="pb-6">
                <div className="grid grid-cols-2 gap-1.5">
                  {[5, 4, 3, 2].map((star) => (
                    <button
                      key={star}
                      onClick={() => updateFilters({ rating: filters.rating === star ? null : star })}
                      className={cn(
                        "flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl border-2 transition-all font-black text-[10px]",
                        filters.rating === star 
                          ? "bg-primary/5 border-primary text-primary" 
                          : "bg-card border-border/50 hover:border-border text-muted-foreground shadow-xs"
                      )}
                    >
                      <Star className={cn("w-3 h-3", filters.rating === star ? "fill-primary" : "fill-muted-foreground/40 text-muted-foreground/40")} />
                      {star} Stars
                    </button>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="propertyType" className="border-b border-border/50">
              <AccordionTrigger className="hover:no-underline py-3">
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-foreground/80">Property Type</span>
              </AccordionTrigger>
              <AccordionContent className="pb-6">
                <div className="grid grid-cols-1 gap-1">
                  {["Hotel", "Villa", "Boutique Hotel", "Resort"].map((type) => (
                    <div 
                        key={type} 
                        className="flex items-center space-x-2.5 p-2 rounded-xl hover:bg-muted/30 transition-all cursor-pointer group"
                        onClick={() => toggleList("propertyTypes", type)}
                    >
                      <Checkbox 
                        id={type} 
                        checked={filters.propertyTypes.includes(type)}
                        className="rounded-md h-4 w-4 border-2 border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                      />
                      <Label htmlFor={type} className="text-xs font-bold text-foreground/90 cursor-pointer group-hover:text-primary transition-colors uppercase tracking-wide">{type}</Label>
                    </div>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          </>
        )}

        {/* Safari Specific */}
        {activeTab === "Safaris" && (
          <>
            <AccordionItem value="nationalPark" className="border-b border-border/50">
              <AccordionTrigger className="hover:no-underline py-3">
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-foreground/80">National Parks</span>
              </AccordionTrigger>
              <AccordionContent className="pb-6">
                <div className="flex flex-wrap gap-2">
                  {[
                    "Yala",
                    "Udawalawe",
                    "Wilpattu",
                    "Minneriya",
                    "Kaudulla",
                    "Kumana",
                    "Bundala",
                    "Gal Oya",
                    "Horton Plains",
                    "Sinharaja",
                  ].map((park) => (
                    <Badge 
                      key={park}
                      onClick={() => toggleList("nationalParks", park)}
                      className={cn(
                        "px-3 py-1.5 rounded-xl cursor-pointer border-2 transition-all font-black text-[9px] uppercase tracking-widest",
                        filters.nationalParks.includes(park)
                          ? "bg-primary/10 border-primary text-primary hover:bg-primary/20"
                          : "bg-muted/30 border-transparent text-muted-foreground hover:bg-muted"
                      )}
                    >
                      {park}
                    </Badge>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="wildlife" className="border-b border-border/50">
              <AccordionTrigger className="hover:no-underline py-3">
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-foreground/80">Wildlife Targets</span>
              </AccordionTrigger>
              <AccordionContent className="pb-6">
                <div className="grid grid-cols-2 gap-2">
                  {["Leopard", "Elephant", "Bear", "Birds"].map((item) => (
                    <button
                        key={item}
                        onClick={() => toggleList("wildlife", item)}
                        className={cn(
                            "flex flex-col items-center gap-2 p-3 rounded-2xl border-2 transition-all",
                            filters.wildlife.includes(item)
                                ? "bg-primary/5 border-primary text-primary"
                                : "bg-card border-border/50 text-muted-foreground"
                        )}
                    >
                        <span className="text-xs font-black uppercase tracking-tighter">{item}</span>
                    </button>
                  ))}
                </div>
              </AccordionContent>
            </AccordionItem>
          </>
        )}

        {/* Transport Specific */}
        {activeTab === "Transport" && (
          <AccordionItem value="vehicle" className="border-b border-border/50">
            <AccordionTrigger className="hover:no-underline py-3">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-foreground/80">Vehicle Type</span>
            </AccordionTrigger>
            <AccordionContent className="pb-6">
              <div className="space-y-3">
                {[
                  { name: "Sedan", icon: Car, capacity: 3 },
                  { name: "SUV", icon: Car, capacity: 4 },
                  { name: "Van", icon: Users, capacity: 8 },
                ].map((vehicle) => (
                  <div 
                    key={vehicle.name}
                    onClick={() => toggleList("vehicleTypes", vehicle.name)}
                    className={cn(
                        "flex items-center justify-between p-4 rounded-2xl border-2 cursor-pointer transition-all",
                        filters.vehicleTypes.includes(vehicle.name)
                            ? "bg-primary/5 border-primary shadow-lg shadow-primary/5"
                            : "bg-card border-border/50 hover:border-border"
                    )}
                  >
                    <div className="flex items-center gap-3">
                        <vehicle.icon className={cn("w-5 h-5", filters.vehicleTypes.includes(vehicle.name) ? "text-primary" : "text-muted-foreground")} />
                        <div>
                            <p className={cn("text-xs font-black uppercase tracking-tight", filters.vehicleTypes.includes(vehicle.name) ? "text-primary" : "text-foreground")}>{vehicle.name}</p>
                            <p className="text-[9px] text-muted-foreground font-bold mt-0.5 whitespace-nowrap">MAX {vehicle.capacity} GUESTS</p>
                        </div>
                    </div>
                  </div>
                ))}
              </div>
            </AccordionContent>
          </AccordionItem>
        )}

        {/* Packages Specific */}
        {activeTab === "Packages" && (
          <AccordionItem value="packageCategory" className="border-b border-border/50">
            <AccordionTrigger className="hover:no-underline py-3">
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-foreground/80">Package Category</span>
            </AccordionTrigger>
            <AccordionContent className="pb-6">
              <div className="grid grid-cols-1 gap-1">
                {["Honeymoon", "Adventure", "Family", "Luxury", "Nature", "Cultural"].map((cat) => (
                  <div 
                      key={cat} 
                      className="flex items-center space-x-2.5 p-2 rounded-xl hover:bg-muted/30 transition-all cursor-pointer group"
                      onClick={() => toggleList("propertyTypes", cat)} // Reusing propertyTypes for general category storage for now
                  >
                    <Checkbox 
                      id={cat} 
                      checked={filters.propertyTypes.includes(cat)}
                      className="rounded-md h-4 w-4 border-2 border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                    />
                    <Label htmlFor={cat} className="text-xs font-bold text-foreground/90 cursor-pointer group-hover:text-primary transition-colors uppercase tracking-wide">{cat}</Label>
                  </div>
                ))}
              </div>
            </AccordionContent>
          </AccordionItem>
        )}

        {/* Difficulty (Safari & Tours) */}
        {(activeTab === "Safaris" || activeTab === "Experiences") && (
           <AccordionItem value="difficulty" className="border-b border-border/50">
                <AccordionTrigger className="hover:no-underline py-3">
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-foreground/80">Difficulty</span>
                </AccordionTrigger>
                <AccordionContent className="pb-6">
                    <div className="grid grid-cols-3 gap-2">
                        {["Easy", "Moderate", "Challenging"].map((level) => (
                            <button
                                key={level}
                                onClick={() => toggleList("difficulty", level)}
                                className={cn(
                                    "px-2 py-2 rounded-xl border-2 transition-all font-black text-[9px] uppercase tracking-tighter",
                                    filters.difficulty.includes(level)
                                        ? "bg-primary/5 border-primary text-primary"
                                        : "bg-card border-border/50 text-muted-foreground"
                                )}
                            >
                                {level}
                            </button>
                        ))}
                    </div>
                </AccordionContent>
           </AccordionItem>
        )}

      </Accordion>
    </div>
  );
}
