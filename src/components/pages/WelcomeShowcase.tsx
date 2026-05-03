"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, MapPin } from "lucide-react";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import {
  Carousel,
  CarouselApi,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";

type TourSlide = {
  title: string;
  location: string;
  image: string;
};

const AUTO_ADVANCE_MS = 5000;

const TOUR_SLIDES: TourSlide[] = [
  {
    title: "Misty Morning in Ella",
    location: "Ella",
    image:
      "https://images.unsplash.com/photo-1605640840605-14ac1855827b?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1400",
  },
  {
    title: "Golden Coast Escape",
    location: "Mirissa",
    image:
      "https://images.unsplash.com/photo-1654705680706-64beb9c129b5?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1400",
  },
  {
    title: "Temple City Discovery",
    location: "Kandy",
    image:
      "https://images.unsplash.com/photo-1707324021005-a3d0c48cfcbd?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1400",
  },
  {
    title: "Ancient Rock Adventure",
    location: "Sigiriya",
    image:
      "https://images.unsplash.com/photo-1663784025074-49e9e7f11f62?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1400",
  },
];

export function WelcomeShowcase() {
  const [api, setApi] = useState<CarouselApi | undefined>(undefined);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!api) return;

    const onSelect = () => {
      setActiveIndex(api.selectedScrollSnap());
    };

    onSelect();
    api.on("select", onSelect);
    api.on("reInit", onSelect);

    return () => {
      api.off("select", onSelect);
      api.off("reInit", onSelect);
    };
  }, [api]);

  useEffect(() => {
    if (!api) return;

    const intervalId = window.setInterval(() => {
      api.scrollNext();
    }, AUTO_ADVANCE_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [api]);

  return (
    <div className="max-w-6xl mx-auto bg-white rounded-3xl shadow-lg border border-border p-5 md:p-8">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-6 md:gap-8 items-center">
        <div>
          <span
            className="inline-block px-3 py-1 rounded-full bg-secondary text-secondary-foreground mb-4"
            style={{ fontSize: "0.75rem", fontWeight: 500 }}
          >
            Welcome to Travel Ready Tours
          </span>
          <h2
            className="text-foreground mb-3"
            style={{ fontSize: "clamp(1.4rem, 3vw, 2rem)", fontWeight: 600 }}
          >
            Your Sri Lanka journey starts here
          </h2>
          <p
            className="text-muted-foreground mb-6"
            style={{ fontSize: "0.95rem", lineHeight: 1.7 }}
          >
            Explore inspiring moments from our favorite tours and jump into
            handpicked packages built for memorable island experiences.
          </p>
          <Link
            href="/packages"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors no-underline"
            style={{ fontSize: "0.9375rem", fontWeight: 500 }}
          >
            Browse Packages <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div>
          <Carousel className="w-full" setApi={setApi} opts={{ loop: true }}>
            <CarouselContent className="ml-0">
              {TOUR_SLIDES.map((slide) => (
                <CarouselItem key={slide.title} className="pl-0">
                  <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-muted">
                    <ImageWithFallback
                      src={slide.image}
                      alt={`${slide.title} in ${slide.location}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
                    <div className="absolute bottom-0 left-0 right-0 p-4 md:p-5 text-white">
                      <p style={{ fontSize: "1rem", fontWeight: 600 }}>
                        {slide.title}
                      </p>
                      <p
                        className="flex items-center gap-1.5 text-white/90 mt-1"
                        style={{ fontSize: "0.8125rem" }}
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        {slide.location}
                      </p>
                    </div>
                  </div>
                </CarouselItem>
              ))}
            </CarouselContent>
            <CarouselPrevious
              className="left-3 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white border-border text-foreground"
              variant="outline"
            />
            <CarouselNext
              className="right-3 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white border-border text-foreground"
              variant="outline"
            />
          </Carousel>

          <div className="flex items-center justify-center gap-2 mt-4">
            {TOUR_SLIDES.map((slide, index) => (
              <button
                key={slide.title}
                onClick={() => api?.scrollTo(index)}
                className={`h-2 rounded-full transition-all ${
                  index === activeIndex
                    ? "w-6 bg-primary"
                    : "w-2 bg-muted-foreground/40"
                }`}
                aria-label={`Go to slide ${index + 1}`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
