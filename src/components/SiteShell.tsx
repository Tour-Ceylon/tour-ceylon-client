"use client";

import { Suspense } from "react";
import Link from "next/link";
import { Header } from "@/components/Header";
import { HelpWidget } from "@/components/HelpWidget";
import { Instagram, Facebook, Linkedin } from "lucide-react";
import { SiTripadvisor } from "react-icons/si";

export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Suspense
        fallback={
          <div className="sticky top-0 z-50 h-[109px] bg-white border-b border-border" />
        }
      >
        <Header />
      </Suspense>
      <main>{children}</main>
      <HelpWidget />

      <footer className="bg-white border-t border-border/50 pt-20 pb-10 mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 lg:gap-8 mb-20">
            {/* Brand Section */}
            <div className="space-y-6">
              <div>
                <img 
                  src="https://res.cloudinary.com/dzpcned7u/image/upload/v1778790446/a1b65fc2-bf24-42b4-a5df-6af1cb9c7038_cyvk3h.png" 
                  alt="Tour Ceylon Logo"
                  className="h-40 w-auto object-contain mb-8"
                />
                <p className="text-muted-foreground text-sm leading-relaxed font-medium opacity-80 max-w-xs">
                  Your premium companion for exploring the soul of Sri Lanka. 
                  Curating authentic journeys with local heart and global standards.
                </p>
              </div>
              
              <div className="flex items-center gap-4">
                {[
                    { icon: Instagram, label: "Instagram", href: "https://www.instagram.com/travel_ready_tours?utm_source=ig_web_button_share_sheet&igsh=ZDNlZDc0MzIxNw==" },
                    // { icon: Facebook, label: "Facebook", href: "https://facebook.com/travelreadytours" },
                    { icon: SiTripadvisor, label: "TripAdvisor", href: "https://www.tripadvisor.com/Attraction_Review-g293962-d34196448-Reviews-Travel_Ready_Tours-Colombo_Western_Province.html" },
                    { icon: Linkedin, label: "Linkedin", href: "https://www.linkedin.com/in/travel-ready-tours-6444871a4/" }
                ].map((social) => (
                    <a 
                        key={social.label}
                        href={social.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2.5 rounded-xl border border-border/60 text-muted-foreground hover:text-primary hover:border-primary/30 hover:bg-primary/5 transition-all"
                        aria-label={social.label}
                    >
                        <social.icon className="w-4 h-4" />
                    </a>
                ))}
              </div>
            </div>

            {/* Quick Links */}
            <div>
              <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-foreground mb-8">
                Explore
              </h4>
              <ul className="space-y-4">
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
                        className="text-sm font-bold text-muted-foreground hover:text-primary transition-colors uppercase tracking-widest text-[11px]"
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
              <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-foreground mb-8">
                Support
              </h4>
              <ul className="space-y-4">
                {[
                  "Help Center",
                  "Cancellation Policy",
                  "Contact Us",
                  "Privacy Policy",
                  "Terms of Service",
                ].map((item) => (
                  <li key={item}>
                    <a
                      href="#"
                      className="text-sm font-bold text-muted-foreground hover:text-primary transition-colors uppercase tracking-widest text-[11px]"
                    >
                      {item}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Newsletter Section */}
            <div className="lg:pl-8">
              <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-foreground mb-8">
                Newsletter
              </h4>
              <p className="text-sm text-muted-foreground font-medium mb-6 leading-relaxed">
                Subscribe to receive curated travel guides and exclusive offers.
              </p>
              <div className="space-y-3">
                <div className="relative">
                  <input 
                    type="email" 
                    placeholder="ENTER YOUR EMAIL" 
                    className="w-full h-14 bg-[#FAFAFA] border-2 border-border/40 rounded-2xl px-6 text-[11px] font-black tracking-widest focus:outline-none focus:border-primary/30 transition-all placeholder:text-muted-foreground/50"
                  />
                  <button className="absolute right-2 top-2 bottom-2 px-6 bg-primary text-white rounded-xl font-black text-[10px] uppercase tracking-widest hover:shadow-lg hover:shadow-primary/20 transition-all active:scale-95">
                    JOIN
                  </button>
                </div>
                <p className="text-[9px] text-muted-foreground font-bold uppercase tracking-widest opacity-60">
                    No spam. Just pure inspiration.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-10 border-t border-border/40 flex flex-col md:flex-row items-center justify-between gap-6">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60">
                &copy; 2026 TRAVEL READY TOURS. ALL RIGHTS RESERVED.
            </p>
            <div className="flex items-center gap-8">
                <a href="#" className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 hover:text-primary transition-colors">PRIVACY</a>
                <a href="#" className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 hover:text-primary transition-colors">TERMS</a>
                <a href="#" className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 hover:text-primary transition-colors">COOKIES</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
