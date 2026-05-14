"use client";

import { Shield } from 'lucide-react';
import Link from 'next/link';
import { PackageCarousel } from './PackageCarousel';
import { SearchBar } from './SearchBar';

export function Hero() {
  return (
    <section className="relative bg-white pt-32 pb-32 mt-20">
      <div className="max-w-[1440px] mx-auto px-8">
        <div className="grid grid-cols-12 gap-8 items-start mb-16">
          {/* Left: Header Block */}
          <div className="col-span-12 lg:col-span-5 text-left">
            <h1 className="text-primary mb-6" style={{ fontSize: 'clamp(2.5rem, 4.5vw, 4rem)', fontWeight: 800, lineHeight: 1.2 }}>
              Ayubowan!<br />
              Welcome to<br />
              Travel Ready Tours.
            </h1>
            <p className="text-foreground text-base leading-relaxed mb-8 max-w-lg">
              Plan your unforgettable journey through lush landscapes, golden coasts, and timeless heritage.
            </p>
            <Link
              href="/packages"
              className="bg-primary text-white px-10 py-4 hover:bg-primary/90 transition-all inline-flex items-center gap-2"
              style={{
                borderRadius: '50px',
                boxShadow: '0 6px 16px rgba(10, 25, 47, 0.12)'
              }}
            >
              <span>Explore Packages</span>
            </Link>
          </div>

          {/* Right: Floating Cards */}
          <div className="col-span-12 lg:col-span-7 flex flex-wrap gap-6 justify-center lg:justify-end mt-12 lg:mt-0">
            {/* Featured Package Carousel */}
            <div className="w-full sm:w-[280px]">
              <PackageCarousel />
            </div>

            {/* Trusted Partner Card */}
            <div
              className="w-full sm:w-[280px] bg-white p-8 rounded-xl flex flex-col items-center justify-center text-center"
              style={{
                boxShadow: '0 8px 20px rgba(10, 25, 47, 0.08), 0 2px 6px rgba(10, 25, 47, 0.04)'
              }}
            >
              <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mb-6">
                <Shield className="w-10 h-10 text-primary" />
              </div>
              <h3 className="text-primary mb-4 text-xl font-bold">Your Trusted Travel Partner</h3>
              <p className="text-sm text-foreground leading-relaxed">
                Licensed and certified by the Sri Lanka Tourism Board with over 15 years of experience.
              </p>
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="max-w-5xl mx-auto">
          <SearchBar />
        </div>
      </div>
    </section>
  );
}
