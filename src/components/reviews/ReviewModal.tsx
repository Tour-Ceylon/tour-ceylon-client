"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { submitGuestReview } from "@/lib/api/services";
import type { EligibleReviewBooking, GuestReviewResponse } from "@/lib/api/types";
import { cn } from "@/components/ui/utils";

const RATING_LABELS: Record<number, string> = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

const STAY_CATEGORIES = [
  "Staff",
  "Facilities",
  "Cleanliness",
  "Comfort",
  "Value for money",
  "Location",
  "Free WiFi",
];

const EXPERIENCE_CATEGORIES = [
  "Guide & Host",
  "Organization",
  "Safety & Comfort",
  "Value for money",
  "Overall Experience",
];

function resolveCategoryLabels(listingType?: string): string[] {
  const key = (listingType || "").toLowerCase();
  if (key.includes("stay") || key.includes("hotel") || key.includes("villa")) {
    return STAY_CATEGORIES;
  }
  if (key.includes("safari") || key.includes("tour") || key.includes("experience") || key.includes("activity")) {
    return EXPERIENCE_CATEGORIES;
  }
  return STAY_CATEGORIES;
}

interface ReviewModalProps {
  open: boolean;
  onClose: () => void;
  listingId: string;
  listingTitle: string;
  listingType?: string;
  bookingReference?: string;
  inquiryId?: string | null;
  bookingId?: string | null;
  eligibleBookings?: EligibleReviewBooking[];
  onSubmitted?: (review: GuestReviewResponse) => void;
}

export function ReviewModal({
  open,
  onClose,
  listingId,
  listingTitle,
  listingType,
  bookingReference,
  inquiryId,
  bookingId,
  eligibleBookings,
  onSubmitted,
}: ReviewModalProps) {
  const unreviewed = (eligibleBookings || []).filter((b) => !b.already_reviewed);
  const categoryLabels = resolveCategoryLabels(listingType);
  const [selectedRef, setSelectedRef] = useState<string>(
    bookingReference || unreviewed[0]?.booking_reference || ""
  );
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [categoryRatings, setCategoryRatings] = useState<Record<string, number>>({});
  const [title, setTitle] = useState<string>("");
  const [comment, setComment] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const activeStars = hoverRating || rating;
  const trimmedComment = comment.trim();
  const canSubmit = !submitting && rating >= 1 && rating <= 5;

  function setCategoryScore(label: string, score: number) {
    setCategoryRatings((prev) => ({ ...prev, [label]: score }));
  }

  function applyOverallToAllCategories() {
    const next: Record<string, number> = {};
    for (const lbl of categoryLabels) {
      next[lbl] = rating;
    }
    setCategoryRatings(next);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const chosen = unreviewed.find((b) => b.booking_reference === selectedRef);
      const nonEmptyCategories = Object.fromEntries(
        Object.entries(categoryRatings).filter(([, v]) => v >= 1 && v <= 5)
      );
      const created = await submitGuestReview({
        listing_id: listingId,
        rating,
        title: title.trim() || undefined,
        comment: trimmedComment || undefined,
        category_ratings: Object.keys(nonEmptyCategories).length > 0 ? nonEmptyCategories : undefined,
        booking_reference: selectedRef || bookingReference || undefined,
        inquiry_id: chosen?.inquiry_id ?? inquiryId ?? undefined,
        booking_id: chosen?.booking_id ?? bookingId ?? undefined,
      });
      onSubmitted?.(created);
      setTitle("");
      setComment("");
      setCategoryRatings({});
      setRating(5);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit your review. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="write-review-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[var(--radius-card)] border border-border bg-card p-6 shadow-2xl space-y-5 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-primary">
              <CheckCircle2 className="w-3.5 h-3.5 text-[color:var(--forest-green)]" />
              Verified Booking Review
            </span>
            <h3 id="write-review-modal-title" className="text-lg font-extrabold text-foreground mt-1 break-words">
              Review {listingTitle}
            </h3>
            {(selectedRef || bookingReference) && (
              <p className="text-xs text-muted-foreground mt-0.5 font-mono">
                Ref: {selectedRef || bookingReference}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => !submitting && onClose()}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            aria-label="Close review modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {unreviewed.length > 1 && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                Which booking are you reviewing?
              </label>
              <select
                value={selectedRef}
                onChange={(e) => setSelectedRef(e.target.value)}
                className="w-full h-10 px-3 rounded-[var(--radius-control)] border border-border bg-background text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {unreviewed.map((b) => (
                  <option key={b.booking_reference} value={b.booking_reference}>
                    {b.booking_reference}
                    {b.travel_date ? ` · ${b.travel_date}` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">
              Overall Rating *
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  onClick={() => setRating(star)}
                  className="p-1 transition-transform hover:scale-110 focus:outline-none"
                  aria-label={`Rate ${star} out of 5 stars`}
                >
                  <Star
                    className={cn(
                      "w-7 h-7 transition-colors",
                      star <= activeStars
                        ? "fill-accent text-accent"
                        : "text-muted-foreground/30"
                    )}
                  />
                </button>
              ))}
              <span className="ml-2 text-sm font-bold text-primary">
                {activeStars}/5 · {RATING_LABELS[activeStars]}
              </span>
            </div>
          </div>

          {/* Booking.com-style Category Sub-Ratings (optional) */}
          <div className="rounded-xl border border-border/80 bg-muted/25 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Rate Categories <span className="font-normal normal-case">(optional)</span>
              </span>
              <button
                type="button"
                onClick={applyOverallToAllCategories}
                className="text-[11px] font-semibold text-primary hover:underline"
              >
                Set all to {rating}/5
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
              {categoryLabels.map((label) => {
                const current = categoryRatings[label] || 0;
                return (
                  <div key={label} className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-foreground/85 truncate">{label}</span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setCategoryScore(label, s)}
                          className="p-0.5 focus:outline-none"
                          aria-label={`Rate ${label} ${s} out of 5`}
                        >
                          <Star
                            className={cn(
                              "w-3.5 h-3.5 transition-colors",
                              s <= current
                                ? "fill-accent text-accent"
                                : "text-muted-foreground/30 hover:text-accent/60"
                            )}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="review-headline" className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
              Headline <span className="font-normal normal-case">(optional)</span>
            </label>
            <input
              id="review-headline"
              type="text"
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Warm hospitality and unforgettable views"
              className="w-full h-10 px-3 rounded-[var(--radius-control)] border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="review-comment" className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Your Experience <span className="font-normal normal-case">(optional)</span>
              </label>
              {trimmedComment.length > 0 && (
                <span className="text-[11px] text-muted-foreground">
                  {trimmedComment.length}/2000
                </span>
              )}
            </div>
            <textarea
              id="review-comment"
              rows={3}
              maxLength={2000}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share what you liked or anything helpful for future travelers (optional)."
              className="w-full p-3 rounded-[var(--radius-control)] border border-border bg-background text-sm text-foreground leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" size="sm" disabled={submitting} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={!canSubmit}>
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                  Publishing...
                </>
              ) : (
                "Publish Verified Review"
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
