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
          <div className="col-span-12 lg:col-span-8 text-left flex flex-col justify-center py-4 lg:pr-8">
            <h1 className="text-[#051f36] mb-4" style={{ 
              fontSize: 'clamp(2rem, 3.5vw, 3.5rem)', 
              fontWeight: 900, 
              lineHeight: 1.1,
              textShadow: '0 0 15px white, 0 0 10px white, 0 0 5px white'
            }}>
              Ayubowan! Welcome to<br />
              Travel Ready Tours.
            </h1>
            <p className="text-[#051f36] text-base leading-relaxed mb-6 max-w-xl font-bold" style={{
              textShadow: '0 0 10px white, 0 0 5px white'
            }}>
              Plan unforgettable Sri Lankan journeys with trusted local experts.
            </p>
            <div>
              <Link
                href="/packages"
                className="inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-full border-2 border-[#051f36] bg-white/10 backdrop-blur-sm text-[#051f36] text-sm font-bold uppercase tracking-widest hover:bg-[#051f36] hover:text-white transition-all duration-300 shadow-lg"
              >
                <span>Explore Packages</span>
                <span className="text-lg">→</span>
              </Link>
            </div>
          </div>

          {/* Right: Floating Cards (reduced by ~15-25%) */}
          <div className="col-span-12 lg:col-span-4 lg:col-start-9 flex flex-col sm:flex-row lg:flex-col gap-4 mt-6 lg:mt-0 items-center justify-center">
            {/* Featured Package Carousel */}
            <div className="w-full max-w-[280px] h-[220px] rounded-2xl overflow-hidden bg-slate-900 shadow-md relative group shrink-0">
              <PackageCarousel />
            </div>

            {/* Trusted Partner Card */}
            <div
              className="w-full max-w-[280px] h-[220px] bg-white p-4 rounded-2xl flex flex-col items-center justify-center text-center shadow-md border border-slate-100 shrink-0"
            >
              <div className="w-10 h-10 rounded-full flex items-center justify-center mb-2.5 flex-shrink-0" style={{ backgroundColor: 'rgba(5, 31, 54, 0.05)' }}>
                <Shield className="w-5 h-5" style={{ color: '#051f36' }} />
              </div>
              <h3 className="mb-1.5 text-sm font-bold" style={{ color: '#051f36' }}>Trusted Travel Partner</h3>
              <p className="text-[10px] leading-relaxed text-slate-500 font-medium">
                Certified Sri Lanka travel experts with 15+ years of experience.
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
