"use client";

import { cn } from "@/components/ui/utils";
import { MONTHS, type MonthAnswer } from "@/lib/tripQuiz/matching";

/**
 * A 4x3 grid of plain month buttons, Jan to Dec, plus a separate "Flexible"
 * toggle. Each click both sets the answer and fires onCommit — same
 * single-tap commit pattern as the vibe list, so there's no drag/release
 * state to manage and no bespoke arrow-key handling: native Tab/Enter/Space
 * is all a button grid needs, and the panel's own ArrowLeft/Right step
 * shortcut (StepWhen's ancestor) already applies uniformly here same as on
 * every other plain button in the quiz.
 */
export function MonthDial({
  value,
  onChange,
  onCommit,
}: {
  value: MonthAnswer | null;
  onChange: (month: MonthAnswer) => void;
  onCommit: () => void;
}) {
  const isFlexible = value === "Flexible";

  const pick = (month: MonthAnswer) => {
    onChange(month);
    onCommit();
  };

  return (
    <div>
      <div role="group" aria-label="Travel month" className="grid grid-cols-4 gap-2">
        {MONTHS.map((month) => {
          const selected = value === month;
          return (
            <button
              key={month}
              type="button"
              onClick={() => pick(month)}
              aria-pressed={selected}
              className={cn(
                "flex min-h-11 items-center justify-center whitespace-nowrap rounded-full border px-1 text-[14px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1628]",
                selected
                  ? "border-transparent bg-accent text-[#0a1628]"
                  : "border-cream/25 text-cream hover:border-cream/40"
              )}
            >
              {month}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => pick("Flexible")}
        aria-pressed={isFlexible}
        className={cn(
          "mt-3 min-h-11 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
          isFlexible ? "text-accent" : "text-cream/70 hover:text-cream"
        )}
      >
        I'm flexible
      </button>
    </div>
  );
}
