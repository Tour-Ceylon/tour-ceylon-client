"use client";

import * as React from "react";
import NextImage from "next/image";
import Link from "next/link";
import { Heart, ImageOff, MapPin } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { Button } from "@/components/ui/button";

/**
 * Shared presentational shell for every listing-style card (stay, safari,
 * experience, package, wishlist, quiz result, home showcase). Callers own all
 * data fetching, routing side-effects and price computation — this component
 * only lays the result out. See the ResultCard migration for the reference
 * integration.
 */

export type ListingCardTone = "neutral" | "success" | "gold";

export interface ListingCardMeta {
  label: string;
  tone?: ListingCardTone;
  icon?: React.ReactNode;
}

export type ListingCardPrice =
  | { amount: string; unit?: string; prefix?: string }
  | "on-request";

export type ListingCardVariant = "grid" | "list" | "compact";
export type ListingCardSurface = "light" | "dark";

export interface ListingCardProps {
  href: string;
  image?: string | null;
  imageAlt: string;
  badge: string;
  /** Second small pill next to `badge` — e.g. an admin-only draft/status flag. */
  secondaryBadge?: string;
  title: string;
  location?: string;
  description?: string;
  /** Only the first 3 are rendered. */
  metas?: ListingCardMeta[];
  price: ListingCardPrice;
  cta: string;
  saved?: boolean;
  onToggleSave?: () => void;
  /**
   * Fires on a plain left click of the card's title/overlay link in place of
   * following `href`. Exists only so a caller can keep custom click handling
   * (e.g. a router.push with extra side effects, or a modal) instead of a
   * plain navigation — modifier-clicks (cmd/ctrl/shift) and middle-clicks
   * always fall through to the real `<a href>` so "open in new tab" keeps
   * working.
   */
  onActivate?: () => void;
  variant?: ListingCardVariant;
  surface?: ListingCardSurface;
  className?: string;
}

const CARD_RADIUS = "rounded-[var(--radius-card)]";

/** Same CTA look on every card, everywhere — overrides Button's own
 *  text-sm/font-bold/px-5 defaults via twMerge, so "View details" on
 *  /packages reads identically to "Select dates" on /browse. */
const CTA_TEXT_CLASS = "min-h-11 px-4 text-xs font-extrabold uppercase tracking-[0.07em]";

const SURFACE_CARD_CLASS: Record<ListingCardSurface, string> = {
  light:
    "bg-card border-[color:var(--navy-dark)]/[0.12] hover:border-[color:var(--navy-dark)]/[0.18] text-foreground",
  dark: "bg-[color:var(--cream)]/[0.06] border-[color:var(--cream)]/[0.24] text-[color:var(--cream)]",
};

const SURFACE_MUTED_CLASS: Record<ListingCardSurface, string> = {
  light: "text-muted-foreground",
  dark: "text-[color:var(--cream)]/65",
};

const SURFACE_LOCATION_CLASS: Record<ListingCardSurface, string> = {
  light: "text-[color:var(--gold-deep-text)]",
  dark: "text-[color:var(--gold-light)]",
};

const TONE_CLASS: Record<ListingCardSurface, Record<ListingCardTone, string>> = {
  light: {
    neutral: "text-muted-foreground",
    success: "text-[color:var(--forest-green)]",
    gold: "text-[color:var(--gold-deep-text)]",
  },
  dark: {
    // --forest-green has no approved lighter tint for a dark card, so both
    // accent tones read in --gold-light here rather than inventing a new hex.
    neutral: "text-[color:var(--cream)]/65",
    success: "text-[color:var(--gold-light)]",
    gold: "text-[color:var(--gold-light)]",
  },
};

function isPlainLeftClick(e: React.MouseEvent) {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

function CardImage({
  image,
  alt,
  sizes,
  surface,
}: {
  image?: string | null;
  alt: string;
  sizes: string;
  surface: ListingCardSurface;
}) {
  const [errored, setErrored] = React.useState(false);
  const showPlaceholder = !image || errored;

  if (showPlaceholder) {
    return (
      <div
        className={cn(
          "flex h-full w-full flex-col items-center justify-center gap-1.5",
          surface === "dark"
            ? "bg-[color:var(--cream)]/10 text-[color:var(--cream)]/50"
            : "bg-[color:var(--cream)] text-[color:var(--navy-dark)]/40"
        )}
      >
        <ImageOff className="h-6 w-6" aria-hidden="true" />
        <span className="text-xs font-bold uppercase tracking-wide">Photo coming soon</span>
      </div>
    );
  }

  return (
    <NextImage
      src={image}
      alt={alt}
      fill
      unoptimized
      sizes={sizes}
      onError={() => setErrored(true)}
      className="object-cover transition-transform duration-[var(--dur-ui)] ease-[var(--ease-ui)] group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
    />
  );
}

function SaveButton({
  saved,
  onToggleSave,
  className,
}: {
  saved?: boolean;
  onToggleSave?: () => void;
  className?: string;
}) {
  if (!onToggleSave) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggleSave();
      }}
      aria-label="Save to wishlist"
      aria-pressed={!!saved}
      className={cn(
        "z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-lg backdrop-blur-md transition-colors duration-[var(--dur-ui)] ease-[var(--ease-ui)]",
        saved
          ? "bg-[var(--gold)] text-[var(--navy-dark)]"
          : "bg-card/85 text-[color:var(--navy-dark)]/70 hover:bg-card hover:text-[color:var(--gold-deep-text)]",
        className
      )}
    >
      <Heart className="h-4 w-4" fill={saved ? "currentColor" : "none"} aria-hidden="true" />
    </button>
  );
}

