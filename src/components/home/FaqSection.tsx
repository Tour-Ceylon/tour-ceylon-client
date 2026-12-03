"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { Playfair_Display } from "next/font/google";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { Reveal, fadeUpVariants } from "@/components/motion/Reveal";
import { cn } from "@/components/ui/utils";
import { useDirectionalFill } from "@/lib/ui/useDirectionalFill";

/**
 * FAQ — sits after Reviews, before the Panorama section.
 *
 * Not an accordion card stack any more: a sticky "ask us anything" column on
 * the left, a category-filterable numbered list on the right. One row open
 * at a time (CSS grid-template-rows 0fr->1fr + opacity, no height
 * animation); switching the category chip replays a quick staggered
 * fade/rise on whichever rows match, reusing Reveal's own fadeUpVariants so
 * prefers-reduced-motion collapses it the same way everywhere else on the
 * page does.
 */

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
  variable: "--font-playfair",
});

const PLAYFAIR_FONT = "var(--font-playfair), Georgia, 'Times New Roman', serif";

const EYEBROW_GOLD = "#7a5f22";
/** Deep gold for small text over cream (the italic word in the heading, the
 *  row numbers) — a touch darker than the brand --gold so it still clears
 *  AA contrast at this size, same reasoning as globals.css's --gold-deep. */
const DEEP_GOLD = "#8a6d2b";

const CONTACT_ROUTE = "/contact";

const FOCUS_RING_CREAM =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--gold)] focus-visible:ring-offset-[3px] focus-visible:ring-offset-[color:var(--cream)]";
const FOCUS_RING_NAVY =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--gold)] focus-visible:ring-offset-[3px] focus-visible:ring-offset-[color:var(--navy-dark)]";

const CATEGORIES = ["All", "Booking", "Payments", "Before you go", "Support"] as const;
type Category = (typeof CATEGORIES)[number];

interface FaqItem {
  id: number;
  category: Exclude<Category, "All">;
  q: string;
  a: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 0,
    category: "Booking",
    q: "How does booking work?",
    a: "Pick a package, stay or experience, choose your dates and pay online at checkout. Your confirmation arrives by email.",
  },
  {
    id: 1,
    category: "Payments",
    q: "Is it safe to pay on this site?",
    a: "Yes. You pay on a secure payment page, and your card details are entered there, not on our pages.",
  },
  {
    id: 2,
    category: "Payments",
    q: "Can I change or cancel a booking?",
    a: "The cancellation terms are shown on each package and stay page before you pay.",
  },
  {
    id: 3,
    category: "Before you go",
    q: "Do I need a visa for Sri Lanka?",
    a: "Most visitors need an Electronic Travel Authorisation (ETA) before they arrive. Rules change, so check the official Sri Lanka ETA website for your passport.",
  },
  {
    id: 4,
    category: "Before you go",
    q: "When is the best time to visit?",
    a: "Sri Lanka has two monsoon seasons, so there is always a good coast. Roughly December to March suits the south and west coasts, May to September suits the east coast, and the hill country and ancient cities are good for much of the year.",
  },
  {
    id: 5,
    category: "Booking",
    q: "Can you plan a trip around my dates?",
    a: "Yes. Use Plan my trip, answer a few quick questions, and you get ideas that match your month, trip length and interests.",
  },
  {
    id: 6,
    category: "Booking",
    q: "Are airport transfers included?",
    a: "Each package page lists what is included. Transfers can also be booked on their own.",
  },
  {
    id: 7,
    category: "Support",
    q: "How do I contact you?",
    a: "Use the chat button on the site or the contact page, and a real person will reply.",
  },
];

/** The filtered rows fade/rise in, staggered 40ms — on first scroll into
 *  view, AND again every time a chip swaps the list (the list is remounted
 *  under a fresh `key`, so a `whileInView`/`once` pair re-evaluates against
 *  the viewport each time rather than refusing to replay). */
