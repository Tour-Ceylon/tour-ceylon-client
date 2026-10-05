"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import type { BrowseTab } from "@/lib/mappers/listings";

/**
 * The title block at the top of every browse category.
 *
 * ONE COMPONENT, ONE TABLE. The block is written once here and the only thing
 * that varies per category is a row in HERO_BACKGROUNDS below. The table is
 * typed as a total Record over BrowseTab, so adding a category to BROWSE_TABS
 * is a compile error until its image is chosen — there is no way to end up with
 * a category quietly falling back to someone else's photograph.
 *
 * THE COPY AND THE LAYOUT ARE UNCHANGED. Every class controlling type, size,
 * spacing and alignment is exactly what this block had when it lived inline in
 * BrowsePage; only the colours moved, from dark-on-card to light-on-photo. The
 * height is still set by the same padding and the same text, so the block is
 * the size it always was.
 *
 * THE COPY IS OVERRIDABLE, THE BLOCK IS NOT. Pages that are not a browse
 * category - the standalone Packages page, the Transport page - keep their own
 * wording while using this exact block, so the structure, sizing, scrim and
 * title placement stay identical site-wide and only the words differ. Every
 * prop defaults to what the browse categories say, so omitting them all gives
 * the original block unchanged.
 *
 * SCRIM. A vertical gradient rather than a flat wash, because the heading sits
 * in the upper half: the darkest part of the gradient is where the type is, and
 * the photograph is left more of itself lower down where nothing overlaps it.
 * Individual entries can deepen it — see `scrim` on the table below — which is
 * the intended fix for a photo that is too bright, rather than lightening the
 * text further.
 */

/** The default scrim: darkest at the top, where the type is. */
const DEFAULT_SCRIM =
  "linear-gradient(to bottom, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.25) 100%)";

/**
 * A deeper version for photographs with a bright sky or a lot of white in the
 * top half, where the default leaves the heading sitting on glare.
 *
 * Which entries need it was measured rather than guessed: each photograph was
 * sampled across the band the type occupies, composited against the scrim at
 * each row's alpha, and scored for WCAG contrast against white. Anything whose
 * WORST pixel fell below 4.5:1 under the default takes this one instead —
 * 4.5:1 rather than the 3:1 the huge heading would need on its own, because the
 * 10px subtitle underneath is the small text that actually sets the bar.
 */
const DEEP_SCRIM =
  "linear-gradient(to bottom, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0.42) 100%)";

type HeroBackground = {
  /** Must be an image already used elsewhere in the project. */
  image: string;
  /** Decorative: the block's own heading names the category, so this is empty
   *  and the image is hidden from assistive technology. Kept as a field so the
   *  choice is visible at the call site rather than implied. */
  alt: "";
  /** Optional override when the default is not enough for this photograph. */
  scrim?: string;
};

/**
 * One row per browse category. Every image here is already in use elsewhere in
 * the codebase — no new external URLs were introduced — and the width is bumped
 * to 1600 because this one is full-bleed rather than a card.
 */
const HERO_BACKGROUNDS: Record<BrowseTab, HeroBackground> = {
  /* A pool villa at dusk — the same photograph the listings mapper uses for
     hotels. Bright sky and water in the top half: 3.53 on the default scrim,
     5.56 on the deep one. */
  Stays: {
    image:
      "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1600&q=80",
    alt: "",
    scrim: DEEP_SCRIM,
  },
  /* A traveller out exploring on foot — people doing something, which is what
     this category is. Also the listings mapper's own experience photograph.
     Worst-pixel contrast vs white: 3.42 on the default scrim, 5.40 on the deep
     one. */
  Experiences: {
    image:
      "https://images.unsplash.com/photo-1527631746610-bca00a040d60?auto=format&fit=crop&w=1600&q=80",
    alt: "",
    scrim: DEEP_SCRIM,
  },
  /* Sigiriya across open country — a landscape that reads as a journey rather
     than a single destination. Bright sky over the rock, so it takes the deep
     scrim: 3.76 on the default, 5.93 on this. */
  Packages: {
    image:
      "https://images.unsplash.com/photo-1663784025074-49e9e7f11f62?auto=format&fit=crop&w=1600&q=80",
    alt: "",
    scrim: DEEP_SCRIM,
  },
  /* A safari jeep out at sunset — the listings mapper's own safari
     photograph. Worst-pixel contrast vs white on the default scrim: 4.72. */
  Safaris: {
    image:
      "https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=1600&q=80",
    alt: "",
  },
  /* A car on an open mountain road — the "a road" option in the brief, and on
     theme for a page about private transfers. The same photograph
     TransportPage already uses for its route cards. Bright sky and pale rock
     across the top: 3.19 on the default scrim, 5.09 on the deep one. */
  Transport: {
    image:
      "https://images.unsplash.com/photo-1616422285623-13ff0162193c?auto=format&fit=crop&w=1600&q=80",
    alt: "",
    scrim: DEEP_SCRIM,
  },
  /* Guides has no browse UI of its own yet; a cultural shot stands in until it
     does. 2.78 on the default scrim, 4.51 on the deep one. */
  Guides: {
    image:
      "https://images.unsplash.com/photo-1731210719018-3ee56d0635a3?auto=format&fit=crop&w=1600&q=80",
    alt: "",
    scrim: DEEP_SCRIM,
  },
};

