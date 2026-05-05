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
  Navigation,
  Check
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
  Packages: {
    placeholder: "Search tour packages...",
    icon: Globe,
    showGuests: true,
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
  const [adults, setAdults] = React.useState(2);
  const [children, setChildren] = React.useState(0);
  const [rooms, setRooms] = React.useState(1);
  const config = TAB_CONFIG[activeTab] || TAB_CONFIG.Stays;
  const isStay = activeTab === "Stays";

  const handleSearch = () => {
    onSearch?.({ location, date, adults, children, rooms });
  };

  const getGuestLabel = () => {
    let label = `${adults} adt`;
    if (children > 0) label += `, ${children} chd`;
    if (isStay) label += `, ${rooms} rm`;
    return label;
  };

  const getGuestLabelFull = () => {
    let label = `${adults} adult${adults !== 1 ? "s" : ""}`;
    if (children > 0) label += `, ${children} child${children !== 1 ? "ren" : ""}`;
    if (isStay) label += `, ${rooms} room${rooms !== 1 ? "s" : ""}`;
    return label;
  };

  return (
    <div className={cn("w-full sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-border/60 py-2 transition-all duration-300", className)}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-white rounded-2xl md:rounded-[2rem] shadow-2xl shadow-primary/5 border border-border/80 flex flex-row items-stretch p-1 gap-1 h-[68px] md:h-[72px]">
          
          {/* Location */}
          <div className="flex-[1.5] px-3 md:px-6 flex items-center border-r border-border/50 group cursor-pointer hover:bg-muted/30 rounded-l-xl md:rounded-l-[1.8rem] transition-all">
            <config.icon className="h-4 w-4 md:h-5 md:w-5 text-primary mr-2 md:mr-4 shrink-0 opacity-70" />
            <div className="flex flex-col justify-center w-full">
              <span className="hidden md:block text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 mb-0.5">Location</span>
              <input 
                type="text"
                placeholder={config.placeholder}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="bg-transparent border-none focus:outline-none text-[12px] md:text-sm font-black text-[#1A1A1A] placeholder:text-muted-foreground/40 w-full"
              />
            </div>
          </div>

          {/* Dates */}
          <Popover>
            <PopoverTrigger asChild>
              <div className="flex-1 px-3 md:px-6 flex items-center border-r border-border/50 cursor-pointer hover:bg-muted/30 transition-all">
                <CalendarIcon className="h-4 w-4 md:h-5 md:w-5 text-primary mr-2 md:mr-4 shrink-0 opacity-70" />
                <div className="flex flex-col justify-center">
                  <span className="hidden md:block text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 mb-0.5">When</span>
                  <div className="text-[12px] md:text-sm font-black text-[#1A1A1A] whitespace-nowrap">
                    {date?.from ? (
                      format(date.from, "MMM d")
                    ) : (
                      <span className="text-muted-foreground/40">Dates</span>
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
                <div className="flex-[0.8] md:flex-1 px-3 md:px-6 flex items-center cursor-pointer hover:bg-muted/30 transition-all truncate">
                  <Users className="h-4 w-4 md:h-5 md:w-5 text-primary mr-2 md:mr-4 shrink-0 opacity-70" />
                  <div className="flex flex-col justify-center overflow-hidden">
                    <span className="hidden md:block text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 mb-0.5">Travelers</span>
                    <div className="text-[12px] md:text-sm font-black text-[#1A1A1A] whitespace-nowrap truncate">
                      {getGuestLabel()}
                    </div>
                  </div>
                </div>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-6 rounded-[2rem] shadow-2xl border-none mt-4" align="end" sideOffset={12}>
                <div className="space-y-6">
                  {/* Adults Counter */}
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-black text-sm text-[#1A1A1A] uppercase tracking-wide">Adults</p>
                      <p className="text-xs text-muted-foreground mt-1 font-medium">Ages 13+</p>
                    </div>
                    <div className="flex items-center gap-5">
                      <button 
                        onClick={() => setAdults(Math.max(1, adults - 1))}
                        className="h-10 w-10 rounded-2xl border border-border flex items-center justify-center hover:bg-muted transition-all active:scale-90 disabled:opacity-30"
                        disabled={adults <= 1}
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-4 text-center font-black text-sm">{adults}</span>
                      <button 
                        onClick={() => setAdults(adults + 1)}
                        className="h-10 w-10 rounded-2xl border border-border flex items-center justify-center hover:bg-muted transition-all active:scale-90"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Children Counter */}
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-black text-sm text-[#1A1A1A] uppercase tracking-wide">Children</p>
                      <p className="text-xs text-muted-foreground mt-1 font-medium">Ages 2–12</p>
                    </div>
                    <div className="flex items-center gap-5">
                      <button 
                        onClick={() => setChildren(Math.max(0, children - 1))}
                        className="h-10 w-10 rounded-2xl border border-border flex items-center justify-center hover:bg-muted transition-all active:scale-90 disabled:opacity-30"
                        disabled={children <= 0}
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-4 text-center font-black text-sm">{children}</span>
                      <button 
                        onClick={() => setChildren(children + 1)}
                        className="h-10 w-10 rounded-2xl border border-border flex items-center justify-center hover:bg-muted transition-all active:scale-90"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Rooms Counter - ONLY FOR STAYS */}
                  {isStay && (
                    <div className="flex items-center justify-between border-t border-border/50 pt-6">
                        <div>
                        <p className="font-black text-sm text-[#1A1A1A] uppercase tracking-wide">Rooms</p>
                        <p className="text-xs text-muted-foreground mt-1 font-medium">Rooms needed</p>
                        </div>
                        <div className="flex items-center gap-5">
                        <button 
                            onClick={() => setRooms(Math.max(1, rooms - 1))}
                            className="h-10 w-10 rounded-2xl border border-border flex items-center justify-center hover:bg-muted transition-all active:scale-90 disabled:opacity-30"
                            disabled={rooms <= 1}
                        >
                            <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-4 text-center font-black text-sm">{rooms}</span>
                        <button 
                            onClick={() => setRooms(rooms + 1)}
                            className="h-10 w-10 rounded-2xl border border-border flex items-center justify-center hover:bg-muted transition-all active:scale-90"
                        >
                            <Plus className="h-4 w-4" />
                        </button>
                        </div>
                    </div>
                  )}
                </div>
              </PopoverContent>
            </Popover>
          ) : (
            <div className="flex-1" />
          )}

          {/* Search Button */}
          <div className="pl-1 md:pl-4 pr-1 h-full flex items-center">
            <Button 
                onClick={handleSearch}
                className="h-[52px] md:h-[60px] aspect-square md:aspect-auto md:px-8 rounded-xl md:rounded-[1.6rem] bg-primary hover:bg-primary/90 transition-all text-white font-black text-sm shadow-xl shadow-primary/30 border-none group active:scale-95"
            >
                <Search className="h-4 w-4 md:h-5 md:w-5 md:mr-3 transition-transform group-hover:scale-110" />
                <span className="hidden md:inline uppercase tracking-widest">Search</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
