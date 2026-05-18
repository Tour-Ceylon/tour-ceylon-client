"use client";

import { useEffect, useState } from 'react';
import { ImageWithFallback } from '@/components/figma/ImageWithFallback';
import { Users, Star, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { searchListings } from '@/lib/api/services';
import { normalizeListing, type UiListing, formatCurrency } from '@/lib/mappers/listings';

export function TransportSection() {
  const [transports, setTransports] = useState<UiListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchTransports() {
      try {
        const response = await searchListings({
          listing_type: 'transfer',
          is_active: true,
          per_page: 3
        });
        
        const normalizedTransports = response.listings.map(listing => normalizeListing(listing));
        setTransports(normalizedTransports);
      } catch (error) {
        console.error('Failed to fetch transports:', error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchTransports();
  }, []);

  return (
    <section className="py-20 px-8 bg-transparent">
      <div className="max-w-[1440px] mx-auto">
        <div className="text-center mb-14">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-3 font-bold">Getting Around</p>
          <h2 className="text-primary mb-3 font-bold" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)' }}>
            Transport
          </h2>
          <p className="text-foreground text-sm max-w-2xl mx-auto">
            Comfortable and reliable transportation options for your Sri Lankan journey
          </p>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 min-h-[400px]">
            <Loader2 className="w-10 h-10 text-primary animate-spin mb-4" />
            <p className="text-muted-foreground animate-pulse font-medium">Arranging transport options...</p>
          </div>
        ) : transports.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12 max-w-5xl mx-auto">
            {transports.map((transport, index) => (
              <Link
                key={transport.id || index}
                href={`/browse?tab=Transport&listingId=${transport.id}`}
                className="bg-white rounded-xl overflow-hidden border border-primary/10 hover:shadow-xl hover:-translate-y-2 transition-all duration-300 text-left block h-full flex flex-col"
              >
                <div className="h-48 overflow-hidden relative">
                  <ImageWithFallback
                    src={transport.image}
                    alt={transport.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex flex-col flex-grow">
                  <h3 className="text-primary text-lg mb-2 font-bold group-hover:text-primary/80 transition-colors line-clamp-1">{transport.title}</h3>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
                    <Users className="w-4 h-4" />
                    <span className="font-bold">
                      {transport.groupSize ? `Up to ${transport.groupSize} passengers` : 'Private Transfer'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 mb-4">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className={`w-3 h-3 ${(transport.rating && i < Math.floor(transport.rating)) || i < 4 ? 'fill-primary text-primary' : 'text-primary/20'}`} />
                    ))}
                    <span className="text-sm text-primary ml-1 font-bold">{transport.rating ?? '4.8'}</span>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-primary/10 mt-auto">
                    <div>
                      <p className="text-xs text-muted-foreground font-bold">Starting from</p>
                      <p className="text-xl text-primary font-bold">{formatCurrency(transport.price, transport.baseCurrency)}</p>
                    </div>
                    <div className="bg-primary text-white px-5 py-2 rounded-lg hover:bg-primary/90 transition-colors text-sm font-bold">
                      Reserve
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-gray-50 rounded-2xl border-2 border-dashed border-primary/10 max-w-2xl mx-auto">
            <p className="text-muted-foreground mb-4">No transport options available at the moment.</p>
            <Link 
              href="/browse?tab=Transport"
              className="text-primary font-bold hover:underline"
            >
              Contact support for custom transfers
            </Link>
          </div>
        )}

        <div className="text-center">
          <Link href="/browse?tab=Transport" className="bg-primary text-white px-12 py-4 rounded-full hover:bg-primary/90 transition-colors text-sm uppercase tracking-wide font-bold inline-block">
            More Transport Options
          </Link>
        </div>
      </div>
    </section>
  );
}
