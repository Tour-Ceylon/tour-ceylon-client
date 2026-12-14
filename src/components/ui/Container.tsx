import * as React from "react";
import { cn } from "./utils";

/**
 * Shared horizontal measure. `max-w-[var(--container-max)]` /
 * `px-[var(--gutter)]` read the tokens defined in globals.css so every
 * consumer stays in lockstep without retyping `max-w-7xl mx-auto px-4
 * sm:px-6`.
 *
 * Not adopted by any existing page yet — this PR only introduces it.
 */
export function Container({
  as: Tag = "div",
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { as?: React.ElementType }) {
  return (
    <Tag
      data-slot="container"
      className={cn("mx-auto w-full max-w-[var(--container-max)] px-[var(--gutter)]", className)}
      {...props}
    >
      {children}
    </Tag>
  );
}
