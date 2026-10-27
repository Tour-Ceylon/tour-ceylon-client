"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, MapPin } from "lucide-react";
import { searchListings } from "@/lib/api/services";
import {
  formatCurrency,
  normalizeListing,
  type UiListing,
} from "@/lib/mappers/listings";
import { WheelShowcase, type WheelItem } from "@/components/home/WheelShowcase";

/**
 * The homepage's stays section: a thin wrapper that fetches stays and maps them
 * onto <WheelShowcase>'s generic items.
 *
 * ALL THE LAYOUT AND MOTION IS IN WheelShowcase, which knows nothing about
 * stays — the mapping below is the only stay-specific code, which is what lets
 * the same panel be reused for rooms later. The data fetching is untouched from
 * the four-card grid this replaced: same endpoint, same `per_page`, same
 * routes.
 */

/** Unchanged from the grid this replaced — four stays, which is inside the
 *  wheel's useful 3-to-8 range. */
const STAYS_PER_PAGE = 4;

/** The routes the old cards used, kept exactly. */
const stayHref = (id: string) => `/browse?tab=Stays&listingId=${id}`;
const ALL_STAYS_HREF = "/browse?tab=Stays";

/**
 * Does this look like a street address rather than a town?
 *
 * The feed puts whatever the property typed into `short_location`, and at least
 * one stay has "No. 10 Glenfall Road" there. `city`, `district` and
 * `destination.name` all carry the same string for that record, so there is no
 * cleaner town to fall back to — this only decides whether to show a pin icon
 * and call it a location, or to leave the line off rather than label an address
 * as a town.
 */
function looksLikeStreetAddress(value: string): boolean {
  return /^\s*(no\.?\s*)?\d|\b(road|street|lane|avenue|drive|mawatha|rd|st)\b/i.test(
    value
  );
}

/**
 * A stay's photographs, best first.
 *
 * DELIBERATELY EMPTY when the stay has none of its own. `normalizeListing`
 * substitutes one shared stock photograph into `image` for any listing without
 * a picture, and `hasImage` is how it reports having done so — the Safari
 * section shipped with three slides showing the same borrowed photo before that
 * flag existed. Returning nothing here makes the showcase draw its placeholder
 * instead, so a stay with no photo looks deliberately bare rather than looking
 * like every other stay with no photo.
 */
function stayImages(stay: UiListing): string[] {
  if (!stay.hasImage) return [];
  const urls = [stay.image];
  for (const media of stay.mediaGallery) {
    if (media.url && !urls.includes(media.url)) urls.push(media.url);
  }
  return urls.slice(0, 2);
}

function toItem(stay: UiListing): WheelItem {
  const location = String(stay.location ?? "").trim();
  const showLocation = Boolean(location) && !looksLikeStreetAddress(location);

  return {
    id: stay.id,
    title: stay.title,
    /* The pin and the town. Omitted rather than shown when the feed gave us a
       street address — see looksLikeStreetAddress. */
    subtitle: undefined,
    meta: showLocation ? (
      <span className="inline-flex items-center gap-1.5">
        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {location}
      </span>
    ) : undefined,
    /* formatCurrency owns the currency, so LKR prints "LKR 100" and USD prints
       "$150". Never a hardcoded symbol — one of these four stays is priced in
       LKR while its listing's base currency is USD. */
    price:
      stay.price > 0
        ? `From ${formatCurrency(stay.price, stay.baseCurrency)} / night`
        : undefined,
    chips: stay.highlights,
    images: stayImages(stay),
    href: stayHref(stay.id),
  };
}

export function StaysSection() {
  const [stays, setStays] = useState<UiListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchStays() {
      try {
        const response = await searchListings({
          listing_type: "hotel",
          per_page: STAYS_PER_PAGE,
        });

        const normalizedStays = response.listings.map((listing) =>
          normalizeListing(listing)
        );
        setStays(normalizedStays);
      } catch (error) {
        console.error("Failed to fetch stays:", error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchStays();
  }, []);

  const items = useMemo(() => stays.map(toItem), [stays]);

  return (
    <section className="bg-background px-8 py-20">
      <div className="mx-auto max-w-[1440px]">
        {isLoading ? (
          <div className="flex min-h-[400px] flex-col items-center justify-center py-20">
            <Loader2 className="mb-4 h-10 w-10 animate-spin text-primary" />
            <p className="animate-pulse font-medium text-muted-foreground">
              Finding perfect stays...
            </p>
          </div>
        ) : items.length > 0 ? (
          <WheelShowcase
            items={items}
            eyebrow="Accommodation"
            heading="Stays"
            ctaLabel="View stay"
            moreHref={ALL_STAYS_HREF}
            moreLabel="More Stays"
          />
        ) : (
          <div className="rounded-2xl border-2 border-dashed border-primary/10 bg-card py-20 text-center">
            <p className="mb-4 text-muted-foreground">
              No stays found at the moment.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="font-bold text-primary hover:underline"
            >
              Try refreshing the page
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
