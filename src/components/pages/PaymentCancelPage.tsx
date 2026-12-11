"use client";

import * as React from "react";
import Link from "next/link";
import { XCircle } from "lucide-react";
import { clearPendingPayment } from "@/lib/payments";

export function PaymentCancelPage() {
  React.useEffect(() => clearPendingPayment(), []);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <XCircle className="h-12 w-12 text-muted-foreground" aria-hidden />
      <h1 className="mt-6 text-2xl font-black tracking-tight text-foreground">Payment cancelled</h1>
      <p className="mt-2 text-muted-foreground">
        You were not charged. Your cart and booking details are still saved so you can try again or choose another payment method.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link href="/checkout" className="inline-flex h-12 items-center rounded-xl bg-primary px-8 text-sm font-bold text-primary-foreground">
          Return to Checkout
        </Link>
        <Link href="/" className="inline-flex h-12 items-center rounded-xl border border-border px-8 text-sm font-bold text-foreground">
          Back to Home
        </Link>
      </div>
    </div>
  );
}
