"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Clock, FileText, Loader2, Mail, XCircle } from "lucide-react";
import { useUser } from "@clerk/nextjs";
import { API_BASE_URL, ApiError } from "@/lib/api/client";
import { getPaymentStatus } from "@/lib/api/services";
import type { PaymentStatusValue } from "@/lib/api/types";
import { clearCreatedInquiry, clearPendingPayment, readPendingPayment } from "@/lib/payments";
import type { PendingPayment } from "@/lib/payments";
import { useTrip } from "@/context/TripContext";
import { Button } from "@/components/ui/button";

const POLL_INTERVAL_MS = 3000;
const POLL_LIMIT = 20; // about a minute; PayHere's notification usually arrives within seconds

type View =
  | "checking"
  | "need_email"
  | "held"
  | "paid"
  | "voided"
  | "refunded"
  | "failed"
  | "cancelled"
  | "waiting"
  | "unknown";

function viewFor(status: PaymentStatusValue): View | null {
  if (status === "authorized") return "held";
  if (status === "succeeded") return "paid";
  if (status === "voided") return "voided";
  if (status === "refunded" || status === "partially_refunded") return "refunded";
  if (status === "failed" || status === "chargedback") return "failed";
  if (status === "cancelled") return "cancelled";
  return null; // initiated or pending: keep polling
}

function safeReturnPath(path?: string): string {
  if (path && path.startsWith("/") && !path.startsWith("//")) {
    return path;
  }
  return "/checkout";
}

