"use client";

import { CountUp, RevealGroup, RevealItem, Reveal } from "@/components/motion/Reveal";

/**
 * "Why Travel Ready Tours" — a stats billboard rather than a card grid.
 *
 * The numeral is the whole design here: no icons, no boxes, no button. Three
 * oversized figures sit in a row under the heading with a small-caps label
 * beneath each, separated by hairlines instead of cards.
 *
 * MOTION. Viewport-triggered and once only — <RevealGroup> cascades the three
 * blocks in on a single intersection, and each <CountUp> ticks from 0 to its
 * figure. Nothing here is tied to a continuous scrollYProgress: this section
 * used to scrub its own opacity/y off scroll position and that was removed on
 * purpose, so the numbers must not reintroduce it. Once played, it stays put.
 *
 * TIMING. The count delays below mirror <RevealGroup>'s own cascade
 * (delayChildren 0.05 + staggerChildren 0.1), so each figure starts counting as
 * its block lands rather than all three firing at once.
 */

/* Mirrors <RevealGroup>'s own cascade (delayChildren 0.05 +
   staggerChildren 0.1) so each figure starts as its block lands. These
   deliberately do NOT read STAGGER_S from motion/easings: RevealGroup's
   0.1 is what they have to match, and RevealGroup is shared with the
   Safari section, so it is not ours to retune. */
const STAGGER = 0.1;
const FIRST_DELAY = 0.05;

/**
 * How long the number waits after its block has landed before it starts
 * counting. <RevealItem>'s own fade-and-rise runs 0.5s, so a lead of about
 * half that puts the eyebrow and the note in place first and lets the
 * figure be the last thing to move - which is the order the eye wants,
 * since the numeral is the thing being announced.
 */
const COUNT_LEAD_S = 0.25;

/**
 * Count length. At the short end of the 1.2-1.5s band: these are small
 * figures (15, 10, 100) and a longer tick starts to feel like a loading
 * spinner rather than a flourish.
 */
const COUNT_DURATION_S = 1.3;


const STATS = [
  {
    value: 15,
    suffix: "+",
    label: "Years Experience",
    note: "Expert local guides",
  },
  {
    value: 10,
    suffix: "K+",
    label: "Happy Travelers",
    note: "Personalized journeys",
  },
  {
    value: 100,
    suffix: "%",
    label: "Safety Record",
    note: "Fully licensed & insured",
  },
] as const;

export function WhyChooseUs() {
  return (
    <section className="bg-background px-8 py-14">
      <div className="mx-auto max-w-5xl">
        <Reveal className="mb-10 text-center">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-accent">
            Our Promise
          </p>
          <h2
            className="font-bold leading-tight text-primary"
            style={{ fontSize: "clamp(1.75rem, 2.6vw, 2.375rem)" }}
          >
            Why Travel Ready Tours
          </h2>
        </Reveal>

        <RevealGroup className="grid grid-cols-1 divide-y divide-primary/10 md:grid-cols-3 md:divide-x md:divide-y-0">
          {STATS.map((stat, i) => (
            <RevealItem key={stat.label} className="px-6 py-7 text-center md:py-2">
              <p
                className="font-black leading-none tracking-tight text-primary"
                style={{ fontSize: "clamp(3rem, 7.5vw, 5rem)" }}
              >
                <CountUp
                  value={stat.value}
                  suffix={stat.suffix}
                  duration={COUNT_DURATION_S}
                  delay={FIRST_DELAY + i * STAGGER + COUNT_LEAD_S}
                />
              </p>

              <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
                {stat.label}
              </p>
              <p className="mt-1 text-sm text-foreground/60">{stat.note}</p>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}
