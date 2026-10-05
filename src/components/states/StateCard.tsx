"use client";

import type { LucideIcon } from "lucide-react";
import {
  CircleX,
  Inbox,
  Lock,
  SearchX,
  ServerCrash,
  TimerReset,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/components/ui/utils";

/**
 * The one full-page "something other than content" panel.
 *
 * NOT A NEW DESIGN. This is the block the site had already settled on by
 * copying it: the empty cart on the trip page, the empty shortlist in the
 * sheet, "No results found" on browse, and "No packages found" on the packages
 * list were four hand-written copies of the same icon-bubble / title /
 * caption / action layout. They had already drifted — two different radii, two
 * different caption treatments, and the error variants were a bare red <p> with
 * no layout at all. Extracted here so a fifth state is a prop, not a paste.
 *
 * CALLERS MUST BE CLIENT COMPONENTS. `icon` takes a lucide component, and a
 * lucide icon is a forwardRef object rather than a plain value, so React cannot
 * serialise it across the Server -> Client boundary: passing one from a Server
 * Component fails at runtime with "Only plain objects can be passed to Client
 * Components". Put "use client" at the top of the page that renders these.
 *
 * TONE is the only thing that varies, because an empty shelf and a failed
 * request should not look the same. `neutral` is the house navy for "nothing
 * here yet", `danger` for "this broke", `success` for "this worked".
 */

type Tone = "neutral" | "danger" | "success";

const TONE_BUBBLE: Record<Tone, string> = {
  neutral: "bg-primary/5 text-primary",
  danger: "bg-destructive/10 text-destructive",
  success: "bg-[var(--forest-green)]/10 text-[color:var(--forest-green)]",
};

export function StateCard({
  icon: Icon,
  title,
  description,
  tone = "neutral",
  actions,
  /** `inline` drops the card chrome for use inside a panel or sheet. */
  variant = "card",
  className,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  tone?: Tone;
  actions?: React.ReactNode;
  variant?: "card" | "inline";
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      role="status"
      className={cn(
        "text-center",
        variant === "card"
          ? "py-20 md:py-28 px-6 bg-card rounded-3xl border-2 border-dashed border-border/60"
          : "py-12 px-6",
        className
      )}
    >
      <div
        className={cn(
          "size-20 rounded-full flex items-center justify-center mx-auto mb-6",
          TONE_BUBBLE[tone]
        )}
      >
        <Icon className="size-8" />
      </div>

      <p className="text-2xl font-black text-foreground mb-3 tracking-tight">
        {title}
      </p>

      {description && (
        <p className="text-muted-foreground max-w-xs mx-auto font-bold uppercase text-[10px] tracking-widest leading-loose opacity-70">
          {description}
        </p>
      )}

      {children}

      {actions && (
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          {actions}
        </div>
      )}
    </div>
  );
}

/* ── The named states ──────────────────────────────────────────────────────
   Thin wrappers rather than one component with a `kind` prop, so a call site
   reads as what it means and the default icon and copy travel with it. Every
   one of them still takes `title`/`description` overrides, because "no saved
   stays yet" and "no bookings yet" want different words. */

/** Nothing here yet — an untouched cart, an empty shortlist, no bookings. */
export function EmptyState({
  icon = Inbox,
  title = "Nothing here yet",
  ...rest
}: Partial<React.ComponentProps<typeof StateCard>> & { title?: string }) {
  return <StateCard icon={icon} title={title} tone="neutral" {...rest} />;
}

/** A search or filter ran and matched nothing. Distinct from EmptyState: the
 *  shelf is stocked, this query just missed. */
export function NoResultsState({
  icon = SearchX,
  title = "No results found",
  ...rest
}: Partial<React.ComponentProps<typeof StateCard>> & { title?: string }) {
  return <StateCard icon={icon} title={title} tone="neutral" {...rest} />;
}

/** The server or the request failed. */
export function ErrorState({
  icon = ServerCrash,
  title = "Something went wrong",
  description = "We could not complete that request. Please try again.",
  ...rest
}: Partial<React.ComponentProps<typeof StateCard>> & { title?: string }) {
  return (
    <StateCard
      icon={icon}
      title={title}
      description={description}
      tone="danger"
      {...rest}
    />
  );
}

/** The user is not allowed to do this — a declined browser permission, or a
 *  resource that is not theirs. */
export function PermissionDeniedState({
  icon = Lock,
  title = "Permission needed",
  ...rest
}: Partial<React.ComponentProps<typeof StateCard>> & { title?: string }) {
  return <StateCard icon={icon} title={title} tone="danger" {...rest} />;
}

/** The login timed out. */
export function SessionExpiredState({
  icon = TimerReset,
  title = "Your session expired",
  description = "For your security we signed you out. Sign in again to pick up where you left off.",
  ...rest
}: Partial<React.ComponentProps<typeof StateCard>> & { title?: string }) {
  return (
    <StateCard
      icon={icon}
      title={title}
      description={description}
      tone="danger"
      {...rest}
    />
  );
}

/** An action completed. */
export function SuccessState({
  icon = CheckCircle2,
  title = "All done",
  ...rest
}: Partial<React.ComponentProps<typeof StateCard>> & { title?: string }) {
  return <StateCard icon={icon} title={title} tone="success" {...rest} />;
}

/** Re-exported so call sites that want the plain "x in a circle" error icon
 *  (rather than the server one) do not have to reach into lucide themselves. */
export { CircleX as ErrorIcon };
