"use client";

import { useEffect, useState, useRef } from 'react';
import Slider from 'react-slick';
import Link from 'next/link';
import { ImageWithFallback } from '@/components/figma/ImageWithFallback';
import { Star, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { getClientPackages } from '@/lib/api/services';
import { packageToCardView, type PackageCardView } from '@/lib/mappers/packages';

export function PackageCarousel() {
  const sliderRef = useRef<Slider>(null);
  const [packages, setPackages] = useState<PackageCardView[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchPackages() {
      try {
        const data = await getClientPackages();
        // Only show the first 5
        const firstFive = data.slice(0, 5).map(pkg => packageToCardView(pkg));
        setPackages(firstFive);
      } catch (error) {
        console.error('Failed to fetch packages:', error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchPackages();
  }, []);

  const settings = {
    dots: true,
    infinite: packages.length > 1,
    speed: 500,
    slidesToShow: 1,
    slidesToScroll: 1,
    arrows: false,
    autoplay: packages.length > 1,
    autoplaySpeed: 4000,
    dotsClass: "slick-dots custom-dots",
    customPaging: () => (
      <div className="w-2 h-2 rounded-full bg-primary/30 hover:bg-primary/60 transition-colors" />
    )
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl h-[280px] flex items-center justify-center shadow-md">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (packages.length === 0) return null;

  return (
    <div className="relative group">
      <div
        className="bg-white rounded-xl overflow-hidden relative"
        style={{
          boxShadow: '0 8px 24px rgba(10, 25, 47, 0.06)'
        }}
      >
        <Slider ref={sliderRef} {...settings}>
          {packages.map((pkg, index) => (
            <Link key={index} href={`/detail/${pkg.id}`} className="block relative h-[280px]">
              <ImageWithFallback
                src={pkg.image}
                alt={pkg.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-6 text-left">
                <h4 className="mb-2 text-lg font-bold text-white drop-shadow-lg group-hover:text-white/90 transition-colors">{pkg.name}</h4>
                <div className="flex items-center gap-1 mb-3">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-3 h-3 fill-white text-white" />
                  ))}
                  <span className="text-xs ml-1 text-white/90 drop-shadow-sm font-medium">5.0 (1k+ reviews)</span>
                </div>
                <p className="text-2xl font-bold text-white drop-shadow-2xl">${pkg.basePrice.toLocaleString()}</p>
              </div>
            </Link>
          ))}
        </Slider>

        {/* Navigation Arrows */}
        <button
          onClick={() => sliderRef.current?.slickPrev()}
          className="absolute left-4 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center hover:bg-white transition-all z-10 shadow-lg opacity-0 group-hover:opacity-100"
          aria-label="Previous package"
        >
          <ChevronLeft className="w-4 h-4 text-primary" />
        </button>
        <button
          onClick={() => sliderRef.current?.slickNext()}
          className="absolute right-4 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center hover:bg-white transition-all z-10 shadow-lg opacity-0 group-hover:opacity-100"
          aria-label="Next package"
        >
          <ChevronRight className="w-4 h-4 text-primary" />
        </button>
      </div>
    </div>
  );
}
