"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, MessageSquare, PenLine, ShieldCheck, Star } from "lucide-react";
import { useAuth } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/utils";
import { getListingReviewEligibility } from "@/lib/api/services";
import type {
  GuestReviewResponse,
  ListingReviewEligibilityResponse,
  ReviewMetricResponse,
} from "@/lib/api/types";
import { ReviewModal } from "@/components/reviews/ReviewModal";

function ratingDescriptor(score: number): string {
  if (score >= 4.7) return "Exceptional";
  if (score >= 4.3) return "Excellent";
  if (score >= 3.8) return "Very Good";
  if (score >= 3.0) return "Good";
  return "Reviewed";
}

function formatReviewDate(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

interface ListingReviewsSectionProps {
  listingId: string;
  listingTitle: string;
  reviews: GuestReviewResponse[];
  metrics?: ReviewMetricResponse[];
  heading?: string;
  verifiedLabel?: string;
  className?: string;
}

export function ListingReviewsSection({
  listingId,
  listingTitle,
  reviews,
  metrics = [],
  heading = "Guest Reviews",
  verifiedLabel = "Verified Booking",
  className,
}: ListingReviewsSectionProps) {
  const { isSignedIn } = useAuth();
  const [localReviews, setLocalReviews] = useState<GuestReviewResponse[]>(reviews);
  const [showAll, setShowAll] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [eligibility, setEligibility] = useState<ListingReviewEligibilityResponse | null>(null);

  useEffect(() => {
    setLocalReviews(reviews);
  }, [reviews]);

  useEffect(() => {
    let cancelled = false;
    if (!isSignedIn || !listingId) {
      setEligibility(null);
      return;
    }
    getListingReviewEligibility(listingId)
      .then((res) => {
        if (!cancelled) setEligibility(res);
      })
      .catch(() => {
        if (!cancelled) setEligibility(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isSignedIn, listingId]);

  const computedMetrics = useMemo<ReviewMetricResponse[]>(() => {
    const sums = new Map<string, number>();
    const counts = new Map<string, number>();
    for (const r of localReviews) {
      const cats = r.category_ratings;
      if (!cats || typeof cats !== "object") continue;
      for (const [label, rawVal] of Object.entries(cats)) {
        const val = Number(rawVal);
        if (label && Number.isFinite(val) && val >= 1 && val <= 5) {
          sums.set(label, (sums.get(label) || 0) + val);
          counts.set(label, (counts.get(label) || 0) + 1);
        }
      }
    }
    if (counts.size > 0) {
      return Array.from(counts.entries()).map(([label, count]) => ({
        id: `cat-${label.toLowerCase()}`,
        listing_id: listingId,
        label,
        score: Math.round(((sums.get(label) || 0) / count) * 10) / 10,
      }));
    }
    return metrics;
  }, [localReviews, metrics, listingId]);

  const avgScore = useMemo(() => {
    if (localReviews.length > 0) {
      const sum = localReviews.reduce((acc, r) => acc + Number(r.rating ?? 5), 0);
      return sum / localReviews.length;
    }
    if (computedMetrics.length > 0) {
      const sum = computedMetrics.reduce((acc, m) => acc + (Number(m.score) || 0), 0);
      return sum / computedMetrics.length;
    }
    return null;
  }, [localReviews, computedMetrics]);

  const visibleReviews = showAll ? localReviews : localReviews.slice(0, 4);

  function handleSubmitted(created: GuestReviewResponse) {
    setLocalReviews((prev) => [created, ...prev.filter((r) => r.id !== created.id)]);
    setEligibility((prev) =>
      prev
        ? {
            ...prev,
            can_review: prev.eligible_bookings.filter(
              (b) => !b.already_reviewed && b.booking_reference !== created.booking_reference
            ).length > 0,
            already_reviewed: true,
            eligible_bookings: prev.eligible_bookings.map((b) =>
              b.booking_reference === created.booking_reference
                ? { ...b, already_reviewed: true, existing_review_id: created.id, existing_rating: created.rating }
                : b
            ),
          }
        : prev
    );
  }

  return (
    <div
      id="reviews"
      className={cn(
        "scroll-mt-[var(--navbar-pinned-anchor)] bg-card rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-border",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 min-w-0">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold text-foreground break-words">{heading}</h2>
          <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[color:var(--forest-green)] shrink-0" />
            100% verified reviews from confirmed Travel Ready Tours guests
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 min-w-0">
          {avgScore !== null && Number.isFinite(avgScore) && avgScore > 0 && (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex flex-col text-right min-w-0">
                <span className="text-sm font-bold text-primary">{ratingDescriptor(avgScore)}</span>
                <span className="text-xs text-muted-foreground">
                  {localReviews.length} verified {localReviews.length === 1 ? "review" : "reviews"}
                </span>
              </div>
              <div className="bg-primary text-primary-foreground w-12 h-12 shrink-0 flex items-center justify-center rounded-xl text-lg font-extrabold shadow-sm">
                {avgScore.toFixed(1)}
              </div>
            </div>
          )}

          {eligibility?.can_review && (
            <Button size="sm" onClick={() => setModalOpen(true)} className="gap-1.5">
              <PenLine className="w-3.5 h-3.5" />
              Write a Review
            </Button>
          )}
          {eligibility && !eligibility.can_review && eligibility.already_reviewed && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[var(--forest-green)]/10 text-[color:var(--forest-green)] border border-[var(--forest-green)]/25">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Reviewed
            </span>
          )}
        </div>
      </div>

      {computedMetrics.length > 0 && (
        <div className="mb-8 pb-8 border-b border-border/60">
          <h3 className="text-sm font-bold text-foreground mb-4">Categories:</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-y-4 gap-x-6 sm:gap-x-8">
            {computedMetrics.map((metric) => (
              <div key={metric.id}>
                <div className="flex justify-between gap-2 text-sm font-semibold text-foreground/85 mb-1.5">
                  <span>{metric.label}</span>
                  <span className="font-bold text-foreground">{metric.score.toFixed(1)}</span>
                </div>
                <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(0, (metric.score / 5) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {visibleReviews.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/25 p-6 text-center space-y-1.5">
          <MessageSquare className="w-6 h-6 text-muted-foreground/50 mx-auto" />
          <p className="text-sm font-semibold text-foreground">No verified guest reviews yet</p>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Reviews appear here after confirmed Travel Ready Tours guests share their experience.
          </p>
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 gap-4">
            {visibleReviews.map((review) => {
              const rawRating = Number(review.rating ?? 5);
              const starCount = Number.isFinite(rawRating)
                ? Math.max(1, Math.min(5, Math.round(rawRating)))
                : 5;
              const dateLabel = formatReviewDate(review.created_at);
              return (
                <div
                  key={review.id}
                  className="p-5 rounded-xl border border-border bg-muted/35 flex flex-col justify-between gap-3 hover:border-primary/20 transition-all"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-0.5">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={cn(
                              "w-3.5 h-3.5",
                              i < starCount ? "fill-accent text-accent" : "text-muted-foreground/30"
                            )}
                          />
                        ))}
                      </div>
                      {dateLabel && (
                        <span className="text-[11px] font-medium text-muted-foreground">{dateLabel}</span>
                      )}
                    </div>

                    {review.title && (
                      <h3 className="text-sm font-bold text-foreground break-words">{review.title}</h3>
                    )}

                    {review.quote && review.quote.trim().length > 0 ? (
                      <p className="text-sm text-foreground/80 leading-relaxed break-words">
                        &ldquo;{review.quote}&rdquo;
                      </p>
                    ) : (
                      <p className="text-xs italic text-muted-foreground">
                        Rated {starCount}.0 / 5.0 · {ratingDescriptor(starCount)}
                      </p>
                    )}

                    {review.category_ratings && Object.keys(review.category_ratings).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {Object.entries(review.category_ratings).map(([lbl, score]) => (
                          <span
                            key={lbl}
                            className="inline-flex items-center gap-1 rounded-full bg-background border border-border/70 px-2 py-0.5 text-[10px] font-semibold text-foreground/75"
                          >
                            {lbl}: <span className="text-primary font-bold">{Number(score).toFixed(1)}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-border/50">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-foreground">— {review.author}</span>
                      {review.verified !== false && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[color:var(--forest-green)]">
                          <CheckCircle2 className="w-3 h-3" />
                          {verifiedLabel}
                        </span>
                      )}
                    </div>

                    {review.vendor_reply && (
                      <div className="rounded-lg bg-background/80 border border-border/70 p-3 text-xs space-y-1">
                        <p className="font-bold text-primary text-[11px] uppercase tracking-wider">
                          Partner Response
                        </p>
                        <p className="text-foreground/80 leading-relaxed break-words">
                          {review.vendor_reply}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {localReviews.length > 4 && (
            <div className="mt-5 text-center">
              <Button variant="outline" size="sm" onClick={() => setShowAll((v) => !v)}>
                {showAll ? "Show fewer reviews" : `Show all ${localReviews.length} reviews`}
              </Button>
            </div>
          )}
        </>
      )}

      <ReviewModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        listingId={listingId}
        listingTitle={listingTitle}
        listingType={verifiedLabel}
        eligibleBookings={eligibility?.eligible_bookings}
        onSubmitted={handleSubmitted}
      />
    </div>
  );
}
