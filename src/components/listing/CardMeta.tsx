"use client";

import { Fragment } from "react";
import { MapPin, type LucideIcon } from "lucide-react";
import { cn } from "@/components/ui/utils";

/**
 * The two quiet lines on a listing card: where it is, and what it includes.
 *
 * WHY THESE EXIST. Both cards (PackageResultCard for packages, ResultCard for
 * stays / safari / experiences / transport) carried the same block of three or
 * four bordered pills under the description. Four pills is four boxes competing
 * with the title and the price for the eye, and on the package card one of them
 * restated the route that was already printed above the title. The facts are
 * worth keeping; the boxes are not — so the pills become one dot-separated
 * line, and the route gets a single home.
 *
 * TONE carries the meaning the old pills carried with colour. The trust pills
 * were blue and orange — neither is in the palette — so "verified" takes the
 * forest green the site already uses for confirmed/positive, and "instant book"
 * takes the gold accent.
 */

export type MetaTone = "trust" | "accent" | "muted";

export type CardMetaItem = {
  icon: LucideIcon;
  text: string;
  tone?: MetaTone;
};

const TONE_ICON: Record<MetaTone, string> = {
  trust: "text-[color:var(--forest-green)]",
  accent: "text-accent",
  muted: "text-primary/60",
};

/**
 * One compact line: `✓ Verified · ⚡ Instant Book · 10 Days`.
 *
 * Wraps rather than truncates, because every item is a distinct fact and
 * dropping one silently would lose data the card is meant to show.
 */
export function CardMetaRow({
  items,
  className,
}: {
  items: CardMetaItem[];
  className?: string;
}) {
  if (!items.length) return null;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-black uppercase tracking-wider text-foreground/70",
        className
      )}
    >
      {items.map((item, index) => (
        <Fragment key={`${item.text}-${index}`}>
          {index > 0 && (
            <span aria-hidden="true" className="text-border select-none">
              ·
            </span>
          )}
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <item.icon
              className={cn(
                "w-3.5 h-3.5 shrink-0",
                TONE_ICON[item.tone ?? "muted"]
              )}
            />
            {item.text}
          </span>
        </Fragment>
      ))}
    </div>
  );
}

/**
 * The single place a card states where something is — the package route, or a
 * listing's destination. Truncates, because a long route is one value and half
 * of it still reads as that value.
 */
export function CardRouteLine({
  icon: Icon = MapPin,
  text,
  className,
}: {
  icon?: LucideIcon;
  text: string;
  className?: string;
}) {
  if (!text) return null;

  return (
    <p
      className={cn(
        "flex items-center gap-1.5 min-w-0 text-[11px] font-bold uppercase tracking-widest text-muted-foreground",
        className
      )}
      title={text}
    >
      <Icon className="w-3.5 h-3.5 shrink-0 text-primary/60" />
      <span className="truncate">{text}</span>
    </p>
  );
}

/**
 * Card body copy. Deliberately lighter and smaller than CardMetaRow: the
 * description is context, the meta line is the facts, and before this the
 * description was the heavier of the two.
 */
export function CardDescription({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "text-[13px] leading-relaxed text-muted-foreground/80 line-clamp-2",
        className
      )}
    >
      {children}
    </p>
  );
}
