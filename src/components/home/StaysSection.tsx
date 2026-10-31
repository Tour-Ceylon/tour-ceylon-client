"use client";

import { useEffect, useState } from 'react';
import { ImageWithFallback } from '@/components/figma/ImageWithFallback';
import { MapPin, Star, Wifi, Coffee, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { searchListings } from '@/lib/api/services';
import { normalizeListing, type UiListing } from '@/lib/mappers/listings';
import { Reveal, RevealGroup, RevealItem, cardImageZoomClass } from '@/components/motion/Reveal';

export function StaysSection() {
  const [stays, setStays] = useState<UiListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchStays() {
      try {
        const response = await searchListings({
          listing_type: 'hotel',
          per_page: 4
        });
        
        const normalizedStays = response.listings.map(listing => normalizeListing(listing));
        setStays(normalizedStays);
      } catch (error) {
        console.error('Failed to fetch stays:', error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchStays();
  }, []);

  return (
    <section className="py-20 px-8 bg-muted">
      <div className="max-w-[1440px] mx-auto">
        <Reveal className="text-center mb-14">
          <p className="text-xs uppercase tracking-[0.2em] text-accent mb-3 font-bold">Accommodation</p>
          <div className="w-12 h-[2px] bg-accent mx-auto mb-6"></div>
          <h2 className="text-primary mb-3 font-bold" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)' }}>
            Stays
          </h2>
          <p className="text-muted-foreground text-sm max-w-2xl mx-auto">
            Comfortable and authentic accommodations across Sri Lanka's most beautiful destinations
          </p>
        </Reveal>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 min-h-[400px]">
            <Loader2 className="w-10 h-10 text-primary animate-spin mb-4" />
            <p className="text-muted-foreground animate-pulse font-medium">Finding perfect stays...</p>
          </div>
        ) : stays.length > 0 ? (
          /* Uneven masonry: alternating image heights plus a vertical offset on
             odd cards break the uniform row that made this look like Packages.
             `items-start` lets each card keep its own height. Collapses to one
             column below md, where the offsets and height variation drop away. */
          <RevealGroup className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12 items-start">
            {stays.map((stay, index) => {
              const tall = index % 2 === 0;
              return (
                <RevealItem
                  key={stay.id || index}
                  kind="scale"
                  className={tall ? '' : 'lg:mt-12'}
                >
                  <Link
                    href={stay.id ? `/detail/${stay.id}` : "/browse?tab=Stays"}
                    className="group relative block rounded-2xl overflow-hidden border border-primary/5 bg-card hover:shadow-2xl hover:-translate-y-1 transition-[transform,box-shadow] duration-300 ease-out motion-reduce:transform-none"
                  >
                    <div className={`relative overflow-hidden ${tall ? 'h-80' : 'h-60'}`}>
                      <ImageWithFallback
                        src={stay.image}
                        alt={stay.title}
                        className={`w-full h-full object-cover ${cardImageZoomClass}`}
                      />
                      {/* Floating price badge over the image corner, the way a
                          listings site marks a rate — replaces the plain price
                          text that used to sit under the image. */}
                      <div className="absolute top-4 right-4 bg-card/95 backdrop-blur-sm rounded-full pl-3 pr-3.5 py-1.5 shadow-lg border border-primary/10">
                        <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mr-1">From</span>
                        <span className="text-sm text-primary font-extrabold">
                          {stay.baseCurrency === 'USD' ? '$' : stay.baseCurrency} {stay.price.toLocaleString()}
                        </span>
                      </div>
                      {/* Name and location overlaid on the photo behind a scrim,
                          rather than in white space beneath it. */}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-primary via-primary/50 to-transparent p-5 pt-12">
                        <h3 className="text-white text-lg font-bold line-clamp-1 drop-shadow mb-1">{stay.title}</h3>
                        <div className="flex items-center gap-1.5 text-xs text-white/85">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span className="line-clamp-1">{stay.location}</span>
                        </div>
                      </div>
                    </div>
                    <div className="p-4 flex items-center justify-between gap-3">
                      {typeof stay.rating === "number" ? (
                        <div className="flex items-center gap-1">
                          {[...Array(5)].map((_, i) => (
                            <Star key={i} className={`w-3 h-3 ${i < Math.round(stay.rating!) ? 'fill-primary text-primary' : 'text-primary/20'}`} />
                          ))}
                          <span className="text-xs text-primary ml-1 font-bold">{stay.rating.toFixed(1)}</span>
                        </div>
                      ) : <span />}
                      <div className="flex items-center gap-3 text-muted-foreground">
                        {stay.policies.some(p => p.toLowerCase().includes('wi-fi')) && (
                          <Wifi className="w-3.5 h-3.5" aria-label="WiFi" />
                        )}
                        {stay.includes.some(i => i.toLowerCase().includes('breakfast') || i.toLowerCase().includes('meal')) && (
                          <Coffee className="w-3.5 h-3.5" aria-label="Breakfast" />
                        )}
                      </div>
                    </div>
                  </Link>
                </RevealItem>
              );
            })}
          </RevealGroup>
        ) : (
          <div className="text-center py-20 bg-card rounded-2xl border-2 border-dashed border-primary/10">
            <p className="text-muted-foreground mb-4">No stays found at the moment.</p>
            <button 
              onClick={() => window.location.reload()}
              className="text-primary font-bold hover:underline"
            >
              Try refreshing the page
            </button>
          </div>
        )}

        <Reveal className="text-center">
          <Link href="/browse?tab=Stays" className="bg-primary text-primary-foreground px-12 py-4 rounded-full hover:bg-primary/90 transition-[background-color,box-shadow,transform] duration-300 ease-out shadow-lg hover:shadow-xl hover:-translate-y-0.5 motion-reduce:transform-none text-sm uppercase tracking-wide font-bold inline-block">
            More Stays
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
