"use client";

import { useEffect, useState } from 'react';
import { ImageWithFallback } from '@/components/figma/ImageWithFallback';
import { Star, MapPin, Clock, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { getClientPackages } from '@/lib/api/services';
import { packageToCardView, type PackageCardView } from '@/lib/mappers/packages';

export function PackagesSection() {
  const [packages, setPackages] = useState<PackageCardView[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchPackages() {
      try {
        const data = await getClientPackages();
        // Limit to first 6 packages as requested
        const firstSix = data.slice(0, 6).map(pkg => packageToCardView(pkg));
        setPackages(firstSix);
      } catch (error) {
        console.error('Failed to fetch packages:', error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchPackages();
  }, []);

  return (
    <section id="packages" className="py-20 px-8 bg-transparent">
      <div className="max-w-[1440px] mx-auto">
        <div className="text-center mb-14">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-3 font-bold">Discover</p>
          <h2 className="text-primary mb-3 font-bold" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)' }}>
            Tour Packages
          </h2>
          <p className="text-foreground text-sm max-w-2xl mx-auto">
            Carefully crafted journeys showcasing the best of Sri Lanka's heritage, nature, and culture
          </p>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 min-h-[400px]">
            <Loader2 className="w-10 h-10 text-primary animate-spin mb-4" />
            <p className="text-muted-foreground animate-pulse">Loading amazing tours...</p>
          </div>
        ) : packages.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">
            {packages.map((pkg, index) => (
              <div
                key={index}
                className="bg-white rounded-xl overflow-hidden border border-primary/10 hover:shadow-xl hover:-translate-y-2 transition-all duration-300 text-left flex flex-col h-full"
              >
                <Link href={`/detail/${pkg.id}`} className="block h-64 overflow-hidden relative">
                  <ImageWithFallback
                    src={pkg.image}
                    alt={pkg.name}
                    className="w-full h-full object-cover"
                  />
                  {pkg.category && (
                    <div className="absolute top-4 left-4 bg-primary text-white text-[10px] uppercase tracking-wider px-3 py-1 rounded-full font-bold shadow-lg">
                      {pkg.categoryLabel}
                    </div>
                  )}
                </Link>
                <div className="p-6 flex flex-col flex-grow">
                  <Link href={`/detail/${pkg.id}`}>
                    <h3 className="text-primary text-xl mb-3 font-bold hover:text-primary/80 transition-colors line-clamp-1">{pkg.name}</h3>
                  </Link>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
                    <MapPin className="w-4 h-4 shrink-0" />
                    <span className="line-clamp-1">{pkg.route}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>{pkg.durationLabel} {pkg.nightsLabel && `/ ${pkg.nightsLabel}`}</span>
                  </div>
                  <div className="flex items-center gap-1 mb-6">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className={`w-4 h-4 ${i < 5 ? 'fill-primary text-primary' : 'text-primary/20'}`} />
                    ))}
                    <span className="text-sm text-primary ml-2 font-bold">5.0 (1k+ reviews)</span>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-primary/10 mt-auto">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold mb-0.5">Starting from</p>
                      <p className="text-2xl text-primary font-extrabold">${pkg.basePrice.toLocaleString()}</p>
                    </div>
                    <Link href={`/detail/${pkg.id}`} className="bg-primary text-white px-6 py-2.5 rounded-lg hover:bg-primary/90 transition-all font-bold text-sm shadow-md hover:shadow-lg active:scale-95">
                      View Details
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-gray-50 rounded-2xl border-2 border-dashed border-primary/10">
            <p className="text-muted-foreground mb-4">No packages found at the moment.</p>
            <button 
              onClick={() => window.location.reload()}
              className="text-primary font-bold hover:underline"
            >
              Try refreshing the page
            </button>
          </div>
        )}

        <div className="text-center">
          <Link href="/packages" className="bg-primary text-white px-12 py-4 rounded-full hover:bg-primary/90 transition-all text-sm uppercase tracking-widest font-bold inline-block shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0">
            Explore More Packages
          </Link>
        </div>
      </div>
    </section>
  );
}