function rowsContainerVariants(reduced: boolean): Variants {
  return {
    hidden: {},
    visible: {
      transition: reduced ? { duration: 0 } : { staggerChildren: 0.04 },
    },
  };
}

function CategoryChip({
  label,
  active,
  onClick,
}: {
  label: Category;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-bold",
        FOCUS_RING_CREAM,
        active
          ? "bg-[color:var(--navy-dark)] text-[color:var(--cream)]"
          : "border border-[rgba(10,22,40,0.25)] text-[color:var(--navy-dark)]"
      )}
    >
      {active && (
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[color:var(--gold)]" />
      )}
      {label}
    </button>
  );
}

function FaqRow({
  item,
  index,
  isOpen,
  dimmed,
  onToggle,
}: {
  item: FaqItem;
  index: number;
  isOpen: boolean;
  dimmed: boolean;
  onToggle: () => void;
}) {
  const toggleFill = useDirectionalFill();
  const headerId = `faq-header-${item.id}`;
  const panelId = `faq-panel-${item.id}`;
  const number = String(index + 1).padStart(2, "0");

  return (
    <div className="group border-t border-[rgba(10,22,40,0.14)] py-7">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-4">
        <span
          className="text-[#8a6d2b] group-hover:text-[color:var(--navy-dark)] lg:w-14 lg:shrink-0"
          style={{ fontFamily: PLAYFAIR_FONT, fontSize: 18 }}
        >
          {number}
        </span>

        {/* `lg:contents` unwraps this pair at desktop so number/question/
            toggle become three direct siblings of the flex row above —
            on mobile it stays a real flex row pairing question + toggle
            under the number. */}
        <div className="flex items-center justify-between gap-3 lg:contents">
          <h3 className="m-0 min-w-0 flex-1">
            <button
              type="button"
              id={headerId}
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={onToggle}
              className={cn("block w-full rounded-sm text-left", FOCUS_RING_CREAM)}
            >
              <span
                className={cn(
                  "inline-block text-[22px] text-[color:var(--navy-dark)] transition duration-300 group-hover:translate-x-2 lg:text-[26px]",
                  dimmed && "opacity-60"
                )}
                style={{ fontFamily: PLAYFAIR_FONT, fontWeight: 400 }}
              >
                {item.q}
              </span>
            </button>
          </h3>

          <button
            type="button"
            aria-label={isOpen ? "Collapse answer" : "Expand answer"}
            aria-expanded={isOpen}
            aria-controls={panelId}
            onClick={onToggle}
            data-fill={isOpen ? "in" : undefined}
            {...(!isOpen ? toggleFill : {})}
            className={cn(
              "btn-fill btn-fill--outline-on-cream flex size-11 shrink-0 items-center justify-center rounded-full border border-[color:var(--navy-dark)] text-[color:var(--navy-dark)] transition duration-300",
              FOCUS_RING_CREAM,
              isOpen && "rotate-45"
            )}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div id={panelId} role="region" aria-labelledby={headerId} className="faq-panel" data-open={isOpen}>
        <div className="faq-panel-inner pl-0 lg:pl-[72px]">
          <div className="flex gap-4 pt-5">
            <span
              aria-hidden="true"
              className="block w-[2px] shrink-0 self-stretch"
              style={{ backgroundColor: "var(--gold)" }}
            />
            <p className="m-0 max-w-[600px] text-[17px] leading-[1.65] text-[color:var(--navy-dark)]/75">
              {item.a}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FaqSection() {
  const reduced = Boolean(useReducedMotion());
  const chatFill = useDirectionalFill();
  const [activeCategory, setActiveCategory] = useState<Category>("All");
  const [openId, setOpenId] = useState<number>(FAQ_ITEMS[0].id);

  const filtered = useMemo(
    () => (activeCategory === "All" ? FAQ_ITEMS : FAQ_ITEMS.filter((f) => f.category === activeCategory)),
    [activeCategory]
  );

  /* If switching category hides the open row, fall back to the first row of
     the new list — "only one row open at a time" shouldn't mean none. */
  useEffect(() => {
    if (!filtered.some((f) => f.id === openId)) {
      setOpenId(filtered[0]?.id ?? FAQ_ITEMS[0].id);
    }
  }, [filtered, openId]);

  return (
    <section
      id="faq"
      aria-label="Frequently asked questions"
      className={playfairDisplay.variable}
      style={{
        backgroundColor: "var(--cream)",
        paddingTop: "clamp(48px, 6vw, 80px)",
        paddingBottom: "clamp(72px, 10vw, 140px)",
      }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-12">
          {/* Left — eyebrow, heading, help card. Not sticky below lg; at
              lg+ it pins just under the header. */}
          <div className="lg:col-span-5">
            {/* `lg:sticky` lives on a plain, un-animated div: Reveal's
                entrance animates via `transform` on its own motion.div, and
                a transformed ANCESTOR of a sticky element would give it a
                new containing block and break the stick. Nesting Reveal
                inside the sticky wrapper instead keeps the transform scoped
                to a child, where it can't affect the sticky box itself. */}
            <div className="lg:sticky" style={{ top: "calc(var(--header-offset) + 40px)" }}>
              <Reveal kind="up" distance={24}>
                <p
                  className="mb-3 text-xs font-bold uppercase tracking-[0.2em]"
                  style={{ color: EYEBROW_GOLD }}
                >
                  FAQ
                </p>
                <h2
                  style={{
                    fontFamily: PLAYFAIR_FONT,
                    fontWeight: 400,
                    fontSize: "clamp(40px, 5vw, 72px)",
                    lineHeight: 1.05,
                    color: "var(--navy-dark)",
                  }}
                >
                  Good to <span style={{ fontStyle: "italic", color: DEEP_GOLD }}>know.</span>
                </h2>
                <p className="mt-4 text-[16px] text-[color:var(--navy-dark)]/75">
                  Quick answers before you book.
                </p>

                <div
                  className="relative mt-8 overflow-hidden rounded-[24px] p-7"
                  style={{ backgroundColor: "var(--navy-dark)" }}
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 block h-[2px]"
                    style={{ backgroundColor: "var(--gold)" }}
                  />
                  <p
                    className="m-0 mb-1"
                    style={{ fontFamily: PLAYFAIR_FONT, fontWeight: 400, fontSize: 24, color: "var(--cream)" }}
                  >
                    Still have a question?
                  </p>
                  <p className="m-0 mb-6 text-[15px] text-[color:var(--cream)]/75">
                    A real person replies.
                  </p>
                  <a
                    href={CONTACT_ROUTE}
                    {...chatFill}
                    className={cn(
                      "btn-fill btn-fill--gold-on-dark inline-flex h-11 items-center justify-center rounded-full bg-[color:var(--gold)] px-6 text-sm font-bold text-[color:var(--navy-dark)]",
                      FOCUS_RING_NAVY
                    )}
                  >
                    Chat with us
                  </a>
                </div>
              </Reveal>
            </div>
          </div>

          {/* Right — category chips + the numbered list. */}
          <div className="lg:col-span-7">
            <div
              role="group"
              aria-label="Filter by category"
              className="mb-10 flex gap-3 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] lg:flex-wrap lg:overflow-visible [&::-webkit-scrollbar]:hidden"
            >
              {CATEGORIES.map((cat) => (
                <CategoryChip
                  key={cat}
                  label={cat}
                  active={activeCategory === cat}
                  onClick={() => setActiveCategory(cat)}
                />
              ))}
            </div>

            <motion.div
              key={activeCategory}
              variants={rowsContainerVariants(reduced)}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
            >
              {filtered.map((item, index) => (
                <motion.div key={item.id} variants={fadeUpVariants(reduced, 12)}>
                  <FaqRow
                    item={item}
                    index={index}
                    isOpen={openId === item.id}
                    dimmed={openId !== -1 && openId !== item.id}
                    onToggle={() => setOpenId((prev) => (prev === item.id ? -1 : item.id))}
                  />
                </motion.div>
              ))}
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