export function PaymentReturnPage() {
  const { clearCart } = useTrip();
  const { user, isLoaded: isUserLoaded } = useUser();
  const [pending, setPending] = React.useState<PendingPayment | null>(null);
  const [view, setView] = React.useState<View>("checking");
  const [attempt, setAttempt] = React.useState(0);
  const [emailInput, setEmailInput] = React.useState("");
  const [emailError, setEmailError] = React.useState<string | null>(null);

  // Keep latest clearCart in a ref so clearing the cart (or any TripContext update)
  // can NEVER re-trigger the polling effect and reset a confirmed "paid" view back to "checking".
  const clearCartRef = React.useRef(clearCart);
  clearCartRef.current = clearCart;
  const terminalReachedRef = React.useRef(false);

  React.useEffect(() => {
    const stored = readPendingPayment();
    let urlPaymentId = "";
    let urlRef = "";
    try {
      const params = new URLSearchParams(window.location.search);
      urlPaymentId = (params.get("payment_id") || "").trim();
      urlRef = (params.get("ref") || "").trim();
    } catch {
      /* ignore URL parsing issues */
    }

    if (stored && (!urlPaymentId || stored.paymentId === urlPaymentId)) {
      setPending({
        ...stored,
        reference: stored.reference || urlRef,
      });
      return;
    }

    if (urlPaymentId) {
      setPending({
        paymentId: urlPaymentId,
        reference: urlRef,
        email: "",
        amount: 0,
        currency: "USD",
      });
      return;
    }

    setPending(null);
    setView("unknown");
  }, []);

  React.useEffect(() => {
    if (!pending) return;
    if (terminalReachedRef.current) return;
    // If we have no guest email in sessionStorage yet, wait briefly for Clerk to finish
    // initializing after PayHere redirects back so the auth token is attached to /status.
    if (!pending.email && !isUserLoaded) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let count = 0;

    const poll = async () => {
      try {
        const effectiveEmail =
          pending.email || user?.primaryEmailAddress?.emailAddress || undefined;
        const result = await getPaymentStatus(pending.paymentId, effectiveEmail);
        const next = viewFor(result.status);
        if (cancelled) return;
        setEmailError(null);
        if (next) {
          terminalReachedRef.current = true;
          setView(next);
          if (next === "paid" || next === "held") {
            clearPendingPayment();
            clearCreatedInquiry();
            clearCartRef.current();
            try {
              sessionStorage.removeItem("bookingContactDetails");
            } catch { }
          }
          return;
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403 || err.status === 404)) {
          if (pending.email) {
            setEmailError("We couldn't verify that email for this payment. Please check the email you used to book and try again.");
          }
          setView("need_email");
          return;
        }
        /* transient errors keep retrying */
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
  }, [pending, attempt, isUserLoaded]);

  const handleEmailCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending) return;
    const trimmed = emailInput.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError("Please enter a valid email address.");
      return;
    }
    setEmailError(null);
    setPending({ ...pending, email: trimmed });
    setAttempt((n) => n + 1);
  };

  const reference = pending?.reference;
  const retryPath = safeReturnPath(pending?.returnPath);
  const receiptEmail = pending?.email || user?.primaryEmailAddress?.emailAddress || "";
  const receiptHref = pending?.paymentId
    ? `${API_BASE_URL}/payments/${encodeURIComponent(pending.paymentId)}/receipt?format=html${receiptEmail ? `&email=${encodeURIComponent(receiptEmail)}` : ""
    }`
    : null;

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      {view === "checking" && (
        <>
          <Loader2 className="h-10 w-10 animate-spin text-primary" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">Checking your payment…</h1>
          <p className="mt-2 text-muted-foreground">This usually takes a few seconds. Please keep this page open.</p>
        </>
      )}

      {view === "need_email" && (
        <>
          <Mail className="h-12 w-12 text-primary" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">Confirm your booking email</h1>
          <p className="mt-2 text-muted-foreground">
            Enter the email address you used when booking{reference ? <> for <strong>{reference}</strong></> : ""} to check your payment status.
          </p>
          <form onSubmit={handleEmailCheck} className="mt-6 w-full max-w-sm space-y-3 text-left">
            <input
              type="email"
              value={emailInput}
              onChange={(e) => {
                setEmailInput(e.target.value);
                if (emailError) setEmailError(null);
              }}
              placeholder="you@example.com"
              aria-label="Booking email address"
              autoComplete="email"
              required
              className="h-11 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            {emailError && (
              <p role="alert" className="text-xs font-medium text-destructive">
                {emailError}
              </p>
            )}
            <Button type="submit" size="lg" className="w-full">
              Check Payment Status
            </Button>
          </form>
        </>
      )}

      {view === "held" && (
        <>
          <CheckCircle2 className="h-12 w-12 text-[color:var(--gold-deep)]" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">Card hold placed — not charged yet</h1>
          <p className="mt-2 text-muted-foreground">
            Your card has been authorised for {reference ? <strong>{reference}</strong> : "your booking"} under our <strong>48-hour free hold</strong>. You will only be charged once our partner confirms availability. If declined or unanswered within 48 hours, the hold is released automatically.
          </p>
          <Button asChild size="lg" className="mt-8">
            <Link href={reference ? `/confirmation?ref=${encodeURIComponent(reference)}` : "/requests"}>
              View Booking Request
            </Link>
          </Button>
        </>
      )}

      {view === "voided" && (
        <>
          <XCircle className="h-12 w-12 text-muted-foreground" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">Card hold released</h1>
          <p className="mt-2 text-muted-foreground">
            The temporary hold for {reference ? <strong>{reference}</strong> : "your booking"} was released and you were not charged.
          </p>
          <Button asChild variant="secondary" size="lg" className="mt-8">
            <Link href="/">Back to Home</Link>
          </Button>
        </>
      )}

      {view === "refunded" && (
        <>
          <CheckCircle2 className="h-12 w-12 text-[color:var(--forest-green)]" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">Refund initiated</h1>
          <p className="mt-2 text-muted-foreground">
            A refund for {reference ? <strong>{reference}</strong> : "your booking"} has been initiated to your card per our cancellation policy.
          </p>
          <Button asChild variant="secondary" size="lg" className="mt-8">
            <Link href="/">Back to Home</Link>
          </Button>
        </>
      )}

      {view === "paid" && (
        <>
          <CheckCircle2 className="h-12 w-12 text-[color:var(--forest-green)]" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">Booking confirmed!</h1>
          <p className="mt-2 text-muted-foreground">
            {pending?.kind === "pay-link" ? (
              <>Thank you. Your stay {reference ? <strong>{reference}</strong> : ""} is paid and confirmed. We have emailed you a receipt.</>
            ) : (
              <>Thank you. Your booking {reference ? <strong>{reference}</strong> : ""} is confirmed and paid. We have emailed your confirmation and receipt.</>
            )}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg">
              <Link href={reference ? `/confirmation?ref=${encodeURIComponent(reference)}` : "/requests"}>
                View Booking
              </Link>
            </Button>
            {receiptHref && (
              <Button asChild variant="secondary" size="lg">
                <a href={receiptHref} target="_blank" rel="noopener noreferrer">
                  <FileText className="h-4 w-4" aria-hidden /> Download Receipt
                </a>
              </Button>
            )}
          </div>
        </>
      )}

      {view === "failed" && (
        <>
          <XCircle className="h-12 w-12 text-destructive" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">Payment didn&apos;t go through</h1>
          <p className="mt-2 text-muted-foreground">
            Your card was not charged. Your booking {reference ? <strong>{reference}</strong> : ""} is still saved — you can try again or contact support.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg">
              <Link href={retryPath}>Try Again</Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <a
                href={`mailto:info@trt.lk${reference ? `?subject=${encodeURIComponent(`Payment Support - ${reference}`)}` : ""}`}
              >
                Contact Support
              </a>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/">Back to Home</Link>
            </Button>
          </div>
        </>
      )}

      {view === "cancelled" && (
        <>
          <XCircle className="h-12 w-12 text-muted-foreground" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">Payment cancelled</h1>
          <p className="mt-2 text-muted-foreground">You were not charged. Your booking request is still saved.</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg">
              <Link href={retryPath}>Try Again</Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href="/">Back to Home</Link>
            </Button>
          </div>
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
            <Button type="button" size="lg" onClick={() => setAttempt((n) => n + 1)}>
              Check Again
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href={reference ? `/confirmation?ref=${encodeURIComponent(reference)}` : "/requests"}>
                View My Bookings
              </Link>
            </Button>
          </div>
        </>
      )}

      {view === "unknown" && (
        <>
          <Clock className="h-12 w-12 text-muted-foreground" aria-hidden />
          <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">We couldn&apos;t find your payment</h1>
          <p className="mt-2 text-muted-foreground">
            This page only works in the browser where you started the payment. Check your email for a receipt or look up your booking reference.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/requests">View My Bookings</Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href="/">Back to Home</Link>
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
