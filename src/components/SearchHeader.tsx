"use client";

import * as React from "react";
import { format } from "date-fns";
import { 
  Minus, 
  Plus, 
  MapPin, 
  Calendar as CalendarIcon, 
  Users, 
  Search,
  Globe,
  Navigation
} from "lucide-react";
import { DateRange } from "react-day-picker";
import { cn } from "@/components/ui/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { BrowseTab } from "@/lib/mappers/listings";

interface SearchHeaderProps {
  activeTab: BrowseTab;
  onSearch?: (params: any) => void;
  className?: string;
}

const TAB_CONFIG = {
  Stays: {
    placeholder: "Search hotels in Sri Lanka...",
    icon: Globe,
    showGuests: true,
  },
  Safaris: {
    placeholder: "Find safaris in Yala, Udawalawe...",
    icon: Navigation,
    showGuests: true,
  },
  Experiences: {
    placeholder: "Book tours and experiences...",
    icon: Globe,
    showGuests: true,
  },
  Transport: {
    placeholder: "Find airport transfers...",
    icon: Navigation,
    showGuests: false,
  },
  Guides: {
    placeholder: "Search for local guides...",
    icon: Globe,
    showGuests: false,
  }
};

export function SearchHeader({ activeTab, onSearch, className }: SearchHeaderProps) {
  const [location, setLocation] = React.useState("");
  const [date, setDate] = React.useState<DateRange | undefined>();
  const [guests, setGuests] = React.useState(1);
  const config = TAB_CONFIG[activeTab] || TAB_CONFIG.Stays;

  const handleSearch = () => {
    onSearch?.({ location, date, guests });
  };

  return (
    <div className={cn("w-full sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-border/60 py-2 transition-all duration-300", className)}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-white rounded-[2rem] shadow-2xl shadow-primary/5 border border-border/80 flex flex-col md:flex-row items-stretch p-1.5 gap-1.5 h-auto md:h-[72px]">
          
          {/* Location */}
          <div className="flex-[1.5] px-6 py-3 md:py-0 flex items-center border-b md:border-b-0 md:border-r border-border/50 group cursor-pointer hover:bg-muted/30 rounded-t-[1.8rem] md:rounded-t-none md:rounded-l-[1.8rem] transition-all">
            <config.icon className="h-5 w-5 text-primary mr-4 shrink-0 opacity-70" />
            <div className="flex flex-col justify-center w-full">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 mb-0.5">Location</span>
              <input 
                type="text"
                placeholder={config.placeholder}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="bg-transparent border-none focus:outline-none text-sm font-black text-[#1A1A1A] placeholder:text-muted-foreground/40 w-full"
              />
            </div>
          </div>

          {/* Dates */}
          <Popover>
            <PopoverTrigger asChild>
              <div className="flex-1 px-6 py-3 md:py-0 flex items-center border-b md:border-b-0 md:border-r border-border/50 cursor-pointer hover:bg-muted/30 transition-all">
                <CalendarIcon className="h-5 w-5 text-primary mr-4 shrink-0 opacity-70" />
                <div className="flex flex-col justify-center">
                  <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 mb-0.5">When</span>
                  <div className="text-sm font-black text-[#1A1A1A] whitespace-nowrap">
                    {date?.from ? (
                      format(date.from, "MMM d") + (date.to ? ` — ${format(date.to, "MMM d")}` : "")
                    ) : (
                      <span className="text-muted-foreground/40">Select dates</span>
                    )}
                  </div>
                </div>
              </div>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 rounded-[2rem] shadow-2xl border-none overflow-hidden" align="center" sideOffset={12}>
              <Calendar
                initialFocus
                mode="range"
                selected={date}
                onSelect={setDate}
                numberOfMonths={2}
                className="p-4"
              />
            </PopoverContent>
          </Popover>

          {/* Guests (Optional) */}
          {config.showGuests ? (
            <Popover>
              <PopoverTrigger asChild>
                <div className="flex-1 px-6 py-3 md:py-0 flex items-center cursor-pointer hover:bg-muted/30 rounded-b-[1.8rem] md:rounded-b-none transition-all">
                  <Users className="h-5 w-5 text-primary mr-4 shrink-0 opacity-70" />
                  <div className="flex flex-col justify-center">
                    <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 mb-0.5">Travelers</span>
                    <div className="text-sm font-black text-[#1A1A1A] whitespace-nowrap">
                      {guests} {guests === 1 ? "Traveler" : "Travelers"}
                    </div>
                  </div>
                </div>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-6 rounded-[2rem] shadow-2xl border-none mt-4" align="end" sideOffset={12}>
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-black text-sm text-[#1A1A1A] uppercase tracking-wide">Travelers</p>
                      <p className="text-xs text-muted-foreground mt-1 font-medium">Adults, children, infants</p>
                    </div>
                    <div className="flex items-center gap-5">
                      <button 
                        onClick={() => setGuests(Math.max(1, guests - 1))}
                        className="h-10 w-10 rounded-2xl border border-border flex items-center justify-center hover:bg-muted transition-all active:scale-90 disabled:opacity-30"
                        disabled={guests <= 1}
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-4 text-center font-black text-sm">{guests}</span>
                      <button 
                        onClick={() => setGuests(guests + 1)}
                        className="h-10 w-10 rounded-2xl border border-border flex items-center justify-center hover:bg-muted transition-all active:scale-90"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          ) : (
            <div className="flex-1" />
          )}

          {/* Search Button */}
          <div className="pl-4 pr-1.5 h-full flex items-center">
            <Button 
                onClick={handleSearch}
                className="h-[56px] md:h-[60px] aspect-square md:aspect-auto md:px-8 rounded-[1.6rem] bg-primary hover:bg-primary/90 transition-all text-white font-black text-sm shadow-xl shadow-primary/30 border-none group active:scale-95"
            >
                <Search className="h-5 w-5 md:mr-3 transition-transform group-hover:scale-110" />
                <span className="hidden md:inline uppercase tracking-widest">Search</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
