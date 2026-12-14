"use client";

import { ShieldCheck, Clock, Coffee, Car } from "lucide-react";
import { Chip, type ChipTone } from "@/components/ui/Chip";

/**
 * Tones, not the old raw Tailwind greens/blues/ambers/purples: this palette
 * has no blue or purple, so those two were never brand colours to begin with.
 *
 *   - Free cancellation -> success (forest-green): a guarantee about risk,
 *     the same meaning BookingStatusPill's "confirmed" state uses.
 *   - Pay later -> info (navy): a neutral fact about timing, not a perk or a
 *     risk — the same quiet navy BookingStatusPill uses for "completed".
 *   - Breakfast / pickup included -> gold: these are upsell perks, the same
 *     "worth noticing" role gold already plays for CardMeta's "Instant Book"
 *     and DetailHero's accent badges — neutral grey would bury them.
 */
const policies: { icon: typeof ShieldCheck; label: string; tone: ChipTone }[] = [
  { icon: ShieldCheck, label: "Free cancellation", tone: "success" },
  { icon: Clock, label: "Pay later", tone: "info" },
  { icon: Coffee, label: "Breakfast included", tone: "gold" },
  { icon: Car, label: "Pickup included", tone: "gold" },
];

export function PolicyChips({ items = ["Free cancellation", "Pay later"] }: { items?: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {policies
        .filter((p) => items.includes(p.label))
        .map((p) => (
          <Chip key={p.label} tone={p.tone} icon={p.icon} pill>
            {p.label}
          </Chip>
        ))}
    </div>
  );
}