function BadgeRow({ badge, secondaryBadge }: { badge: string; secondaryBadge?: string }) {
  return (
    <div className="absolute top-3 left-3 flex gap-1.5 md:top-4 md:left-4">
      <span className="rounded-full bg-card/95 px-3 py-1 text-xs font-extrabold uppercase tracking-widest text-[color:var(--navy-dark)] shadow-lg backdrop-blur-md">
        {badge}
      </span>
      {secondaryBadge && (
        <span className="rounded-full bg-primary/85 px-3 py-1 text-xs font-extrabold uppercase tracking-widest text-primary-foreground shadow-lg backdrop-blur-md">
          {secondaryBadge}
        </span>
      )}
    </div>
  );
}

function MetaRow({
  items,
  surface,
  className,
}: {
  items: ListingCardMeta[];
  surface: ListingCardSurface;
  className?: string;
}) {
  const shown = items.slice(0, 3);
  if (!shown.length) return null;
  return (
    <div
      className={cn(
        // max-h-9 (2.25rem) = two text-xs (1rem) lines + the gap-y-1 (0.25rem)
        // between them — a hard clamp so a long label or a third chip never
        // grows past 2 lines and pushes the footer out of a fixed-height card.
        "flex max-h-9 flex-wrap items-center gap-x-3.5 gap-y-1 overflow-hidden text-xs font-bold uppercase tracking-wider",
        className
      )}
    >
      {shown.map((item, index) => (
        <span
          key={`${item.label}-${index}`}
          className={cn(
            "inline-flex items-center gap-1.5 whitespace-nowrap",
            TONE_CLASS[surface][item.tone ?? "neutral"]
          )}
        >
          {item.icon}
          {item.label}
        </span>
      ))}
    </div>
  );
}

function PriceBlock({
  price,
  surface,
  size = "default",
}: {
  price: ListingCardPrice;
  surface: ListingCardSurface;
  size?: "default" | "compact";
}) {
  const mutedClass = SURFACE_MUTED_CLASS[surface];

  if (price === "on-request") {
    return (
      <div className="flex min-w-0 flex-col">
        <span className={cn("text-xs font-bold uppercase tracking-wider", mutedClass)}>Price</span>
        <span className={cn(size === "compact" ? "text-sm" : "text-lg", "font-extrabold")}>On request</span>
      </div>
    );
  }

  if (size === "compact") {
    return (
      <p className="min-w-0 truncate text-sm font-bold">
        {price.prefix ?? "From"} {price.amount}
        {price.unit && <span className={cn("ml-1 text-xs font-bold uppercase tracking-wider", mutedClass)}>{price.unit}</span>}
      </p>
    );
  }

  return (
    <div className="flex min-w-0 flex-col">
      <span className={cn("text-xs font-bold uppercase tracking-wider", mutedClass)}>{price.prefix ?? "From"}</span>
      <div className="flex flex-wrap items-baseline gap-1 leading-none">
        <span className="text-2xl font-extrabold tracking-tight">{price.amount}</span>
        {price.unit && (
          <span className={cn("text-xs font-bold uppercase tracking-wider", mutedClass)}>{price.unit}</span>
        )}
      </div>
    </div>
  );
}

