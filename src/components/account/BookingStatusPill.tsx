"use client";

import { cn } from "@/components/ui/utils";
import type { BookingLifecycleStatus } from "@/lib/api/types";

/**
 * Colour-coded pill for a booking's lifecycle state.
 *
 * Each of the server's six lifecycle values gets its own treatment — a shared
 * grey chip would make `cancelled` and `expired` read the same, and those mean
 * different things to a traveller (one they did, one that lapsed).
 *
 * Everything here is an existing palette token: forest green for the "all
 * good" state, gold for "waiting on you", navy for the settled/archival
 * states, and the one true destructive red reserved for an actual
 * cancellation. Text colours use --gold-deep-text / --forest-green rather than
 * --gold itself, because these labels are 10px and --gold only measures 2.0:1
 * on a light fill.
 */
const STATUS_STYLES: Record<BookingLifecycleStatus, string> = {
  // Waiting on the traveller (pay / send receipt) — gold, the "attention" cue.
  pending:
    "bg-[color:var(--gold)]/15 text-[color:var(--gold-deep-text)] border-[color:var(--gold-deep)]/45",
  // Locked in.
  confirmed:
    "bg-[color:var(--forest-green)]/10 text-[color:var(--forest-green)] border-[color:var(--forest-green)]/35",
  // Trip happened — settled, so navy rather than a second green.
  completed:
    "bg-primary/8 text-primary border-primary/25",
  // Actively cancelled: the only state that earns destructive.
  cancelled:
    "bg-destructive/8 text-destructive border-destructive/30",
  // Lapsed without action — recedes.
  expired:
    "bg-muted text-muted-foreground border-border",
  // Money returned — archival, lighter navy than completed.
  refunded:
    "bg-[color:var(--navy-medium)]/8 text-[color:var(--navy-medium)] border-[color:var(--navy-medium)]/30",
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

export function isKnownBookingStatus(
  value: string
): value is BookingLifecycleStatus {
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
        "inline-flex items-center rounded-full border px-2.5 py-1",
        "text-[10px] font-bold uppercase tracking-widest whitespace-nowrap leading-none",
        known ? STATUS_STYLES[key] : FALLBACK_STYLE,
        className
      )}
    >
      {known ? STATUS_LABELS[key] : titleCase(key || "unknown")}
    </span>
  );
}
