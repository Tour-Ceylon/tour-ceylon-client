"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useRouter } from "next/navigation";
import { TripItem, isTravelDatePlaceholder } from "@/context/TripContext";
import { formatCurrency } from "@/lib/mappers/listings";
import { CartAddOnsLine } from "@/components/CartAddOnsLine";
import { cartItemDisplayTotal } from "@/lib/pricing/bookingTotals";
import { PolicyChips } from "@/components/PolicyChips";
import { Trash2, Edit, CalendarDays, GripVertical, AlertCircle } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/Chip";
import { Calendar as CalendarPicker } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface SortableCartItemProps {
  item: TripItem;
  index: number;
  onRemove: (id: string) => void;
  onDateChange?: (id: string, date: Date) => void;
}

export function SortableCartItem({ item, index, onRemove, onDateChange }: SortableCartItemProps) {
  const router = useRouter();
  const [confirmRemove, setConfirmRemove] = useState(false);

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

  const targetListingId = item.listingId || item.id;
  const needsDate = isTravelDatePlaceholder(item);

  return (
    <div 
      ref={setNodeRef}
      style={style}
      className="bg-white rounded-[var(--radius-card)] border border-border p-5"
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

        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-[var(--radius-card)] overflow-hidden bg-muted shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <Chip tone="info" pill>
                Day {index + 1} · {item.type.charAt(0).toUpperCase() + item.type.slice(1)}
              </Chip>
              <h3 className="mt-1" style={{ fontSize: "0.9375rem" }}>{item.title}</h3>
              <p className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>{item.location}</p>
              <CartAddOnsLine addOns={item.selectedAddOns} currency={item.baseCurrency} />
            </div>
            <p className="text-primary shrink-0" style={{ fontSize: "1rem", fontWeight: 600 }}>
              {formatCurrency(cartItemDisplayTotal(item), item.baseCurrency)}
            </p>
          </div>

          <div className="mt-3">
            <PolicyChips items={item.cancellation ? [item.cancellation] : ["Free cancellation"]} />
          </div>

          <div className="flex items-center gap-4 mt-3">
            <button
              onClick={() => router.push(`/detail/${targetListingId}`)}
              className="flex items-center gap-1 text-muted-foreground hover:text-foreground font-medium"
              style={{ fontSize: "0.75rem" }}
            >
              <Edit className="w-3.5 h-3.5" /> Edit
            </button>
            
            {needsDate ? (
              <Popover>
                <PopoverTrigger asChild>
                  <button type="button" className="hover:opacity-80 transition-opacity">
                    <Chip tone="gold" pill icon={AlertCircle}>
                      Choose your dates
                    </Chip>
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  className="w-auto overflow-hidden rounded-[var(--radius-card)] border-none p-0 shadow-2xl"
                >
                  <CalendarPicker
                    mode="single"
                    selected={undefined}
                    onSelect={(date) => {
                      if (date) onDateChange?.(item.id, date);
                    }}
                    disabled={{ before: new Date() }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            ) : (
              <div className="flex items-center gap-1.5 font-bold text-slate-800" style={{ fontSize: "0.75rem" }}>
                <CalendarDays className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>{item.travelDate}</span>
              </div>
            )}

            <button
              onClick={() => setConfirmRemove(true)}
              className="flex items-center gap-1 text-muted-foreground hover:text-destructive font-medium ml-auto"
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
            <Button onClick={handleRemoveClick} variant="destructive" size="sm">
              Remove
            </Button>
            <Button onClick={() => setConfirmRemove(false)} variant="outline" size="sm">
              Keep it
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}