"use client";

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { ImageWithFallback } from '@/components/figma/ImageWithFallback';
import { ChevronLeft, ChevronRight, Loader2, MapPin } from 'lucide-react';
import { searchListings } from '@/lib/api/services';
import { normalizeListing, type UiListing } from '@/lib/mappers/listings';

export function Experiences() {
  const [experiences, setExperiences] = useState<UiListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [stackOrder, setStackOrder] = useState<number[]>([]);

  useEffect(() => {
    async function fetchExperiences() {
      try {
        const response = await searchListings({
          listing_type: 'experience',
          is_active: true,
          per_page: 3
        });
        
        const normalizedExperiences = response.listings.map(listing => normalizeListing(listing));
        setExperiences(normalizedExperiences);
        
        // Initialize stack order based on number of experiences
        if (normalizedExperiences.length > 0) {
          setStackOrder(Array.from({ length: normalizedExperiences.length }, (_, i) => i));
        }
      } catch (error) {
        console.error('Failed to fetch experiences for stack:', error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchExperiences();
  }, []);

  const nextImage = () => {
    if (stackOrder.length === 0) return;
    setStackOrder(prev => {
      const newOrder = [...prev];
      const first = newOrder.shift()!;
      newOrder.push(first);
      return newOrder;
    });
  };

  const prevImage = () => {
    if (stackOrder.length === 0) return;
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
    } else if (position === 2) {
      return {
        rotate: 2,
        x: 140,
        y: -10,
        scale: 0.92,
        opacity: 1,
        zIndex: 10
      };
    } else {
      return {
        rotate: 5,
        x: 180,
        y: 0,
        scale: 0.85,
        opacity: 0,
        zIndex: 0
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
              {isLoading ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-50/50 rounded-2xl border-2 border-dashed border-primary/10">
                  <Loader2 className="w-8 h-8 text-primary animate-spin mb-3" />
                  <p className="text-primary/60 text-sm font-medium">Loading adventures...</p>
                </div>
              ) : experiences.length > 0 ? (
                <AnimatePresence mode="popLayout">
                  {stackOrder.map((experienceIndex, position) => {
                    const styles = getImageStyles(position);
                    const experience = experiences[experienceIndex];

                    return (
                      <motion.div
                        key={experience.id}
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
                        initial={position === stackOrder.length - 1 ? { opacity: 0, scale: 0.8 } : false}
                        animate={styles}
                        exit={{ opacity: 0, scale: 0.8, x: 200 }}
                        transition={{
                          duration: 0.55,
                          ease: [0.34, 1.56, 0.64, 1]
                        }}
                      >
                        <div className="w-full h-full rounded-sm overflow-hidden relative group">
                          <ImageWithFallback
                            src={experience.image}
                            alt={experience.title}
                            className="w-full h-full object-cover"
                          />
                          
                          {/* Info Overlay (Visible on top card) */}
                          {position === 0 && (
                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex flex-col justify-end p-6 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                              <h3 className="text-white font-bold text-lg mb-1">{experience.title}</h3>
                              <div className="flex items-center gap-2 text-white/90 text-xs">
                                <MapPin className="w-3.5 h-3.5" />
                                <span>{experience.location}</span>
                              </div>
                            </div>
                          )}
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
                </AnimatePresence>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-50 rounded-2xl border-2 border-dashed border-primary/10 p-8 text-center">
                  <p className="text-primary/40 text-sm mb-4">No experiences found.</p>
                  <Link href="/browse?tab=Experiences" className="text-primary text-xs font-bold hover:underline">
                    Browse all catalog
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
