"use client";

import { useEffect, useRef, useState } from "react";
import {
  motion,
  useMotionTemplate,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import { Reveal } from "@/components/motion/Reveal";

/**
 * "Unveil the Magic of Ceylon" — three horizontal card strips that slide as the
 * page scrolls past them.
 *
 *   row 1  →  right to left
 *   row 2  →  left to right, a little slower
 *   row 3  →  right to left, a little faster
 *
 * NOT A PIN AND NOT A HIJACK. The page scrolls normally through this section;
 * the rows simply read its progress and translate on X. One section-local
 * useScroll over ["start end", "end start"] measures 0 as the section's top
 * meets the viewport's bottom and 1 as its bottom clears the top, so the strips
 * are moving for exactly as long as they are on screen — and because every row
 * is a pure function of that value, scrolling back up runs them backwards.
 *
 * X ONLY. Each row's transform is a single translate3d on the X axis; nothing
 * here touches width, height or position. will-change sits on the row wrappers
 * alone, which is where the compositing is wanted — putting it on the cards
 * would promote every one of them to its own layer for no gain.
 *
 * NEVER RUNS OUT OF STRIP. Each row renders SET_REPEATS copies of its cards
 * inside a wrapper held one copy to the left — the -33.333% below is one set of
 * three, resolved against the strip's own width, so it is exact at any card
 * size without measuring anything. A copy is far wider than ROW_TRAVEL, so at
 * both ends of the range a full set still sits beyond each edge of the viewport
 * and no gap can appear. The head start is a separate, static transform on an
 * outer element rather than part of the animated one: folding the two together
 * would mean emitting calc() with a signed length in it, which is exactly the
 * kind of expression browsers disagree about.
 *
 * SELF-CONTAINED. Its own ref, its own useScroll; nothing is shared with the
 * hero, the navbar or the packages showcase.
 */

export type MarqueeCard = {
  src: string;
  /** Short label printed over the card. This is texture, not a content grid —
   *  keep it to a word or two. */
  label: string;
};

/** Copies of the card set per row. Three means one full set sits off each edge
 *  at all times — see the note above. */
const SET_REPEATS = 3;

/** How far each row travels, in px, across the section: it starts at +TRAVEL
 *  and ends at -TRAVEL, or the reverse for a left-to-right row. Row 2 is
 *  deliberately the slowest so the three never look locked together. */
const ROW_TRAVEL = [340, 210, 400] as const;

/** +1 moves the row left to right as the page scrolls down, -1 right to left. */
const ROW_DIRECTION = [-1, 1, -1] as const;

/**
 * Placeholder cards — swap these for the real photography. Every row draws from
 * the whole list and simply starts at a different point in it, so the three
 * strips never show the same card in the same place.
 */
const DEFAULT_CARDS: MarqueeCard[] = [
  {
    src: "https://images.unsplash.com/photo-1586339277861-8c94c164a117?w=600&q=80",
    label: "Jeep Safari",
  },
  {
    src: "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=600&q=80",
    label: "Coastal stays",
  },
  {
    src: "https://images.unsplash.com/photo-1578517929034-db013fd86597?w=600&q=80",
    label: "Tea country",
  },
  {
    src: "https://images.unsplash.com/photo-1549318993-218c4c0d2694?w=600&q=80",
    label: "Rock fortress",
  },
  {
    src: "https://images.unsplash.com/photo-1616422285623-13ff0162193c?w=600&q=80",
    label: "Hill railway",
  },
  {
    src: "https://images.unsplash.com/photo-1580674285054-bed31e145f59?w=600&q=80",
    label: "Southern beaches",
  },
  {
    src: "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?w=600&q=80",
    label: "Elephant herds",
  },
  {
    src: "https://images.unsplash.com/photo-1569670380686-85f045c172cd?w=600&q=80",
    label: "Ancient Temples",
  },
  {
    src: "https://images.unsplash.com/photo-1605640840605-14ac1855827b?w=600&q=80",
    label: "Stilt fishing",
  },
];

/** Row n starts a third of the way further into the list than row n-1, so the
 *  strips are offset from each other rather than three copies of one row. */
function rotate(cards: MarqueeCard[], by: number): MarqueeCard[] {
  if (cards.length === 0) return cards;
  const offset = by % cards.length;
  return [...cards.slice(offset), ...cards.slice(0, offset)];
}

function Card({ card, hidden }: { card: MarqueeCard; hidden: boolean }) {
  return (
    <div
      aria-hidden={hidden || undefined}
      className="relative h-[140px] w-[200px] shrink-0 overflow-hidden rounded-2xl bg-white/5 sm:h-[170px] sm:w-[250px]"
    >
      <ImageWithFallback
        src={card.src}
        alt={hidden ? "" : card.label}
        loading="lazy"
        className="h-full w-full object-cover"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-primary/85 to-transparent p-3 pt-8">
        <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-white/90">
          {card.label}
        </span>
      </div>
    </div>
  );
}

export function Experiences({
  cards = DEFAULT_CARDS,
}: {
  cards?: MarqueeCard[];
}) {
  const reduced = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });

  /* One transform per row, spelled out rather than mapped: hooks must run in
     the same order every render, so the row count is fixed at three. */
  const x0 = useTransform(
    scrollYProgress,
    [0, 1],
    [-ROW_DIRECTION[0] * ROW_TRAVEL[0], ROW_DIRECTION[0] * ROW_TRAVEL[0]]
  );
  const x1 = useTransform(
    scrollYProgress,
    [0, 1],
    [-ROW_DIRECTION[1] * ROW_TRAVEL[1], ROW_DIRECTION[1] * ROW_TRAVEL[1]]
  );
  const x2 = useTransform(
    scrollYProgress,
    [0, 1],
    [-ROW_DIRECTION[2] * ROW_TRAVEL[2], ROW_DIRECTION[2] * ROW_TRAVEL[2]]
  );

  /* translate3d written out by hand rather than framer's `x`, so the row is
     explicitly handed to the compositor on the Z-enabled form. */
  const transform0 = useMotionTemplate`translate3d(${x0}px, 0, 0)`;
  const transform1 = useMotionTemplate`translate3d(${x1}px, 0, 0)`;
  const transform2 = useMotionTemplate`translate3d(${x2}px, 0, 0)`;
  const rowTransforms = [transform0, transform1, transform2];

  /**
   * Same mounted gate the navbar and hero use. The server has no scroll
   * position, and framer attaches its scroll observer in a microtask, so a real
   * progress value can reach these transforms while React is still hydrating —
   * a mismatch on any load that starts part-way down the page. Until the effect
   * commits, and under reduced motion, every row renders at the identical
   * static offset instead.
   */
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const animated = mounted && !reduced;

  const rows = [0, 1, 2].map((row) =>
    rotate(cards, Math.round((cards.length / 3) * row))
  );

  return (
    <section
      id="experiences"
      ref={sectionRef}
      className="relative overflow-x-hidden bg-primary py-20 md:py-28"
    >
      <div className="mx-auto mb-12 max-w-xl px-6 text-center md:mb-16">
        <Reveal>
          <p className="mb-4 text-xs font-bold uppercase tracking-[0.25em] text-accent">
            Experiences
          </p>
          <h2
            className="mb-5 font-extrabold tracking-tight text-white"
            style={{ fontSize: "clamp(2rem, 4vw, 3.5rem)", lineHeight: 1.1 }}
          >
            Unveil the Magic
            <br />
            of Ceylon
          </h2>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-white/85 sm:text-base">
            Authentic culture, breathtaking wildlife, moments that stay with you.
          </p>
        </Reveal>
      </div>

      {/* The strips. flex-nowrap and w-max on the row keep the cards on one
          line at every width — they shrink on small screens, they never wrap
          or stack. */}
      <div className="flex flex-col gap-3 sm:gap-4">
        {rows.map((rowCards, row) => (
          /* Static one-set head start. Never animates. */
          <div
            key={row}
            className="w-max"
            style={{ transform: "translate3d(-33.333%, 0, 0)" }}
          >
            <motion.div
              className="flex w-max flex-nowrap gap-3 sm:gap-4"
              style={{
                transform: animated ? rowTransforms[row] : undefined,
                willChange: "transform",
              }}
            >
              {Array.from({ length: SET_REPEATS }).flatMap((_, copy) =>
                rowCards.map((card) => (
                  <Card
                    key={`${copy}-${card.src}`}
                    card={card}
                    /* Only the first copy is real content; the rest exist to
                       keep the strip wide and are hidden from screen readers. */
                    hidden={copy > 0}
                  />
                ))
              )}
            </motion.div>
          </div>
        ))}
      </div>
    </section>
  );
}
