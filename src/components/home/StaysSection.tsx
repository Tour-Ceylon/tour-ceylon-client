"use client";

import { useEffect, useState } from 'react';
import { ImageWithFallback } from '@/components/figma/ImageWithFallback';
import { MapPin, Star, Wifi, Coffee, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { searchListings } from '@/lib/api/services';
import { normalizeListing, type UiListing } from '@/lib/mappers/listings';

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
    <section className="py-20 px-8 bg-transparent">
      <div className="max-w-[1440px] mx-auto">
        <div className="text-center mb-14">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-3 font-bold">Accommodation</p>
          <h2 className="text-primary mb-3 font-bold" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)' }}>
            Stays
          </h2>
          <p className="text-foreground text-sm max-w-2xl mx-auto">
            Comfortable and authentic accommodations across Sri Lanka's most beautiful destinations
          </p>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 min-h-[400px]">
            <Loader2 className="w-10 h-10 text-primary animate-spin mb-4" />
            <p className="text-muted-foreground animate-pulse font-medium">Finding perfect stays...</p>
          </div>
        ) : stays.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
            {stays.map((stay, index) => (
              <Link
                key={stay.id || index}
                href={`/browse?tab=Stays&listingId=${stay.id}`}
                className="bg-white rounded-xl overflow-hidden hover:shadow-xl hover:-translate-y-2 transition-all duration-300 text-left border border-primary/5 block h-full flex flex-col"
              >
                <div className="h-48 overflow-hidden relative">
                  <ImageWithFallback
                    src={stay.image}
                    alt={stay.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex flex-col flex-grow">
                  <h3 className="text-primary text-lg mb-2 font-bold group-hover:text-primary/80 transition-colors line-clamp-1">{stay.title}</h3>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
                    <MapPin className="w-4 h-4 shrink-0" />
                    <span className="line-clamp-1">{stay.location}</span>
                  </div>
                  {typeof stay.rating === "number" && (
                    <div className="flex items-center gap-1 mb-3">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className={`w-3 h-3 ${i < Math.round(stay.rating!) ? 'fill-primary text-primary' : 'text-primary/20'}`} />
                      ))}
                      <span className="text-sm text-primary ml-1 font-bold">{stay.rating.toFixed(1)}</span>
                    </div>
                  )}
                  {(stay.policies.some(p => p.toLowerCase().includes('wi-fi')) ||
                    stay.includes.some(i => i.toLowerCase().includes('breakfast') || i.toLowerCase().includes('meal'))) && (
                    <div className="flex items-center gap-3 mb-4 text-sm text-muted-foreground">
                      {stay.policies.some(p => p.toLowerCase().includes('wi-fi')) && (
                        <div className="flex items-center gap-1">
                          <Wifi className="w-3 h-3" />
                          <span>WiFi</span>
                        </div>
                      )}
                      {stay.includes.some(i => i.toLowerCase().includes('breakfast') || i.toLowerCase().includes('meal')) && (
                        <div className="flex items-center gap-1">
                          <Coffee className="w-3 h-3" />
                          <span>Breakfast</span>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-3 border-t border-primary/10 mt-auto">
                    <div>
                      <p className="text-xs text-muted-foreground font-bold">From</p>
                      <p className="text-xl text-primary font-bold">
                        {stay.baseCurrency === 'USD' ? '$' : stay.baseCurrency} {stay.price.toLocaleString()}
                      </p>
                    </div>
                    <div className="bg-primary text-white px-5 py-2 rounded-lg hover:bg-primary/90 transition-colors text-sm font-bold">
                      Book
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-gray-50 rounded-2xl border-2 border-dashed border-primary/10">
            <p className="text-muted-foreground mb-4">No stays found at the moment.</p>
            <button 
              onClick={() => window.location.reload()}
              className="text-primary font-bold hover:underline"
            >
              Try refreshing the page
            </button>
          </div>
        )}

        <div className="text-center">
          <Link href="/browse?tab=Stays" className="bg-primary text-white px-12 py-4 rounded-full hover:bg-primary/90 transition-colors text-sm uppercase tracking-wide font-bold inline-block">
            More Stays
          </Link>
        </div>
      </div>
    </section>
  );
}
