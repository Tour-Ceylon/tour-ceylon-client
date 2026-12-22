"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { FieldError, FormAlert, INVALID_FIELD } from "@/components/states";
import { Stepper } from "@/components/Stepper";
import { ArrowRight, ArrowLeft, Info, Sparkles } from "lucide-react";
import { formatCurrency } from "@/lib/mappers/listings";
import { TAX_LABEL, cartDisplayTotals, cartItemDisplayTotal } from "@/lib/pricing/bookingTotals";
import { format } from "date-fns";

function formatCartDate(value: string | undefined, pattern: string): string {
  const first = (value || "").split(" to ")[0].trim();
  const parsed = new Date(first);
  return first && !Number.isNaN(parsed.getTime()) ? format(parsed, pattern) : "TBD";
}
import { useAuth, useUser } from "@clerk/nextjs";
import { useAuthModal } from "@/components/auth/AuthModalProvider";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { Button } from "@/components/ui/button";

export function ContactDetailsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const typeParam = searchParams.get("type");

  const { cart, dates, travelers } = useTrip();
  const { isLoaded: isAuthLoaded, isSignedIn } = useAuth();
  const { user, isLoaded: isUserLoaded } = useUser();
  const { openAuthModal } = useAuthModal();

  const [isLoaded, setIsLoaded] = useState(false);
  const nationalityManuallyEditedRef = useRef(false);

  const initialTravelers = useMemo(() => {
    const cartCount = cart.reduce(
      (max, item) => Math.max(max, Number(item.travelCount || 0), Number((item as any).passengers || 0)),
      0
    );
    if (cartCount > 0) return cartCount;
    let roomCapacity = 0;
    cart.forEach((item: any) => {
      if (Array.isArray(item.selectedRooms)) {
        item.selectedRooms.forEach((r: any) => {
          roomCapacity += (r.qty || 1) * 2;
        });
      }
    });
    if (roomCapacity > 0) return roomCapacity;
    return travelers || 1;
  }, [cart, travelers]);

  const [form, setForm] = useState(() => ({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    nationality: "",
    emergencyContact: "",
    numberOfTravelers: initialTravelers,
    specialRequests: "",
  }));

  // Restore existing draft from sessionStorage on mount
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("bookingContactDetails");
      if (saved) {
        const parsed = JSON.parse(saved);
        setForm((prev) => ({ ...prev, ...parsed }));
      }
    } catch {}
    setIsLoaded(true);
  }, [typeParam, router]);

  // Auto-fill from signed-in user profile if empty
  useEffect(() => {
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
          sessionStorage.setItem("bookingContactDetails", JSON.stringify(next));
        } catch {}
      }
      return changed ? next : prev;
    });
  }, [isUserLoaded, user]);

  useEffect(() => {
    if (initialTravelers > 0) {
      setForm((prev) =>
        prev.numberOfTravelers === initialTravelers
          ? prev
          : { ...prev, numberOfTravelers: initialTravelers }
      );
    }
  }, [initialTravelers]);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pendingContinue, setPendingContinue] = useState(false);
  /* Per-field messages, alongside the form-level banner this page already had.
     The banner alone told you something was missing but not which thing. */
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (pendingContinue && isSignedIn) {
      setPendingContinue(false);
      try {
        sessionStorage.setItem("bookingContactDetails", JSON.stringify(form));
      } catch {}
      if (typeParam) {
        router.push(`/booking/payment?type=${typeParam}`);
      } else {
        router.push("/booking/payment");
      }
    }
  }, [pendingContinue, isSignedIn, typeParam, router, form]);

  const handleChange = (field: string, value: string | number) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      try {
        sessionStorage.setItem("bookingContactDetails", JSON.stringify(next));
      } catch {}
      return next;
    });
    /* Clear a field's message as soon as the user edits it, so the form stops
       scolding them while they are fixing it. */
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const REQUIRED_FIELDS: Record<string, string> = {
    firstName: "First name is required",
    lastName: "Last name is required",
    email: "Email is required",
    phone: "Phone number is required",
    nationality: "Nationality is required",
  };

  const validate = () => {
    const found: Record<string, string> = {};
    for (const [field, message] of Object.entries(REQUIRED_FIELDS)) {
      if (!String(form[field as keyof typeof form] ?? "").trim()) {
        found[field] = message;
      }
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      found.email = "Enter a valid email address";
    }
    setFieldErrors(found);
    return found;
  };

  const handleContinue = () => {
    const found = validate();
    if (Object.keys(found).length > 0) {
      setSubmitError("Please correct the highlighted fields before continuing.");
      return;
    }

    setSubmitError(null);

    // Save contact details to session storage so Payment page can use them
    try {
      sessionStorage.setItem("bookingContactDetails", JSON.stringify(form));
    } catch {}

    if (!isSignedIn) {
      setPendingContinue(true);
      openAuthModal({ mode: "sign-in" });
      return;
    }

    if (typeParam) {
      router.push(`/booking/payment?type=${typeParam}`);
    } else {
      router.push("/booking/payment");
    }
  };

  if (!isLoaded) return null;

  // Render variables for the cart summary
  const cartCurrencies = Array.from(new Set(cart.map((item) => item.baseCurrency)));
  const hasMixedCurrencies = cartCurrencies.length > 1;
  const summaryCurrency = cartCurrencies[0];
  /* Same shared calculation as the cart and the stay page: `price x nights`
     per line, then the 12% the checkout adds. */
  const { subtotal, taxes, total } = cartDisplayTotals(cart);

  const renderBookingSummary = () => {
    // Base Cart Summary Logic (for generic or mixed cart)
    const renderCartItemDetails = (item: any, type: string) => {
      const itemGuests = Number(item.travelCount || item.passengers || 0) || travelers || 1;
      switch (type) {
        case "package":
        case "tour":
          return (
            <div className="text-xs text-slate-500 mt-1 space-y-0.5">
              <div>
                Package • {itemGuests} {itemGuests === 1 ? "Traveler" : "Travelers"}
                {item.travelDate ? ` • ${formatCartDate(item.travelDate, "MMM d, yyyy")}` : ""}
              </div>
              {item.variantName && (
                <div className="text-[11px] text-slate-400">{item.variantName}</div>
              )}
            </div>
          );
        case "stay":
          return (
            <div className="text-xs text-slate-500 mt-1">
              Stay • {itemGuests} {itemGuests === 1 ? "Guest" : "Guests"} • Check-in: {item.travelDate ? formatCartDate(item.travelDate, "MMM d") : "TBD"}
            </div>
          );
        case "safari":
        case "experience":
          return (
            <div className="text-xs text-slate-500 mt-1">
              {type === "safari" ? "Safari" : "Experience"} • {itemGuests} {itemGuests === 1 ? "Guest" : "Guests"} • Date: {item.travelDate ? formatCartDate(item.travelDate, "MMM d, h:mm a") : "TBD"}
            </div>
          );
        default:
          return null;
      }
    };

    return (
      <div className="bg-muted/50 rounded-[var(--radius-card)] p-6 border border-border">
        <h3 className="font-black text-lg text-slate-900 mb-4 tracking-tight">Booking Summary</h3>
        <div className="space-y-4 text-sm font-medium text-slate-600">
          {cart.map((item) => (
             <div key={item.id} className="flex justify-between border-b border-border/50 pb-3 last:border-0 last:pb-0">
                <div className="pr-4">
                  <div className="line-clamp-2 font-bold text-slate-800">{item.title}</div>
                  {renderCartItemDetails(item, typeParam || item.type || "unknown")}
                </div>
                <span className="text-slate-900 font-bold shrink-0">{formatCurrency(cartItemDisplayTotal(item), item.baseCurrency)}</span>
             </div>
          ))}
          <div className="border-t border-border pt-4 space-y-2">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{summaryCurrency && !hasMixedCurrencies ? formatCurrency(subtotal, summaryCurrency) : "Mixed"}</span>
            </div>
            <div className="flex justify-between">
              <span>{TAX_LABEL}</span>
              <span>{summaryCurrency && !hasMixedCurrencies ? formatCurrency(taxes, summaryCurrency) : "Calculated later"}</span>
            </div>
          </div>
          <div className="border-t border-border pt-4 flex justify-between items-center">
            <span className="font-black text-base text-slate-900">Total</span>
            <span className="font-black text-xl text-primary">
              {summaryCurrency && !hasMixedCurrencies ? formatCurrency(total, summaryCurrency) : "Mixed"}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-12 min-h-screen">
      <div className="mb-10">
        <Stepper current={1} />
      </div>

      <div className="grid lg:grid-cols-3 gap-6 lg:gap-10 items-start">
        <div className="lg:col-span-2 space-y-6 lg:space-y-8">
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Contact Details</h1>
            <p className="text-slate-500 font-medium mt-2">Please provide your details for the booking request.</p>
          </div>

          <div className="bg-white rounded-[var(--radius-card)] border border-slate-200/80 shadow-sm p-6 md:p-8 space-y-6">
            {isAuthLoaded && !isSignedIn && (
              <div className="bg-primary/5 border border-primary/15 rounded-[var(--radius-card)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-800">Have a Travel Ready Tours account?</p>
                    <p className="text-slate-600">Sign in to auto-fill your contact details and track your booking.</p>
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

            <div className="grid sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-black text-slate-500 tracking-wider">
                  First name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.firstName}
                  onChange={(e) => handleChange("firstName", e.target.value)}
                  placeholder="As on passport"
                  className={`w-full h-12 bg-slate-50 border border-slate-200 focus:border-primary/40 focus:bg-white rounded-[var(--radius-control)] px-4 text-xs font-bold text-slate-900 focus:outline-none transition-all${fieldErrors.firstName ? ` ${INVALID_FIELD}` : ""}`}
                />
                <FieldError message={fieldErrors.firstName} />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-black text-slate-500 tracking-wider">
                  Last name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.lastName}
                  onChange={(e) => handleChange("lastName", e.target.value)}
                  placeholder="As on passport"
                  className={`w-full h-12 bg-slate-50 border border-slate-200 focus:border-primary/40 focus:bg-white rounded-[var(--radius-control)] px-4 text-xs font-bold text-slate-900 focus:outline-none transition-all${fieldErrors.lastName ? ` ${INVALID_FIELD}` : ""}`}
                />
                <FieldError message={fieldErrors.lastName} />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-black text-slate-500 tracking-wider">
                  Email address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => handleChange("email", e.target.value)}
                  placeholder="you@example.com"
                  className={`w-full h-12 bg-slate-50 border border-slate-200 focus:border-primary/40 focus:bg-white rounded-[var(--radius-control)] px-4 text-xs font-bold text-slate-900 focus:outline-none transition-all${fieldErrors.email ? ` ${INVALID_FIELD}` : ""}`}
                />
                <FieldError message={fieldErrors.email} />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-black text-slate-500 tracking-wider">
                  Phone number <span className="text-rose-500">*</span>
                </label>
                <PhoneInput
                  value={form.phone}
                  onChange={(val) => handleChange("phone", val)}
                  onCountryDetected={(country) => {
                    if (!nationalityManuallyEditedRef.current) {
                      handleChange("nationality", country.name);
                    }
                  }}
                  invalid={Boolean(fieldErrors.phone)}
                  placeholder="77 123 4567"
                />
                <FieldError message={fieldErrors.phone} />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-black text-slate-500 tracking-wider">
                  Nationality
                </label>
                <input
                  type="text"
                  value={form.nationality}
                  onChange={(e) => {
                    nationalityManuallyEditedRef.current = true;
                    handleChange("nationality", e.target.value);
                  }}
                  placeholder="e.g., Sri Lanka, United Kingdom"
                  className={`w-full h-12 bg-slate-50 border border-slate-200 focus:border-primary/40 focus:bg-white rounded-[var(--radius-control)] px-4 text-xs font-bold text-slate-900 focus:outline-none transition-all${fieldErrors.nationality ? ` ${INVALID_FIELD}` : ""}`}
                />
                <FieldError message={fieldErrors.nationality} />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-black text-slate-500 tracking-wider">
                  Number of travelers
                </label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={form.numberOfTravelers}
                  onChange={(e) => handleChange("numberOfTravelers", parseInt(e.target.value) || 1)}
                  className="w-full h-12 bg-slate-50 border border-slate-200 focus:border-primary/40 focus:bg-white rounded-[var(--radius-control)] px-4 text-xs font-bold text-slate-900 focus:outline-none transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-black text-slate-500 tracking-wider">
                Emergency contact
              </label>
              <input
                type="text"
                value={form.emergencyContact}
                onChange={(e) => handleChange("emergencyContact", e.target.value)}
                placeholder="Name and phone number"
                className="w-full h-12 bg-slate-50 border border-slate-200 focus:border-primary/40 focus:bg-white rounded-[var(--radius-control)] px-4 text-xs font-bold text-slate-900 focus:outline-none transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-black text-slate-500 tracking-wider">
                Special requests or notes
              </label>
              <textarea
                value={form.specialRequests}
                onChange={(e) => handleChange("specialRequests", e.target.value)}
                placeholder="Dietary requirements, accessibility needs, etc."
                rows={4}
                className="w-full bg-slate-50 border border-slate-200 focus:border-primary/40 focus:bg-white rounded-[var(--radius-control)] p-4 text-xs font-medium text-slate-900 focus:outline-none transition-all resize-none"
              />
            </div>
            
            <FormAlert message={submitError} />
            
            <div className="flex flex-col sm:flex-row gap-4 pt-4">
               <Button
                  variant="secondary"
                  size="lg"
                  onClick={() => router.back()}
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </Button>
                <Button
                  size="lg"
                  onClick={handleContinue}
                  className="flex-1 group"
                >
                  Continue to Payment <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </Button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-1 order-first lg:order-last">
          <div className="lg:sticky lg:top-32">
             {renderBookingSummary()}
          </div>
        </div>
      </div>
    </div>
  );
}
