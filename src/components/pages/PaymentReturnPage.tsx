"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import { getPaymentStatus } from "@/lib/api/services";
import type { PaymentStatusValue } from "@/lib/api/types";
import { clearPendingPayment, readPendingPayment } from "@/lib/payments";
import type { PendingPayment } from "@/lib/payments";
import { useTrip } from "@/context/TripContext";

const POLL_INTERVAL_MS = 3000;
const POLL_LIMIT = 20; // about a minute; PayHere's notification usually arrives within seconds

type View = "checking" | "held" | "paid" | "voided" | "refunded" | "failed" | "cancelled" | "waiting" | "unknown";

function viewFor(status: PaymentStatusValue): View | null {
  if (status === "authorized") return "held";
  if (status === "succeeded") return "paid";
  if (status === "voided") return "voided";
  if (status === "refunded" || status === "partially_refunded") return "refunded";
  if (status === "failed" || status === "chargedback") return "failed";
  if (status === "cancelled") return "cancelled";
  return null; // initiated or pending: keep polling
}

export function PaymentReturnPage() {
  const { clearCart } = useTrip();
  const [pending, setPending] = React.useState<PendingPayment | null>(null);
  const [view, setView] = React.useState<View>("checking");
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    const stored = readPendingPayment();
    setPending(stored);
    if (!stored) setView("unknown");
  }, []);

  React.useEffect(() => {
    if (!pending) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let count = 0;

    const poll = async () => {
      try {
        const result = await getPaymentStatus(pending.paymentId, pending.email);
        const next = viewFor(result.status);
        if (cancelled) return;
        if (next) {
          setView(next);
          if (next === "paid" || next === "held") {
            clearPendingPayment();
            clearCart();
            try {
              sessionStorage.removeItem("bookingContactDetails");
            } catch {}
          }
          return;
        }
      } catch {
        /* a failed poll just tries again */
      }
      count += 1;
      if (cancelled) return;
      if (count >= POLL_LIMIT) {
        setView("waiting");
        return;
      }
      timer = setTimeout(poll, POLL_INTERVAL_MS);
    };

    setView("checking");
    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pending, attempt]);

  const reference = pending?.reference;

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      {view === "checking" && (
        <>
          <Loader2 className="h-10 w-10 animate-spin text-primary" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">Checking your payment…</h1>
          <p className="mt-2 text-muted-foreground">This usually takes a few seconds. Please keep this page open.</p>
        </>
      )}

      {view === "held" && (
        <>
          <CheckCircle2 className="h-12 w-12 text-amber-500" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">Card hold placed — not charged yet</h1>
          <p className="mt-2 text-muted-foreground">
            Your card has been authorised for {reference ? <strong>{reference}</strong> : "your booking"} under our <strong>48-hour free hold</strong>. You will only be charged once our partner confirms availability. If declined or unanswered within 48 hours, the hold is released automatically.
          </p>
          <Link
            href={reference ? `/confirmation?ref=${encodeURIComponent(reference)}` : "/requests"}
            className="mt-8 inline-flex h-12 items-center rounded-xl bg-primary px-8 text-sm font-bold text-primary-foreground"
          >
            View Booking Request
          </Link>
        </>
      )}

      {view === "voided" && (
        <>
          <XCircle className="h-12 w-12 text-muted-foreground" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">Card hold released</h1>
          <p className="mt-2 text-muted-foreground">
            The temporary hold for {reference ? <strong>{reference}</strong> : "your booking"} was released and you were not charged.
          </p>
          <Link href="/" className="mt-8 inline-flex h-12 items-center rounded-xl border border-border px-8 text-sm font-bold text-foreground">
            Back to Home
          </Link>
        </>
      )}

      {view === "refunded" && (
        <>
          <CheckCircle2 className="h-12 w-12 text-green-600" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">Refund initiated</h1>
          <p className="mt-2 text-muted-foreground">
            A refund for {reference ? <strong>{reference}</strong> : "your booking"} has been initiated to your card per our cancellation policy.
          </p>
          <Link href="/" className="mt-8 inline-flex h-12 items-center rounded-xl border border-border px-8 text-sm font-bold text-foreground">
            Back to Home
          </Link>
        </>
      )}

      {view === "paid" && (
        <>
          <CheckCircle2 className="h-12 w-12 text-green-600" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">Booking confirmed!</h1>
          <p className="mt-2 text-muted-foreground">
            {pending?.kind === "pay-link" ? (
              <>Thank you. Your stay {reference ? <strong>{reference}</strong> : ""} is paid and confirmed. We have emailed you a receipt.</>
            ) : (
              <>Thank you. Your booking {reference ? <strong>{reference}</strong> : ""} is confirmed and paid. We have emailed your confirmation and receipt.</>
            )}
          </p>
          <Link
            href={pending?.kind === "pay-link" ? "/" : reference ? `/confirmation?ref=${encodeURIComponent(reference)}` : "/requests"}
            className="mt-8 inline-flex h-12 items-center rounded-xl bg-primary px-8 text-sm font-bold text-primary-foreground"
          >
            {pending?.kind === "pay-link" ? "Back to Home" : "View Booking"}
          </Link>
        </>
      )}

      {view === "failed" && (
        <>
          <XCircle className="h-12 w-12 text-destructive" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">Payment didn&apos;t go through</h1>
          <p className="mt-2 text-muted-foreground">
            Your card was not charged. Your booking {reference ? <strong>{reference}</strong> : ""} is still saved, so you can contact us to try again.
          </p>
          <a
            href={`mailto:info@trt.lk${reference ? `?subject=${encodeURIComponent(`Payment Support - ${reference}`)}` : ""}`}
            className="mt-8 inline-flex h-12 items-center rounded-xl bg-primary px-8 text-sm font-bold text-primary-foreground"
          >
            Contact Us
          </a>
        </>
      )}

      {view === "cancelled" && (
        <>
          <XCircle className="h-12 w-12 text-muted-foreground" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">Payment cancelled</h1>
          <p className="mt-2 text-muted-foreground">You were not charged. Your booking request is still saved.</p>
          <Link href="/" className="mt-8 inline-flex h-12 items-center rounded-xl border border-border px-8 text-sm font-bold text-foreground">
            Back to Home
          </Link>
        </>
      )}

      {view === "waiting" && (
        <>
          <Clock className="h-12 w-12 text-muted-foreground" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">Still waiting for confirmation</h1>
          <p className="mt-2 text-muted-foreground">
            We haven&apos;t heard back from the payment provider yet{reference ? <> for booking <strong>{reference}</strong></> : ""}. If you were charged, your booking will confirm automatically and we will email your confirmation as soon as it clears.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className="inline-flex h-12 items-center rounded-xl bg-primary px-8 text-sm font-bold text-primary-foreground"
            >
              Check Again
            </button>
            <Link
              href={reference ? `/confirmation?ref=${encodeURIComponent(reference)}` : "/requests"}
              className="inline-flex h-12 items-center rounded-xl border border-border px-6 text-sm font-bold text-foreground"
            >
              View My Bookings
            </Link>
          </div>
        </>
      )}

      {view === "unknown" && (
        <>
          <Clock className="h-12 w-12 text-muted-foreground" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">We couldn&apos;t find your payment</h1>
          <p className="mt-2 text-muted-foreground">
            This page only works in the browser where you started the payment. Check your email for a receipt.
          </p>
          <Link href="/" className="mt-8 inline-flex h-12 items-center rounded-xl border border-border px-8 text-sm font-bold text-foreground">
            Back to Home
          </Link>
        </>
      )}
    </div>
  );
}
