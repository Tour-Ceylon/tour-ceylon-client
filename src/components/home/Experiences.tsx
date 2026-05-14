"use client";

import { useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { ImageWithFallback } from '@/components/figma/ImageWithFallback';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Experiences() {
  const [stackOrder, setStackOrder] = useState([0, 1, 2]);

  const images = [
    "https://images.unsplash.com/photo-1591176931475-e6a5d7e9fef6?w=700&h=450&fit=crop",
    "https://images.unsplash.com/photo-1549318993-218c4c0d2694?w=700&h=450&fit=crop",
    "https://images.unsplash.com/photo-1588416936097-41850ab3d86d?w=700&h=450&fit=crop"
  ];

  const nextImage = () => {
    setStackOrder(prev => {
      const newOrder = [...prev];
      const first = newOrder.shift()!;
      newOrder.push(first);
      return newOrder;
    });
  };

  const prevImage = () => {
    setStackOrder(prev => {
      const newOrder = [...prev];
      const last = newOrder.pop()!;
      newOrder.unshift(last);
      return newOrder;
    });
  };

  const getImageStyles = (position: number) => {
    if (position === 0) {
      return {
        rotate: -8,
        x: -20,
        y: 10,
        scale: 1,
        opacity: 1,
        zIndex: 30
      };
    } else if (position === 1) {
      return {
        rotate: -2,
        x: 80,
        y: -15,
        scale: 0.95,
        opacity: 1,
        zIndex: 20
      };
    } else {
      return {
        rotate: 2,
        x: 140,
        y: -10,
        scale: 0.92,
        opacity: 1,
        zIndex: 10
      };
    }
  };

  return (
    <section id="experiences" className="relative py-32 px-8 bg-transparent overflow-visible hidden lg:block">
      <div className="max-w-[1440px] mx-auto">
        <div className="relative inline-block ml-8">
          {/* Left: Horizontal Deep Blue Gradient Banner */}
          <div
            className="relative z-0 backdrop-blur-xl border border-primary/20"
            style={{
              width: '900px',
              height: '380px',
              borderRadius: '32px',
              background: 'linear-gradient(135deg, rgba(5, 31, 54, 0.8) 0%, rgba(5, 31, 54, 0.4) 100%)',
              padding: '56px 64px 48px 56px',
              boxShadow: '0 20px 40px rgba(5, 31, 54, 0.15)'
            }}
          >
            <div className="flex flex-col justify-center h-full max-w-lg text-left">
              <h2 className="text-white mb-6 font-extrabold tracking-tight" style={{ fontSize: 'clamp(2.5rem, 4vw, 3.5rem)', lineHeight: 1.1 }}>
                Unveil the Magic<br />of Ceylon
              </h2>
              <p className="text-white/90 text-base leading-relaxed mb-8 max-w-md">
                Immerse yourself in authentic cultural encounters, breathtaking wildlife, and experiences that will stay with you forever.
              </p>
              <Link
                href="/browse?tab=Experiences"
                className="bg-transparent border-2 border-white text-white px-8 py-3 hover:bg-white hover:text-primary transition-colors self-start font-bold rounded-full shadow-lg inline-flex items-center gap-2 group"
              >
                <span>Discover Activities</span>
                <span className="group-hover:translate-x-1 transition-transform">→</span>
              </Link>
            </div>
          </div>

          {/* Right: Overlapping Stacked Polaroid Photos - ABSOLUTELY POSITIONED */}
          <div
            className="absolute top-1/2 -translate-y-1/2 z-20"
            style={{
              right: '-280px',
              width: '560px',
              height: '450px'
            }}
          >
            <div className="relative w-full h-full">
              {stackOrder.map((imageIndex, position) => {
                const styles = getImageStyles(position);

                return (
                  <motion.div
                    key={imageIndex}
                    className="absolute top-0 left-0 w-full rounded-sm bg-white"
                    style={{
                      aspectRatio: '16 / 10',
                      padding: '20px',
                      transformOrigin: 'center center',
                      boxShadow: position === 0
                        ? '0 14px 32px -2px rgba(0, 0, 0, 0.08), 0 6px 16px rgba(0, 0, 0, 0.05)'
                        : position === 1
                        ? '0 8px 20px rgba(0, 0, 0, 0.06)'
                        : '0 4px 12px rgba(0, 0, 0, 0.05)'
                    }}
                    animate={styles}
                    transition={{
                      duration: 0.55,
                      ease: [0.34, 1.56, 0.64, 1]
                    }}
                  >
                    <div className="w-full h-full rounded-sm overflow-hidden">
                      <ImageWithFallback
                        src={images[imageIndex]}
                        alt="Sri Lanka experience"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    {/* Navigation controls - only on top card, bottom-right corner */}
                    {position === 0 && (
                      <div className="absolute bottom-5 right-5 flex gap-2 z-50">
                        <button
                          onClick={prevImage}
                          className="w-10 h-10 rounded-full bg-white/95 backdrop-blur-sm border border-primary/10 flex items-center justify-center hover:bg-white hover:border-primary/30 transition-all shadow-lg"
                          aria-label="Previous image"
                        >
                          <ChevronLeft className="w-5 h-5 text-primary" />
                        </button>
                        <button
                          onClick={nextImage}
                          className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center hover:bg-primary/90 transition-all shadow-lg"
                          aria-label="Next image"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
