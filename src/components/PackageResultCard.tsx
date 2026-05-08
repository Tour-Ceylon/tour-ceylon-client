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
}

export function PackageResultCard({ packageData, onClick }: PackageResultCardProps) {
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

  return (
    <div 
      className="group bg-white rounded-3xl border border-border overflow-hidden hover:shadow-2xl hover:-translate-y-1.5 transition-all duration-500 cursor-pointer flex flex-col h-full shadow-sm"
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
                    "rounded-2xl h-12 px-6 font-black text-xs shadow-xl transition-all active:scale-95 border-none",
                    inCart 
                        ? "bg-secondary text-primary hover:bg-secondary/80" 
                        : "bg-primary text-white hover:shadow-primary/30 hover:shadow-2xl"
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
