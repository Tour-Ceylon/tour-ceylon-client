"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { TripItem } from "@/context/TripContext";
import { formatCurrency } from "@/lib/mappers/listings";
import { PolicyChips } from "@/components/PolicyChips";
import { Trash2, Edit, CalendarDays, GripVertical } from "lucide-react";
import { useEffect, useState } from "react";
import { DateRange } from "react-day-picker";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { getListingAvailability } from "@/lib/api/services";

interface SortableCartItemProps {
  item: TripItem;
  index: number;
  onRemove: (id: string) => void;
  onDateChange?: (id: string, date: Date) => void;
}

export function SortableCartItem({ item, index, onRemove, onDateChange }: SortableCartItemProps) {
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange | undefined>(() => {
    if (item.travelDate) {
      const from = new Date(item.travelDate);
      const to = new Date(from);
      to.setDate(to.getDate() + 3);
      return { from, to };
    }
    return undefined;
  });
  const [soldOutDates, setSoldOutDates] = useState<Set<string>>(new Set());
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);

  useEffect(() => {
    if (!item.id) return;
    const now = new Date();
    const future = new Date();
    future.setDate(future.getDate() + 90);
    const startStr = now.toISOString().slice(0, 10);
    const endStr = future.toISOString().slice(0, 10);

    getListingAvailability(item.id, startStr, endStr)
      .then((res) => {
        if (res && res.nights) {
          const disabled = new Set<string>();
          for (const night of res.nights) {
            if (night.available_units <= 0 || night.status === "SOLD_OUT") {
              disabled.add(String(night.date).slice(0, 10));
            }
          }
          setSoldOutDates(disabled);
        }
      })
      .catch(() => {});
  }, [item.id]);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.8 : 1,
  };

  const handleRemoveClick = () => {
    onRemove(item.id);
    setConfirmRemove(false);
  };

  const handleDateSelect = (date: Date | undefined) => {
    if (date) {
      setSelectedDate(date);
      if (onDateChange) {
        onDateChange(item.id, date);
      }
      setIsCalendarOpen(false);
    }
  };

  return (
    <div 
      ref={setNodeRef}
      style={style}
      className="bg-white rounded-2xl border border-border p-5"
    >
      <div className="flex gap-4">
        {/* Drag Handle */}
        <div 
          className="flex items-start pt-2 cursor-grab active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="w-4 h-4 text-muted-foreground hover:text-foreground transition-colors" />
        </div>

        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-muted shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-primary bg-secondary px-2 py-0.5 rounded-full" style={{ fontSize: "0.6875rem" }}>
                Day {index + 1} · {item.type.charAt(0).toUpperCase() + item.type.slice(1)}
              </span>
              <h3 className="mt-1" style={{ fontSize: "0.9375rem" }}>{item.title}</h3>
              <p className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>{item.location}</p>
            </div>
            <p className="text-primary shrink-0" style={{ fontSize: "1rem", fontWeight: 600 }}>
              {formatCurrency(item.price, item.baseCurrency)}
            </p>
          </div>

          <div className="mt-3">
            <PolicyChips items={item.cancellation ? [item.cancellation] : ["Free cancellation"]} />
          </div>

          <div className="flex gap-3 mt-3">
            <button className="flex items-center gap-1 text-muted-foreground hover:text-foreground" style={{ fontSize: "0.75rem" }}>
              <Edit className="w-3.5 h-3.5" /> Edit
            </button>
            
            <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
              <PopoverTrigger asChild>
                <button className="flex items-center gap-1 font-semibold text-primary hover:underline" style={{ fontSize: "0.75rem" }}>
                  <CalendarDays className="w-3.5 h-3.5 text-primary" />
                  {dateRange?.from ? (
                    dateRange.to ? (
                      `${format(dateRange.from, "MMM d")} - ${format(dateRange.to, "MMM d, yyyy")}`
                    ) : (
                      format(dateRange.from, "MMM d, yyyy")
                    )
                  ) : (
                    "Select Dates"
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-3" align="start">
                <Calendar
                  mode="range"
                  selected={dateRange}
                  onSelect={(range) => {
                    setDateRange(range);
                    if (range?.from && onDateChange) {
                      onDateChange(item.id, range.from);
                    }
                  }}
                  disabled={(date) => {
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    if (date < today) return true;
                    // Check if date is in disabledDates set
                    const isoDate = date.toISOString().slice(0, 10);
                    return soldOutDates.has(isoDate);
                  }}
                  initialFocus
                />
              </PopoverContent>
            </Popover>

            <button
              onClick={() => setConfirmRemove(true)}
              className="flex items-center gap-1 text-muted-foreground hover:text-destructive"
              style={{ fontSize: "0.75rem" }}
            >
              <Trash2 className="w-3.5 h-3.5" /> Remove
            </button>
          </div>
        </div>
      </div>

      {confirmRemove && (
        <div className="mt-4 p-4 bg-destructive/5 rounded-xl border border-destructive/20">
          <p style={{ fontSize: "0.875rem" }}>Remove &ldquo;{item.title}&rdquo; from your trip?</p>
          <div className="flex gap-2 mt-3">
            <button
              onClick={handleRemoveClick}
              className="px-4 py-1.5 rounded-lg bg-destructive text-destructive-foreground"
              style={{ fontSize: "0.8125rem" }}
            >
              Remove
            </button>
            <button
              onClick={() => setConfirmRemove(false)}
              className="px-4 py-1.5 rounded-lg border border-border hover:bg-muted"
              style={{ fontSize: "0.8125rem" }}
            >
              Keep it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}