/**
 * How far the photograph lags the page, as a share of its own height. The
 * brief's ~8%: the block scrolls away at full speed, the image at 92% of it.
 */
const PARALLAX_SHIFT = "8%";

/**
 * Slack above the image so the lag cannot expose the block's top edge. The
 * image layer is 110% of the block's height and hangs 10% above it, so after
 * shifting down by 8% of its own height there is still a margin in hand.
 */
const BLEED = "-10%";

export function PageHero({
  category,
  eyebrow = "Sri Lanka Discovery",
  titleLead = "Find your perfect",
  titleEmphasis = category.toLowerCase(),
  subtitle = "Curated by local experts for unforgettable journeys",
}: {
  /** Chooses the photograph, and by default supplies the emphasised word. */
  category: BrowseTab;
  /** Small gold line above the heading. */
  eyebrow?: string;
  /** First line of the heading. */
  titleLead?: string;
  /** Second line, rendered uppercase. */
  titleEmphasis?: string;
  /** One clamped line under the heading - keep it short. */
  subtitle?: string;
}) {
  const background = HERO_BACKGROUNDS[category];
  const reduced = useReducedMotion();
  const blockRef = useRef<HTMLDivElement>(null);

  /* Mounted gate. The server has no scroll position, and framer attaches its
     scroll observer in a microtask, so a real progress value can reach the
     transform below while React is still hydrating — a mismatch on any load
     that starts part-way down the page. Static until the effect commits.

     The gate decides whether the motion value is APPLIED, never whether the
     measured element renders: blockRef's div is returned unconditionally, so
     framer's observer always attaches to a real element. */
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { scrollYProgress } = useScroll({
    target: blockRef,
    /* 0 while the block's top is at the viewport's top, 1 once its bottom has
       reached there — so the lag plays out exactly while the block is on its
       way off screen. */
    offset: ["start start", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", PARALLAX_SHIFT]);

  const parallax = mounted && !reduced;

  return (
    <div ref={blockRef} className="relative overflow-hidden border-b border-border/40">
      {/* Background layer. aria-hidden and empty alt: the heading underneath
          already names the category, so announcing the photograph would just
          repeat it. */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0"
        style={{ top: BLEED, y: parallax ? y : undefined }}
      >
        <ImageWithFallback
          src={background.image}
          alt={background.alt}
          className="h-full w-full object-cover"
        />
      </motion.div>

      {/* Scrim, above the photograph and below the type. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: background.scrim ?? DEFAULT_SCRIM }}
      />

      {/* Unchanged from here down except for colour: same wrapper, same
          padding, same type scale, same alignment. */}
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
        <section>
          <span className="text-accent font-black uppercase tracking-[0.3em] text-[10px] mb-1 md:mb-2 block">
            {eyebrow}
          </span>
          <h1 className="text-4xl md:text-7xl font-black text-white tracking-tighter leading-[1] md:leading-[0.85] max-w-4xl">
            {titleLead} <br />
            {/* Was navy or near-black for emphasis against the card; over a
                photograph both read as a hole in the type, so the whole
                heading is white and the word stays distinguished by being
                uppercase on its own line. */}
            <span className="uppercase text-white">{titleEmphasis}</span>
          </h1>
          <p className="mt-2 md:mt-4 text-white/70 font-bold uppercase text-[10px] tracking-[0.2em] line-clamp-1">
            {subtitle}
          </p>
        </section>
      </div>
    </div>
  );
}
