"use client";

import * as React from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { BedDouble, CheckCircle2, Clock, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { getPayLink, startPayLinkCheckout } from "@/lib/api/services";
import { ApiError } from "@/lib/api/client";
import type { PayLinkSummary } from "@/lib/api/types";
import { formatCurrency } from "@/lib/mappers/listings";
import { savePendingPayment, startOnsitePayment } from "@/lib/payments";
import { Button } from "@/components/ui/button";

/** The page behind the "Pay now" button in the email sent when the team confirms a stay. */

function niceDate(value?: string | null): string {
  if (!value) return "";
  try {
    return format(parseISO(value.slice(0, 10)), "EEE d MMM yyyy");
  } catch {
    return value;
  }
}

function Notice({ icon, title, body, action }: { icon: React.ReactNode; title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      {icon}
      <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">{title}</h1>
      <p className="mt-2 text-muted-foreground">{body}</p>
      {action}
    </div>
  );
}

const ContactLink = () => (
  <Button asChild size="lg" className="mt-8">
    <a href="mailto:info@trt.lk">Contact Us (info@trt.lk)</a>
  </Button>
);

export function PayLinkPage({ token }: { token: string }) {
  const [summary, setSummary] = React.useState<PayLinkSummary | null>(null);
  const [loadError, setLoadError] = React.useState<{ status?: number; message: string } | null>(null);
  const [isPaying, setIsPaying] = React.useState(false);
  const [payError, setPayError] = React.useState<string | null>(null);
  const idempotencyKeyRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    getPayLink(token)
      .then((data) => !cancelled && setSummary(data))
      .catch((error) => {
        if (cancelled) return;
        setLoadError({
          status: error instanceof ApiError ? error.status : undefined,
          message: error instanceof Error && error.message ? error.message : "We couldn't load this booking.",
        });
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handlePay = async () => {
    if (!summary || isPaying) return;
    setIsPaying(true);
    setPayError(null);
    try {
      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current = `pl-${summary.reference}-${crypto.randomUUID()}`;
      }
      const checkout = await startPayLinkCheckout(token, idempotencyKeyRef.current);
      savePendingPayment({
        paymentId: checkout.payment_id,
        reference: summary.reference,
        email: summary.customer_email,
        amount: Number(checkout.amount),
        currency: checkout.currency,
        kind: "pay-link",
        returnPath: `/pay/${token}`,
      });
      await startOnsitePayment(checkout.url, checkout.method, checkout.fields, {
        onDismissed: () => {
          idempotencyKeyRef.current = null;
          setIsPaying(false);
          setPayError("Payment window was closed. Click Pay now to try again.");
        },
        onError: (msg) => {
          idempotencyKeyRef.current = null;
          setIsPaying(false);
          setPayError(msg);
        },
      });
    } catch (error) {
      idempotencyKeyRef.current = null;
      setPayError(
        error instanceof Error && error.message
          ? error.message
          : "We couldn't start the payment. Please try again."
      );
      setIsPaying(false);
    }
  };

  if (loadError) {
    const expired = loadError.status === 410;
    return (
      <Notice
        icon={<XCircle className="h-12 w-12 text-muted-foreground" aria-hidden />}
        title={expired ? "This payment link has expired" : "We can't open this payment link"}
        body={
          expired
            ? "Payment links stop working after a few days. Contact us and we will send you a new one."
            : loadError.message
        }
        action={<ContactLink />}
      />
    );
  }

  if (!summary) {
    return (
      <Notice
        icon={<Loader2 className="h-10 w-10 animate-spin text-primary" aria-hidden />}
        title="Loading your booking…"
        body="Just a moment."
      />
    );
  }

  if (summary.state === "held") {
    return (
      <Notice
        icon={<Clock className="h-12 w-12 text-[color:var(--gold-deep)]" aria-hidden />}
        title="Your card is on a 48-hour hold"
        body={summary.message || `Booking ${summary.reference} already has a card hold in place. You will only be charged once it is confirmed.`}
        action={
          <Button asChild size="lg" className="mt-8">
            <Link href="/">Back to Home</Link>
          </Button>
        }
      />
    );
  }

  if (summary.state === "paid") {
    return (
      <Notice
        icon={<CheckCircle2 className="h-12 w-12 text-[color:var(--forest-green)]" aria-hidden />}
        title="This stay is already paid"
        body={summary.message || `Thank you. Booking ${summary.reference} is paid and confirmed.`}
        action={
          <Button asChild variant="secondary" size="lg" className="mt-8">
            <Link href="/">Back to Home</Link>
          </Button>
        }
      />
    );
  }

  if (summary.state !== "ready") {
    const waiting = summary.state === "not_approved";
    return (
      <Notice
        icon={
          waiting ? (
            <Clock className="h-12 w-12 text-muted-foreground" aria-hidden />
          ) : (
            <XCircle className="h-12 w-12 text-muted-foreground" aria-hidden />
          )
        }
        title={waiting ? "We're still confirming your rooms" : summary.state === "cancelled" ? "This booking was cancelled" : "Online payment isn't available"}
        body={summary.message || "Please contact us and we will help."}
        action={<ContactLink />}
      />
    );
  }

  const currency = summary.currency || "USD";
  const money = (value?: number | string | null) => formatCurrency(Number(value ?? 0), currency as never, true);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Booking {summary.reference}</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight text-foreground text-balance">Your stay is confirmed</h1>
      <p className="mt-2 text-muted-foreground">
        Hello {summary.customer_name.split(" ")[0] || "there"}, our team has confirmed your rooms. Pay below to secure them.
      </p>

      <section aria-label="Your stay" className="mt-8 space-y-4">
        {summary.lines.map((line, index) => (
          <div key={`${line.title}-${index}`} className="rounded-[var(--radius-card)] border border-border bg-card p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 font-black text-foreground">
                  <BedDouble className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="truncate">{line.title}</span>
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {niceDate(line.start)}
                  {line.end ? ` to ${niceDate(line.end)}` : ""}
                  {line.rooms.length > 0 ? ` · ${line.nights} night${line.nights === 1 ? "" : "s"}` : ""}
                </p>
                {line.rooms.length > 0 && (
                  <ul className="mt-2 space-y-0.5 text-sm text-foreground">
                    {line.rooms.map((room) => (
                      <li key={room.name}>
                        {room.qty} × {room.name}
                      </li>
                    ))}
                  </ul>
                )}
                {line.rooms.length === 0 && line.travelers > 1 && (
                  <p className="mt-2 text-sm text-foreground">{line.travelers} travelers</p>
                )}
              </div>
              <span className="shrink-0 font-bold text-foreground">{money(line.total)}</span>
            </div>
          </div>
        ))}
      </section>

      <section aria-label="Price" className="mt-6 rounded-[var(--radius-card)] bg-muted/60 p-5">
        <div className="flex justify-between text-sm text-muted-foreground">
          <span>Subtotal</span>
          <span>{money(summary.subtotal)}</span>
        </div>
        <div className="mt-2 flex justify-between text-sm text-muted-foreground">
          <span>Taxes &amp; fees (12%)</span>
          <span>{money(summary.taxes)}</span>
        </div>
        <div className="mt-4 flex items-baseline justify-between border-t border-border pt-4">
          <span className="font-black text-foreground">Total to pay</span>
          <span className="text-2xl font-black text-foreground">{money(summary.amount)}</span>
        </div>
      </section>

      <div aria-live="polite">
        {payError && (
          <p role="alert" className="mt-4 rounded-[var(--radius-card)] border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm font-semibold text-destructive">
            {payError}
          </p>
        )}
      </div>

      <Button
        type="button"
        size="lg"
        onClick={handlePay}
        disabled={isPaying}
        className="mt-6 w-full uppercase tracking-widest"
      >
        {isPaying ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Preparing payment…
          </>
        ) : (
          <>Pay {money(summary.amount)} securely</>
        )}
      </Button>

      <p className="mt-4 flex items-center justify-center gap-2 text-center text-xs text-muted-foreground">
        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />
        You pay on PayHere&apos;s secure page. We never see your card details.
      </p>
    </div>
  );
}
