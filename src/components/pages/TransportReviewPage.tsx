"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Loader2, MailCheck, PhoneCall, ClipboardCheck, Sparkles } from "lucide-react";
import { Stepper } from "@/components/Stepper";
import { TransportSummaryCard, formatMoney } from "@/components/transport/TransportSummaryCard";
import { useTrip } from "@/context/TripContext";
import type { BookingConfirmationItem } from "@/context/TripContext";
import { ApiError } from "@/lib/api/client";
import { createPaymentCheckout, createTransportBooking } from "@/lib/api/services";
import { ONLINE_PAYMENTS_ENABLED, savePendingPayment, startOnsitePayment } from "@/lib/payments";
import { cn } from "@/components/ui/utils";
import { useAuth, useUser } from "@clerk/nextjs";
import { useAuthModal } from "@/components/auth/AuthModalProvider";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { Button } from "@/components/ui/button";

const TRANSPORT_STEPS = ["Choose Vehicle", "Review & Request", "Confirmation"];
const CONTACT_STORAGE_KEY = "transportRequestContact";
const NOTES_LIMIT = 500;

interface TransportDraft {
  vehicle: {
    category_id?: string;
    name: string;
    slug: string;
    image_url?: string;
    base_fare: number;
    price_per_km: number;
    surcharges?: number;
    currency?: string;
  };
  pickup: string;
  destination: string;
  pickupLat: number | null;
  pickupLng: number | null;
  destinationLat: number | null;
  destinationLng: number | null;
  date: string;
  time: string;
  passengers: number;
  luggage: number;
  distance: number | null;
  duration: number | null;
  totalPrice: number;
}

interface ContactForm {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  country: string;
  flightNumber: string;
  notes: string;
}

const EMPTY_FORM: ContactForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  country: "",
  flightNumber: "",
  notes: "",
};

const FIELD_CLASS =
  "h-12 w-full rounded-xl border border-input bg-card px-4 text-sm font-medium text-foreground placeholder:text-muted-foreground/70 transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-destructive/20";

const round2 = (value: number) => Math.round(value * 100) / 100;

interface CreatedBooking {
  id: string;
  reference: string;
  /** The fare the server saved, which is what the customer will be charged. */
  total: number;
  currency: string;
}

