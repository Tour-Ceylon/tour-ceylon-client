export const metadata = {
  title: "Terms of Service | Travel Ready Tours",
};

export default function TermsOfServicePage() {
  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12 md:py-16 space-y-8">
      <div>
        <p className="text-xs font-black uppercase tracking-[0.25em] text-primary mb-2">Legal</p>
        <h1 className="text-3xl md:text-4xl font-black tracking-tight text-foreground">Terms of Service</h1>
        <p className="text-sm text-muted-foreground mt-2">
          Terms governing bookings made through Travel Ready Tours.
        </p>
      </div>

      <div className="bg-card rounded-2xl border border-border p-6 md:p-8 space-y-6 text-sm text-muted-foreground leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-foreground">1. Booking &amp; Confirmation</h2>
          <p>
            Tour packages are curated and operated by Travel Ready Tours. Stays, safaris, experiences, and transfers may be operated by verified independent Sri Lankan partners. A booking is confirmed once you receive your official confirmation email and booking reference.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-foreground">2. Pricing &amp; Taxes</h2>
          <p>
            All applicable taxes and fees are displayed transparently at checkout before payment. Pay-at-property bookings are settled directly with the host upon arrival unless otherwise stated.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-foreground">3. Safety &amp; Operator Rules</h2>
          <p>
            Guests agree to comply with all national park, property, and activity safety rules. Operators may adjust routes or schedules for guest safety, wildlife protection, or weather conditions.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-foreground">4. Contact</h2>
          <p>
            Questions regarding these terms? Reach us at{" "}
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
