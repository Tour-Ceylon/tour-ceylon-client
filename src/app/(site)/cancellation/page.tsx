import Link from "next/link";

export const metadata = {
  title: "Cancellation & Refund Policy | Travel Ready Tours",
};

export default function CancellationPolicyPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12 md:py-16 space-y-8">
      <div>
        <p className="text-xs font-black uppercase tracking-[0.25em] text-primary mb-2">Policies</p>
        <h1 className="text-3xl md:text-4xl font-black tracking-tight text-foreground">
          Cancellation &amp; Refund Policy
        </h1>
        <p className="text-sm text-muted-foreground mt-2">
          Travel Ready Tours — transparent booking protection across Sri Lanka.
        </p>
      </div>

      <div className="bg-card rounded-2xl border border-border p-6 md:p-8 space-y-6 text-sm text-muted-foreground leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-foreground">1. 48-Hour Card Authorization Holds</h2>
          <p>
            When you book online with a card, your card is authorized (held) rather than charged immediately while the host or operator confirms availability. If your request is declined, cancelled before confirmation, or expires after 48 hours, the hold is released automatically at 100% free of charge.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-foreground">2. Confirmed Bookings</h2>
          <p>
            Each listing displays its specific cancellation policy (Flexible 24h, Moderate 48h, Standard 7 Days, Weather-Protected, or Non-Refundable) prior to checkout. Refunds for eligible cancellations are processed back to the original payment method.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-foreground">3. Weather &amp; Force Majeure</h2>
          <p>
            For safaris, whale watching, and outdoor experiences affected by severe weather or national park closures, operators offer a free reschedule or full refund according to the listing&apos;s weather policy.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-foreground">4. How to Cancel a Request</h2>
          <p>
            You can track or cancel an eligible request anytime via{" "}
            <Link href="/requests" className="text-primary font-semibold hover:underline">
              Track / Cancel Request
            </Link>{" "}
            or your{" "}
            <Link href="/account" className="text-primary font-semibold hover:underline">
              Account
            </Link>{" "}
            page. For assistance, email{" "}
            <a href="mailto:info@trt.lk" className="text-primary font-semibold hover:underline">
              info@trt.lk
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
