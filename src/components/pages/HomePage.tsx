"use client";

import { Suspense } from "react";
import { useRequireReady } from "@/context/SplashContext";
import { ScrollHero } from "@/components/home/ScrollHero";
import { TrustStrip } from "@/components/home/TrustStrip";
import { TripQuiz } from "@/components/home/TripQuiz";
import { PackagesGridSection } from "@/components/home/PackagesGridSection";
import { ExperienceGallery } from "@/components/home/ExperienceGallery";
import { FaqSection } from "@/components/home/FaqSection";
import { HowItWorks } from "@/components/home/HowItWorks";
import { PanoramaScroll } from "@/components/home/PanoramaScroll";
import { SafariShowcase } from "@/components/home/SafariShowcase";
import { StaysSection } from "@/components/home/StaysSection";

/**
 * What the splash screen waits for before it hands over.
 *
 * Declared HERE, by the page, rather than by each section registering itself:
 * one call means all three keys are in the provider's map in the same commit
 * the provider mounts in, so there is no window in which the splash looks
 * around, sees nothing required, and hides at the 3s floor while the hero is
 * still suspended.
 *
 * Deliberately NOT a list of everything the homepage loads. The safari
 * sequence, the experience gallery and the reviews marquee all sit well below
 * the fold and are reached by scrolling, so blocking the splash on them would
 * just be a longer splash for no visible gain. getPackageDestinations() in the
 * hero is excluded for the same reason: it only fills the search field's
 * suggestion dropdown, which cannot be open yet.
 */
const HOME_READINESS = ["heroReady", "packagesReady", "staysReady"];

export function HomePage() {
  useRequireReady(HOME_READINESS);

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
      <TrustStrip />
      <TripQuiz />
      <PackagesGridSection />
      <StaysSection />
      <SafariShowcase />
      <ExperienceGallery />
      <HowItWorks />
      <FaqSection />
      <PanoramaScroll />
    </div>
  );
}
