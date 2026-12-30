"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CalendarDays, CheckCircle2, Hash, Info, Loader2, PenLine, Star, X, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getBookingCancelPreview } from "@/lib/api/services";
import type { BookingCancelPreview, EligibleReviewBooking } from "@/lib/api/types";
import { formatCurrency } from "@/lib/mappers/listings";
import type { RequestRow } from "@/lib/account/requestRows";
import { ReviewModal } from "@/components/reviews/ReviewModal";

interface RequestCardProps {
  row: RequestRow;
  /** Booking email used to preview cancellation refund policy before confirming. */
  email?: string;
  /** Cancels the request on the server. Rejects with a message when it cannot be cancelled. */
  onCancel: (row: RequestRow) => Promise<void>;
  /** Refund problem from cancelling. Held by the parent so a list reload cannot drop it. */
  refundWarning?: string;
  /** Verified-review eligibility items matched to this booking reference. */
  reviewItems?: EligibleReviewBooking[];
  /** Reload parent list after submitting a review. */
  onReviewSubmitted?: () => void;
}

/** Stays on screen until the traveller leaves the page. */
export function RefundWarning({ reference, message }: { reference: string; message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900"
    >
      <AlertTriangle className="size-4 shrink-0 mt-0.5 text-amber-600" aria-hidden />
      <div className="space-y-1">
        <p className="font-bold">Refund needs follow-up · {reference}</p>
        <p className="leading-relaxed text-amber-800">{message}</p>
      </div>
    </div>
  );
}

export function RequestCard({ row, email, onCancel, refundWarning, reviewItems = [], onReviewSubmitted }: RequestCardProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [activeReviewTarget, setActiveReviewTarget] = useState<EligibleReviewBooking | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<BookingCancelPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const effectiveEmail = (email || row.email || "").trim();

  useEffect(() => {
    if (!confirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) setConfirmOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [confirmOpen, busy]);

  useEffect(() => {
    if (!confirmOpen) {
      setPreview(null);
      setPreviewLoading(false);
      return;
    }
    if (row.kind === "transfer" || !effectiveEmail) {
      setPreview(null);
      setPreviewLoading(false);
      return;
    }

    let cancelled = false;
    setPreviewLoading(true);
    setPreview(null);

    getBookingCancelPreview(row.reference, effectiveEmail)
      .then((data) => {
        if (!cancelled) setPreview(data);
      })
      .catch(() => {
        if (!cancelled) setPreview(null);
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [confirmOpen, row.kind, row.reference, effectiveEmail]);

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

  const renderPolicyNotice = () => {
    if (row.kind === "transfer" || !effectiveEmail) {
      return (
        <p className="text-sm text-muted-foreground leading-relaxed">
          Are you sure you want to cancel {what}? Any active card hold will be released automatically, and this action cannot be undone.
        </p>
      );
    }

    if (previewLoading) {
      return (
        <div className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/40 p-3.5 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin shrink-0" aria-hidden />
          <span>Checking cancellation &amp; refund policy…</span>
        </div>
      );
    }

    if (!preview) {
      return (
        <p className="text-sm text-muted-foreground leading-relaxed">
          Are you sure you want to cancel {what}? Refunds follow the listing&apos;s cancellation policy, and this action cannot be undone.
        </p>
      );
    }

    if (!preview.has_online_payment) {
      return (
        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 p-3.5 text-xs text-muted-foreground">
          <Info className="size-4 shrink-0 mt-0.5 text-slate-500" aria-hidden />
          <div className="space-y-1">
            <p className="font-semibold text-foreground">No Online Charge</p>
            <p className="leading-relaxed">{preview.summary}</p>
          </div>
        </div>
      );
    }

    const isNonRefundable = preview.is_non_refundable || preview.refund_percent <= 0;
    const isFullRefund = !isNonRefundable && preview.refund_percent >= 100;

    if (isNonRefundable) {
      return (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900"
        >
          <XCircle className="size-4 shrink-0 mt-0.5 text-red-600" aria-hidden />
          <div className="space-y-1">
            <p className="font-bold text-red-900">Non-Refundable · 0% Refund</p>
            <p className="leading-relaxed text-red-800">{preview.summary}</p>
          </div>
        </div>
      );
    }

    if (isFullRefund) {
      return (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
          <CheckCircle2 className="size-4 shrink-0 mt-0.5 text-emerald-600" aria-hidden />
          <div className="space-y-1">
            <p className="font-bold text-emerald-900">
              {preview.policy_tag === "card_hold_release"
                ? "Card Hold Release · No Charge"
                : "Full 100% Refund"}
            </p>
            <p className="leading-relaxed text-emerald-800">{preview.summary}</p>
          </div>
        </div>
      );
    }

    return (
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900"
      >
        <AlertTriangle className="size-4 shrink-0 mt-0.5 text-amber-600" aria-hidden />
        <div className="space-y-1">
          <p className="font-bold text-amber-900">
            Partial Refund · {preview.refund_percent}% Eligible
          </p>
          <p className="leading-relaxed text-amber-800">{preview.summary}</p>
        </div>
      </div>
    );
  };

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
          {reviewItems.map((item) =>
            item.already_reviewed ? (
              <span
                key={`${item.listing_id}-${item.booking_reference}`}
                className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800"
              >
                <Star className="size-3 fill-amber-500 text-amber-500" aria-hidden />
                Reviewed{item.existing_rating ? ` (${item.existing_rating}/5)` : ""}
              </span>
            ) : (
              <Button
                key={`${item.listing_id}-${item.booking_reference}`}
                variant="outline"
                size="sm"
                onClick={() => setActiveReviewTarget(item)}
                className="gap-1.5 border-primary/30 text-primary hover:bg-primary/5"
              >
                <PenLine className="size-3.5" aria-hidden />
                {reviewItems.length > 1 ? `Review ${item.listing_title}` : "Leave a Review"}
              </Button>
            )
          )}
          {!row.cancellable && !row.cancelled && (
            <span className="text-xs text-muted-foreground">
              Already confirmed or under way. Contact support to change it.
            </span>
          )}
        </div>
        {refundWarning && (
          <div className="mt-3">
            <RefundWarning reference={row.reference} message={refundWarning} />
          </div>
        )}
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
                {row.total > 0 && (
                  <span className="font-semibold text-foreground">
                    {formatCurrency(row.total, row.currency, true)}
                  </span>
                )}
              </div>
            </div>

            {renderPolicyNotice()}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirmOpen(false)}>
                Keep Booking
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={busy || previewLoading}
                onClick={confirmCancel}
              >
                {busy ? "Cancelling…" : "Yes, Cancel"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {activeReviewTarget && (
        <ReviewModal
          open={Boolean(activeReviewTarget)}
          onClose={() => setActiveReviewTarget(null)}
          listingId={activeReviewTarget.listing_id}
          listingTitle={activeReviewTarget.listing_title}
          bookingReference={activeReviewTarget.booking_reference}
          inquiryId={activeReviewTarget.inquiry_id}
          bookingId={activeReviewTarget.booking_id}
          onSubmitted={() => {
            setActiveReviewTarget(null);
            onReviewSubmitted?.();
          }}
        />
      )}
    </>
  );
}
