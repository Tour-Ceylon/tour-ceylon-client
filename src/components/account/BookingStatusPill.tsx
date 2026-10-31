"use client";

import { cn } from "@/components/ui/utils";
import type { BookingLifecycleStatus } from "@/lib/api/types";

/**
 * Colour-coded pill for a booking's lifecycle state.
 *
 * Every one of the server's six lifecycle status values gets its own treatment —
 * a shared "grey chip" would make `cancelled` and `expired` read the same, and
 * those mean different things to a traveller (one they did, one that lapsed).
 * Colours come from the existing palette tokens only (navy / gold / forest
 * green / destructive); nothing new is introduced here.
 */
const STATUS_STYLES: Record<BookingLifecycleStatus, string> = {
  pending:
    "bg-accent/15 text-[color:var(--navy-dark)] border-accent/50",
  confirmed:
    "bg-[var(--forest-green)]/10 text-[color:var(--forest-green)] border-[var(--forest-green)]/35",
  completed:
    "bg-primary/10 text-primary border-primary/30",
  cancelled:
    "bg-destructive/10 text-destructive border-destructive/35",
  expired:
    "bg-muted text-muted-foreground border-border",
  refunded:
    "bg-[var(--navy-medium)]/10 text-[color:var(--navy-medium)] border-[var(--navy-medium)]/35",
};

const STATUS_LABELS: Record<BookingLifecycleStatus, string> = {
  pending: "Awaiting payment",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  expired: "Expired",
  refunded: "Refunded",
};

const FALLBACK_STYLE = "bg-muted text-muted-foreground border-border";

function titleCase(value: string) {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function isKnownBookingStatus(value: string): value is BookingLifecycleStatus {
  return value in STATUS_STYLES;
}

export function BookingStatusPill({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const key = (status ?? "").toLowerCase();
  const known = isKnownBookingStatus(key);

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-3 py-1",
        "text-[10px] font-bold uppercase tracking-widest whitespace-nowrap",
        known ? STATUS_STYLES[key] : FALLBACK_STYLE,
        className
      )}
    >
      {known ? STATUS_LABELS[key] : titleCase(key || "unknown")}
    </span>
  );
}
