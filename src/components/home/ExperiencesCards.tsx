"use client";

import { useEffect, useState } from 'react';
import { ImageWithFallback } from '@/components/figma/ImageWithFallback';
import { Users, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { searchListings } from '@/lib/api/services';
import { normalizeListing, type UiListing } from '@/lib/mappers/listings';
import { Reveal, RevealGroup, RevealItem, cardImageZoomClass } from '@/components/motion/Reveal';
import { ExperienceAccordion, ACCORDION_MAX_PANELS } from '@/components/home/ExperienceAccordion';
import { useIsAtLeast } from '@/components/motion/useIsAtLeast';

/** Below this the accordion's collapsed strips crowd out the expanded panel, so
 *  the section falls back to the scrollable card row instead. */
const ACCORDION_MIN_WIDTH = 768;

/**
 * The original horizontal scroll-snap strip. Still the mobile presentation:
 * native overflow scrolling gives touch-drag for free and the right-edge
 * gradient hints there is more to swipe to.
 */
function ExperienceStrip({ experiences }: { experiences: UiListing[] }) {
  return (
    <div className="relative mb-12">
      <RevealGroup className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-4 -mx-8 px-8 [scrollbar-width:thin]">
        {experiences.map((exp, index) => (
          <RevealItem
            key={exp.id || index}
            kind="right"
            distance={40}
            className="snap-start shrink-0 w-[78vw] sm:w-[20rem] lg:w-[22rem]"
          >
            <Link
              href={`/browse?tab=Experiences&listingId=${exp.id}`}
              className="group relative block h-[26rem] rounded-2xl overflow-hidden border border-accent/20 hover:shadow-2xl hover:shadow-black/30 transition-[box-shadow,transform] duration-300 ease-out hover:-translate-y-1 motion-reduce:transform-none"
            >
              {/* Image fills the whole tile — an editorial/streaming-tile
                  treatment, versus Packages' text-below-image cards. */}
              <ImageWithFallback
                src={exp.image}
                alt={exp.title}
                className={`absolute inset-0 w-full h-full object-cover ${cardImageZoomClass}`}
              />
              {/* Scrim keeps the overlaid copy legible over any photo. */}
              <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/40 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6">
                <h3 className="text-white text-xl font-bold mb-2 line-clamp-2 drop-shadow">
                  {exp.title}
                </h3>
                {/* Clamped to one line at rest, opening to three on hover. */}
                <p className="text-white/85 text-sm leading-relaxed line-clamp-1 group-hover:line-clamp-3 transition-all duration-300">
                  {exp.description}
                </p>
                <div className="flex items-center gap-2 text-xs text-accent mt-3 font-bold uppercase tracking-wider">
                  <Users className="w-4 h-4" />
                  <span>
                    {exp.groupSize ? `Up to ${exp.groupSize} people` : 'Group activity'}
                  </span>
                </div>
              </div>
            </Link>
          </RevealItem>
        ))}
      </RevealGroup>
      {/* Fade hinting at more content. pointer-events-none so it never
          intercepts the swipe. */}
      <div className="pointer-events-none absolute right-0 top-0 bottom-4 w-16 bg-gradient-to-l from-primary to-transparent" />
    </div>
  );
}

export function ExperiencesCards() {
  const [experiences, setExperiences] = useState<UiListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const canUseAccordion = useIsAtLeast(ACCORDION_MIN_WIDTH);

  useEffect(() => {
    async function fetchExperiences() {
      try {
        const response = await searchListings({
          listing_type: 'experience',
          /* Enough to fill the accordion; the strip simply shows them all. */
          per_page: ACCORDION_MAX_PANELS
        });

        const normalizedExperiences = response.listings.map(listing => normalizeListing(listing));
        setExperiences(normalizedExperiences);
      } catch (error) {
        console.error('Failed to fetch experiences:', error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchExperiences();
  }, []);

  return (
    <section className="py-20 px-8 bg-primary">
      <div className="max-w-[1440px] mx-auto">
        <Reveal className="text-center mb-14">
          <p className="text-xs uppercase tracking-[0.2em] text-accent mb-3 font-bold">Unique Activities</p>
          <h2 className="text-secondary-foreground mb-3 font-bold" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)' }}>
            Experiences
          </h2>
          <p className="text-secondary-foreground/70 text-sm max-w-2xl mx-auto">
            Immerse yourself in authentic Sri Lankan adventures and create unforgettable memories
          </p>
        </Reveal>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 min-h-[400px]">
            <Loader2 className="w-10 h-10 text-accent animate-spin mb-4" />
            <p className="text-primary-foreground/60 animate-pulse font-medium">Discovering experiences...</p>
          </div>
        ) : experiences.length > 0 ? (
          canUseAccordion ? (
            <ExperienceAccordion experiences={experiences} />
          ) : (
            <ExperienceStrip experiences={experiences} />
          )
        ) : (
          <div className="text-center py-20 bg-primary rounded-2xl border-2 border-dashed border-accent/20">
            <p className="text-secondary-foreground/70 mb-4">No experiences found at the moment.</p>
            <button
              onClick={() => window.location.reload()}
              className="text-primary font-bold hover:underline"
            >
              Try refreshing the page
            </button>
          </div>
        )}

        <Reveal className="text-center">
          <Link href="/browse?tab=Experiences" className="bg-accent text-accent-foreground px-12 py-4 rounded-full hover:bg-accent/90 transition-[background-color,box-shadow,transform] duration-300 ease-out hover:-translate-y-0.5 motion-reduce:transform-none text-sm uppercase tracking-wide font-bold inline-block shadow-lg hover:shadow-xl hover:shadow-accent/20">
            More Experiences
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
