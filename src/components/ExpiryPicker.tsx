"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronLeft, ChevronRight, Calendar } from "lucide-react";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface ExpiryPickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function ExpiryPicker({ value, onChange, placeholder = "MM/YY" }: ExpiryPickerProps) {
  const [open, setOpen] = useState(false);
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const [viewYear, setViewYear] = useState(currentYear);
  const containerRef = useRef<HTMLDivElement>(null);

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

  const parsedMonth = value ? parseInt(value.split("/")[0], 10) - 1 : -1;
  const parsedYear = value ? 2000 + parseInt(value.split("/")[1], 10) : -1;

  const selectMonth = (monthIndex: number) => {
    const mm = String(monthIndex + 1).padStart(2, "0");
    const yy = String(viewYear).slice(-2);
    onChange(`${mm}/${yy}`);
    setOpen(false);
  };

  const isDisabled = (monthIndex: number) => {
    if (viewYear < currentYear) return true;
    if (viewYear === currentYear && monthIndex < currentMonth) return true;
    return false;
  };

  const isSelected = (monthIndex: number) => {
    return parsedMonth === monthIndex && parsedYear === viewYear;
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-border bg-input-background text-left transition-colors hover:border-primary/40 focus:outline-primary ${
          !value ? "text-muted-foreground" : "text-foreground"
        }`}
        style={{ fontSize: "0.9375rem" }}
      >
        <Calendar className="w-4 h-4 text-primary shrink-0" />
        <span className="flex-1">{value || placeholder}</span>
      </button>

      {open && (
        <div className="absolute top-full left-0 z-50 mt-2 bg-white rounded-2xl border border-border shadow-xl p-4 w-64 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => setViewYear((y) => Math.max(currentYear, y - 1))}
              disabled={viewYear <= currentYear}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-muted transition-colors text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-foreground" style={{ fontSize: "0.9375rem", fontWeight: 500 }}>
              {viewYear}
            </span>
            <button
              type="button"
              onClick={() => setViewYear((y) => Math.min(currentYear + 10, y + 1))}
              disabled={viewYear >= currentYear + 10}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-muted transition-colors text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {MONTHS.map((month, idx) => {
              const disabled = isDisabled(idx);
              const selected = isSelected(idx);
              return (
                <button
                  key={month}
                  type="button"
                  disabled={disabled}
                  onClick={() => selectMonth(idx)}
                  className={`py-2 rounded-lg transition-colors ${
                    selected
                      ? "bg-primary text-primary-foreground"
                      : disabled
                      ? "text-muted-foreground/30 cursor-not-allowed"
                      : "text-foreground hover:bg-muted"
                  }`}
                  style={{ fontSize: "0.8125rem" }}
                >
                  {month}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
