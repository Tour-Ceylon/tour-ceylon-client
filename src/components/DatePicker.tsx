"use client";

import { useState, useRef, useEffect } from "react";
import { DayPicker } from "react-day-picker";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";

interface DatePickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minDate?: Date;
}

export function DatePicker({ value, onChange, placeholder = "Select date", minDate }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  let selected: Date | undefined = undefined;
  let displayValue = "";

  if (value) {
    const [year, month, day] = value.split('-');
    if (year && month && day) {
      selected = new Date(parseInt(year), parseInt(month) - 1, parseInt(day), 12, 0, 0);
      if (!isNaN(selected.getTime())) {
        const monthStr = selected.toLocaleString('en-US', { month: 'short' });
        displayValue = `${monthStr} ${selected.getDate()}, ${selected.getFullYear()}`;
      }
    }
  }

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-border bg-input-background text-left transition-colors hover:border-primary/40 focus:outline-primary ${
          !displayValue ? "text-muted-foreground" : "text-foreground"
        }`}
        style={{ fontSize: "0.9375rem" }}
      >
        <CalendarIcon className="w-4 h-4 text-primary shrink-0" />
        <span className="flex-1 truncate">{displayValue || placeholder}</span>
      </button>

      {open && (
        <div className="absolute top-full left-0 z-50 mt-2 bg-white rounded-2xl border border-border shadow-xl p-3 animate-in fade-in slide-in-from-top-2 duration-200">
          <DayPicker
            mode="single"
            selected={selected}
            onSelect={(day) => {
              if (day) {
                const yyyy = day.getFullYear();
                const MM = String(day.getMonth() + 1).padStart(2, '0');
                const dd = String(day.getDate()).padStart(2, '0');
                onChange(`${yyyy}-${MM}-${dd}`);
              }
              setOpen(false);
            }}
            defaultMonth={selected || new Date()}
            disabled={minDate ? { before: minDate } : undefined}
            showOutsideDays
            classNames={{
              months: "flex flex-col",
              month: "space-y-3",
              caption: "flex items-center justify-between px-1",
              caption_label: "text-foreground",
              nav: "flex items-center gap-1",
              nav_button: "w-8 h-8 rounded-lg flex items-center justify-center hover:bg-muted transition-colors text-muted-foreground hover:text-foreground",
              nav_button_previous: "",
              nav_button_next: "",
              table: "w-full border-collapse",
              head_row: "flex",
              head_cell: "w-9 text-center text-muted-foreground",
              row: "flex mt-1",
              cell: "w-9 h-9 text-center relative",
              day: "w-9 h-9 rounded-lg flex items-center justify-center transition-colors hover:bg-muted cursor-pointer text-foreground",
              day_selected: "!bg-primary !text-primary-foreground hover:!bg-primary/90",
              day_today: "border border-primary/30",
              day_outside: "text-muted-foreground/40",
              day_disabled: "text-muted-foreground/30 cursor-not-allowed hover:bg-transparent",
            }}
            styles={{
              caption_label: { fontSize: "0.9375rem", fontWeight: 500 },
              head_cell: { fontSize: "0.75rem", fontWeight: 500 },
              day: { fontSize: "0.8125rem" },
            }}
            components={{
              IconLeft: () => <ChevronLeft className="w-4 h-4" />,
              IconRight: () => <ChevronRight className="w-4 h-4" />,
            }}
          />
        </div>
      )}
    </div>
  );
}
