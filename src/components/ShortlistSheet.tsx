"use client";

import * as React from "react";
import { 
  Heart, 
  Trash2, 
  ChevronRight, 
  X,
  Compass,
  Home,
  Navigation,
  Star as StarIcon,
  Car,
  Briefcase,
  Check
} from "lucide-react";
import { useTrip, type TripItem } from "@/context/TripContext";
import { formatCurrency } from "@/lib/mappers/listings";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/components/ui/utils";

interface ShortlistSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const CATEGORY_CONFIG = {
  stay: { label: "Stays", icon: Home },
  safari: { label: "Safari", icon: Navigation },
  tour: { label: "Experiences", icon: StarIcon },
  experience: { label: "Experiences", icon: StarIcon },
  activity: { label: "Experiences", icon: StarIcon },
  transfer: { label: "Transport", icon: Car },
  transport: { label: "Transport", icon: Car },
  guide: { label: "Expert Guides", icon: Compass },
};

export function ShortlistSheet({ open, onOpenChange }: ShortlistSheetProps) {
  const { shortlist, removeFromShortlist, addToCart, removeFromCart, cart } = useTrip();

  const groupedItems = React.useMemo(() => {
    return shortlist.reduce((acc, item) => {
      const type = item.type as keyof typeof CATEGORY_CONFIG;
      const category = CATEGORY_CONFIG[type]?.label || "Other";
      if (!acc[category]) acc[category] = [];
      acc[category].push(item);
      return acc;
    }, {} as Record<string, TripItem[]>);
  }, [shortlist]);

  const categories = Object.keys(groupedItems).sort();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-md p-0 flex flex-col border-none shadow-2xl rounded-l-[3rem] overflow-hidden">
        <SheetHeader className="p-8 pb-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                <Heart className="w-5 h-5 text-primary fill-primary" />
              </div>
              <div>
                <SheetTitle className="text-xl font-black tracking-tight text-foreground">My Shortlist</SheetTitle>
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-60">
                  {shortlist.length} Items Saved
                </p>
              </div>
            </div>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-8 pb-20">
          {shortlist.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-20 h-20 bg-muted/30 rounded-full flex items-center justify-center">
                <Heart className="w-10 h-10 text-muted-foreground/30" />
              </div>
              <div>
                <p className="font-black text-foreground">Your shortlist is empty</p>
                <p className="text-xs text-muted-foreground mt-1 max-w-[200px]">Save items you like to compare later.</p>
              </div>
              <Button 
                onClick={() => onOpenChange(false)}
                className="rounded-xl font-black uppercase text-[10px] tracking-widest h-11 px-8"
              >
                Browse Stays
              </Button>
            </div>
          ) : (
            <div className="space-y-10 py-4">
              {categories.map((category) => (
                <div key={category} className="space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">
                      {category}
                    </span>
                    <div className="h-[1px] flex-1 bg-border/40" />
                  </div>
                  <div className="space-y-4">
                    {groupedItems[category].map((item) => {
                      const inCart = cart.some(c => c.id === item.id);
                      
                      return (
                        <div 
                          key={item.id} 
                          className="group relative bg-white rounded-2xl border border-border/60 hover:border-primary/40 p-3 flex gap-4 transition-all hover:shadow-xl hover:shadow-primary/5"
                        >
                          <div className="w-20 h-20 rounded-xl bg-muted overflow-hidden shrink-0">
                            <img 
                              src={item.image} 
                              alt={item.title} 
                              className="w-full h-full object-cover transition-transform group-hover:scale-110 duration-500"
                            />
                          </div>
                          <div className="flex-1 min-w-0 pr-8">
                            <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider line-clamp-1 mb-0.5">{item.location}</p>
                            <h4 className="font-black text-sm text-foreground truncate mb-1">{item.title}</h4>
                            <div className="flex items-center justify-between mt-auto">
                              <p className="text-primary font-black text-sm">
                                {formatCurrency(item.price, item.baseCurrency)}
                              </p>
                              <button 
                                  onClick={(e) => {
                                      e.stopPropagation();
                                      if (inCart) {
                                          removeFromCart(item.id);
                                      } else {
                                          addToCart(item);
                                      }
                                  }}
                                  className={cn(
                                      "p-2 rounded-lg transition-all transform scale-90",
                                      inCart
                                          ? "bg-secondary text-primary hover:bg-secondary/80"
                                          : "bg-primary/10 text-primary hover:bg-primary hover:text-white"
                                  )}
                              >
                                  {inCart ? (
                                      <Check className="w-4 h-4" />
                                  ) : (
                                      <Briefcase className="w-4 h-4" />
                                  )}
                              </button>
                            </div>
                          </div>
                          <button 
                            onClick={() => removeFromShortlist(item.id)}
                            className="absolute top-3 right-3 p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-all opacity-0 group-hover:opacity-100"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {shortlist.length > 0 && (
          <div className="p-8 bg-gradient-to-t from-white via-white to-transparent pt-12 absolute bottom-0 left-0 right-0 pointer-events-none">
            <Button 
                className="w-full h-14 rounded-2xl font-black uppercase tracking-[0.2em] text-xs shadow-2xl shadow-primary/30 pointer-events-auto"
                onClick={() => onOpenChange(false)}
            >
                Continue Browsing
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
