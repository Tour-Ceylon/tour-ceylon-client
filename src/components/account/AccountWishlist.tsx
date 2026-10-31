"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart, Loader2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/utils";
import { EmptyState, ErrorState } from "@/components/states";
import { AccountTileSkeletonGrid } from "@/components/account/AccountPageSkeleton";
import { cardImageZoomClass } from "@/components/motion/Reveal";
import { ApiError } from "@/lib/api/client";
import { getWishlist, toggleWishlistItem } from "@/lib/api/services";
import { packageToCardView } from "@/lib/mappers/packages";
import type { WishlistItemType } from "@/lib/api/types";

/* ── normalisation ──────────────────────────────────────────────────────────
   GET /wishlist returns two buckets of RAW table rows — `packages` from the
   Packages table and `destinations` from the Listings table — selected with
   "*" and typed server-side as `list[dict]`. There is no response schema, so
   the column names are not guaranteed. Packages go through the existing
   packageToCardView(), which already probes name/title, cover_image/cover and
   base_price/from_price. Listings rows get the same treatment inline, reading
   the field names used elsewhere in the client's listing mappers.

   Anything we cannot resolve degrades to a placeholder rather than throwing —
   a wishlist row with an odd shape should still be removable. */

const PLACEHOLDER_IMAGE =
  "https://images.unsplash.com/photo-1527631746610-bca00a040d60?auto=format&fit=crop&w=800&q=80";

interface WishlistCardView {
  id: string;
  itemType: WishlistItemType;
  name: string;
  subtitle: string;
  image: string;
  price: number | null;
  currency: string;
  href: string;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/** Pull an image URL out of whatever shape the row uses for media. */
function resolveImage(row: Record<string, unknown>): string {
  const direct =
    asString(row.image) ??
    asString(row.image_url) ??
    asString(row.thumbnail) ??
    asString(row.hero_image) ??
    asString(row.cover);
  if (direct) return direct;

  const cover = row.cover_image;
  if (cover && typeof cover === "object") {
    const url =
      asString((cover as Record<string, unknown>).url) ??
      asString((cover as Record<string, unknown>).secure_url);
    if (url) return url;
  }

  const gallery = row.gallery ?? row.media;
  if (Array.isArray(gallery) && gallery.length) {
    const first = gallery[0];
    if (first && typeof first === "object") {
      const url =
        asString((first as Record<string, unknown>).url) ??
        asString((first as Record<string, unknown>).secure_url);
      if (url) return url;
    }
  }

  return PLACEHOLDER_IMAGE;
}

function packageRowToCard(row: Record<string, unknown>): WishlistCardView {
  const view = packageToCardView(row);
  const image = view.image || resolveImage(row);
  return {
    id: String(row.id ?? view.id ?? ""),
    itemType: "tour_package",
    name: view.name || "Saved package",
    subtitle: view.route || view.durationLabel || "Tour package",
    image,
    price: view.basePrice || asNumber(row.base_price) || null,
    currency: asString(row.base_currency) ?? asString(row.currency) ?? "USD",
    href: `/packages/${String(row.id ?? "")}`,
  };
}

function listingRowToCard(row: Record<string, unknown>): WishlistCardView {
  const id = String(row.id ?? "");
  return {
    id,
    // The server files Listings rows under the "destination" item type, so the
    // toggle call must send that back verbatim to match the saved row.
    itemType: "destination",
    name: asString(row.title) ?? asString(row.name) ?? "Saved listing",
    subtitle:
      asString(row.listing_type) ??
      asString(row.category) ??
      asString(row.summary) ??
      "Listing",
    image: resolveImage(row),
    price:
      asNumber(row.base_price) ??
      asNumber(row.price) ??
      asNumber(row.from_price) ??
      null,
    currency: asString(row.base_currency) ?? asString(row.currency) ?? "USD",
    href: `/detail/${id}`,
  };
}

function formatPrice(price: number | null, currency: string) {
  if (price === null) return null;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(price);
  } catch {
    return `${currency} ${price.toFixed(0)}`;
  }
}

