"use client";

import { useRef } from "react";
import NextImage from "next/image";
import { motion } from "framer-motion";
import { useIsMobile } from "@/components/ui/use-mobile";
import { useParallaxY, parallaxOverscanScale } from "./use-parallax";
import { cn } from "./utils";

/** `strength` below 768px — a smaller travel reads as a hint rather than a
 *  seasick wobble on a short, narrow viewport. */
const MOBILE_STRENGTH = 3;

export interface ParallaxImageProps {
  src: string;
  alt: string;
  className?: string;
  /** Max vertical travel, as a % of the image's own height (which fills the
   *  container, so this is effectively "% of container height"). The image
   *  moves from -strength% to +strength% as it crosses the viewport.
   *  Halved automatically below 768px. @default 6 */
  strength?: number;
  priority?: boolean;
}

/**
 * A `next/image` that drifts vertically against the page's scroll — the
 * classic parallax read of "this photo is further back than its container."
 *
 * TRANSFORM ONLY. The only thing that ever changes is a `y`/`scale` on one
 * `motion.div`; the container stays a plain `overflow-hidden` box, so the
 * effect costs compositing and nothing else — no layout, no repaint of
 * surrounding content.
 *
 * Disabled (a static, still image) under prefers-reduced-motion: the `y`
 * range collapses to a flat 0% rather than the hook being skipped, which
 * keeps this component's hook order — and therefore React's — identical on
 * every render regardless of the user's motion preference.
 */
export function ParallaxImage({
  src,
  alt,
  className,
  strength = 6,
  priority,
}: ParallaxImageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();

  const effectiveStrength = isMobile ? MOBILE_STRENGTH : strength;
  const y = useParallaxY(containerRef, { strength: effectiveStrength });

  return (
    <div ref={containerRef} className={cn("relative overflow-hidden", className)}>
      <motion.div
        className="absolute inset-0 will-change-transform"
        style={{ y, scale: parallaxOverscanScale(effectiveStrength) }}
      >
        <NextImage
          src={src}
          alt={alt}
          fill
          priority={priority}
          sizes="100vw"
          className="object-cover"
        />
      </motion.div>
    </div>
  );
}
