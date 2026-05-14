"use client";

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { ImageWithFallback } from '@/components/figma/ImageWithFallback';
import { ChevronLeft, ChevronRight, MapPin, Clock } from 'lucide-react';

export function SafariShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);

  const safaris = [
    {
      title: "Yala National Park",
      subtitle: "Leopard Capital of the World",
      location: "Southern Province",
      duration: "Full Day Safari",
      description: "Home to the highest density of leopards in the world, Yala offers incredible wildlife viewing opportunities.",
      image: "https://images.unsplash.com/photo-1564507592333-c60657eea523?w=800&h=600&fit=crop"
    },
    {
      title: "Udawalawe National Park",
      subtitle: "Elephant Paradise",
      location: "Sabaragamuwa Province",
      duration: "Half Day Safari",
      description: "Witness large herds of elephants roaming freely in their natural habitat, along with diverse birdlife.",
      image: "https://images.unsplash.com/photo-1549318993-218c4c0d2694?w=800&h=600&fit=crop"
    },
    {
      title: "Wilpattu National Park",
      subtitle: "Land of Lakes",
      location: "North Western Province",
      duration: "Full Day Safari",
      description: "Sri Lanka's largest national park, featuring unique 'willus' (natural lakes) and diverse wildlife.",
      image: "https://images.unsplash.com/photo-1535083783855-76ae62b2914e?w=800&h=600&fit=crop"
    }
  ];

  const nextSafari = () => {
    setActiveIndex((prev) => (prev + 1) % safaris.length);
  };

  const prevSafari = () => {
    setActiveIndex((prev) => (prev - 1 + safaris.length) % safaris.length);
  };

  return (
    <section className="relative py-32 px-8 bg-transparent overflow-hidden">
      <div className="max-w-[1440px] mx-auto relative z-10">
        <div className="text-center mb-16">
          <p className="text-xs uppercase tracking-[0.2em] text-primary/60 mb-4 font-bold">Wildlife Adventures</p>
          <h2 className="text-primary mb-6 font-bold" style={{ fontSize: 'clamp(2.5rem, 4vw, 4.5rem)', lineHeight: 1.2 }}>
            Safari Expeditions
          </h2>
          <p className="text-foreground max-w-2xl mx-auto text-lg">
            Embark on unforgettable wildlife encounters in Sri Lanka's pristine national parks
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left: Content */}
          <div className="col-span-1 lg:col-span-5 text-left">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeIndex}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.4 }}
                className="space-y-6"
              >
                <div>
                  <h3 className="text-primary text-4xl mb-2 font-bold" style={{ fontWeight: 700 }}>
                    {safaris[activeIndex].title}
                  </h3>
                  <p className="text-primary/70 text-xl italic font-medium">{safaris[activeIndex].subtitle}</p>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-3 text-foreground">
                    <MapPin className="w-5 h-5 text-primary" />
                    <span className="font-bold">{safaris[activeIndex].location}</span>
                  </div>
                  <div className="flex items-center gap-3 text-foreground">
                    <Clock className="w-5 h-5 text-primary" />
                    <span className="font-bold">{safaris[activeIndex].duration}</span>
                  </div>
                </div>

                <p className="text-foreground text-lg leading-relaxed">
                  {safaris[activeIndex].description}
                </p>

                <Link href="/browse?tab=Safaris" className="bg-primary text-white px-10 py-4 rounded-full hover:bg-primary/90 transition-colors font-bold mt-6 inline-block shadow-md">
                  Book Safari
                </Link>
              </motion.div>
            </AnimatePresence>

            {/* Navigation Dots */}
            <div className="flex gap-2 mt-10">
              {safaris.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setActiveIndex(index)}
                  className={`h-2 rounded-full transition-all ${
                    index === activeIndex ? 'w-8 bg-primary' : 'w-2 bg-primary/20'
                  }`}
                  aria-label={`Go to safari ${index + 1}`}
                />
              ))}
            </div>
          </div>

          {/* Right: Image Carousel */}
          <div className="col-span-1 lg:col-span-7 relative">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeIndex}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.5 }}
                className="relative"
              >
                <div
                  className="rounded-3xl overflow-hidden"
                  style={{
                    boxShadow: '0 20px 50px rgba(5, 31, 54, 0.15)'
                  }}
                >
                  <div className="relative h-[300px] sm:h-[500px]">
                    <ImageWithFallback
                      src={safaris[activeIndex].image}
                      alt={safaris[activeIndex].title}
                      className="w-full h-full object-cover"
                    />
                    {/* Gradient overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Navigation Arrows */}
            <div className="absolute top-1/2 -translate-y-1/2 left-0 right-0 flex justify-between px-4 z-10">
              <button
                onClick={prevSafari}
                className="w-10 h-10 sm:w-14 sm:h-14 rounded-full bg-white shadow-xl flex items-center justify-center hover:bg-gray-50 transition-all text-primary -ml-4 sm:-ml-7"
                aria-label="Previous safari"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                onClick={nextSafari}
                className="w-10 h-10 sm:w-14 sm:h-14 rounded-full bg-white shadow-xl flex items-center justify-center hover:bg-gray-50 transition-all text-primary -mr-4 sm:-mr-7"
                aria-label="Next safari"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
