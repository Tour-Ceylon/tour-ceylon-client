'use client'

import { useRouter } from 'next/navigation'
import { useTrip } from '../context/TripContext'
import { ImageWithFallback } from '../components/figma/ImageWithFallback'
import { DatePicker } from '../components/DatePicker'
import {
  Calendar, Users, Sparkles, Gauge, Wallet, ArrowRight,
  ShieldCheck, Headphones, BadgeCheck, CreditCard, Package,
} from 'lucide-react'

const INTERESTS = ["Beaches", "Wildlife", "Culture", "Hill Country", "Adventure", "Wellness"];
const PACES = ["Relaxed", "Balanced", "Fast-paced"];
const BUDGETS = ["Economy", "Comfort", "Luxury"];

const popularRoutes = [
  {
    title: "7-Day Cultural & Hills",
    desc: "Colombo → Kandy → Ella → Galle",
    days: 7,
    image: "https://images.unsplash.com/photo-1707324021005-a3d0c48cfcbd?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxLYW5keSUyMHRlbXBsZSUyMHRvb3RoJTIwU3JpJTIwTGFua2F8ZW58MXx8fHwxNzcyODc1NzcxfDA&ixlib=rb-4.1.0&q=80&w=1080",
  },
  {
    title: "5-Day Beach & Wildlife",
    desc: "Colombo → Yala → Mirissa",
    days: 5,
    image: "https://images.unsplash.com/photo-1654705680706-64beb9c129b5?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxTcmklMjBMYW5rYSUyMHRyb3BpY2FsJTIwYmVhY2glMjBhZXJpYWx8ZW58MXx8fHwxNzcyODc1NzcwfDA&ixlib=rb-4.1.0&q=80&w=1080",
  },
  {
    title: "10-Day Grand Tour",
    desc: "Colombo → Sigiriya → Kandy → Ella → Yala → Galle",
    days: 10,
    image: "https://images.unsplash.com/photo-1663784025074-49e9e7f11f62?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxTaWdpcml5YSUyMHJvY2slMjBmb3J0cmVzcyUyMFNyaSUyMExhbmthfGVufDF8fHx8MTc3Mjg3NTc3MXww&ixlib=rb-4.1.0&q=80&w=1080",
  },
  {
    title: "4-Day Wellness Retreat",
    desc: "Colombo → Kandy → Hill Country",
    days: 4,
    image: "https://images.unsplash.com/photo-1553337787-17961c0990db?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHx0ZWElMjBwbGFudGF0aW9uJTIwaGlsbHMlMjBncmVlbnxlbnwxfHx8fDE3NzI4NzU3NzR8MA&ixlib=rb-4.1.0&q=80&w=1080",
  },
];

const trustItems = [
  { icon: Headphones, title: "24/7 Support", desc: "Travel experts always available" },
  { icon: BadgeCheck, title: "Verified Guides", desc: "Licensed & reviewed locally" },
  { icon: ShieldCheck, title: "Transparent Pricing", desc: "No hidden fees, ever" },
  { icon: CreditCard, title: "Secure Payments", desc: "256-bit encrypted checkout" },
];

