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
    <div 
      className="min-h-screen relative overflow-x-hidden"
      style={{
        background: `
          radial-gradient(circle at 85% 20%, rgba(5, 31, 54, 0.18) 0%, rgba(5, 31, 54, 0) 50vw),
          radial-gradient(circle at 15% 40%, rgba(5, 31, 54, 0.14) 0%, rgba(5, 31, 54, 0) 50vw),
          radial-gradient(circle at 85% 60%, rgba(5, 31, 54, 0.22) 0%, rgba(5, 31, 54, 0) 50vw),
          radial-gradient(circle at 15% 80%, rgba(5, 31, 54, 0.18) 0%, rgba(5, 31, 54, 0) 50vw),
          radial-gradient(circle at 50% 95%, rgba(5, 31, 54, 0.14) 0%, rgba(5, 31, 54, 0) 50vw),
          #ffffff
        `
      }}
    >
      <div className="relative z-10">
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
    </div>
  );
}
