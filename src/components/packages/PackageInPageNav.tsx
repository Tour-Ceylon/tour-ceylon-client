"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/components/ui/utils";

const NAV_ITEMS = [
  { id: "overview",    label: "Overview"  },
  { id: "route",       label: "Route" },
  { id: "itinerary",   label: "Itinerary"     },
  { id: "hotels",      label: "Hotels" },
  { id: "transport",   label: "Transport"   },
  { id: "inclusions",  label: "Inclusions"  },
  { id: "reviews",     label: "Reviews"  },
  { id: "faq",         label: "FAQ"   },
];

export function PackageInPageNav() {
  const [activeId, setActiveId] = useState<string>("overview");
  const [isStuck, setIsStuck]   = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Track which section is in view
    const observers: IntersectionObserver[] = [];
    const sectionMap = new Map<string, number>();

    NAV_ITEMS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (!el) return;
      const obs = new IntersectionObserver(
        ([entry]) => {
          sectionMap.set(id, entry.isIntersecting ? entry.intersectionRatio : 0);
          // Pick the section with the highest visibility ratio
          let best = "";
          let bestRatio = 0;
          sectionMap.forEach((ratio, key) => {
            if (ratio > bestRatio) { bestRatio = ratio; best = key; }
          });
          if (best) setActiveId(best);
        },
        { rootMargin: "-20% 0px -60% 0px", threshold: [0, 0.25, 0.5, 0.75, 1] }
      );
      obs.observe(el);
      observers.push(obs);
    });

    // Track sticky state
    const sentinel = navRef.current;
    const stickyObs = new IntersectionObserver(
      ([e]) => setIsStuck(!e.isIntersecting),
      { threshold: [1] }
    );
    if (sentinel) stickyObs.observe(sentinel);

    return () => {
      observers.forEach(o => o.disconnect());
      stickyObs.disconnect();
    };
  }, []);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;
    const offset = isDesktop ? 224 : 176; // matches scroll-margin-top classes
    const top = el.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top, behavior: "smooth" });
    setActiveId(id);
  };

  return (
    <div ref={navRef} className="sticky top-[112px] lg:top-[156px] z-30 -mx-4 sm:-mx-6 mb-8">
      <div
        className={cn(
          "bg-white border-b border-slate-200 transition-shadow",
          isStuck && "shadow-md"
        )}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <nav
            className="flex items-center gap-0 overflow-x-auto no-scrollbar"
            aria-label="Page sections"
          >
            {NAV_ITEMS.map(({ id, label }) => (
              <button
                key={id}
                onClick={() => scrollTo(id)}
                className={cn(
                  "relative shrink-0 px-4 py-4 text-sm font-semibold transition-colors whitespace-nowrap",
                  activeId === id
                    ? "text-[#051f36]"
                    : "text-slate-500 hover:text-slate-800"
                )}
              >
                {label}
                {activeId === id && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#051f36] rounded-full" />
                )}
              </button>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}
