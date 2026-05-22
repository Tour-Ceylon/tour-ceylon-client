"use client";

import React from "react";
import { 
  Heart, 
  MapPin, 
  Star, 
  Clock, 
  Users, 
  Check,
  Plus,
  Zap,
  CheckCircle2,
  Calendar,
  Navigation,
  Globe
} from "lucide-react";
import type { PackageResponse } from "@/lib/api/types";
import { 
  formatCurrency, 
} from "@/lib/mappers/listings";
import { 
  packageToCardView,
  packageToTripItem
} from "@/lib/mappers/packages";
import { useTrip } from "@/context/TripContext";
import { ImageWithFallback } from "./figma/ImageWithFallback";
import { cn } from "@/components/ui/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface PackageResultCardProps {
  packageData: PackageResponse;
  onClick?: () => void;
  viewMode?: "grid" | "list";
}

export function PackageResultCard({ packageData, onClick, viewMode = "grid" }: PackageResultCardProps) {
  const { addToShortlist, removeFromShortlist, shortlist, addToCart, removeFromCart, cart } = useTrip();
  const pkg = packageToCardView(packageData);
  const isSaved = shortlist.some((s) => s.id === packageData.id);
  const inCart = cart.some((c) => c.id === packageData.id);

  const handleSave = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isSaved) {
        removeFromShortlist(packageData.id);
    } else {
        addToShortlist(packageToTripItem(packageData));
    }
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (inCart) {
        removeFromCart(packageData.id);
    } else {
        addToCart(packageToTripItem(packageData));
    }
  };

  const getChips = () => {
    const chips: any[] = [
      { icon: CheckCircle2, text: "Verified Package", color: "text-blue-500", variant: "trust" },
      { icon: Zap, text: "Instant Book", color: "text-orange-500", variant: "trust" },
      { icon: Clock, text: pkg.durationLabel },
      { icon: Navigation, text: pkg.route }
    ];
    return chips.slice(0, 4);
  };

  // ── LIST (horizontal) layout ──────────────────────────────────────
  if (viewMode === "list") {
    return (
      <div
        className="card-interactive group overflow-hidden cursor-pointer flex flex-row h-auto"
        onClick={onClick}
      >
        {/* Left: fixed-width image */}
        <div className="relative w-52 sm:w-64 shrink-0 overflow-hidden bg-muted">
          <ImageWithFallback
            src={pkg.image}
            alt={pkg.imageAlt}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
          />
          {/* Type Badge */}
          <div className="absolute top-3 left-3 flex gap-1.5">
            <Badge className="bg-white/95 hover:bg-white text-foreground font-black shadow-xl backdrop-blur-md border-none px-2.5 py-1 text-[9px] uppercase tracking-widest rounded-lg">
              Package
            </Badge>
            <Badge variant="secondary" className="bg-primary/10 text-primary backdrop-blur-md border-none text-[9px] rounded-lg font-black uppercase tracking-widest px-2 py-1">
              {pkg.categoryLabel}
            </Badge>
          </div>
        </div>

        {/* Right: all details */}
        <div className="flex-1 flex flex-col p-5 min-w-0">
          {/* Header row */}
          <div className="flex items-start justify-between gap-3 mb-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-muted-foreground mb-1">
                <Globe className="w-3 h-3 text-primary/70 shrink-0" />
                <span className="text-[10px] font-bold uppercase tracking-widest truncate">
                  {pkg.route}
                </span>
              </div>
              <h3 className="font-black text-[#1A1A1A] line-clamp-1 leading-tight group-hover:text-primary transition-colors text-base md:text-lg tracking-tight">
                {pkg.name}
              </h3>
            </div>
            {/* Save button */}
            <button
              onClick={handleSave}
              className={cn(
                "shrink-0 p-2 rounded-full transition-all duration-300",
                isSaved
                  ? "bg-primary text-white"
                  : "bg-muted text-muted-foreground hover:bg-primary/10 hover:text-primary"
              )}
            >
              <Heart className={cn("w-4 h-4", isSaved && "fill-current")} fill={isSaved ? "currentColor" : "none"} />
            </button>
          </div>

          {/* Description */}
          <p className="text-muted-foreground text-sm line-clamp-2 leading-relaxed mb-3 font-medium opacity-80">
            {pkg.summary || pkg.description || "No description available."}
          </p>

          {/* Info chips */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {getChips().map((chip, idx) => (
              <div
                key={idx}
                className={cn(
                  "flex items-center gap-1 px-2.5 py-1 rounded-full border text-[9px] font-black uppercase tracking-wider whitespace-nowrap",
                  chip.variant === "trust"
                    ? "bg-primary/5 border-primary/20 text-primary"
                    : "bg-muted/40 border-transparent text-foreground/70"
                )}
              >
                <chip.icon className={cn("w-3 h-3", chip.color || "text-primary")} />
                {chip.text}
              </div>
            ))}
          </div>

          {/* Pricing + CTA — pinned to bottom */}
          <div className="mt-auto flex items-center justify-between pt-3 border-t border-border/50">
            <div className="flex flex-col">
              <div className="flex items-baseline gap-1">
                <span className="text-xl font-black text-primary leading-none tracking-tighter">
                  {formatCurrency(pkg.basePrice, "USD")}
                </span>
                <span className="text-[10px] text-muted-foreground font-black uppercase tracking-widest">
                  / Per Package
                </span>
              </div>
            </div>

            <Button
              onClick={handleAddToCart}
              className={cn(
                "rounded-[10px] h-10 px-5 font-bold text-xs shadow-md transition-all active:scale-95 border-none",
                inCart
                  ? "bg-secondary text-primary hover:bg-secondary/80"
                  : "bg-primary text-white hover:-translate-y-[2px] hover:shadow-[0_8px_24px_rgba(10,25,47,0.25)] hover:bg-[#112240]"
              )}
            >
              {inCart ? (
                <span className="flex items-center gap-2"><Check className="w-4 h-4" /> IN TRIP</span>
              ) : (
                <span className="flex items-center gap-2"><Plus className="w-4 h-4" /> ADD TO TRIP</span>
              )}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ── GRID (vertical) layout — default ─────────────────────────────
  return (
    <div 
      className="card-interactive group overflow-hidden cursor-pointer flex flex-col h-full"
      onClick={onClick}
    >
      {/* Top Image Area */}
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <ImageWithFallback
          src={pkg.image}
          alt={pkg.imageAlt}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
        />
        
        {/* Type Badge */}
        <div className="absolute top-4 left-4 flex gap-2">
            <Badge className="bg-white/95 hover:bg-white text-foreground font-black shadow-xl backdrop-blur-md border-none px-4 py-1.5 text-[10px] uppercase tracking-widest rounded-xl">
                Package
            </Badge>
            <Badge variant="secondary" className="bg-primary/10 text-primary backdrop-blur-md border-none text-[10px] rounded-xl font-black uppercase tracking-widest px-3 py-1">
                {pkg.categoryLabel}
            </Badge>
        </div>

        {/* Save Button */}
        <button
          onClick={handleSave}
          className={cn(
            "absolute top-4 right-4 p-3 rounded-full transition-all duration-500 backdrop-blur-lg shadow-2xl",
            isSaved 
                ? "bg-primary text-white scale-110" 
                : "bg-white/60 text-foreground/80 hover:bg-white hover:text-primary hover:scale-110"
          )}
        >
          <Heart className={cn("w-5 h-5 transition-transform", isSaved && "fill-current")} fill={isSaved ? "currentColor" : "none"} />
        </button>
      </div>

      {/* Main Content */}
      <div className="p-6 flex-1 flex flex-col">
        <div className="mb-3">
            <div className="flex items-center gap-1.5 text-muted-foreground mb-1.5">
                <Globe className="w-3.5 h-3.5 text-primary/70" />
                <span className="text-[11px] font-bold uppercase tracking-widest truncate">
                    {pkg.route}
                </span>
            </div>
            <h3 className="font-black text-[#1A1A1A] line-clamp-1 leading-tight group-hover:text-primary transition-colors text-lg md:text-xl tracking-tight">
                {pkg.name}
            </h3>
        </div>

        <p className="text-muted-foreground text-sm line-clamp-2 leading-relaxed mb-5 flex-1 font-medium opacity-80">
          {pkg.summary || pkg.description || "No description available."}
        </p>

        {/* Info Chips */}
        <div className="flex flex-wrap gap-2 mb-6 min-h-[30px]">
           {getChips().map((chip, idx) => (
             <div 
                key={idx} 
                className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-full border shadow-xs transition-all",
                    chip.variant === "trust" 
                        ? "bg-primary/5 border-primary/20" 
                        : "bg-muted/30 border-transparent"
                )}
             >
               <chip.icon className={cn("w-3.5 h-3.5", chip.color || "text-primary")} />
               <span className={cn(
                    "text-[10px] font-black uppercase tracking-wider whitespace-nowrap",
                    chip.variant === "trust" ? "text-primary" : "text-foreground/70"
               )}>{chip.text}</span>
             </div>
           ))}
        </div>

        {/* Pricing Section */}
        <div className="flex items-end justify-between pt-5 border-t border-border/60 mt-auto">
          <div className="flex flex-col">
            <div className="flex items-baseline gap-1.5 mb-1">
                <span className="text-2xl font-black text-primary leading-none tracking-tighter">
                    {formatCurrency(pkg.basePrice, "USD")}
                </span>
                <span className="text-[10px] text-muted-foreground font-black uppercase tracking-widest">
                    / Per Package
                </span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-3">
             <Button
                onClick={handleAddToCart}
                className={cn(
                    "rounded-[10px] h-11 px-5 font-bold text-xs shadow-md transition-all active:scale-95 border-none",
                    inCart 
                        ? "bg-secondary text-primary hover:bg-secondary/80" 
                        : "bg-primary text-white hover:-translate-y-[3px] hover:scale-[1.03] hover:shadow-[0_10px_32px_rgba(10,25,47,0.28)] hover:bg-[#112240]"
                )}
             >
                {inCart ? (
                    <span className="flex items-center gap-2">
                        <Check className="w-4 h-4" /> IN TRIP
                    </span>
                ) : (
                    <span className="flex items-center gap-2">
                        <Plus className="w-4 h-4" /> ADD TO TRIP
                    </span>
                )}
             </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
