"use client";

import { useEffect, useState } from 'react';
import { ImageWithFallback } from '@/components/figma/ImageWithFallback';
import { Users, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { searchListings } from '@/lib/api/services';
import { normalizeListing, type UiListing } from '@/lib/mappers/listings';

export function ExperiencesCards() {
  const [experiences, setExperiences] = useState<UiListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchExperiences() {
      try {
        const response = await searchListings({
          listing_type: 'experience',
          per_page: 4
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
    <section className="py-20 px-8 bg-transparent">
      <div className="max-w-[1440px] mx-auto">
        <div className="text-center mb-14">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-3 font-bold">Unique Activities</p>
          <h2 className="text-primary mb-3 font-bold" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)' }}>
            Experiences
          </h2>
          <p className="text-foreground text-sm max-w-2xl mx-auto">
            Immerse yourself in authentic Sri Lankan adventures and create unforgettable memories
          </p>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 min-h-[400px]">
            <Loader2 className="w-10 h-10 text-primary animate-spin mb-4" />
            <p className="text-muted-foreground animate-pulse font-medium">Discovering experiences...</p>
          </div>
        ) : experiences.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
            {experiences.map((exp, index) => (
              <Link
                key={exp.id || index}
                href={`/browse?tab=Experiences&listingId=${exp.id}`}
                className="bg-white rounded-2xl overflow-hidden hover:shadow-xl hover:-translate-y-2 transition-all duration-300 group text-left border border-primary/5 block h-full flex flex-col"
              >
                <div className="h-48 overflow-hidden relative">
                  <ImageWithFallback
                    src={exp.image}
                    alt={exp.title}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  />
                </div>
                <div className="p-6 flex flex-col flex-grow">
                  <h3 className="text-primary text-lg mb-2 font-bold group-hover:text-primary/80 transition-colors line-clamp-1">{exp.title}</h3>
                  <p className="text-foreground text-sm leading-relaxed mb-4 line-clamp-2">{exp.description}</p>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mt-auto">
                    <Users className="w-4 h-4" />
                    <span className="font-bold">
                      {exp.groupSize ? `Up to ${exp.groupSize} people` : 'Group activity'}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-gray-50 rounded-2xl border-2 border-dashed border-primary/10">
            <p className="text-muted-foreground mb-4">No experiences found at the moment.</p>
            <button 
              onClick={() => window.location.reload()}
              className="text-primary font-bold hover:underline"
            >
              Try refreshing the page
            </button>
          </div>
        )}

        <div className="text-center">
          <Link href="/browse?tab=Experiences" className="bg-primary text-white px-12 py-4 rounded-full hover:bg-primary/90 transition-colors text-sm uppercase tracking-wide font-bold inline-block">
            More Experiences
          </Link>
        </div>
      </div>
    </section>
  );
}
