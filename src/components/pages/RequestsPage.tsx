"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useUser } from "@clerk/nextjs";

import { Button } from "@/components/ui/button";
import { MyRequests } from "@/components/account/MyRequests";
import { RefundWarning, RequestCard } from "@/components/account/RequestCard";
import { ApiError } from "@/lib/api/client";
import {
  cancelInquiry,
  cancelTransportBooking,
  getInquiryByReference,
  getTransportBookingByReference,
} from "@/lib/api/services";
import { inquiryRow, transferRow, type RequestRow } from "@/lib/account/requestRows";

/** Look a request up by reference (and cancel it with the email used to book). Works without an account. */
function Lookup({ initialReference }: { initialReference: string }) {
  const [reference, setReference] = useState(initialReference);
  const [email, setEmail] = useState("");
  const [row, setRow] = useState<RequestRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refundWarnings, setRefundWarnings] = useState<Record<string, string>>({});

  async function find(ref: string) {
    const trimmed = ref.trim().toUpperCase();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    setRow(null);
    try {
      try {
        setRow(inquiryRow(await getInquiryByReference(trimmed)));
      } catch (err) {
        if (!(err instanceof ApiError) || err.status !== 404) throw err;
        setRow(transferRow(await getTransportBookingByReference(trimmed)));
      }
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 404
          ? "We couldn't find a request with that reference."
          : err instanceof ApiError && err.status === 429
            ? err.message
            : "We couldn't look that up right now. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (initialReference) find(initialReference);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialReference]);

  async function handleCancel(target: RequestRow) {
    if (!email.trim()) throw new Error("Enter the email address you booked with to cancel.");
    if (target.kind === "transfer") {
      const { refund_warning } = await cancelTransportBooking(target.reference, email.trim());
      if (refund_warning) setRefundWarnings((prev) => ({ ...prev, [target.reference]: refund_warning }));
    } else {
      await cancelInquiry(target.reference, email.trim());
    }
    await find(target.reference);
  }

  return (
    <section aria-labelledby="lookup-heading">
      <h2 id="lookup-heading" className="text-2xl font-black tracking-tight mb-1">
        Find a request
      </h2>
      <p className="text-sm text-muted-foreground mb-5">
        Enter the reference from your confirmation email (for example INQ-ABC12345). To cancel, also enter the email
        you booked with.
      </p>
      <form
        className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] mb-5"
        onSubmit={(event) => {
          event.preventDefault();
          find(reference);
        }}
      >
        <input
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          placeholder="Reference"
          aria-label="Reference"
          className="h-11 rounded-xl border border-border bg-background px-4 text-sm"
          required
        />
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email used to book"
          aria-label="Email used to book"
          className="h-11 rounded-xl border border-border bg-background px-4 text-sm"
        />
        <Button type="submit" disabled={busy} className="h-11">
          {busy ? "Looking…" : "Find"}
        </Button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-red-600 mb-3">
          {error}
        </p>
      )}
      {/* find() clears the row while reloading, and the reload can fail. */}
      {Object.entries(refundWarnings)
        .filter(([ref]) => ref !== row?.reference)
        .map(([ref, message]) => (
          <div key={ref} className="mb-3">
            <RefundWarning reference={ref} message={message} />
          </div>
        ))}
      {row && (
        <RequestCard
          row={row}
          email={email.trim() || row.email}
          onCancel={handleCancel}
          refundWarning={refundWarnings[row.reference]}
        />
      )}
    </section>
  );
}

export function RequestsPage() {
  const searchParams = useSearchParams();
  const { isLoaded, isSignedIn, user } = useUser();
  const email = user?.primaryEmailAddress?.emailAddress ?? "";

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 md:py-14 space-y-12">
      <header>
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Your requests</h1>
        <p className="text-muted-foreground mt-2">Check the status of a booking request or transfer, or cancel it.</p>
      </header>
      {isLoaded && isSignedIn && email && <MyRequests email={email} />}
      <Lookup initialReference={searchParams.get("ref") ?? ""} />
    </main>
  );
}
