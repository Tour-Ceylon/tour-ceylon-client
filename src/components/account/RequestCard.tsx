"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CalendarDays, Hash, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/mappers/listings";
import type { RequestRow } from "@/lib/account/requestRows";

interface RequestCardProps {
  row: RequestRow;
  /** Cancels the request on the server. Rejects with a message when it cannot be cancelled. */
  onCancel: (row: RequestRow) => Promise<void>;
}

export function RequestCard({ row, onCancel }: RequestCardProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!confirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) setConfirmOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [confirmOpen, busy]);

  async function confirmCancel() {
    setBusy(true);
    setError(null);
    try {
      await onCancel(row);
      setConfirmOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't cancel this. Please try again.");
      setConfirmOpen(false);
    } finally {
      setBusy(false);
    }
  }

  const what = row.kind === "transfer" ? "this transfer" : "this booking";

  return (
    <>
      <div className="bg-card rounded-[var(--radius-card)] border border-border p-5">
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
            {row.statusNote && (
              <p className="mt-1 text-[11px] font-medium text-muted-foreground">{row.statusNote}</p>
            )}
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
            <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirmOpen(true)}>
              {busy ? "Cancelling…" : row.kind === "transfer" ? "Cancel transfer" : "Cancel booking"}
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

      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`cancel-title-${row.reference}`}
          onClick={() => {
            if (!busy) setConfirmOpen(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-[var(--radius-card)] border border-border bg-card p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-500/10 text-red-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="size-5" aria-hidden />
                </div>
                <div>
                  <h3 id={`cancel-title-${row.reference}`} className="text-base font-bold text-foreground">
                    Cancel {row.kind === "transfer" ? "Transfer" : "Booking"}?
                  </h3>
                  <p className="text-xs text-muted-foreground font-mono mt-0.5">{row.reference}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmOpen(false)}
                aria-label="Close dialog"
                className="p-1 rounded-lg text-muted-foreground hover:bg-muted transition-colors disabled:opacity-50"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="rounded-xl border border-border bg-muted/40 p-3.5 text-xs space-y-1">
              <p className="font-semibold text-foreground">{row.title}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
                {row.date && <span>{row.date}</span>}
                {row.total > 0 && <span className="font-semibold text-foreground">{formatCurrency(row.total, row.currency)}</span>}
              </div>
            </div>

            <p className="text-sm text-muted-foreground leading-relaxed">
              Are you sure you want to cancel {what}? Any active card hold will be released automatically, and this action cannot be undone.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirmOpen(false)}>
                Keep Booking
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={busy}
                onClick={confirmCancel}
              >
                {busy ? "Cancelling…" : "Yes, Cancel"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
