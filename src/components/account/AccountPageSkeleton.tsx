"use client";

import { cn } from "@/components/ui/utils";

/**
 * Themed placeholder used while Clerk resolves on /account and /saved.
 *
 * Deliberately not `bg-muted` blocks: muted is a warm grey that reads as a
 * dead area on the cream page. These use a faint navy wash on a card surface,
 * so the skeleton looks like the panels that are about to replace it.
 */
export function AccountShimmer({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-xl bg-primary/[0.07]",
        className
      )}
    />
  );
}

/** One card-shaped placeholder, matching the booking card's silhouette. */
export function AccountCardSkeleton() {
  return (
    <div className="bg-card rounded-2xl border border-border p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 space-y-3">
          <div className="flex items-center gap-2.5">
            <AccountShimmer className="h-6 w-28 rounded-full" />
            <AccountShimmer className="h-3 w-24" />
          </div>
          <div className="flex gap-5">
            <AccountShimmer className="h-4 w-36" />
            <AccountShimmer className="h-4 w-20" />
          </div>
        </div>
        <AccountShimmer className="h-6 w-24" />
      </div>
    </div>
  );
}

export function AccountCardSkeletonList({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: rows }).map((_, i) => (
        <AccountCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Grid of tile placeholders, matching the wishlist card silhouette. */
export function AccountTileSkeletonGrid({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-card rounded-2xl border border-border overflow-hidden"
        >
          <AccountShimmer className="aspect-[4/3] rounded-none" />
          <div className="p-4 space-y-2">
            <AccountShimmer className="h-3 w-20" />
            <AccountShimmer className="h-4 w-full" />
            <AccountShimmer className="h-4 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Whole-page placeholder while Clerk is still resolving the session. */
export function AccountPageSkeleton() {
  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="bg-card rounded-3xl border border-border p-6 sm:p-8 flex items-center gap-5 sm:gap-7">
        <AccountShimmer className="size-20 rounded-full shrink-0" />
        <div className="flex-1 space-y-3">
          <AccountShimmer className="h-3 w-24" />
          <AccountShimmer className="h-8 w-56" />
          <AccountShimmer className="h-4 w-40" />
        </div>
      </div>

      <div className="mt-12 space-y-5">
        <AccountShimmer className="h-7 w-44" />
        <AccountCardSkeletonList rows={2} />
      </div>
    </main>
  );
}
