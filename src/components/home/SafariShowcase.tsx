"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { searchListings } from '@/lib/api/services';
import { normalizeListing, type UiListing } from '@/lib/mappers/listings';
import { SafariSequence, SafariHeading } from '@/components/home/SafariSequence';
import { SafariBackdrop } from '@/components/home/SafariBackdrop';

/**
 * How many safaris ride in the sequence. Each one gets the full pinned stage
 * for a beat, so this is a handful of highlights rather than the catalogue —
 * /browse?tab=Safaris is where the full list lives.
 */
const SEQUENCE_COUNT = 5;

/**
 * The section around the sequence.
 *
 * It has no intro of its own: the section begins immediately at the pinned
 * stage, and the heading is rendered INSIDE that stage by SafariSequence. It
 * used to sit here, above the pin, in a py-32 block — which gave it most of a
 * screen to itself and made the heading and the imagery read as two unrelated
 * sections stacked on each other.
 *
 * The heading is still needed in the two branches that never reach the stage —
 * loading and empty — so those render it directly.
 */
export function SafariShowcase() {
  const [safaris, setSafaris] = useState<UiListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchSafaris() {
      try {
        const response = await searchListings({
          listing_type: 'safari',
          is_active: true,
          per_page: SEQUENCE_COUNT,
        });

        const normalizedSafaris = response.listings.map((listing) =>
          normalizeListing(listing)
        );

        setSafaris(normalizedSafaris);
      } catch (error) {
        console.error('Failed to fetch safaris:', error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchSafaris();
  }, []);

  return (
    /* No padding: the pinned stage is the first thing in the section, so any
       vertical padding here would put a strip of empty cream above it.
       No overflow-hidden and no transform either — either one would make this
       the containing block for the sequence's sticky pane and the pin would
       silently stop working. */
    /* `isolate` makes this a stacking context, which is what lets the backdrop
       sit at a negative z-index: it then paints after this element's own
       background and before every piece of content, with no need to add a
       z-index to anything else. isolation creates no containing block and has
       no effect on sticky positioning — unlike the overflow this section must
       never carry. */
    <section className="relative isolate bg-background">
      {/* Outlined safari shapes, drifting behind everything. It clips itself
          rather than the section clipping it — see the note in SafariBackdrop
          for why an overflow on this element would unpin the sequence. */}
      <SafariBackdrop />

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-40">
          <SafariHeading className="mb-16" />
          <Loader2 className="mb-6 h-12 w-12 animate-spin text-primary" />
          <p className="animate-pulse text-lg font-medium tracking-wide text-primary/60">
            Tracking wildlife expeditions...
          </p>
        </div>
      ) : safaris.length > 0 ? (
        <SafariSequence safaris={safaris} />
      ) : (
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-24">
          <SafariHeading className="mb-16" />
          <div className="rounded-3xl border-2 border-dashed border-primary/10 bg-primary/5 py-20 text-center">
            <p className="mb-6 text-lg text-primary/60">
              No safari expeditions available at the moment.
            </p>

            <Link
              href="/browse?tab=Safaris"
              className="font-bold text-primary underline-offset-4 hover:underline"
            >
              Browse all safari experiences
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
