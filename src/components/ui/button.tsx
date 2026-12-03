"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "./utils";
import { useDirectionalFill } from "@/lib/ui/useDirectionalFill";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-sm font-bold transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive will-change-transform",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-md hover:-translate-y-[3px] hover:scale-[1.03] hover:shadow-[0_10px_32px_rgba(10,25,47,0.28)] hover:bg-[#112240] active:translate-y-0 active:scale-[0.98]",
        destructive:
          "bg-destructive text-white hover:bg-destructive/90 hover:-translate-y-1 hover:shadow-lg focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 dark:bg-destructive/60",
        outline:
          "border border-primary/30 bg-background text-foreground hover:bg-primary/5 hover:text-primary hover:border-primary/60 hover:-translate-y-1 dark:bg-input/30 dark:border-input dark:hover:bg-input/50",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80 hover:-translate-y-0.5",
        ghost:
          "hover:bg-primary/5 hover:text-primary dark:hover:bg-accent/50",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-5 py-2.5 has-[>svg]:px-4",
        sm: "h-9 rounded-[8px] gap-1.5 px-4 has-[>svg]:px-3",
        lg: "h-13 rounded-[10px] px-8 text-base has-[>svg]:px-6",
        icon: "size-10 rounded-[10px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);


/** Directional fill-on-hover (see .btn-fill in globals.css) — on by default
 *  for the two variants it reads well on ("default" being a solid navy pill,
 *  "outline" an outline one), off for every other variant and for the
 *  icon-only size. Pass `withFill={false}` to opt a specific button out. */
const FILL_VARIANT_CLASS: Partial<Record<string, string>> = {
  default: "btn-fill--primary-on-cream",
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
