"use client";

import * as React from "react";
import { format } from "date-fns";
import { Minus, Plus, MapPin, Calendar as CalendarIcon, Users } from "lucide-react";
import { DateRange } from "react-day-picker";
import { cn } from "@/components/ui/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export interface StaySearchFilterProps {
  onSearch?: (searchParams: {
    location: string;
    dateRange: DateRange | undefined;
    adults: number;
    children: number;
    rooms: number;
  }) => void;
  className?: string;
}

export function StaySearchFilter({ onSearch, className }: StaySearchFilterProps) {
  const [location, setLocation] = React.useState("s");
  const [date, setDate] = React.useState<DateRange | undefined>({
    from: new Date(2026, 5, 23), // Tue 23/6 as per image (assuming 2026)
    to: new Date(2026, 5, 30),   // Tue 30/6
  });
  const [adults, setAdults] = React.useState(2);
  const [children, setChildren] = React.useState(0);
  const [rooms, setRooms] = React.useState(1);

  const handleSearch = () => {
    onSearch?.({ location, dateRange: date, adults, children, rooms });
  };

  const getGuestLabel = () => {
    let label = `${adults} adult${adults !== 1 ? "s" : ""}`;
    if (children > 0) {
      label += `, ${children} child${children !== 1 ? "ren" : ""}`;
    }
    label += `, ${rooms} room${rooms !== 1 ? "s" : ""}`;
    return label;
  };

  return (
    <div className={cn("w-full max-w-6xl mx-auto px-4", className)}>
      <div className="bg-white rounded-[20px] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-[#E8ECEF] flex items-center p-2 h-[72px] md:h-[84px]">
        {/* Location Section */}
        <div className="flex-[1.5] px-6 h-full flex items-center border-r border-[#E8ECEF] group cursor-pointer hover:bg-gray-50/50 rounded-l-[18px] transition-colors">
            <MapPin className="h-5 w-5 text-muted-foreground mr-3 shrink-0" />
            <div className="flex flex-col justify-center w-full">
                <input 
                    type="text"
                    placeholder="Where are you going?"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="bg-transparent border-none focus:outline-none text-[15px] font-normal text-[#1A1A1A] placeholder:text-muted-foreground/60 w-full"
                />
            </div>
        </div>

        {/* Date Section */}
        <Popover>
          <PopoverTrigger asChild>
            <div className="flex-1 px-6 h-full flex items-center border-r border-[#E8ECEF] cursor-pointer hover:bg-gray-50/50 transition-colors">
              <CalendarIcon className="h-5 w-5 text-muted-foreground mr-3 shrink-0" />
              <div className="flex flex-col justify-center">
                <div className="text-[15px] font-normal text-[#1A1A1A] whitespace-nowrap">
                  {date?.from ? (
                    date.to ? (
                      <>
                        {format(date.from, "eee d/M")} — {format(date.to, "eee d/M")}
                      </>
                    ) : (
                      format(date.from, "ddd d/M")
                    )
                  ) : (
                    <span className="text-muted-foreground/60 font-normal">Select dates</span>
                  )}
                </div>
              </div>
            </div>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0 rounded-2xl shadow-2xl border-none" align="center" sideOffset={8}>
            <Calendar
              initialFocus
              mode="range"
              defaultMonth={date?.from}
              selected={date}
              onSelect={setDate}
              numberOfMonths={2}
              className="p-3"
            />
          </PopoverContent>
        </Popover>

        {/* Guests Section */}
        <Popover>
          <PopoverTrigger asChild>
            <div className="flex-[1.2] px-6 h-full flex items-center cursor-pointer hover:bg-gray-50/50 transition-colors">
              <Users className="h-5 w-5 text-muted-foreground mr-3 shrink-0" />
              <div className="flex flex-col justify-center">
                <div className="text-[15px] font-normal text-[#1A1A1A] whitespace-nowrap">
                  {getGuestLabel()}
                </div>
              </div>
            </div>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-6 rounded-2xl shadow-2xl border-none mt-2" align="end" sideOffset={8}>
            <div className="space-y-6">
              {/* Adults Counter */}
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-sm text-[#1A1A1A]">Adults</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Ages 13 or above</p>
                </div>
                <div className="flex items-center gap-4">
                  <button 
                    onClick={() => setAdults(Math.max(1, adults - 1))}
                    className="h-8 w-8 rounded-full border border-border flex items-center justify-center hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    disabled={adults <= 1}
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-4 text-center font-medium text-sm">{adults}</span>
                  <button 
                    onClick={() => setAdults(adults + 1)}
                    className="h-8 w-8 rounded-full border border-border flex items-center justify-center hover:bg-muted transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Children Counter */}
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-sm text-[#1A1A1A]">Children</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Ages 2–12</p>
                </div>
                <div className="flex items-center gap-4">
                  <button 
                    onClick={() => setChildren(Math.max(0, children - 1))}
                    className="h-8 w-8 rounded-full border border-border flex items-center justify-center hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    disabled={children <= 0}
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-4 text-center font-medium text-sm">{children}</span>
                  <button 
                    onClick={() => setChildren(children + 1)}
                    className="h-8 w-8 rounded-full border border-border flex items-center justify-center hover:bg-muted transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Rooms Counter */}
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-sm text-[#1A1A1A]">Rooms</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Minimum 1 room</p>
                </div>
                <div className="flex items-center gap-4">
                  <button 
                    onClick={() => setRooms(Math.max(1, rooms - 1))}
                    className="h-8 w-8 rounded-full border border-border flex items-center justify-center hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    disabled={rooms <= 1}
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-4 text-center font-medium text-sm">{rooms}</span>
                  <button 
                    onClick={() => setRooms(rooms + 1)}
                    className="h-8 w-8 rounded-full border border-border flex items-center justify-center hover:bg-muted transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </PopoverContent>
        </Popover>

        {/* Search Button */}
        <div className="pl-4 pr-1.5 h-full flex items-center">
            <Button 
                onClick={handleSearch}
                className="h-[52px] md:h-[60px] px-8 md:px-12 rounded-[16px] bg-primary hover:bg-primary/90 transition-all text-white font-bold text-[15px] shadow-[0_4px_14px_0_rgba(13,148,136,0.39)] border-none"
            >
                Search
            </Button>
        </div>
      </div>
    </div>
  );
}
