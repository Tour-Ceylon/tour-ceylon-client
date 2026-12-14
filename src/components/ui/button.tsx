"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "./utils";
import { useDirectionalFill } from "@/lib/ui/useDirectionalFill";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-pill)] text-sm font-bold transition-all duration-[var(--dur-ui)] ease-[var(--ease-ui)] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive will-change-transform",
  {
    variants: {
      variant: {
        /** Gold pill, navy text — the site's one primary CTA look. "default"
         *  is kept as an alias so existing call sites with no `variant` prop
         *  get this look for free. */
        default:
          "bg-[var(--gold)] text-[var(--navy-dark)] shadow-md hover:shadow-[0_10px_28px_rgba(201,169,97,0.35)] active:scale-[0.98]",
        primary:
          "bg-[var(--gold)] text-[var(--navy-dark)] shadow-md hover:shadow-[0_10px_28px_rgba(201,169,97,0.35)] active:scale-[0.98]",
        /** Outlined navy, gold focus ring — the one secondary look. "outline"
         *  is kept as an alias for existing call sites. */
        secondary:
          "border-2 border-[var(--navy-dark)] bg-transparent text-[var(--navy-dark)] active:scale-[0.98]",
        outline:
          "border-2 border-[var(--navy-dark)] bg-transparent text-[var(--navy-dark)] active:scale-[0.98]",
        destructive:
          "bg-destructive text-white hover:bg-destructive/90 active:scale-[0.98] focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 dark:bg-destructive/60",
        ghost:
          "bg-transparent text-foreground hover:bg-primary/5 hover:text-primary",
        link: "text-[var(--gold-deep-text)] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-5 py-2.5 has-[>svg]:px-4",
        sm: "h-9 gap-1.5 px-4 has-[>svg]:px-3",
        lg: "h-13 px-8 text-base has-[>svg]:px-6",
        icon: "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);


/** Directional fill-on-hover (see .btn-fill in globals.css) — on by default
 *  for the two variants it reads well on (the gold primary pill and the navy
 *  outline one), off for every other variant and for the icon-only size.
 *  Pass `withFill={false}` to opt a specific button out. */
const FILL_VARIANT_CLASS: Partial<Record<string, string>> = {
  default: "btn-fill--gold-on-cream",
  primary: "btn-fill--gold-on-cream",
  secondary: "btn-fill--outline-on-cream",
  outline: "btn-fill--outline-on-cream",
};

function Button({
  className,
  variant,
  size,
  asChild = false,
  withFill,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    withFill?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";
  const fillVariantClass = FILL_VARIANT_CLASS[variant ?? "default"];
  const fillEnabled = (withFill ?? Boolean(fillVariantClass)) && size !== "icon" && Boolean(fillVariantClass);
  const { onPointerEnter, onPointerLeave } = useDirectionalFill();

  return (
    <Comp
      data-slot="button"
      className={cn(
        buttonVariants({ variant, size, className }),
        fillEnabled && ["btn-fill", fillVariantClass]
      )}
      {...(fillEnabled ? { onPointerEnter, onPointerLeave } : null)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
