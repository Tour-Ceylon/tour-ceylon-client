"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/components/ui/utils";

const NAV_ITEMS = [
  { id: "overview",    label: "Overview"  },
  { id: "amenities",  label: "Amenities" },
  { id: "rooms",      label: "Rooms"     },
  { id: "reviews",    label: "Reviews"   },
  { id: "location",   label: "Location"  },
  { id: "policies",   label: "Policies"  },
  { id: "similar",    label: "Similar"   },
];

// Height of main navbar: Row1 (h-28=112px) + Row2 (h-11=44px on lg)
const NAVBAR_HEIGHT_MOBILE = 112;
const NAVBAR_HEIGHT_DESKTOP = 156;

function getNavbarHeight() {
  if (typeof window === "undefined") return NAVBAR_HEIGHT_DESKTOP;
  return window.innerWidth >= 1024 ? NAVBAR_HEIGHT_DESKTOP : NAVBAR_HEIGHT_MOBILE;
}

export function StayInPageNav() {
  const [activeId, setActiveId] = useState<string>("overview");
  const [isFixed, setIsFixed] = useState(false);
  const placeholderRef = useRef<HTMLDivElement>(null);
  const navHeight = useRef(52);

  // Track which section is in view
  useEffect(() => {
    const observers: IntersectionObserver[] = [];
    const sectionMap = new Map<string, number>();

    NAV_ITEMS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (!el) return;
      const obs = new IntersectionObserver(
        ([entry]) => {
          sectionMap.set(id, entry.isIntersecting ? entry.intersectionRatio : 0);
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

    return () => {
      observers.forEach(o => o.disconnect());
    };
  }, []);

  // Switch to fixed when scrolled past the nav's natural position
  useEffect(() => {
    const handleScroll = () => {
      const placeholder = placeholderRef.current;
      if (!placeholder) return;
      const navbarH = getNavbarHeight();
      const rect = placeholder.getBoundingClientRect();
      setIsFixed(rect.top <= navbarH);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll, { passive: true });
    handleScroll();
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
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

  const navbarH = typeof window !== "undefined" ? getNavbarHeight() : NAVBAR_HEIGHT_DESKTOP;

  return (

    <>
      {/* Placeholder: reserves space in the layout when nav is fixed */}
      <div ref={placeholderRef}>
        {isFixed && <div style={{ height: navHeight.current }} />}
      </div>

      {/* The nav bar — uses inline style for fixed positioning to avoid Tailwind purge issues */}

      <div
        ref={(el) => {
          if (el) navHeight.current = el.offsetHeight;
        }}
        style={
          isFixed
            ? {
                position: "fixed",
                top: navbarH,
                left: 0,
                right: 0,
                zIndex: 40,
              }
            : { position: "relative", zIndex: 40 }
        }
      >
        <div
          className={cn(
            "bg-white border-b border-slate-200 transition-shadow",
            isFixed && "shadow-md"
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
    </>
  );
}
