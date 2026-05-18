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
<div className="h-full w-full">
  <style jsx global>{`
    .package-slider,
    .package-slider .slick-list,
    .package-slider .slick-track,
    .package-slider .slick-slide > div {
      height: 100% !important;
    }
  `}</style>

  <div className="h-full w-full relative">
    <Slider ref={sliderRef} {...settings} className="h-full package-slider">
      {packages.map((pkg, index) => (
        <Link
          key={index}
          href={`/detail/${pkg.id}`}
          className="block relative h-full group transition-all duration-500"
        >
          <div className="relative h-full w-full overflow-hidden transition-all duration-500 group-hover:shadow-[0_20px_60px_-15px_rgba(5,31,54,0.5)] group-hover:-translate-y-1">
            <ImageWithFallback
              src={pkg.image}
              alt={pkg.name}
              className="w-full h-full object-cover transition-transform duration-[1.5s] ease-out group-hover:scale-110"
            />

            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/10 to-transparent opacity-90" />

            <div className="absolute bottom-0 left-0 right-0 p-6 text-white text-left z-10">
              <p className="text-[10px] uppercase tracking-widest text-white/70 mb-1 font-bold">
                Featured Package
              </p>

              <h4 className="mb-2 text-lg font-black text-white leading-tight uppercase">
                {pkg.name}
              </h4>

              <div className="flex items-center gap-1.5 mb-3">
                <div className="flex gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className="w-3 h-3 fill-yellow-400 text-yellow-400"
                    />
                  ))}
                </div>

                <span className="text-[10px] text-white/80 font-medium">
                  5.0
                </span>
              </div>

              <div className="flex items-baseline gap-1">
                <span className="text-[10px] font-medium text-white/60">
                  From
                </span>

                <p className="text-xl font-black text-white">
                  ${pkg.basePrice.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </Link>
      ))}
    </Slider>

      {/* Floating Navigation Controls */}
      <div className="absolute top-4 right-4 flex gap-2 z-20">
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            sliderRef.current?.slickPrev();
          }}
          className="w-8 h-8 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center hover:bg-white hover:text-black transition-all shadow-xl text-white"
          aria-label="Previous package"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            sliderRef.current?.slickNext();
          }}
          className="w-8 h-8 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center hover:bg-white hover:text-black transition-all shadow-xl text-white"
          aria-label="Next package"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  </div>
  );
}
