"use client";

import { ArrowLeft } from "lucide-react";
import { cn } from "@/components/ui/utils";

/**
 * The shared skin for the top of every detail page.
 *
 * ONE HERO, FOUR PAGES. Package, Stays, Experience and Safari each showed the
 * same three things — a photograph, a title, and a line of key facts — in three
 * different arrangements: Package overlaid them on a wide rounded photo,
 * Experience and Safari boxed the photo and put the title in a separate card
 * (Safari above the image, Experience below), and Stays used a plain title bar
 * over a gallery grid. This component is Package's treatment, lifted out so the
 * other three adopt it rather than re-implement it. The duplicated in-page navs
 * are the cautionary tale: the same markup copied twice drifted apart and took
 * a layout bug with it.
 *
 * WHAT STAYS PAGE-SPECIFIC. Only the two slots. `image` is whatever that page
 * puts behind the scrim — a carousel on Package, a single shot on Experience
 * and Safari, the selected gallery frame on Stays — and `children` is the
 * overlay content, which differs because the pages genuinely describe different
 * things. Nothing here decides what a page shows; it decides how it is framed.
 *
 * THE SCRIM is the same vertical gradient PageHero uses, for the same reason:
 * the type sits in the lower half, so that is where the gradient is darkest and
 * the photograph keeps more of itself up top. Both layers are
 * pointer-events-none so a carousel or lightbox underneath stays clickable;
 * anything interactive in the overlay has to opt back in with
 * `pointer-events-auto`.
 */

/** Wide and shallow, so the photo reads as a banner rather than a panel.
 *
 *  16:9 on phones — ~211px at 375px. Short enough that the banner does not eat
 *  the viewport, and once the overlay type below is sized for a phone the
 *  badges, title and meta row clear it with room to spare. The desktop crop is
 *  untouched from sm up. */
const HERO_ASPECT = "aspect-[16/9] sm:aspect-[21/9]";

export function DetailHero({
  image,
  children,
  className,
  /** Escape hatch for a page whose art direction needs a taller crop. */
  aspectClassName = HERO_ASPECT,
}: {
  /** The photograph layer: an <img>, a carousel, whatever that page uses. */
  image: React.ReactNode;
  /** Overlay content — badges, title, key facts. */
  children: React.ReactNode;
  className?: string;
  aspectClassName?: string;
}) {
  return (
    <div
      className={cn(
        "relative mb-6 w-full max-w-full rounded-3xl overflow-hidden shadow-2xl",
        className
      )}
    >
      <div className={cn(aspectClassName, "bg-muted")}>{image}</div>

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none"
      />
      {/* Phone-only reinforcement: the overlay sits over much more of a short
          banner than it does over a wide one, so it needs darkness behind all
          of it rather than just the lower third. */}
      <div
        aria-hidden="true"
        className="sm:hidden absolute inset-0 bg-gradient-to-t from-black/85 via-black/50 to-black/15 pointer-events-none"
      />

      <div className="absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-6 sm:right-6 md:bottom-8 md:left-8 md:right-8 min-w-0 pointer-events-none">
        {children}
      </div>
    </div>
  );
}

/* ── Plain header type scale ───────────────────────────────────────────────
   For the four detail pages that now open with a title block on the page
   background and the shared PhotoGallery beneath it, rather than type overlaid
   on a photograph. Same job as the HERO_* scale below — one set of strings so
   the four headers cannot drift — but coloured for a cream page instead of a
   dark scrim. */

/** Wrapper for the header block above the gallery. */
export const PAGE_HEADER = "mb-4 min-w-0";

/** The badge row above the title. */
export const PAGE_HEADER_BADGE_ROW = "flex flex-wrap items-center gap-2 mb-3 min-w-0";

/** The lead badge — solid navy, for the category or headline claim. */
export const PAGE_HEADER_BADGE =
  "inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground max-w-full break-words";

/** Secondary badges — outlined, so they sit quietly beside the lead one. */
export const PAGE_HEADER_BADGE_SOFT =
  "inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground max-w-full break-words";

/** The page title. Fluid, so a long name still fits one or two lines. */
export const PAGE_HEADER_TITLE =
  "text-foreground font-bold leading-tight tracking-tight text-[clamp(1.5rem,4vw,2.5rem)] [overflow-wrap:anywhere]";

/** One supporting line under the title. */
export const PAGE_HEADER_SUBTITLE =
  "mt-2 text-sm sm:text-base font-medium text-muted-foreground max-w-3xl break-words";

/** The row of key facts beneath the title. */
export const PAGE_HEADER_META =
  "mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm font-medium text-muted-foreground min-w-0";

/** Icons inside PAGE_HEADER_META. Navy, since the page behind them is cream. */
export const PAGE_HEADER_META_ICON = "w-4 h-4 shrink-0 text-primary";

/* ── Overlay type scale ────────────────────────────────────────────────────
   Exported as classes rather than components because each page fills them with
   different fields. Sharing the strings is what keeps the four titles the same
   size and weight without pretending the content is the same. */

/** The page title. Fluid, so a long hotel name still fits the banner. */
export const HERO_TITLE =
  "text-primary-foreground font-bold leading-tight tracking-tight text-[clamp(1.375rem,5vw,3rem)] line-clamp-2 [overflow-wrap:anywhere]";

/** One supporting line under the title. */
export const HERO_SUBTITLE =
  "text-primary-foreground/90 font-medium max-w-full sm:max-w-2xl text-[clamp(0.8125rem,2vw,1.1rem)] line-clamp-2 sm:line-clamp-none break-words";

/** The row of key facts beneath the title. */
export const HERO_META =
  "flex flex-wrap items-center gap-x-4 sm:gap-x-6 gap-y-1.5 text-primary-foreground/80 text-xs sm:text-sm font-medium min-w-0 max-w-full [&>*]:min-w-0 [&>*]:max-w-full [&>*]:break-words";

/** Icons inside HERO_META. Gold, not navy: navy on the scrim is a hole. */
export const HERO_META_ICON = "w-3.5 h-3.5 sm:w-4 sm:h-4 text-accent shrink-0";

/** The lead badge — solid navy, for the category or headline claim. */
export const HERO_BADGE =
  "inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-primary text-primary-foreground text-[10px] sm:text-xs font-semibold max-w-full break-words";

/** Secondary badges — frosted, so they read against any photograph. */
export const HERO_BADGE_GLASS =
  "inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-card/20 backdrop-blur-md text-primary-foreground text-[10px] sm:text-xs font-medium max-w-full break-words";

/** Wrapper for the badge row above the title. */
export const HERO_BADGE_ROW =
  "flex flex-wrap items-center gap-1.5 sm:gap-2 mb-2 sm:mb-3 min-w-0";

/**
 * The "Back to …" link, identical on all four pages.
 *
 * It had four spellings — a plain text link, a bordered pill, a bordered pill
 * with a literal "←" character, and a link living in its own full-width bar —
 * so it moved as you went between pages. One component, one position: first
 * thing inside the page container, directly above the hero.
 */
export function DetailBackLink({
  label,
  onClick,
  className,
}: {
  label: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group inline-flex max-w-full items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors",
        className
      )}
    >
      <ArrowLeft className="w-4 h-4 shrink-0 transition-transform group-hover:-translate-x-0.5" />
      {label}
    </button>
  );
}

/**
 * The row the back link sits in. Pages with their own top-level actions (Stays'
 * save button) pass them as children and they align to the right; pages without
 * any just get the link.
 */
export function DetailTopBar({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-4 sm:mb-6">
      <DetailBackLink label={label} onClick={onClick} />
      {children}
    </div>
  );
}
