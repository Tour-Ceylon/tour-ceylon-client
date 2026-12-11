export const metadata = {
  title: "Privacy Policy | Travel Ready Tours",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12 md:py-16 space-y-8">
      <div>
        <p className="text-xs font-black uppercase tracking-[0.25em] text-primary mb-2">Legal</p>
        <h1 className="text-3xl md:text-4xl font-black tracking-tight text-foreground">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground mt-2">
          How Travel Ready Tours collects, uses, and protects your personal information.
        </p>
      </div>

      <div className="bg-card rounded-2xl border border-border p-6 md:p-8 space-y-6 text-sm text-muted-foreground leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-foreground">1. Information We Collect</h2>
          <p>
            We collect only the details needed to fulfill your travel bookings: your name, email address, phone number, nationality/country, travel dates, and special requests.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-foreground">2. Payment Security</h2>
          <p>
            Online card payments are processed securely through PayHere (Central Bank of Sri Lanka approved, PCI-DSS compliant). Travel Ready Tours never stores your full card number or CVV.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-foreground">3. Cookies &amp; Essential Storage</h2>
          <p>
            We use essential cookies and browser storage for authentication, your trip cart, and booking session continuity.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-foreground">4. Contact &amp; Data Requests</h2>
          <p>
            To request access, correction, or deletion of your personal data, contact our team at{" "}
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
