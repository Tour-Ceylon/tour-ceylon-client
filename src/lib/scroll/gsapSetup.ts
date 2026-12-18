"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

/**
 * Registers the GSAP plugins this app uses — exactly once, no matter how
 * many "use client" components import this module (module evaluation is
 * cached). Only import this from client components; it does not touch (and
 * is not touched by) the hero's own handwritten rAF scroll engine in
 * ScrollHero.tsx — that stays exactly as it is. This is for GSAP-driven
 * sections only (currently just the pinned Packages horizontal scroll).
 */
let registered = false;

export function ensureGsapRegistered(): void {
  if (!registered && typeof window !== "undefined") {
    gsap.registerPlugin(ScrollTrigger, useGSAP);
    ScrollTrigger.config({ ignoreMobileResize: true });
    registered = true;
  }
}

ensureGsapRegistered();
