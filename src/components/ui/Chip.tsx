import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "./utils";

/**
 * Small label built from the real theme tokens — the brand palette has no
 * blue/orange/purple, so chips are told apart by navy, gold and forest-green
 * rather than borrowed Tailwind palette colours. Modelled on
 * BookingStatusPill and DetailHero's HERO_BADGE styles; see those for the
 * same tones in use elsewhere.
 *
 * Rectangular (`rounded-md`) by default, since most chips sit inside a card
 * next to square-ish content; pass `pill` for a fully rounded one (status
 * pills, hero badges).
 */
export type ChipTone = "neutral" | "success" | "info" | "gold";

const TONE_CLASS: Record<ChipTone, string> = {
  neutral: "bg-muted text-muted-foreground border-border",
  success:
    "bg-[color:var(--forest-green)]/10 text-[color:var(--forest-green)] border-[color:var(--forest-green)]/35",
  info: "bg-primary/8 text-primary border-primary/25",
  gold: "bg-[color:var(--gold)]/15 text-[color:var(--gold-deep-text)] border-[color:var(--gold-deep)]/45",
};

export function Chip({
  tone = "neutral",
  icon: Icon,
  pill = false,
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & {
  tone?: ChipTone;
  icon?: LucideIcon;
  pill?: boolean;
}) {
  return (
    <span
      data-slot="chip"
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 border px-2.5 py-1 text-xs font-medium break-words",
        pill ? "rounded-[var(--radius-pill)]" : "rounded-md",
        TONE_CLASS[tone],
        className
      )}
      {...props}
    >
      {Icon && <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      {children}
    </span>
  );
}