/* ── section ────────────────────────────────────────────────────────────── */

export function AccountWishlist() {
  const [items, setItems] = useState<WishlistCardView[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getWishlist();
      const packages = (data?.packages ?? []).map(packageRowToCard);
      const destinations = (data?.destinations ?? []).map(listingRowToCard);
      setItems([...packages, ...destinations].filter((item) => item.id));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "We could not load your saved items."
      );
      setItems(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const remove = async (item: WishlistCardView) => {
    setRemovingId(item.id);
    setRemoveError(null);
    try {
      await toggleWishlistItem(item.id, item.itemType);
      // Toggle succeeded — drop it locally rather than refetching the list.
      setItems((current) =>
        (current ?? []).filter((existing) => existing.id !== item.id)
      );
    } catch (err) {
      setRemoveError(
        err instanceof ApiError
          ? err.message
          : `Could not remove "${item.name}".`
      );
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <section aria-labelledby="account-wishlist-heading">
      <div className="mb-6">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[color:var(--gold-deep-text)] mb-1.5">
          Your wishlist
        </p>
        <h2
          id="account-wishlist-heading"
          className="text-2xl sm:text-3xl font-black tracking-tight text-primary"
        >
          Saved items
        </h2>
        <span className="mt-2 block h-px w-12 bg-[color:var(--gold-deep)]" />
      </div>

      {isLoading && <AccountTileSkeletonGrid count={3} />}

      {!isLoading && error && (
        <ErrorState
          title="Could not load saved items"
          description={error}
          actions={
            <Button onClick={() => void load()} variant="outline">
              Try again
            </Button>
          }
        />
      )}

      {!isLoading && !error && (items?.length ?? 0) === 0 && (
        <EmptyState
          icon={Heart}
          title="Nothing saved yet"
          description="Tap the heart on any package or stay to keep it here for later."
          actions={
            <Button asChild>
              <Link href="/browse">Start browsing</Link>
            </Button>
          }
        />
      )}

      {!isLoading && !error && !!items?.length && (
        <>
          {removeError && (
            <p
              role="alert"
              className="mb-5 rounded-2xl border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm font-medium text-destructive"
            >
              {removeError}
            </p>
          )}

          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 list-none p-0 m-0">
            {items.map((item) => {
              const price = formatPrice(item.price, item.currency);
              const isRemoving = removingId === item.id;
              return (
                <li
                  key={`${item.itemType}-${item.id}`}
                  className={cn(
                    "group bg-card rounded-2xl border border-border overflow-hidden",
                    // Mirrors the package/stay card hover: lift, deepen the
                    // shadow, warm the border.
                    "transition-[transform,box-shadow,border-color] duration-300 ease-out",
                    "hover:-translate-y-[3px] hover:shadow-xl hover:border-[color:var(--gold-deep)]/35",
                    "motion-reduce:transform-none motion-reduce:transition-none"
                  )}
                >
                  <Link href={item.href} className="block no-underline">
                    <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className={cn("object-cover", cardImageZoomClass)}
                        unoptimized
                      />
                    </div>
                    <div className="p-5">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground mb-1.5">
                        {item.subtitle}
                      </p>
                      <h3 className="text-primary text-lg font-bold leading-tight line-clamp-2">
                        {item.name}
                      </h3>
                      {price && (
                        <div className="mt-4 pt-3 border-t border-primary/10">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground mb-0.5">
                            From
                          </p>
                          <p className="text-xl font-bold text-primary tabular-nums leading-none">
                            {price}
                          </p>
                        </div>
                      )}
                    </div>
                  </Link>

                  <div className="px-5 pb-5">
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full border-border text-muted-foreground hover:text-destructive hover:border-destructive/40 hover:bg-destructive/5 hover:translate-y-0 font-bold uppercase tracking-widest text-[10px]"
                      onClick={() => void remove(item)}
                      disabled={isRemoving}
                      aria-label={`Remove ${item.name} from saved items`}
                    >
                      {isRemoving ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Trash2 className="size-4" />
                      )}
                      {isRemoving ? "Removing…" : "Remove"}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
