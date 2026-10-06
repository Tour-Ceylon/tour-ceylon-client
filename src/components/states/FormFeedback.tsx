"use client";

import { AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/components/ui/utils";

/**
 * Inline form feedback.
 *
 * WHAT WAS THERE. The auth pages set `aria-invalid` and printed a single
 * form-level message; the booking forms relied on the browser's native
 * `required` bubble plus one red paragraph at the bottom. Neither had per-field
 * feedback, and the red paragraph was written out by hand at each call site.
 * These are the shared pieces; they do not validate anything themselves, so a
 * form keeps whatever validation logic it already has.
 *
 * `fieldErrorProps` exists so the input and its message stay wired together:
 * one call gives the control its `aria-invalid` and `aria-describedby` and the
 * message its matching `id`, which is what makes the error reach a screen
 * reader rather than only the sighted user.
 */

/** Per-field message, rendered under the control. Renders nothing when valid. */
export function FieldError({
  id,
  message,
  className,
}: {
  /** Must match the `aria-describedby` on the control — see fieldErrorProps. */
  id?: string;
  message?: string | null;
  className?: string;
}) {
  if (!message) return null;

  return (
    <p
      id={id}
      role="alert"
      className={cn(
        "flex items-start gap-1.5 mt-1.5 text-[11px] font-bold text-destructive",
        className
      )}
    >
      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
      {message}
    </p>
  );
}

/** Wire a control to its FieldError in one spread. */
export function fieldErrorProps(name: string, message?: string | null) {
  const id = `${name}-error`;
  return {
    control: {
      "aria-invalid": message ? (true as const) : undefined,
      "aria-describedby": message ? id : undefined,
    },
    error: { id, message },
  };
}

/** Border treatment for an invalid control, to sit alongside its own classes. */
export const INVALID_FIELD =
  "border-destructive/60 focus:border-destructive focus:ring-destructive/20";

/**
 * Form-level banner — the submit failed, or several fields are wrong at once.
 * Sits above the submit button, not over the page.
 */
export function FormAlert({
  message,
  tone = "danger",
  className,
}: {
  message?: string | null;
  tone?: "danger" | "success";
  className?: string;
}) {
  if (!message) return null;

  const Icon = tone === "success" ? CheckCircle2 : AlertCircle;

  return (
    <div
      role={tone === "success" ? "status" : "alert"}
      className={cn(
        "flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs font-bold",
        tone === "success"
          ? "border-[var(--forest-green)]/30 bg-[var(--forest-green)]/10 text-[color:var(--forest-green)]"
          : "border-destructive/20 bg-destructive/5 text-destructive",
        className
      )}
    >
      <Icon className="w-4 h-4 shrink-0 mt-px" />
      <span>{message}</span>
    </div>
  );
}
