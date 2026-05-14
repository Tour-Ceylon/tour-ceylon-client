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
      image: "https://images.unsplash.com/photo-1586339277861-8c94c164a117?w=300&h=200&fit=crop",
      rating: 5.0,
      price: "$899"
    },
    {
      id: "beach-wildlife",
      title: "Beach & Wildlife Safari",
      image: "https://images.unsplash.com/photo-1549318993-218c4c0d2694?w=300&h=200&fit=crop",
      rating: 4.9,
      price: "$1,299"
    },
    {
      id: "tea-country",
      title: "Tea Country Adventure",
      image: "https://images.unsplash.com/photo-1564498947595-b5b6d6b6bb66?w=300&h=200&fit=crop",
      rating: 5.0,
      price: "$749"
    }
  ];

  const settings = {
    dots: true,
    infinite: true,
    speed: 500,
    slidesToShow: 1,
    slidesToScroll: 1,
    arrows: false,
    autoplay: true,
    autoplaySpeed: 4000,
    dotsClass: "slick-dots custom-dots",
    customPaging: () => (
      <div className="w-2 h-2 rounded-full bg-primary/30 hover:bg-primary/60 transition-colors" />
    )
  };

  return (
    <div className="relative">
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
                alt={pkg.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-6 text-white text-left">
                <h4 className="mb-2 text-lg font-bold group-hover:text-white/90 transition-colors">{pkg.title}</h4>
                <div className="flex items-center gap-1 mb-3">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className={`w-3 h-3 ${i < Math.floor(pkg.rating) ? 'fill-white text-white' : 'text-white/40'}`} />
                  ))}
                  <span className="text-xs ml-1">{pkg.rating} (1k+ reviews)</span>
                </div>
                <p className="text-2xl font-bold">{pkg.price}</p>
              </div>
            </Link>
          ))}
        </Slider>

        {/* Navigation Arrows */}
        <button
          onClick={() => sliderRef.current?.slickPrev()}
          className="absolute left-4 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 backdrop-blur-sm flex items-center justify-center hover:bg-white transition-all z-10 shadow-md"
          aria-label="Previous package"
        >
          <ChevronLeft className="w-4 h-4 text-primary" />
        </button>
        <button
          onClick={() => sliderRef.current?.slickNext()}
          className="absolute right-4 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 backdrop-blur-sm flex items-center justify-center hover:bg-white transition-all z-10 shadow-md"
          aria-label="Next package"
        >
          <ChevronRight className="w-4 h-4 text-primary" />
        </button>
      </div>
    </div>
  );
}
