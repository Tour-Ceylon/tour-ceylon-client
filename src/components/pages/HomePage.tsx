"use client";

import { Suspense } from "react";
import { ScrollHero } from "@/components/home/ScrollHero";
import { PackagesSection } from "@/components/home/PackagesSection";
import { WhyChooseUs } from "@/components/home/WhyChooseUs";
import { ExperienceGallery } from "@/components/home/ExperienceGallery";
import { ExperiencesCards } from "@/components/home/ExperiencesCards";
import { SafariShowcase } from "@/components/home/SafariShowcase";
import { StaysSection } from "@/components/home/StaysSection";
import { TransportSection } from "@/components/home/TransportSection";
import { Testimonials } from "@/components/home/Testimonials";

export function HomePage() {
  return (
    <div className="min-h-screen relative overflow-x-clip">
      {/* The hero reads the URL to pre-fill its search fields, and
          useSearchParams needs a Suspense boundary above it or the page cannot
          be prerendered. The fallback is deliberately empty: the hero's own
          layout is driven by CSS tokens, so a placeholder box here would just
          flash at a different height than the real thing. */}
      <Suspense fallback={null}>
        <ScrollHero />
      </Suspense>
      <PackagesSection />
      <WhyChooseUs />
      <ExperienceGallery />
      <ExperiencesCards />
      <SafariShowcase />
      <StaysSection />
      <TransportSection />
      <Testimonials />
    </div>
  );
}
