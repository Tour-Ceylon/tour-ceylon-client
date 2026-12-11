"use client";

import { Suspense } from "react";
import { motion } from "framer-motion";
import { useHydratedReducedMotion } from "@/components/motion/Reveal";
import Link from "next/link";
import Image from "next/image";
import { Header } from "@/components/Header";
import { HelpWidget } from "@/components/HelpWidget";
import { NetworkStatusBanners } from "@/components/states";
import { Instagram, Facebook, Linkedin } from "lucide-react";
import { SiTripadvisor } from "react-icons/si";
import { ENTRANCE_VIEWPORT, fadeRise } from "@/components/motion/easings";
import { useDirectionalFill } from "@/lib/ui/useDirectionalFill";

export function SiteShell({ children }: { children: React.ReactNode }) {
  const reduced = Boolean(useHydratedReducedMotion());
  const joinFill = useDirectionalFill();

  return (
    <div className="min-h-screen bg-background">
      {/* Connection banners — offline / slow. Mounted once here so every route
          gets them; they sit above the sticky header so nothing is covered. */}
      <NetworkStatusBanners />
      <Suspense
        fallback={
          <div
            className="site-header site-header--solid"
            style={{ height: "var(--header-h)" }}
          />
        }
      >
        <Header />
      </Suspense>
      <main>{children}</main>
      <HelpWidget />

      <footer className="bg-primary border-t-0 pt-[clamp(40px,5vw,72px)] pb-6">
        {/* A LANDING, not another showcase moment. One gentle fade-and-rise on
            the whole content block - deliberately the shared curve at a modest
            20px, so after all the motion above it the page settles rather than
            stopping dead. It sits in SiteShell, so every route's footer lands
            the same way. */}
        <motion.div
          className="max-w-7xl mx-auto px-4 sm:px-6"
          variants={fadeRise(reduced, { y: 20 })}
          initial="hidden"
          whileInView="visible"
          viewport={ENTRANCE_VIEWPORT}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 lg:gap-8">
            {/* Brand Section */}
            <div className="space-y-5">
              <div>
                <Image
                  src="/images/trt-logo.webp"
                  alt="Travel Ready Tours"
                  width={1196}
                  height={778}
                  className="h-[130px] w-auto object-contain mb-5"
                />
                <p className="text-primary-foreground/75 text-[15px] leading-[1.6] font-normal max-w-xs">
                  Your premium companion for exploring the soul of Sri Lanka.
                  Curating authentic journeys with local heart and global standards.
                </p>
              </div>

              <div className="flex items-center gap-4">
                {[
                    { icon: Instagram, label: "Instagram", href: "https://www.instagram.com/travel.ready.tours/?hl=en" },
                    // { icon: Facebook, label: "Facebook", href: "https://facebook.com/travelreadytours" },
                    { icon: SiTripadvisor, label: "TripAdvisor", href: "https://www.tripadvisor.com/Attraction_Review-g293962-d34196448-Reviews-Travel_Ready_Tours-Colombo_Western_Province.html" },
                    { icon: Linkedin, label: "LinkedIn", href: "https://www.linkedin.com/company/trt-lk/" }
                ].map((social) => (
                    <a
                        key={social.label}
                        href={social.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-10 h-10 flex items-center justify-center rounded-xl border border-border/60 text-primary-foreground/70 hover:text-accent hover:border-accent/30 hover:bg-accent/10 transition-all"
                        aria-label={social.label}
                    >
                        <social.icon className="w-4 h-4" />
                    </a>
                ))}
              </div>
            </div>

            {/* Quick Links */}
            <div>
              <h4 className="text-[12px] font-black uppercase tracking-[0.3em] text-primary-foreground mb-5">
                Explore
              </h4>
              <ul className="space-y-3">
                {[
                  { label: "Packages", href: "/packages" },
                  { label: "Stays", href: "/browse?tab=stays" },
                  { label: "Safaris", href: "/browse?tab=safaris" },
                  { label: "Experiences", href: "/browse?tab=experiences" },
                  { label: "Transport", href: "/browse?tab=transport" },
                ].map((item) => (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        className="flex min-h-[36px] items-center py-0 pointer-coarse:py-1 text-[14px] font-bold text-primary-foreground/70 hover:text-accent transition-colors uppercase tracking-widest"
                      >
                        {item.label}
                      </Link>
                    </li>
                  )
                )}
              </ul>
            </div>

            {/* Support Section */}
            <div>
              <h4 className="text-[12px] font-black uppercase tracking-[0.3em] text-primary-foreground mb-5">
                Support
              </h4>
              <ul className="space-y-3">
                {[
                  { label: "Help Center & FAQ", href: "/#faq" },
                  { label: "Track / Cancel Request", href: "/requests" },
                  { label: "Cancellation Policy", href: "/cancellation" },
                  { label: "Contact: info@trt.lk", href: "mailto:info@trt.lk", external: true },
                  { label: "Privacy Policy", href: "/privacy" },
                  { label: "Terms of Service", href: "/terms" },
                ].map((item) => (
                  <li key={item.label}>
                    {item.external ? (
                      <a
                        href={item.href}
                        className="flex min-h-[36px] items-center py-0 pointer-coarse:py-1 text-[14px] font-bold text-primary-foreground/70 hover:text-accent transition-colors uppercase tracking-widest"
                      >
                        {item.label}
                      </a>
                    ) : (
                      <Link
                        href={item.href}
                        className="flex min-h-[36px] items-center py-0 pointer-coarse:py-1 text-[14px] font-bold text-primary-foreground/70 hover:text-accent transition-colors uppercase tracking-widest"
                      >
                        {item.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {/* Newsletter Section */}
            <div className="lg:pl-8">
              <h4 className="text-[12px] font-black uppercase tracking-[0.3em] text-primary-foreground mb-5">
                Newsletter
              </h4>
              <p className="text-primary-foreground/70 text-[15px] font-medium mb-4 leading-relaxed">
                Subscribe to receive curated travel guides and exclusive offers.
              </p>
              <div className="space-y-3">
                <div className="relative">
                  <input
                    type="email"
                    placeholder="ENTER YOUR EMAIL"
                    className="w-full h-14 bg-primary-foreground/10 border-2 border-primary-foreground/20 text-primary-foreground border-border/40 rounded-2xl px-6 text-[11px] font-black tracking-widest focus:outline-none focus:border-accent/50 transition-all placeholder:text-primary-foreground/70/50"
                  />
                  <button
                    {...joinFill}
                    className="btn-fill btn-fill--gold-on-dark absolute right-2 top-2 bottom-2 px-6 bg-accent text-accent-foreground rounded-xl font-black text-[10px] uppercase tracking-widest transition-all hover:shadow-lg hover:shadow-primary/20 active:scale-95"
                  >
                    JOIN
                  </button>
                </div>
                <p className="text-[9px] text-primary-foreground/70 font-bold uppercase tracking-widest opacity-60">
                    No spam. Just pure inspiration.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-[40px] py-5 border-t border-border/40 flex flex-col md:flex-row items-center justify-between gap-6">
            <p className="text-[13px] text-primary-foreground/60">
                &copy; {new Date().getFullYear()} Travel Ready Tours. All rights reserved.
            </p>
            <div className="flex items-center gap-8">
                <Link href="/privacy" className="text-[10px] font-black uppercase tracking-[0.2em] text-primary-foreground/70/60 hover:text-accent transition-colors">PRIVACY</Link>
                <Link href="/terms" className="text-[10px] font-black uppercase tracking-[0.2em] text-primary-foreground/70/60 hover:text-accent transition-colors">TERMS</Link>
                <Link href="/privacy" className="text-[10px] font-black uppercase tracking-[0.2em] text-primary-foreground/70/60 hover:text-accent transition-colors">COOKIES</Link>
            </div>
          </div>
        </motion.div>
      </footer>
    </div>
  );
}
