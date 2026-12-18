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
        /** Gold pill, navy text — the site's one primary CTA look, same on
         *  every `surface`. "default" is kept as an alias so existing call
         *  sites with no `variant` prop get this look for free. */
        default:
          "bg-[var(--gold)] text-[var(--navy-dark)] shadow-md hover:shadow-[0_10px_28px_rgba(201,169,97,0.35)] active:scale-[0.98]",
        primary:
          "bg-[var(--gold)] text-[var(--navy-dark)] shadow-md hover:shadow-[0_10px_28px_rgba(201,169,97,0.35)] active:scale-[0.98]",
        /** Outline pill — navy on a light surface, cream on a dark one (see
         *  the surface compound variants below). Never a solid navy fill.
         *  "outline" is kept as an alias for existing call sites. */
        secondary: "border-2 bg-transparent active:scale-[0.98]",
        outline: "border-2 bg-transparent active:scale-[0.98]",
        /** Red outline, not a solid red fill — the fill only appears on
         *  hover/focus via the shared .btn-fill mechanism (see below). */
        destructive:
          "border-2 border-destructive bg-transparent text-destructive active:scale-[0.98]",
        /** Text-only on both — surface decides the idle colour, hover is
         *  always the gold underline (see the compound variants below). */
        ghost: "bg-transparent underline-offset-4 hover:underline",
        link: "bg-transparent underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-5 py-2.5 has-[>svg]:px-4",
        sm: "h-9 gap-1.5 px-4 has-[>svg]:px-3",
        lg: "h-13 px-8 text-base has-[>svg]:px-6",
        icon: "size-10",
      },
      /** Which background the button sits on. Only `secondary`/`outline`
       *  and `ghost`/`link` read this — `primary`/`default` is the same gold
       *  pill everywhere, and `destructive` is the same red outline
       *  everywhere, so neither needs a surface-specific idle look, only
       *  (for secondary) a different hover fill target — see
       *  FILL_RECIPE below. */
      surface: {
        light: "",
        dark: "",
      },
    },
    compoundVariants: [
      {
        variant: ["secondary", "outline"],
        surface: "light",
        class: "border-[var(--navy-dark)] text-[var(--navy-dark)]",
      },
      {
        variant: ["secondary", "outline"],
        surface: "dark",
        class: "border-[var(--cream)] text-[var(--cream)]",
      },
      {
        variant: ["ghost", "link"],
        surface: "light",
        class: "text-[var(--navy-dark)] hover:text-[var(--gold-deep-text)]",
      },
      {
        variant: ["ghost", "link"],
        surface: "dark",
        class: "text-[var(--cream)] hover:text-[var(--gold)]",
      },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
      surface: "light",
    },
  },
);

type Surface = "light" | "dark";

/** Directional fill-on-hover (see .btn-fill in globals.css) — on by default
 *  for the three variants it reads well on (the gold primary pill, the
 *  outline secondary one, and the red-outline destructive one), off for
 *  ghost/link (text-only, per the system) and for the icon-only size. Pass
 *  `withFill={false}` to opt a specific button out. Keyed by variant, then
 *  by `surface`, since the fill TARGET colour (not just the idle look)
 *  flips between a light and a dark background. */
const FILL_RECIPE: Partial<Record<string, Record<Surface, string>>> = {
  default: { light: "btn-fill--primary-light", dark: "btn-fill--primary-dark" },
  primary: { light: "btn-fill--primary-light", dark: "btn-fill--primary-dark" },
  secondary: { light: "btn-fill--secondary-light", dark: "btn-fill--secondary-dark" },
  outline: { light: "btn-fill--secondary-light", dark: "btn-fill--secondary-dark" },
  destructive: { light: "btn-fill--destructive", dark: "btn-fill--destructive" },
};

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    withFill?: boolean;
    surface?: Surface;
  };

/* forwardRef, not a plain function component — several scroll/animation
   call sites (GSAP, Framer Motion) attach a ref directly to a CTA for
   measurement or targeting. React 18 silently drops a ref passed to a
   plain function component, so without this a <Button ref={...}> would
   compile but never actually reach the DOM node. */
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, surface = "light", asChild = false, withFill, ...props },
  ref,
) {
  const Comp = asChild ? Slot : "button";
  const fillVariantClass = FILL_RECIPE[variant ?? "default"]?.[surface];
  const fillEnabled = (withFill ?? Boolean(fillVariantClass)) && size !== "icon" && Boolean(fillVariantClass);
  const { onPointerEnter, onPointerLeave } = useDirectionalFill();

  return (
    <Comp
      ref={ref}
      data-slot="button"
      className={cn(
        buttonVariants({ variant, size, surface, className }),
        fillEnabled && ["btn-fill", fillVariantClass]
      )}
      {...(fillEnabled ? { onPointerEnter, onPointerLeave } : null)}
      {...props}
    />
  );
});

export { Button, buttonVariants };