export function ListingCard({
  href,
  image,
  imageAlt,
  badge,
  secondaryBadge,
  title,
  location,
  description,
  metas = [],
  price,
  cta,
  saved,
  onToggleSave,
  onActivate,
  variant = "grid",
  surface = "light",
  className,
}: ListingCardProps) {
  const handleTitleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onActivate && isPlainLeftClick(e)) {
      e.preventDefault();
      onActivate();
    }
  };

  const cardClass = cn(
    "group relative flex overflow-hidden border shadow-sm transition-[transform,box-shadow,border-color] duration-[var(--dur-ui)] ease-[var(--ease-ui)] hover:-translate-y-1 hover:shadow-xl motion-reduce:transition-none motion-reduce:hover:translate-y-0",
    CARD_RADIUS,
    SURFACE_CARD_CLASS[surface],
    className
  );

  const titleLink = (
    <Link
      href={href}
      onClick={handleTitleLinkClick}
      className="outline-none focus-visible:underline"
    >
      {title}
      {/* Stretched-link overlay: absolute with no z-index of its own, so it
          paints at the base of the card's stacking order and the heart/CTA
          (explicit z-10) always receive the click above it. It positions
          against the outer card div (the nearest `relative` ancestor) only
          because this Link itself is left at the default `position: static`
          — giving the Link `relative` would shrink the overlay down to just
          the title's own text box. */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-0 focus-visible:ring-2 focus-visible:ring-[var(--gold)] focus-visible:ring-offset-2",
          CARD_RADIUS
        )}
      />
    </Link>
  );

  if (variant === "compact") {
    return (
      <div className={cn(cardClass, "h-auto items-center gap-3 p-3")}>
        <div className="relative h-[104px] w-[104px] shrink-0 overflow-hidden rounded-xl bg-muted">
          <CardImage image={image} alt={imageAlt} sizes="104px" surface={surface} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="line-clamp-1 text-base font-extrabold leading-tight">{titleLink}</h3>
          {location && (
            <p className={cn("flex items-center gap-1 truncate text-xs font-bold uppercase tracking-wider", SURFACE_LOCATION_CLASS[surface])}>
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{location}</span>
            </p>
          )}
          <PriceBlock price={price} surface={surface} size="compact" />
        </div>
        <SaveButton saved={saved} onToggleSave={onToggleSave} className="h-8 w-8 shrink-0" />
      </div>
    );
  }

  if (variant === "list") {
    return (
      <div className={cn(cardClass, "h-auto flex-row lg:h-[236px]")}>
        <div className="relative w-52 shrink-0 overflow-hidden bg-muted sm:w-60 lg:w-[240px]">
          <CardImage
            image={image}
            alt={imageAlt}
            sizes="(min-width: 1024px) 240px, (min-width: 640px) 240px, 208px"
            surface={surface}
          />
          <BadgeRow badge={badge} secondaryBadge={secondaryBadge} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col p-5">
          <div className="mb-2 flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <h3 className="line-clamp-1 text-lg font-extrabold leading-tight tracking-tight">{titleLink}</h3>
              {location && (
                <p className={cn("flex items-center gap-1.5 truncate text-xs font-bold uppercase tracking-wider", SURFACE_LOCATION_CLASS[surface])}>
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{location}</span>
                </p>
              )}
            </div>
            <SaveButton saved={saved} onToggleSave={onToggleSave} />
          </div>

          {description && (
            <p className={cn("mb-3 line-clamp-2 text-[13px] leading-relaxed", SURFACE_MUTED_CLASS[surface])}>{description}</p>
          )}

          <MetaRow items={metas} surface={surface} className="mb-3" />

          <div className="mt-auto flex items-end justify-between gap-3 pt-4">
            <PriceBlock price={price} surface={surface} />
            <Button
              asChild
              surface={surface}
              variant={price === "on-request" ? "secondary" : "default"}
              className={cn("relative z-10 shrink-0", CTA_TEXT_CLASS)}
            >
              <Link href={href} onClick={handleTitleLinkClick}>
                {cta}
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // grid (default)
  return (
    <div className={cn(cardClass, "h-auto flex-col lg:h-[520px]")}>
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <CardImage
          image={image}
          alt={imageAlt}
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          surface={surface}
        />
        <BadgeRow badge={badge} secondaryBadge={secondaryBadge} />
        <SaveButton saved={saved} onToggleSave={onToggleSave} className="absolute top-3 right-3 md:top-4 md:right-4" />
      </div>

      <div className="flex flex-1 flex-col p-6">
        <div className="mb-3 min-h-14 space-y-1.5">
          <h3 className="line-clamp-2 text-xl font-extrabold leading-tight tracking-tight">{titleLink}</h3>
          {location && (
            <p className={cn("flex items-center gap-1.5 truncate text-xs font-bold uppercase tracking-wider", SURFACE_LOCATION_CLASS[surface])}>
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{location}</span>
            </p>
          )}
        </div>

        {description && (
          <p className={cn("mb-4 line-clamp-2 flex-1 text-[13px] leading-relaxed", SURFACE_MUTED_CLASS[surface])}>{description}</p>
        )}

        <MetaRow items={metas} surface={surface} className="mb-3" />

        <div
          className={cn(
            "mt-auto flex items-end justify-between gap-3 pt-4",
            surface === "dark" ? "border-t border-[color:var(--cream)]/20" : "border-t border-border/60"
          )}
        >
          <PriceBlock price={price} surface={surface} />
          <Button
            asChild
            surface={surface}
            variant={price === "on-request" ? "secondary" : "default"}
            className={cn("relative z-10 shrink-0", CTA_TEXT_CLASS)}
          >
            <Link href={href} onClick={handleTitleLinkClick}>
              {cta}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
