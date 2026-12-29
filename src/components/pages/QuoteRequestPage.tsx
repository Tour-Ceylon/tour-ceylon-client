"use client";

import { suggestEmail, validateContact } from "@/lib/forms/contactValidation";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { CheckCircle, MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { createQuoteRequest } from "@/lib/api/services";

/**
 * FLOW-4: "Get Custom Quote". A real request with no cart and no payment: the team
 * replies by email or phone with a tailored price.
 */
export function QuoteRequestPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useUser();

  const listingId = params.get("listingId") ?? "";
  const listingTitle = params.get("title") ?? "";
  const currency = params.get("currency") || "USD";
  const paxParam = Number(params.get("pax"));
  const initialTravelers = Number.isFinite(paxParam) && paxParam >= 1 && paxParam <= 50 ? Math.floor(paxParam) : 2;
  const dateParam = (params.get("date") ?? "").trim();
  const initialDate = /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : "";
  const roomsParam = (params.get("rooms") ?? "").trim();
  const initialMessage = roomsParam ? `Requested rooms: ${roomsParam}` : "";

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    nationality: "",
    numberOfTravelers: initialTravelers,
    preferredDate: initialDate,
    message: initialMessage,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  const countryManuallyEditedRef = useRef(false);

  // Fill in what the account already knows, without overwriting anything the guest typed.
  const accountEmail = user?.primaryEmailAddress?.emailAddress ?? "";
  const value = {
    ...form,
    firstName: form.firstName || user?.firstName || "",
    lastName: form.lastName || user?.lastName || "",
    email: form.email || accountEmail,
  };

  const set = (key: keyof typeof form) => (event: { target: { value: string } }) =>
    setForm((prev) => ({ ...prev, [key]: key === "numberOfTravelers" ? Number(event.target.value) : event.target.value }));

  if (!listingId || !listingTitle) {
    return (
      <main className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-black mb-3">Which package are you interested in?</h1>
        <p className="text-muted-foreground mb-6">Open a package and choose “Get Custom Quote” to start a quote request.</p>
        <Button onClick={() => router.push("/packages")}>Browse packages</Button>
      </main>
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const { nationality: _skipped, ...contactProblems } = validateContact({
      firstName: value.firstName,
      lastName: value.lastName,
      email: value.email,
      phone: value.phone,
      nationality: value.nationality.trim() || "n/a",
      numberOfTravelers: value.numberOfTravelers,
    });
    const firstProblem = Object.values(contactProblems)[0];
    if (firstProblem) {
      setError(firstProblem);
      return;
    }
    const didYouMean = suggestEmail(value.email);
    if (didYouMean && !window.confirm(`Is your email ${value.email.trim()}? Did you mean ${didYouMean}?\n\nPress OK to keep what you typed, or Cancel to fix it.`)) {
      return;
    }
    if (value.preferredDate && value.preferredDate < new Date().toISOString().slice(0, 10)) {
      setError("The preferred start date is in the past. Choose a future date.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await createQuoteRequest({
        firstName: value.firstName.trim(),
        lastName: value.lastName.trim(),
        email: value.email.trim(),
        phone: value.phone.trim(),
        nationality: value.nationality.trim() || undefined,
        numberOfTravelers: value.numberOfTravelers,
        listingId,
        listingTitle,
        preferredDate: value.preferredDate ? `${value.preferredDate}T00:00:00` : undefined,
        message: value.message.trim() || undefined,
        currency,
      });
      setReference(response.reference);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "We couldn't send your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (reference) {
    return (
      <main className="max-w-xl mx-auto px-4 py-20 text-center">
        <CheckCircle className="w-12 h-12 text-green-600 mx-auto" aria-hidden />
        <h1 className="text-2xl font-black mt-5">Quote request sent</h1>
        <p className="text-muted-foreground mt-2">
          Our team will email or call you with a tailored quote for <strong>{listingTitle}</strong>. Nothing has been
          charged.
        </p>
        <p className="mt-5 inline-block px-4 py-2 bg-muted rounded-xl text-sm">
          Reference: <span className="font-mono font-bold">{reference}</span>
        </p>
        <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
          <Button asChild>
            <Link href={`/requests?ref=${encodeURIComponent(reference)}`}>Track this request</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/packages">Browse more packages</Link>
          </Button>
        </div>
      </main>
    );
  }

  const field = "h-11 w-full rounded-[var(--radius-control)] border border-border bg-background px-4 text-sm";
  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 py-10 md:py-14">
      <div className="flex items-center gap-2 text-primary mb-2">
        <MessageCircle className="w-5 h-5" aria-hidden />
        <span className="text-xs font-bold uppercase tracking-widest">Custom quote</span>
      </div>
      <h1 className="text-3xl font-black tracking-tight">{listingTitle}</h1>
      <p className="text-muted-foreground mt-2 mb-8">
        Tell us what you would like to change (hotels, dates, length) and we will send you a price. This is not a
        booking and nothing is charged.
      </p>

      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold">
          First name
          <input className={`${field} mt-1`} value={value.firstName} onChange={set("firstName")} required maxLength={100} />
        </label>
        <label className="text-sm font-semibold">
          Last name
          <input className={`${field} mt-1`} value={value.lastName} onChange={set("lastName")} required maxLength={100} />
        </label>
        <label className="text-sm font-semibold">
          Email
          <input className={`${field} mt-1`} type="email" value={value.email} onChange={set("email")} required />
        </label>
        <div className="text-sm font-semibold">
          <span>Phone (with country code)</span>
          <PhoneInput
            value={value.phone}
            onChange={(val) => setForm((prev) => ({ ...prev, phone: val }))}
            onCountryDetected={(country) => {
              if (!countryManuallyEditedRef.current) {
                setForm((prev) => ({ ...prev, nationality: country.name }));
              }
            }}
            required
            className="mt-1"
            inputClassName="!h-11 !bg-background !border-border !font-normal !text-sm"
            buttonClassName="!h-11 !border-border"
          />
        </div>
        <label className="text-sm font-semibold">
          Country
          <input
            className={`${field} mt-1`}
            value={value.nationality}
            onChange={(e) => {
              countryManuallyEditedRef.current = true;
              setForm((prev) => ({ ...prev, nationality: e.target.value }));
            }}
            placeholder="e.g., Sri Lanka, United Kingdom"
            maxLength={100}
          />
        </label>
        <label className="text-sm font-semibold">
          Travelers
          <input
            className={`${field} mt-1`}
            type="number"
            min={1}
            max={50}
            value={value.numberOfTravelers}
            onChange={set("numberOfTravelers")}
            required
          />
        </label>
        <label className="text-sm font-semibold sm:col-span-2">
          Preferred start date (optional)
          <input className={`${field} mt-1`} type="date" min={new Date().toISOString().slice(0, 10)} value={value.preferredDate} onChange={set("preferredDate")} />
        </label>
        <label className="text-sm font-semibold sm:col-span-2">
          What would you like to change? (optional)
          <textarea
            className="mt-1 w-full rounded-[var(--radius-control)] border border-border bg-background px-4 py-3 text-sm min-h-28"
            value={value.message}
            onChange={set("message")}
            maxLength={900}
          />
        </label>
        {error && (
          <p role="alert" className="sm:col-span-2 text-sm text-red-600">
            {error}
          </p>
        )}
        <div className="sm:col-span-2">
          <Button type="submit" disabled={submitting} className="w-full h-12">
            {submitting ? "Sending…" : "Send quote request"}
          </Button>
        </div>
      </form>
    </main>
  );
}
