"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarDays, Hash } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/mappers/listings";
import type { RequestRow } from "@/lib/account/requestRows";

interface RequestCardProps {
  row: RequestRow;
  /** Cancels the request on the server. Rejects with a message when it cannot be cancelled. */
  onCancel: (row: RequestRow) => Promise<void>;
}

export function RequestCard({ row, onCancel }: RequestCardProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCancel() {
    const what = row.kind === "transfer" ? "this transfer" : "this request";
    if (!window.confirm(`Cancel ${what} (${row.reference})? This cannot be undone.`)) return;
    setBusy(true);
    setError(null);
    try {
      await onCancel(row);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't cancel this. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-card rounded-2xl border border-border p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-foreground truncate">{row.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-mono">
              <Hash className="size-3" aria-hidden /> {row.reference}
            </span>
            {row.date && (
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="size-3" aria-hidden /> {row.date}
              </span>
            )}
            {row.paymentLabel && <span>{row.paymentLabel}</span>}
          </div>
        </div>
        <div className="text-right">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold" style={row.statusStyle}>
            {row.statusLabel}
          </span>
          {row.total > 0 && <p className="mt-1 text-sm font-semibold">{formatCurrency(row.total, row.currency)}</p>}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Link
          href={`/confirmation?ref=${encodeURIComponent(row.reference)}`}
          className="text-sm font-semibold text-primary hover:underline"
        >
          View details
        </Link>
        {row.cancellable && (
          <Button variant="outline" size="sm" disabled={busy} onClick={handleCancel}>
            {busy ? "Cancelling…" : row.kind === "transfer" ? "Cancel transfer" : "Cancel request"}
          </Button>
        )}
        {!row.cancellable && !row.cancelled && (
          <span className="text-xs text-muted-foreground">
            Already confirmed or under way. Contact support to change it.
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
