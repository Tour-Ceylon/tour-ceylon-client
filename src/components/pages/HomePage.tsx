"use client";

import { Hero } from "@/components/home/Hero";
import { PackagesSection } from "@/components/home/PackagesSection";
import { WhyChooseUs } from "@/components/home/WhyChooseUs";
import { Experiences } from "@/components/home/Experiences";
import { ExperiencesCards } from "@/components/home/ExperiencesCards";
import { SafariShowcase } from "@/components/home/SafariShowcase";
import { StaysSection } from "@/components/home/StaysSection";
import { TransportSection } from "@/components/home/TransportSection";
import { Testimonials } from "@/components/home/Testimonials";

export function HomePage() {
  return (
    <div className="min-h-screen bg-white overflow-x-hidden">
      <Hero />
      <PackagesSection />
      <WhyChooseUs />
      <Experiences />
      <ExperiencesCards />
      <SafariShowcase />
      <StaysSection />
      <TransportSection />
      <Testimonials />
    </div>
  );
}