export default function HomePage() {
  const router = useRouter();
  const { dates, setDates, travelers, setTravelers, interests, toggleInterest, pace, setPace, budget, setBudget, wizardStep, setWizardStep } = useTrip();

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="relative bg-gradient-to-br from-secondary via-white to-accent/30 py-16 md:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h1 className="text-foreground mb-3" style={{ fontSize: "clamp(1.75rem, 4vw, 2.5rem)", fontWeight: 600 }}>
              Plan Sri Lanka with confidence
            </h1>
            <p className="text-muted-foreground" style={{ fontSize: "1.0625rem" }}>
              Build your perfect trip in 3 simple steps. We'll match you with the best stays, experiences, and guides.
            </p>
          </div>

          {/* Trip Wizard */}
          <div className="max-w-3xl mx-auto bg-white rounded-3xl shadow-lg border border-border p-6 md:p-8">
            {/* Steps indicator */}
            <div className="flex items-center justify-center gap-4 mb-8">
              {[1, 2, 3].map((s) => (
                <button
                  key={s}
                  onClick={() => setWizardStep(s)}
                  className="flex items-center gap-2"
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                      s === wizardStep
                        ? "bg-primary text-primary-foreground"
                        : s < wizardStep
                        ? "bg-accent text-accent-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}
                    style={{ fontSize: "0.8125rem" }}
                  >
                    {s}
                  </div>
                  <span
                    className={`hidden sm:inline ${
                      s === wizardStep ? "text-foreground" : "text-muted-foreground"
                    }`}
                    style={{ fontSize: "0.875rem" }}
                  >
                    {s === 1 ? "When & Who" : s === 2 ? "Interests" : "Budget"}
                  </span>
                  {s < 3 && <div className="hidden sm:block w-8 h-px bg-border" />}
                </button>
              ))}
            </div>

            {/* Step 1 */}
            {wizardStep === 1 && (
              <div className="space-y-6">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block mb-1.5 text-foreground" style={{ fontSize: "0.875rem" }}>
                      <Calendar className="w-4 h-4 inline mr-1.5 text-primary" />
                      Arrival date
                    </label>
                    <DatePicker
                      value={dates.start}
                      onChange={(val) => setDates({ ...dates, start: val })}
                      placeholder="Pick arrival date"
                    />
                  </div>
                  <div>
                    <label className="block mb-1.5 text-foreground" style={{ fontSize: "0.875rem" }}>
                      <Calendar className="w-4 h-4 inline mr-1.5 text-primary" />
                      Departure date
                    </label>
                    <DatePicker
                      value={dates.end}
                      onChange={(val) => setDates({ ...dates, end: val })}
                      placeholder="Pick departure date"
                      minDate={dates.start ? new Date(dates.start) : undefined}
                    />
                  </div>
                </div>
                <div>
                  <label className="block mb-1.5 text-foreground" style={{ fontSize: "0.875rem" }}>
                    <Users className="w-4 h-4 inline mr-1.5 text-primary" />
                    Number of travelers
                  </label>
                  <div className="flex items-center gap-4">
                    <button
                      onClick={() => setTravelers(Math.max(1, travelers - 1))}
                      className="w-10 h-10 rounded-xl border border-border hover:bg-muted flex items-center justify-center"
                    >
                      -
                    </button>
                    <span style={{ fontSize: "1.125rem", fontWeight: 500 }}>{travelers}</span>
                    <button
                      onClick={() => setTravelers(Math.min(10, travelers + 1))}
                      className="w-10 h-10 rounded-xl border border-border hover:bg-muted flex items-center justify-center"
                    >
                      +
                    </button>
                  </div>
                </div>
                <button
                  onClick={() => setWizardStep(2)}
                  className="w-full py-3 rounded-xl bg-primary text-primary-foreground flex items-center justify-center gap-2"
                >
                  Continue <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Step 2 */}
            {wizardStep === 2 && (
              <div className="space-y-6">
                <div>
                  <label className="block mb-2 text-foreground" style={{ fontSize: "0.875rem" }}>
                    <Sparkles className="w-4 h-4 inline mr-1.5 text-primary" />
                    What interests you? (select all that apply)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {INTERESTS.map((i) => (
                      <button
                        key={i}
                        onClick={() => toggleInterest(i)}
                        className={`px-4 py-3 rounded-xl border transition-colors ${
                          interests.includes(i)
                            ? "bg-primary text-primary-foreground border-primary"
                            : "border-border hover:bg-muted"
                        }`}
                        style={{ fontSize: "0.875rem" }}
                      >
                        {i}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block mb-2 text-foreground" style={{ fontSize: "0.875rem" }}>
                    <Gauge className="w-4 h-4 inline mr-1.5 text-primary" />
                    Travel pace
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {PACES.map((p) => (
                      <button
                        key={p}
                        onClick={() => setPace(p)}
                        className={`px-4 py-3 rounded-xl border transition-colors ${
                          pace === p
                            ? "bg-primary text-primary-foreground border-primary"
                            : "border-border hover:bg-muted"
                        }`}
                        style={{ fontSize: "0.875rem" }}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => setWizardStep(1)}
                    className="flex-1 py-3 rounded-xl border border-border hover:bg-muted"
                  >
                    Back
                  </button>
                  <button
                    onClick={() => setWizardStep(3)}
                    className="flex-1 py-3 rounded-xl bg-primary text-primary-foreground flex items-center justify-center gap-2"
                  >
                    Continue <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 3 */}
            {wizardStep === 3 && (
              <div className="space-y-6">
                <div>
                  <label className="block mb-2 text-foreground" style={{ fontSize: "0.875rem" }}>
                    <Wallet className="w-4 h-4 inline mr-1.5 text-primary" />
                    Budget level
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {BUDGETS.map((b) => (
                      <button
                        key={b}
                        onClick={() => setBudget(b)}
                        className={`px-4 py-3 rounded-xl border transition-colors text-center ${
                          budget === b
                            ? "bg-primary text-primary-foreground border-primary"
                            : "border-border hover:bg-muted"
                        }`}
                        style={{ fontSize: "0.875rem" }}
                      >
                        <span className="block" style={{ fontWeight: 500 }}>{b}</span>
                        <span style={{ fontSize: "0.75rem", opacity: 0.8 }}>
                          {b === "Economy" ? "$30–80/night" : b === "Comfort" ? "$80–200/night" : "$200+/night"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-secondary rounded-xl p-4">
                  <p className="text-secondary-foreground" style={{ fontSize: "0.875rem", fontWeight: 500 }}>Your trip summary</p>
                  <div className="mt-2 space-y-1 text-secondary-foreground" style={{ fontSize: "0.8125rem" }}>
                    <p>{dates.start} → {dates.end} · {travelers} traveler{travelers > 1 ? "s" : ""}</p>
                    <p>Interests: {interests.join(", ") || "None selected"}</p>
                    <p>Pace: {pace} · Budget: {budget}</p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => setWizardStep(2)}
                    className="flex-1 py-3 rounded-xl border border-border hover:bg-muted"
                  >
                    Back
                  </button>
                  <button
                    onClick={() => router.push("/trip-plan")}
                    className="flex-1 py-3.5 rounded-xl bg-primary text-primary-foreground flex items-center justify-center gap-2"
                    style={{ fontWeight: 500 }}
                  >
                    Generate my trip plan <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Popular Routes */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6">
        {/* Curated Packages CTA */}
        <div className="bg-gradient-to-r from-primary/5 via-secondary to-accent/20 rounded-3xl p-8 md:p-12 mb-16 flex flex-col md:flex-row items-center gap-8">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-3">
              <Package className="w-5 h-5 text-primary" />
              <span className="text-primary" style={{ fontSize: "0.8125rem", fontWeight: 500 }}>NEW</span>
            </div>
            <h2 className="mb-2" style={{ fontSize: "1.375rem", fontWeight: 600 }}>Curated Travel Packages</h2>
            <p className="text-muted-foreground mb-5" style={{ fontSize: "0.9375rem", lineHeight: 1.6 }}>
              Don't want to plan from scratch? Browse our expert-curated packages and customize them with add-ons to create your perfect Sri Lanka experience.
            </p>
            <button
              onClick={() => router.push("/packages")}
              className="px-6 py-3 rounded-xl bg-primary text-primary-foreground flex items-center gap-2 hover:bg-primary/90 transition-colors"
              style={{ fontSize: "0.9375rem" }}
            >
              Browse Packages <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 shrink-0">
            {[
              { label: "6 packages", sub: "Handpicked" },
              { label: "10+ add-ons", sub: "Customizable" },
              { label: "4-10 days", sub: "Flexible" },
              { label: "From $599", sub: "Per person" },
            ].map((item) => (
              <div key={item.label} className="bg-white/80 rounded-xl p-4 text-center">
                <p style={{ fontSize: "0.9375rem", fontWeight: 600 }}>{item.label}</p>
                <p className="text-muted-foreground" style={{ fontSize: "0.6875rem" }}>{item.sub}</p>
              </div>
            ))}
          </div>
        </div>

        <h2 className="mb-2" style={{ fontSize: "1.375rem", fontWeight: 600 }}>Popular routes</h2>
        <p className="text-muted-foreground mb-8" style={{ fontSize: "0.9375rem" }}>
          Tried-and-tested itineraries loved by travelers
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {popularRoutes.map((r) => (
            <div
              key={r.title}
              className="bg-white rounded-2xl border border-border overflow-hidden hover:shadow-md transition-shadow cursor-pointer group"
              onClick={() => router.push("/trip-plan")}
            >
              <div className="aspect-[3/2] overflow-hidden bg-muted">
                <ImageWithFallback
                  src={r.image}
                  alt={r.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-4">
                <h3 style={{ fontSize: "0.9375rem" }}>{r.title}</h3>
                <p className="text-muted-foreground mt-0.5" style={{ fontSize: "0.8125rem" }}>{r.desc}</p>
                <span className="inline-block mt-2 px-2 py-0.5 bg-secondary text-secondary-foreground rounded-full" style={{ fontSize: "0.75rem" }}>
                  {r.days} days
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Trust Strip */}
      <section className="py-14 bg-white border-t border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <h2 className="text-center mb-10" style={{ fontSize: "1.375rem", fontWeight: 600 }}>
            Why book with LankaVoyage
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {trustItems.map((t) => (
              <div key={t.title} className="flex flex-col items-center text-center p-4">
                <div className="w-12 h-12 rounded-2xl bg-secondary flex items-center justify-center mb-3">
                  <t.icon className="w-6 h-6 text-primary" />
                </div>
                <h4 style={{ fontSize: "0.9375rem" }}>{t.title}</h4>
                <p className="text-muted-foreground mt-1" style={{ fontSize: "0.8125rem" }}>{t.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}