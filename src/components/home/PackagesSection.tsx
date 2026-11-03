"use client";

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { getClientPackages } from '@/lib/api/services';
import { useReadySignal } from '@/context/SplashContext';
import { packageToCardView, type PackageCardView } from '@/lib/mappers/packages';
import { Reveal } from '@/components/motion/Reveal';
import { FeaturedShowcase } from '@/components/home/FeaturedShowcase';
import { ShowcaseReveal } from '@/components/home/ShowcaseReveal';

/**
 * How many packages ride in the showcase. Small on purpose: each one gets a
 * full-bleed photo and its own turn in the rotation, so this is a first
 * impression rather than an index.
 *
 * SELECTION is currently just the first few the API returns. There is no rating
 * or `is_featured` flag on PackageResponse yet; when one lands, sort on it here
 * rather than in the showcase, which takes whatever it is handed.
 */
const SHOWCASE_COUNT = 6;

/**
 * The homepage's packages section is the showcase and nothing else.
 *
 * It used to carry a second half — a uniform grid of every package under the
 * showcase — and that was removed deliberately: browsing the full catalogue is
 * what /packages is for, and the "Explore More Packages" button below is the
 * route to it. Duplicating the catalogue here made the homepage read as two
 * competing packages sections stacked on each other. If a grid is ever wanted
 * back, it belongs on /packages, not here.
 */
export function PackagesSection() {
  const [packages, setPackages] = useState<PackageCardView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const signalReady = useReadySignal('packagesReady');

  useEffect(() => {
    async function fetchPackages() {
      try {
        const data = await getClientPackages();
        setPackages(data.slice(0, SHOWCASE_COUNT).map(pkg => packageToCardView(pkg)));
      } catch (error) {
        console.error('Failed to fetch packages:', error);
      } finally {
        setIsLoading(false);
        /* In `finally`, so a FAILED fetch reports ready too. "Ready" here means
           "this section has stopped loading", not "this section has data" - the
           splash screen must never outlive a broken API, and the empty state
           below is a perfectly good thing to reveal. */
        signalReady();
      }
    }

    fetchPackages();
  }, [signalReady]);

  return (
    /* The horizontal padding lives on the inner wrappers rather than the
       section, because the showcase has to reach the viewport's edges: its
       reveal ends at full-bleed, and it cannot get there from inside a padded,
       max-width container. Everything else stays in the 1440px column. */
    <section id="packages" className="py-20 bg-background">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <Reveal className="text-center mb-14">
          <p className="text-xs uppercase tracking-[0.2em] text-accent mb-3 font-bold">Discover</p>
          <div className="w-12 h-[2px] bg-accent mx-auto mb-6"></div>
          <h2 className="text-primary mb-3 font-bold" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)' }}>
            Tour Packages
          </h2>
          <p className="text-muted-foreground text-sm max-w-2xl mx-auto">
            Carefully crafted journeys showcasing the best of Sri Lanka&apos;s heritage, nature, and culture
          </p>
        </Reveal>
      </div>

      {isLoading ? (
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-16 flex min-h-[400px] flex-col items-center justify-center py-20">
            <Loader2 className="w-10 h-10 text-primary animate-spin mb-4" />
            <p className="text-muted-foreground animate-pulse">Loading amazing tours...</p>
          </div>
        </div>
      ) : packages.length > 0 ? (
        /* The showcase itself is untouched; the wrapper pins the section and
           drives the staged reveal inside it. */
        <ShowcaseReveal>
          <FeaturedShowcase packages={packages} />
        </ShowcaseReveal>
      ) : (
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-16 rounded-2xl border-2 border-dashed border-primary/10 bg-card py-20 text-center">
            <p className="text-muted-foreground mb-4">No packages found at the moment.</p>
            <button
              onClick={() => window.location.reload()}
              className="text-primary font-bold hover:underline"
            >
              Try refreshing the page
            </button>
          </div>
        </div>
      )}

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <Reveal className="text-center">
          <Link href="/packages" className="bg-primary text-white px-12 py-4 rounded-full hover:bg-primary/90 transition-[background-color,box-shadow,transform] duration-300 ease-out text-sm uppercase tracking-widest font-bold inline-block shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 motion-reduce:transform-none">
            Explore More Packages
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
