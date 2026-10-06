"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/components/ui/utils";

/**
 * Loading placeholders that mirror the layout they stand in for.
 *
 * WHY SHAPED, NOT SPUN. A spinner tells you to wait; a skeleton tells you what
 * is coming and reserves the space it will take, so the page does not jump when
 * the data lands. The browse and packages lists already did this by hand (two
 * near-identical inline blocks); the detail pages did not — they showed a
 * centred spinner and then slammed a full page into place. These are built from
 * the same `Skeleton` primitive and the same card chrome as the real thing, so
 * the placeholder and the content occupy the same box.
 */

/** One result card, grid or list orientation, matching ResultCard's shape. */
export function SkeletonCard({
  viewMode = "grid",
  className,
}: {
  viewMode?: "grid" | "list";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "space-y-4",
        viewMode === "list" && "flex gap-5 space-y-0",
        className
      )}
    >
      <Skeleton
        className={cn(
          viewMode === "grid"
            ? "aspect-[4/3] rounded-3xl w-full"
            : "w-56 h-40 shrink-0 rounded-2xl"
        )}
      />
      <div className="flex-1 space-y-3 pt-1">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </div>
  );
}

/** A grid or list of result cards. */
export function SkeletonCardGrid({
  count = 6,
  viewMode = "grid",
  className,
}: {
  count?: number;
  viewMode?: "grid" | "list";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "gap-6",
        viewMode === "grid"
          ? "grid sm:grid-cols-2 xl:grid-cols-3"
          : "flex flex-col",
        className
      )}
    >
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} viewMode={viewMode} />
      ))}
    </div>
  );
}

/** A stack of text rows, for review lists, itinerary days and similar. */
export function SkeletonList({
  rows = 4,
  className,
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <div className={cn("space-y-4", className)}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-start gap-4">
          <Skeleton className="size-12 rounded-full shrink-0" />
          <div className="flex-1 space-y-2 pt-1">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3.5 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * A whole detail page: the hero banner, the section tabs, the content column
 * and the booking sidebar. Mirrors the shared DetailHero + two-column grid, so
 * the real page lands in the same place the skeleton held.
 */
export function SkeletonDetailPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
        <Skeleton className="h-4 w-32 mb-6" />

        {/* Hero banner */}
        <Skeleton className="w-full aspect-[21/9] rounded-3xl mb-6" />

        <div className="grid lg:grid-cols-3 gap-8 mt-6">
          <div className="lg:col-span-2 space-y-8">
            {/* Section tabs */}
            <Skeleton className="h-14 w-full rounded-xl" />

            {[0, 1].map((i) => (
              <div
                key={i}
                className="bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border space-y-4"
              >
                <Skeleton className="h-7 w-48" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ))}
          </div>

          {/* Booking sidebar */}
          <div className="bg-card rounded-3xl border border-border p-6 shadow-xl shadow-primary/10 space-y-5 h-max">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-10 w-40" />
            <Skeleton className="h-px w-full" />
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
