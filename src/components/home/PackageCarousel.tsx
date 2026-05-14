"use client";

import { useRef } from 'react';
import Slider from 'react-slick';
import Link from 'next/link';
import { ImageWithFallback } from '@/components/figma/ImageWithFallback';
import { Star, ChevronLeft, ChevronRight } from 'lucide-react';

interface PackageSlide {
  id: string;
  title: string;
  image: string;
  rating: number;
  price: string;
}

export function PackageCarousel() {
  const sliderRef = useRef<Slider>(null);

  const packages: PackageSlide[] = [
    {
      id: "cultural-triangle",
      title: "Cultural Triangle Explorer",
      image: "https://images.unsplash.com/photo-1586339277861-8c94c164a117?w=600&h=800&fit=crop",
      rating: 5.0,
      price: "$899"
    },
    {
      id: "beach-wildlife",
      title: "Beach & Wildlife Safari",
      image: "https://images.unsplash.com/photo-1549318993-218c4c0d2694?w=600&h=800&fit=crop",
      rating: 4.9,
      price: "$1,299"
    },
    {
      id: "tea-country",
      title: "Tea Country Adventure",
      image: "https://images.unsplash.com/photo-1564498947595-b5b6d6b6bb66?w=600&h=800&fit=crop",
      rating: 5.0,
      price: "$749"
    }
  ];

  const settings = {
    dots: false,
    infinite: true,
    speed: 500,
    slidesToShow: 1,
    slidesToScroll: 1,
    arrows: false,
    autoplay: true,
    autoplaySpeed: 4000
  };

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
            <Link key={index} href={`/detail/${pkg.id}`} className="block relative h-full group transition-all duration-500">
              <div className="relative h-full w-full overflow-hidden transition-all duration-500 group-hover:shadow-[0_20px_60px_-15px_rgba(5,31,54,0.5)] group-hover:-translate-y-1">
                <ImageWithFallback
                  src={pkg.image}
                  alt={pkg.title}
                  className="w-full h-full object-cover transition-transform duration-[1.5s] ease-out group-hover:scale-110"
                />
                {/* Deeper gradient for premium look and text contrast */}
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/10 to-transparent opacity-90" />
                
                <div className="absolute bottom-0 left-0 right-0 p-6 text-white text-left z-10">
                  <p className="text-[10px] uppercase tracking-widest text-white/70 mb-1 font-bold">Featured Package</p>
                  <h4 className="mb-2 text-lg font-black text-white leading-tight uppercase">{pkg.title}</h4>
                  <div className="flex items-center gap-1.5 mb-3">
                    <div className="flex gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className={`w-3 h-3 ${i < Math.floor(pkg.rating) ? 'fill-yellow-400 text-yellow-400' : 'text-white/20'}`} />
                      ))}
                    </div>
                    <span className="text-[10px] text-white/80 font-medium">{pkg.rating}</span>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-[10px] font-medium text-white/60">From</span>
                    <p className="text-xl font-black text-white">{pkg.price}</p>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </Slider>

        {/* Floating Navigation Controls */}
        <div className="absolute top-4 right-4 flex gap-2 z-20">
          <button
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); sliderRef.current?.slickPrev(); }}
            className="w-8 h-8 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center hover:bg-white hover:text-black transition-all shadow-xl text-white"
            aria-label="Previous"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); sliderRef.current?.slickNext(); }}
            className="w-8 h-8 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center hover:bg-white hover:text-black transition-all shadow-xl text-white"
            aria-label="Next"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
