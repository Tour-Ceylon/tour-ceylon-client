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
import {
  CardMetaRow,
  CardRouteLine,
  CardDescription,
  type CardMetaItem,
} from "@/components/listing/CardMeta";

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
    if (onClick) {
      onClick();
    } else {
      window.location.href = `/packages/${packageData.id}`;
    }
  };

  /* The route is NOT in here any more. It used to be a fourth pill restating
     the route already printed above the title, so the card said the same thing
     twice; it now lives on CardRouteLine alone. Nothing else was dropped —
     verified, instant-book and duration all still show, as one line. */
  const metaItems: CardMetaItem[] = [
    { icon: CheckCircle2, text: "Verified", tone: "trust" },
    { icon: Zap, text: "Instant Book", tone: "accent" },
    { icon: Clock, text: pkg.durationLabel },
  ];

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
            <Badge className="bg-card/95 hover:bg-card text-foreground font-black shadow-xl backdrop-blur-md border-none px-2.5 py-1 text-[9px] uppercase tracking-widest rounded-lg">
              Package
            </Badge>
            <Badge variant="secondary" className="bg-primary/10 text-primary backdrop-blur-md border-none text-[9px] rounded-lg font-black uppercase tracking-widest px-2 py-1">
              {pkg.categoryLabel}
            </Badge>
          </div>
        </div>

        {/* Right: all details */}
        <div className="flex-1 flex flex-col p-5 min-w-0">
          {/* Header row — title first, then the single route line. */}
          <div className="flex items-start justify-between gap-3 mb-2">
            <div className="min-w-0 space-y-1">
              <h3 className="font-black text-foreground line-clamp-1 leading-tight group-hover:text-primary transition-colors text-base md:text-lg tracking-tight">
                {pkg.name}
              </h3>
              <CardRouteLine icon={Navigation} text={pkg.route} />
            </div>
            {/* Save button */}
            <button
              onClick={handleSave}
              className={cn(
                "shrink-0 p-2 rounded-full transition-all duration-300",
                isSaved
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-primary/10 hover:text-primary"
              )}
            >
              <Heart className={cn("w-4 h-4", isSaved && "fill-current")} fill={isSaved ? "currentColor" : "none"} />
            </button>
          </div>

          <CardDescription className="mb-3">
            {pkg.summary || pkg.description || "No description available."}
          </CardDescription>

          <CardMetaRow items={metaItems} className="mb-4" />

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
              className="rounded-[10px] h-10 px-5 font-bold text-xs shadow-md transition-all active:scale-95 border-none bg-primary text-primary-foreground hover:-translate-y-[2px] hover:shadow-lg hover:shadow-primary/20 hover:bg-secondary"
            >
              <span className="flex items-center gap-2"><Calendar className="w-4 h-4" /> SELECT DATES</span>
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
            <Badge className="bg-card/95 hover:bg-card text-foreground font-black shadow-xl backdrop-blur-md border-none px-4 py-1.5 text-[10px] uppercase tracking-widest rounded-xl">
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
                ? "bg-primary text-primary-foreground scale-110" 
                : "bg-card/60 text-foreground/80 hover:bg-card hover:text-primary hover:scale-110"
          )}
        >
          <Heart className={cn("w-5 h-5 transition-transform", isSaved && "fill-current")} fill={isSaved ? "currentColor" : "none"} />
        </button>
      </div>

      {/* Main Content */}
      <div className="p-6 flex-1 flex flex-col">
        {/* Title, then the one route line. */}
        <div className="mb-3 space-y-1.5">
            <h3 className="font-black text-foreground line-clamp-1 leading-tight group-hover:text-primary transition-colors text-lg md:text-xl tracking-tight">
                {pkg.name}
            </h3>
            <CardRouteLine icon={Navigation} text={pkg.route} />
        </div>

        <CardDescription className="mb-4 flex-1">
          {pkg.summary || pkg.description || "No description available."}
        </CardDescription>

        <CardMetaRow items={metaItems} className="mb-5" />

        {/* Pricing Section */}
        <div className="flex items-center justify-between pt-4 border-t border-border/60 mt-auto gap-3">
          <div className="flex flex-col min-w-0">
            <div className="flex items-baseline gap-1 leading-none">
              <span className="text-xl md:text-2xl font-black text-primary tracking-tighter">
                {formatCurrency(pkg.basePrice, "USD")}
              </span>
              <span className="text-[10px] text-muted-foreground font-extrabold uppercase tracking-wider">
                / Package
              </span>
            </div>
          </div>

          <Button
            onClick={handleAddToCart}
            className="rounded-xl h-10 px-4 font-extrabold text-[11px] uppercase tracking-wider shadow-md transition-all active:scale-95 border-none bg-primary text-primary-foreground hover:bg-secondary shrink-0"
          >
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" /> SELECT DATES
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
}
