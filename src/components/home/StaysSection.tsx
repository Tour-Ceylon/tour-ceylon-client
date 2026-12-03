"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { searchListings } from "@/lib/api/services";
import { useReadySignal } from "@/context/SplashContext";
import {
  formatCurrency,
  normalizeListing,
  type UiListing,
} from "@/lib/mappers/listings";
import {
  StaysHeading,
  StaysShowcase,
  type StayShowcaseItem,
} from "@/components/home/StaysShowcase";

/**
 * The homepage's stays section: a DARK, full-width band that fetches stays and
 * maps them onto <StaysShowcase>'s items.
 *
 * ALL THE LAYOUT AND MOTION IS IN StaysShowcase. The mapping below is the only
 * stay-specific code, and the data fetching is untouched from the four-card
 * grid this ultimately replaced: same endpoint, same `per_page`, same routes.
 *
 * THE SECTION'S NAVY IS `bg-primary` — the same token the transfers section
 * directly below uses, so the two agree exactly. The cream-to-navy boundary at
 * the top is a plain edge: no border, no shadow, no rounding. The bottom
 * carries 10vh of padding so this band does not merge into the transfers band
 * beneath it.
 *
 * NO `overflow` AND NO `transform` ANYWHERE ON THIS SECTION. Either one would
 * make it the containing block for the showcase's sticky stage and the pin
 * would silently stop working.
 */

/** Up to MAX_STAYS (5) ride the showcase; asking for exactly that many keeps
 *  the API call and the display cap in lockstep. */
const STAYS_PER_PAGE = 5;

/** The stay's own detail page — same route every other homepage section's
 *  listing cards link to (PackageCarousel, TripQuiz, FeaturedShowcase, ...). */
const stayHref = (id: string) => `/detail/${id}`;
const ALL_STAYS_HREF = "/browse?tab=Stays";

/**
 * Does this look like a street address rather than a town?
 *
 * The feed puts whatever the property typed into `short_location`, and at least
 * one stay has "No. 10 Glenfall Road" there. `city`, `district` and
 * `destination.name` all carry the same string for that record, so there is no
 * cleaner town to fall back to — this only decides whether to show the pin and
 * call it a place, or to leave the line off rather than label an address as a
 * town.
 */
function looksLikeStreetAddress(value: string): boolean {
  return /^\s*(no\.?\s*)?\d|\b(road|street|lane|avenue|drive|mawatha|rd|st)\b/i.test(
    value
  );
}

/**
 * The stay's ONE photograph: its cover image, falling back to the first gallery
 * item, and NULL when it has neither.
 *
 * NULL IS DELIBERATE. `normalizeListing` substitutes one shared stock
 * photograph into `image` for any listing without a picture, and `hasImage` is
 * how it reports having done so. Returning null makes the showcase draw its
 * navy placeholder instead, so a stay with no photo looks deliberately bare
 * rather than looking like every other stay with no photo.
 */
function stayPhoto(stay: UiListing): string | null {
  if (stay.hasImage && stay.image) return stay.image;
  const fromGallery = stay.mediaGallery.find((media) => Boolean(media.url));
  return fromGallery?.url ?? null;
}

function toItem(stay: UiListing): StayShowcaseItem {
  const location = String(stay.location ?? "").trim();
  const showLocation = Boolean(location) && !looksLikeStreetAddress(location);

  return {
    id: stay.id,
    title: stay.title,
    town: showLocation ? location : undefined,
    /* formatCurrency owns the currency, so LKR prints "LKR 100" and USD prints
       "$150". Never a hardcoded symbol — one of these four stays is priced in
       LKR while its listing's base currency is USD. */
    priceLabel:
      stay.price > 0
        ? formatCurrency(stay.price, stay.baseCurrency)
        : undefined,
    photo: stayPhoto(stay),
    href: stayHref(stay.id),
  };
}

export function StaysSection() {
  const [stays, setStays] = useState<UiListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const signalReady = useReadySignal("staysReady");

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
        /* In `finally`, so a FAILED fetch reports ready too - see the identical
           note in PackagesSection. */
        signalReady();
      }
    }

    fetchStays();
  }, [signalReady]);

  const items = useMemo(() => stays.map(toItem), [stays]);

  /* The loading and empty branches need their own padding and content column;
     the showcase branch does not, because its first child is the pinned
     wrapper, and any padding-top here would put a strip of empty navy above
     it. */
  if (isLoading) {
    return (
      <section id="stays" className="relative bg-primary px-8 pb-[10vh] pt-24">
        <div className="mx-auto max-w-[1440px]">
          <StaysHeading className="mb-16" />
          <div className="flex min-h-[320px] flex-col items-center justify-center">
            <Loader2 className="mb-4 h-10 w-10 animate-spin text-accent" />
            <p className="animate-pulse font-medium text-white/60">
              Finding perfect stays...
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section id="stays" className="relative bg-primary px-8 pb-[10vh] pt-24">
        <div className="mx-auto max-w-[1440px]">
          <StaysHeading className="mb-16" />
          <div className="rounded-2xl border border-dashed border-white/15 py-20 text-center">
            <p className="mb-6 text-white/60">
              No stays found at the moment.
            </p>
            <Link
              href={ALL_STAYS_HREF}
              className="font-bold text-accent underline-offset-4 hover:underline"
            >
              Browse all stays
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    /* NO padding anywhere on this element: the pinned stage, the vertical
       list and the single-card layout all size and pad themselves (and all
       three paint their own black background), so any padding here would
       either leave a strip of mismatched background or shift where the
       stage pins. */
    <section id="stays" className="relative" style={{ backgroundColor: "#000" }}>
      <StaysShowcase
        items={items}
        moreHref={ALL_STAYS_HREF}
        moreLabel="View all stays"
      />
    </section>
  );
}
