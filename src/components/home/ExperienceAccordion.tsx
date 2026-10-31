"use client";

import { useCallback, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Users } from "lucide-react";
import Link from "next/link";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import type { UiListing } from "@/lib/mappers/listings";

/**
 * Expanding image accordion for the Experiences section.
 *
 * WIDTH IS A FLEX-GROW CROSSFADE, NOT A WIDTH ANIMATION. Every panel has the
 * same fixed flex-basis (COLLAPSED_WIDTH) and never shrinks; the active one
 * carries flex-grow: 1 and so absorbs all the leftover space in the row. Only
 * the grow factor is transitioned, which means the row's total width is
 * constant at every frame of the transition — the section can never reflow and
 * no panel can jump. It also makes the handover free: as the outgoing panel
 * animates 1 -> 0 and the incoming one 0 -> 1 they briefly sit at ~0.5 each and
 * simply split the leftover space between them.
 *
 * THE IMAGE NEVER RESIZES WITH THE PANEL. It is absolutely positioned at
 * inset-0 with object-cover, so a collapsing panel crops its photo towards the
 * centre rather than squashing it — the narrow strip stays a legible slice of
 * the same picture.
 *
 * NEITHER DOES THE COPY. The content block is absolutely positioned at a fixed
 * width and clipped by the panel's overflow-hidden, so it is revealed by the
 * panel widening past it instead of being re-laid-out on every frame. Without
 * that the title would re-wrap dozens of times per expansion.
 *
 * ALWAYS EXACTLY ONE OPEN. `active` is an index, not a nullable id, and nothing
 * clears it — pointer-leave included. The first panel is open on mount and the
 * only thing any interaction can do is move the expansion elsewhere.
 */

/** Width of a collapsed panel, px. Narrow enough to read as a vertical pill. */
const COLLAPSED_WIDTH = 72;

/** Row height, px. Fixed, so the section's height is independent of the panels. */
const ROW_HEIGHT = 420;

/** Width animation duration. */
const WIDTH_MS = 450;

/** How long the copy waits before fading in, so it follows the width rather
 *  than racing it. Leaving is undelayed — the copy should be gone before the
 *  panel is narrow enough to clip it mid-word. */
const CONTENT_DELAY_MS = 150;
const CONTENT_FADE_MS = 250;

/** Most panels the row can hold before the collapsed strips stop being
 *  readable at tablet widths. */
export const ACCORDION_MAX_PANELS = 6;

function capacityLabel(exp: UiListing) {
  return exp.groupSize ? `Up to ${exp.groupSize} people` : "Group activity";
}

export function ExperienceAccordion({
  experiences,
}: {
  experiences: UiListing[];
}) {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const panelRefs = useRef<Array<HTMLAnchorElement | null>>([]);

  const panels = experiences.slice(0, ACCORDION_MAX_PANELS);

  /**
   * Coarse-pointer guard. On a touch screen there is no hover, so the first tap
   * on a closed panel has to mean "open this" rather than "go to this listing";
   * a second tap on the now-open panel follows the link as normal. Read at the
   * moment of the tap rather than stored in state, so it cannot be stale on a
   * hybrid device where the user switches between trackpad and screen.
   */
  const shouldTapToOpen = useCallback(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(hover: none)").matches,
    []
  );

  const focusPanel = (index: number) => {
    const wrapped = (index + panels.length) % panels.length;
    panelRefs.current[wrapped]?.focus();
  };

  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLAnchorElement>,
    index: number
  ) => {
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        event.preventDefault();
        focusPanel(index + 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        event.preventDefault();
        focusPanel(index - 1);
        break;
      case "Home":
        event.preventDefault();
        focusPanel(0);
        break;
      case "End":
        event.preventDefault();
        focusPanel(panels.length - 1);
        break;
      case " ":
      case "Spacebar":
        /* An anchor follows itself on Enter but scrolls the page on Space.
           Focus has already opened this panel, so the click can go straight
           through to the listing. */
        event.preventDefault();
        event.currentTarget.click();
        break;
      default:
        break;
    }
  };

  return (
    <div className="mb-12 flex gap-2" style={{ height: ROW_HEIGHT }} role="list">
      {panels.map((exp, index) => {
        const isActive = index === active;
        return (
          <Link
            key={exp.id || index}
            ref={(node) => {
              panelRefs.current[index] = node;
            }}
            role="listitem"
            href={exp.id ? `/detail/${exp.id}` : "/browse?tab=Experiences"}
            className="group relative block h-full min-w-0 overflow-hidden rounded-3xl border border-accent/20 outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-primary"
            style={{
              flexGrow: isActive ? 1 : 0,
              flexShrink: 0,
              flexBasis: COLLAPSED_WIDTH,
              transition: reduced
                ? "none"
                : `flex-grow ${WIDTH_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
            }}
            onMouseEnter={() => setActive(index)}
            onFocus={() => setActive(index)}
            onClick={(event) => {
              if (!isActive && shouldTapToOpen()) {
                event.preventDefault();
                setActive(index);
              }
            }}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            <ImageWithFallback
              src={exp.image}
              alt=""
              aria-hidden="true"
              loading={index === 0 ? undefined : "lazy"}
              className="absolute inset-0 h-full w-full object-cover"
            />
            {/* The scrim is only needed under the copy; a collapsed strip reads
                better as a clean slice of photograph. */}
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-primary via-primary/40 to-transparent"
              style={{
                opacity: isActive ? 1 : 0,
                transition: reduced
                  ? "none"
                  : `opacity ${CONTENT_FADE_MS}ms ease-out`,
              }}
            />
            {/* Fixed width, clipped by the panel — see the note at the top. It
                stays in the DOM while hidden so every panel is announced with
                its own title and description, not just the open one. */}
            <div
              className="absolute bottom-0 left-0 w-[clamp(15rem,26vw,26rem)] p-6"
              style={{
                opacity: isActive ? 1 : 0,
                transition: reduced
                  ? "none"
                  : `opacity ${CONTENT_FADE_MS}ms ease-out ${
                      isActive ? CONTENT_DELAY_MS : 0
                    }ms`,
              }}
            >
              <h3 className="mb-2 truncate text-xl font-bold text-white drop-shadow">
                {exp.title}
              </h3>
              <p className="truncate text-sm leading-relaxed text-white/85">
                {exp.description}
              </p>
              <div className="mt-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-accent">
                <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{capacityLabel(exp)}</span>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
