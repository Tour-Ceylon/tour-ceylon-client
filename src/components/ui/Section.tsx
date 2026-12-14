import * as React from "react";
import { cn } from "./utils";
import { Container } from "./Container";

/**
 * Shared vertical rhythm for a page section: `py-[var(--section-py)]`
 * (4rem, 6rem at lg+ — see globals.css) instead of each section picking its
 * own `py-16 lg:py-24`. Composes Container by default since most sections
 * want the same horizontal measure too; pass `container={false}` for a
 * section that needs full-bleed content (e.g. an edge-to-edge image) and
 * wrap only the parts that need it in a `Container` of their own.
 *
 * Not adopted by any existing page yet — this PR only introduces it.
 */
export function Section({
  className,
  containerClassName,
  container = true,
  id,
  "aria-label": ariaLabel,
  children,
  ...props
}: React.ComponentProps<"section"> & {
  container?: boolean;
  containerClassName?: string;
}) {
  return (
    <section
      data-slot="section"
      id={id}
      aria-label={ariaLabel}
      className={cn("py-[var(--section-py)]", className)}
      {...props}
    >
      {container ? <Container className={containerClassName}>{children}</Container> : children}
    </section>
  );
}
