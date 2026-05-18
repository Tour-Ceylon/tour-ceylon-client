"use client";

import { Shield } from 'lucide-react';
import Link from 'next/link';
import { PackageCarousel } from './PackageCarousel';
import { SearchBar } from './SearchBar';
import { InteractiveHeroBackground } from './InteractiveHeroBackground';

export function Hero() {
  return (
    <section id="hero-section" className="relative pt-20 pb-32 overflow-hidden">
      <InteractiveHeroBackground />
      <div className="max-w-[1440px] mx-auto px-8 relative z-10">
        <div className="grid grid-cols-12 gap-6 lg:gap-8 items-stretch mb-16">
          {/* Left: Header Block (No Card Background) */}
          <div className="col-span-12 lg:col-span-7 text-left flex flex-col justify-center py-6 lg:pr-12">
            <h1 className="text-[#051f36] mb-4" style={{ 
              fontSize: 'clamp(2.2rem, 4vw, 4rem)', 
              fontWeight: 900, 
              lineHeight: 1.1,
              textShadow: '0 0 15px white, 0 0 10px white, 0 0 5px white'
            }}>
              Ayubowan! Welcome to<br />
              Travel Ready Tours.
            </h1>
            <p className="text-[#051f36] text-base md:text-lg leading-relaxed mb-8 max-w-xl font-bold" style={{
              textShadow: '0 0 10px white, 0 0 5px white'
            }}>
              Plan your unforgettable journey through lush landscapes, golden coasts, and timeless heritage.
            </p>
            <div>
              <Link
                href="/packages"
                className="inline-flex items-center justify-center gap-3 px-10 py-4 rounded-full border-2 border-[#051f36] bg-white/10 backdrop-blur-sm text-[#051f36] font-bold uppercase tracking-widest hover:bg-[#051f36] hover:text-white transition-all duration-300 shadow-xl"
              >
                <span>Explore Packages</span>
                <span className="text-xl">→</span>
              </Link>
            </div>
          </div>

          {/* Right: Floating Cards */}
          <div className="col-span-12 lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-6 mt-8 lg:mt-0 items-stretch">
            {/* Featured Package Carousel */}
            <div className="w-full h-full rounded-2xl overflow-hidden bg-slate-900 shadow-lg relative group">
              <PackageCarousel />
            </div>

            {/* Trusted Partner Card */}
            <div
              className="w-full h-full bg-white p-5 rounded-2xl flex flex-col items-center justify-center text-center shadow-lg"
            >
              <div className="w-12 h-12 rounded-full flex items-center justify-center mb-3 flex-shrink-0" style={{ backgroundColor: 'rgba(5, 31, 54, 0.05)' }}>
                <Shield className="w-6 h-6" style={{ color: '#0070f3' }} />
              </div>
              <h3 className="mb-2 text-base font-bold" style={{ color: '#051f36' }}>Your Trusted Travel Partner</h3>
              <p className="text-[11px] leading-relaxed text-gray-500">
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