function Field({
  id,
  label,
  error,
  hint,
  optional,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="flex items-baseline gap-2 text-sm font-semibold text-foreground">
        {label}
        {optional && <span className="text-xs font-normal text-muted-foreground">Optional</span>}
      </label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs font-semibold text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function TransportReviewPage() {
  const router = useRouter();
  const { setBookingConfirmation } = useTrip();
  const { isLoaded: isAuthLoaded, isSignedIn } = useAuth();
  const { user, isLoaded: isUserLoaded } = useUser();
  const { openAuthModal } = useAuthModal();
  const [pendingSubmit, setPendingSubmit] = React.useState(false);

  const [draft, setDraft] = React.useState<TransportDraft | null>(null);
  const [form, setForm] = React.useState<ContactForm>(EMPTY_FORM);
  const [errors, setErrors] = React.useState<Partial<Record<keyof ContactForm, string>>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isLoaded, setIsLoaded] = React.useState(false);
  const [payOnline, setPayOnline] = React.useState(ONLINE_PAYMENTS_ENABLED);
  // Set once the booking exists, so a payment retry never creates a second booking.
  const createdBooking = React.useRef<CreatedBooking | null>(null);
  // Mirrors the ref for rendering.
  const [savedBooking, setSavedBooking] = React.useState<CreatedBooking | null>(null);
  const attemptRef = React.useRef(1);
  const countryManuallyEditedRef = React.useRef(false);

  // Auto-fill from signed-in user if empty
  React.useEffect(() => {
    if (!isUserLoaded || !user) return;
    setForm((prev) => {
      let changed = false;
      const next = { ...prev };
      if (!next.firstName && user.firstName) {
        next.firstName = user.firstName;
        changed = true;
      }
      if (!next.lastName && user.lastName) {
        next.lastName = user.lastName;
        changed = true;
      }
      const primaryEmail = user.primaryEmailAddress?.emailAddress;
      if (!next.email && primaryEmail) {
        next.email = primaryEmail;
        changed = true;
      }
      const primaryPhone = user.phoneNumbers?.[0]?.phoneNumber;
      if (!next.phone && primaryPhone) {
        next.phone = primaryPhone;
        changed = true;
      }
      if (changed) {
        try {
          sessionStorage.setItem(CONTACT_STORAGE_KEY, JSON.stringify(next));
        } catch {}
      }
      return changed ? next : prev;
    });
  }, [isUserLoaded, user]);

  React.useEffect(() => {
    if (pendingSubmit && isSignedIn) {
      setPendingSubmit(false);
      const formEl = document.getElementById("transport-request-form") as HTMLFormElement | null;
      formEl?.requestSubmit();
    }
  }, [pendingSubmit, isSignedIn]);

  React.useEffect(() => {
    try {
      const stored = sessionStorage.getItem("transportBookingDraft");
      if (!stored) {
        router.replace("/browse?tab=transport");
        return;
      }
      const parsed = JSON.parse(stored);
      // A draft saved by an earlier version may hold a two-way fare, which can no longer be booked.
      if (parsed.isReturn) {
        sessionStorage.removeItem("transportBookingDraft");
        router.replace("/browse?tab=transport");
        return;
      }
      setDraft(parsed);
      const savedContact = sessionStorage.getItem(CONTACT_STORAGE_KEY);
      if (savedContact) setForm({ ...EMPTY_FORM, ...JSON.parse(savedContact) });
    } catch {
      router.replace("/browse?tab=transport");
      return;
    }
    setIsLoaded(true);
  }, [router]);

  const submitErrorRef = React.useRef<HTMLParagraphElement>(null);
  React.useEffect(() => {
    if (!submitError) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    submitErrorRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  }, [submitError]);

  const priceChanged =
    !!draft &&
    !!savedBooking &&
    (round2(savedBooking.total) !== round2(draft.totalPrice) ||
      savedBooking.currency !== (draft.vehicle.currency || "USD"));

  const priceNoticeRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!priceChanged) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    priceNoticeRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  }, [priceChanged]);

  const update = (field: keyof ContactForm, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      try {
        sessionStorage.setItem(CONTACT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* storage can be unavailable; the form still works */
      }
      return next;
    });
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  };

  const validate = () => {
    const found: Partial<Record<keyof ContactForm, string>> = {};
    if (!form.firstName.trim()) found.firstName = "Enter your first name.";
    if (!form.lastName.trim()) found.lastName = "Enter your last name.";
    if (!form.email.trim()) found.email = "Enter your email address.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) found.email = "Enter a valid email address, like name@example.com.";
    const digits = form.phone.replace(/\D/g, "");
    if (!form.phone.trim()) found.phone = "Enter a phone number your driver can reach.";
    else if (digits.length < 7) found.phone = "Enter the full number, including the country code.";
    return found;
  };

  const buildSpecialRequests = () => {
    // There is no column for these, so they go in the notes the dispatcher reads.
    // Structured lines come first so a long note is the thing that gets trimmed.
    const lines: string[] = [];
    if (form.flightNumber.trim()) lines.push(`Flight: ${form.flightNumber.trim()}`);
    if (form.notes.trim()) lines.push(`Notes: ${form.notes.trim()}`);
    return lines.join("\n").slice(0, 1000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || isSubmitting) return;

    const found = validate();
    setErrors(found);
    const firstInvalid = (Object.keys(found) as (keyof ContactForm)[])[0];
    if (firstInvalid) {
      setSubmitError(null);
      document.getElementById(`tr-${firstInvalid}`)?.focus();
      return;
    }
    if (!draft.vehicle.category_id) {
      setSubmitError("This quote has expired. Go back and search again to refresh your fare.");
      return;
    }

    try {
      sessionStorage.setItem(CONTACT_STORAGE_KEY, JSON.stringify(form));
    } catch {}

    if (!isSignedIn) {
      setPendingSubmit(true);
      openAuthModal({ mode: "sign-in" });
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    const extraCharges = round2(draft.vehicle.surcharges ?? 0);
    const total = round2(draft.totalPrice);

    try {
      const isNewBooking = !createdBooking.current;
      let booking = createdBooking.current;
      if (!booking) {
        const response = await createTransportBooking({
          vehicle_category_id: draft.vehicle.category_id,
          customer_name: `${form.firstName.trim()} ${form.lastName.trim()}`,
          customer_email: form.email.trim(),
          customer_phone: form.phone.trim(),
          customer_country: form.country.trim() || undefined,
          pickup_location: draft.pickup,
          pickup_lat: draft.pickupLat ?? undefined,
          pickup_lng: draft.pickupLng ?? undefined,
          destination_location: draft.destination,
          destination_lat: draft.destinationLat ?? undefined,
          destination_lng: draft.destinationLng ?? undefined,
          distance_km: draft.distance ?? 0,
          estimated_duration_minutes: Math.round(draft.duration ?? 0),
          travel_date: draft.date,
          pickup_time: draft.time,
          passengers_count: draft.passengers,
          luggage_count: draft.luggage,
          special_requests: buildSpecialRequests() || undefined,
          base_fare: round2(draft.vehicle.base_fare),
          price_per_km: round2(draft.vehicle.price_per_km),
          // route_price + extra_charges must equal total_price.
          route_price: round2(total - extraCharges),
          extra_charges: extraCharges,
          total_price: total,
          currency: draft.vehicle.currency || "USD",
        });
        const savedTotal = Number(response.total_price);
        booking = {
          id: response.id,
          reference: response.booking_reference,
          total: Number.isFinite(savedTotal) && savedTotal > 0 ? savedTotal : total,
          currency: response.currency || draft.vehicle.currency || "USD",
        };
        createdBooking.current = booking;
        setSavedBooking(booking);
      }

      const item: BookingConfirmationItem = {
        bookingId: booking.id,
        listingId: `transfer-${draft.vehicle.slug}`,
        title: `Private Transfer: ${draft.pickup} to ${draft.destination} (${draft.vehicle.name})`,
        status: "pending_payment" as BookingConfirmationItem["status"],
        totalPriceMinor: Math.round(booking.total * 100),
        /* Explicit, so the confirmation screen labels this amount rather than
           falling back to a default currency. */
        currency: booking.currency,
        travelDate: `${draft.date}T${draft.time}:00`,
      };
      setBookingConfirmation({
        reference: booking.reference,
        createdAt: new Date().toISOString(),
        items: [item],
      });

      const clearDraft = () => {
        try {
          sessionStorage.removeItem("transportBookingDraft");
          sessionStorage.removeItem(CONTACT_STORAGE_KEY);
        } catch {
          /* nothing to clean up */
        }
      };

      // A fare that differs from the one on screen is shown before the customer goes on.
      // Pressing the button again continues with the saved booking.
      const savedDiffers =
        round2(booking.total) !== total || booking.currency !== (draft.vehicle.currency || "USD");
      if (isNewBooking && savedDiffers) {
        if (!(ONLINE_PAYMENTS_ENABLED && payOnline)) clearDraft();
        setIsSubmitting(false);
        return;
      }

      if (ONLINE_PAYMENTS_ENABLED && payOnline) {
        try {
          const checkout = await createPaymentCheckout(
            {
              target_type: "transport_booking",
              target_id: booking.id,
              booking_reference: booking.reference,
              customer_email: form.email.trim(),
            },
            `tr-${booking.id}-${attemptRef.current}`
          );
          savePendingPayment({
            paymentId: checkout.payment_id,
            reference: booking.reference,
            email: form.email.trim(),
            amount: booking.total,
            currency: booking.currency,
            returnPath: "/booking/transport",
          });
          await startOnsitePayment(checkout.url, checkout.method, checkout.fields, {
            onCompleted: () => {
              clearDraft();
            },
            onDismissed: () => {
              attemptRef.current += 1;
              setIsSubmitting(false);
              setSubmitError("Payment window was closed. Your transfer request is still saved — click Pay to retry.");
            },
            onError: (msg) => {
              attemptRef.current += 1;
              setIsSubmitting(false);
              setSubmitError(msg);
            },
          });
          return;
        } catch (paymentError) {
          attemptRef.current += 1;
          // The booking already exists, so keep the form and let the customer retry the payment.
          console.error("Could not start online payment", paymentError);
          const reason =
            paymentError instanceof Error && paymentError.message ? ` (${paymentError.message})` : "";
          setSubmitError(
            `Your booking ${booking.reference} is saved, but we couldn't start the payment${reason}. ` +
              `Press the button to try again, or choose "Send a request only" and we will contact you.`
          );
          setIsSubmitting(false);
          return;
        }
      }

      clearDraft();
      router.push(`/confirmation?ref=${encodeURIComponent(booking.reference)}`);
    } catch (error) {
      setSubmitError(
        error instanceof ApiError && error.status === 401
          ? "We couldn't verify your sign-in, so your request was not sent. Refresh this page, sign in again if asked, and resend it. Your details are kept."
          : error instanceof Error && error.message && !/failed to fetch|networkerror|load failed/i.test(error.message)
            ? error.message
            : "We couldn't reach our booking service. Check your connection and try again."
      );
      setIsSubmitting(false);
    }
  };

  if (!isLoaded || !draft) return null;

  return (
    <div className="mx-auto min-h-screen max-w-7xl px-4 py-8 sm:px-6 md:py-12">
      <div className="mb-10">
        <Stepper current={1} steps={TRANSPORT_STEPS} />
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-3 lg:gap-10">
        <div className="space-y-6 lg:col-span-2">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-foreground text-balance">Review & Request</h1>
            <p className="mt-2 max-w-prose text-muted-foreground">
              {ONLINE_PAYMENTS_ENABLED && payOnline
                ? "Check your transfer, tell us who is travelling, and continue to our secure payment page."
                : "Check your transfer, tell us who is travelling, and send your request. Nothing is charged today."}
            </p>
          </div>

          <form
            id="transport-request-form"
            onSubmit={handleSubmit}
            noValidate
            className="space-y-8 rounded-[var(--radius-card)] border border-border bg-card p-6 shadow-sm md:p-8"
          >
            {isAuthLoaded && !isSignedIn && (
              <div className="bg-gradient-to-r from-blue-50/80 to-indigo-50/80 border border-blue-200/70 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-800">Sign in to book your transfer</p>
                    <p className="text-slate-600">You need a Tour Ceylon account. It also fills in your contact details and tracks your transfer.</p>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => openAuthModal({ mode: 'sign-in' })}
                  className="shrink-0"
                >
                  Sign in
                </Button>
              </div>
            )}

            <fieldset className="space-y-5">
              <legend className="mb-1 text-lg font-black tracking-tight text-foreground">Who Is Travelling</legend>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="tr-firstName" label="First name" error={errors.firstName}>
                  <input
                    id="tr-firstName"
                    name="firstName"
                    autoComplete="given-name"
                    value={form.firstName}
                    onChange={(e) => update("firstName", e.target.value)}
                    aria-invalid={!!errors.firstName}
                    aria-describedby={errors.firstName ? "tr-firstName-error" : undefined}
                    className={FIELD_CLASS}
                  />
                </Field>
                <Field id="tr-lastName" label="Last name" error={errors.lastName}>
                  <input
                    id="tr-lastName"
                    name="lastName"
                    autoComplete="family-name"
                    value={form.lastName}
                    onChange={(e) => update("lastName", e.target.value)}
                    aria-invalid={!!errors.lastName}
                    aria-describedby={errors.lastName ? "tr-lastName-error" : undefined}
                    className={FIELD_CLASS}
                  />
                </Field>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="tr-email" label="Email address" error={errors.email} hint="We send a copy of your request here.">
                  <input
                    id="tr-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    spellCheck={false}
                    placeholder="name@example.com"
                    value={form.email}
                    onChange={(e) => update("email", e.target.value)}
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? "tr-email-error" : "tr-email-hint"}
                    className={FIELD_CLASS}
                  />
                </Field>
                <Field id="tr-phone" label="Phone number" error={errors.phone} hint="Your driver may call or message you on this number.">
                  <PhoneInput
                    id="tr-phone"
                    name="phone"
                    placeholder="77 123 4567"
                    value={form.phone}
                    onChange={(val) => update("phone", val)}
                    onCountryDetected={(country) => {
                      if (!countryManuallyEditedRef.current) {
                        update("country", country.name);
                      }
                    }}
                    invalid={!!errors.phone}
                    aria-invalid={!!errors.phone}
                    aria-describedby={errors.phone ? "tr-phone-error" : "tr-phone-hint"}
                    inputClassName="!h-11 !bg-background !border-border !font-normal !text-sm"
                    buttonClassName="!h-11 !border-border"
                  />
                </Field>
              </div>

              <Field id="tr-country" label="Country" optional>
                <input
                  id="tr-country"
                  name="country"
                  autoComplete="country-name"
                  placeholder="e.g. United Kingdom"
                  value={form.country}
                  onChange={(e) => {
                    countryManuallyEditedRef.current = true;
                    update("country", e.target.value);
                  }}
                  className={FIELD_CLASS}
                />
              </Field>
            </fieldset>

            <div className="border-t border-border pt-8">
            <fieldset className="space-y-5">
              <legend className="mb-1 text-lg font-black tracking-tight text-foreground">For Your Driver</legend>

              <Field
                id="tr-flightNumber"
                label="Flight number"
                optional
                hint="For airport pickups, so your driver can track your landing."
              >
                <input
                  id="tr-flightNumber"
                  name="flightNumber"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={20}
                  placeholder="e.g. UL504"
                  value={form.flightNumber}
                  onChange={(e) => update("flightNumber", e.target.value.toUpperCase())}
                  aria-describedby="tr-flightNumber-hint"
                  className={FIELD_CLASS}
                />
              </Field>

              <Field id="tr-notes" label="Notes" optional hint={`${form.notes.length} of ${NOTES_LIMIT} characters. Child seats, extra stops, meeting point.`}>
                <textarea
                  id="tr-notes"
                  name="notes"
                  rows={4}
                  maxLength={NOTES_LIMIT}
                  placeholder="e.g. We need two child seats…"
                  value={form.notes}
                  onChange={(e) => update("notes", e.target.value)}
                  aria-describedby="tr-notes-hint"
                  className="w-full resize-none rounded-xl border border-input bg-card p-4 text-sm font-medium text-foreground placeholder:text-muted-foreground/70 transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                />
              </Field>
            </fieldset>
            </div>

            {ONLINE_PAYMENTS_ENABLED && (
              <fieldset className="space-y-3 border-t border-border pt-8">
                <legend className="mb-1 text-lg font-black tracking-tight text-foreground">Payment</legend>
                {[
                  { value: true, title: "Pay online now", body: "Secure card payment on PayHere. Your transfer is confirmed as soon as it goes through." },
                  { value: false, title: "Send a request only", body: "Nothing is charged today. We confirm availability by email first." },
                ].map((option) => (
                  <label
                    key={String(option.value)}
                    className={cn(
                      "flex cursor-pointer gap-3 rounded-2xl border p-4 transition-colors focus-within:ring-2 focus-within:ring-ring",
                      payOnline === option.value ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                    )}
                  >
                    <input
                      type="radio"
                      name="payment-choice"
                      checked={payOnline === option.value}
                      onChange={() => setPayOnline(option.value)}
                      className="mt-1 h-4 w-4 accent-[var(--primary)]"
                    />
                    <span>
                      <span className="block text-sm font-bold text-foreground">{option.title}</span>
                      <span className="block text-sm leading-relaxed text-muted-foreground">{option.body}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            )}

            <div aria-live="polite">
              {priceChanged && savedBooking && (
                <div ref={priceNoticeRef} className="rounded-xl border border-accent bg-muted/60 px-4 py-3 text-sm text-foreground">
                  <p className="font-bold">The price has changed</p>
                  <p>
                    Your booking {savedBooking.reference} is saved at{" "}
                    <strong>{formatMoney(savedBooking.total, savedBooking.currency)}</strong>, not the{" "}
                    {formatMoney(draft.totalPrice, draft.vehicle.currency || "USD")} shown before.{" "}
                    {ONLINE_PAYMENTS_ENABLED && payOnline
                      ? "Nothing has been charged. Press the button to pay the saved price."
                      : "Nothing has been charged. Press Continue to see your confirmation."}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="secondary"
                onClick={() => router.push("/browse?tab=transport")}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden /> Change Vehicle
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="group"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />{" "}
                    {ONLINE_PAYMENTS_ENABLED && payOnline ? "Preparing Payment…" : "Sending Request…"}
                  </>
                ) : (
                  <>
                    {priceChanged && savedBooking
                      ? ONLINE_PAYMENTS_ENABLED && payOnline
                        ? `Pay ${formatMoney(savedBooking.total, savedBooking.currency)}`
                        : "Continue"
                      : ONLINE_PAYMENTS_ENABLED && payOnline ? "Continue to Payment" : "Send Booking Request"}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" aria-hidden />
                  </>
                )}
              </Button>
            </div>

            <div aria-live="polite">
              {submitError && (
                <p ref={submitErrorRef} role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm font-semibold text-destructive">
                  {submitError}
                </p>
              )}
            </div>
          </form>

          <section aria-labelledby="next-steps-title" className="rounded-[var(--radius-card)] border border-border bg-muted/50 p-6 md:p-8">
            <h2 id="next-steps-title" className="text-lg font-black tracking-tight text-foreground">What Happens Next</h2>
            <ol className="mt-4 grid gap-4 sm:grid-cols-3">
              {[
                { icon: MailCheck, title: "You get a copy", body: "We email your request to the address above as soon as you send it." },
                { icon: ClipboardCheck, title: "We check availability", body: "Our transport team reviews the route, date and vehicle." },
                { icon: PhoneCall, title: "We confirm with you", body: "You hear back from us by email once your transfer is confirmed." },
              ].map(({ icon: Icon, title, body }) => (
                <li key={title} className="flex gap-3">
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center self-start rounded-xl bg-primary text-accent">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <span>
                    <span className="block text-sm font-bold text-foreground">{title}</span>
                    <span className="block text-sm leading-relaxed text-muted-foreground">{body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className={cn("lg:sticky lg:top-[calc(var(--navbar-pinned-top)+1rem)]")}>
          <TransportSummaryCard
            data={{
              pickup: draft.pickup,
              destination: draft.destination,
              date: draft.date,
              time: draft.time,
              vehicleName: draft.vehicle.name,
              vehicleImage: draft.vehicle.image_url,
              passengers: draft.passengers,
              luggage: draft.luggage,
              distanceKm: draft.distance,
              durationMinutes: draft.duration,
              total: savedBooking?.total ?? draft.totalPrice,
              currency: savedBooking?.currency || draft.vehicle.currency || "USD",
              // The booking response has no breakdown, so none is shown if the saved fare differs.
              surcharges: priceChanged ? undefined : draft.vehicle.surcharges,
            }}
          >
            <p className="text-center text-xs text-muted-foreground">
              {ONLINE_PAYMENTS_ENABLED && payOnline
                ? "You will pay on PayHere's secure page. We never see your card details."
                : "This is a booking request. Nothing is charged today."}
            </p>
          </TransportSummaryCard>
        </div>
      </div>
    </div>
  );
}
