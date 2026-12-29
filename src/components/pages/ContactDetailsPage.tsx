"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { FieldError, FormAlert, INVALID_FIELD } from "@/components/states";
import { CONTACT_LIMITS, suggestEmail, validateContact } from "@/lib/forms/contactValidation";
import { Stepper } from "@/components/Stepper";
import { ArrowRight, ArrowLeft, Info, Sparkles } from "lucide-react";
import { formatCurrency } from "@/lib/mappers/listings";
import { CartAddOnsLine } from "@/components/CartAddOnsLine";
import { TAX_LABEL, cartDisplayTotals, cartItemDisplayTotal } from "@/lib/pricing/bookingTotals";
import { format } from "date-fns";

function formatCartDate(value: string | undefined, pattern: string): string {
  const first = (value || "").split(" to ")[0].trim();
  if (!first) return "TBD";
  // Parse bare YYYY-MM-DD as local calendar date so UTC midnight never shifts to 5:30 AM (or prior day)
  if (/^\d{4}-\d{2}-\d{2}$/.test(first)) {
    const [y, m, d] = first.split("-").map(Number);
    const localDate = new Date(y, m - 1, d);
    return !Number.isNaN(localDate.getTime()) ? format(localDate, pattern) : "TBD";
  }
  const parsed = new Date(first);
  return !Number.isNaN(parsed.getTime()) ? format(parsed, pattern) : "TBD";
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
    pickupLocation: "",
    specialRequests: "",
  }));

  const hasSafariOrExperience = useMemo(
    () =>
      typeParam === "safari" ||
      typeParam === "experience" ||
      cart.some(
        (item) =>
          item.type === "safari" ||
          item.type === "experience" ||
          item.type === "activity"
      ),
    [cart, typeParam]
  );

  const buildPersistedContactForm = (current: typeof form) => {
    const pickup = String(current.pickupLocation || "").trim();
    const baseNotes = String(current.specialRequests || "").trim();
    if (!pickup) return current;
    const pickupLine = `Pickup Location: ${pickup}`;
    const cleanedNotes = baseNotes
      .split("\n")
      .filter((line) => !line.trim().toLowerCase().startsWith("pickup location:"))
      .join("\n")
      .trim();
    return {
      ...current,
      specialRequests: cleanedNotes ? `${pickupLine}\n${cleanedNotes}` : pickupLine,
    };
  };

  // Restore existing contact draft from sessionStorage on mount (never overwrite cart's guest count)
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("bookingContactDetails");
      if (saved) {
        const { numberOfTravelers: _staleCount, ...contactOnly } = JSON.parse(saved);
        setForm((prev) => ({ ...prev, ...contactOnly }));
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
        sessionStorage.setItem(
          "bookingContactDetails",
          JSON.stringify(buildPersistedContactForm(form))
        );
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

  const emailSuggestion = suggestEmail(form.email);

  const stayMaxGuestLimit = useMemo(() => {
    let minCap = 0;
    for (const item of cart) {
      const rooms = (item as any)?.selectedRooms;
      if (Array.isArray(rooms) && rooms.length > 0) {
        const cap = rooms.reduce((sum: number, r: any) => {
          const perRoom = Number(r?.maxGuests);
          if (!Number.isFinite(perRoom) || perRoom <= 0) return sum;
          return sum + perRoom * Math.max(1, Number(r?.qty) || 1);
        }, 0);
        if (cap > 0) {
          minCap = minCap === 0 ? cap : Math.min(minCap, cap);
        }
      }
    }
    return minCap;
  }, [cart]);

  const validate = () => {
    const found = validateContact(form);
    if (stayMaxGuestLimit > 0 && form.numberOfTravelers > stayMaxGuestLimit) {
      found.numberOfTravelers = `Selected rooms sleep up to ${stayMaxGuestLimit} guest${stayMaxGuestLimit !== 1 ? "s" : ""}. Add more rooms or reduce travelers.`;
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
      sessionStorage.setItem(
        "bookingContactDetails",
        JSON.stringify(buildPersistedContactForm(form))
      );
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
      const itemGuests = Number(item.passengers || item.travelCount || 0) || travelers || 1;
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
        case "experience": {
          const jeeps = Number(item.jeepCount || 0);
          return (
            <div className="text-xs text-slate-500 mt-1 space-y-0.5">
              <div>
                {type === "safari" ? "Safari" : "Experience"} • {itemGuests} {itemGuests === 1 ? "Guest" : "Guests"}
                {jeeps > 1 ? ` • ${jeeps} Jeeps` : ""}
                {" • Date: "}
                {item.travelDate ? formatCartDate(item.travelDate, "MMM d, yyyy") : "TBD"}
                {item.selectedTimeSlot ? ` • ${item.selectedTimeSlot}` : ""}
              </div>
              {item.variantName && (
                <div className="text-[11px] text-slate-400">{item.variantName}</div>
              )}
            </div>
          );
        }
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
                  <CartAddOnsLine addOns={item.selectedAddOns} currency={item.baseCurrency} />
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
                  autoComplete="given-name"
                  maxLength={CONTACT_LIMITS.name}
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
                  autoComplete="family-name"
                  maxLength={CONTACT_LIMITS.name}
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
                  autoComplete="email"
                  maxLength={CONTACT_LIMITS.email}
                  className={`w-full h-12 bg-slate-50 border border-slate-200 focus:border-primary/40 focus:bg-white rounded-[var(--radius-control)] px-4 text-xs font-bold text-slate-900 focus:outline-none transition-all${fieldErrors.email ? ` ${INVALID_FIELD}` : ""}`}
                />
                {emailSuggestion && (
                  <button
                    type="button"
                    onClick={() => handleChange("email", emailSuggestion)}
                    className="text-xs text-primary underline underline-offset-2"
                  >
                    Did you mean {emailSuggestion}?
                  </button>
                )}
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
                  Nationality <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.nationality}
                  onChange={(e) => {
                    nationalityManuallyEditedRef.current = true;
                    handleChange("nationality", e.target.value);
                  }}
                  placeholder="e.g., Sri Lanka, United Kingdom"
                  autoComplete="country-name"
                  maxLength={CONTACT_LIMITS.nationality}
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
                  max={stayMaxGuestLimit > 0 ? stayMaxGuestLimit : 50}
                  value={form.numberOfTravelers}
                  onWheel={(e) => (e.currentTarget as HTMLInputElement).blur()}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10) || 1;
                    const maxAllowed = stayMaxGuestLimit > 0 ? stayMaxGuestLimit : 50;
                    handleChange("numberOfTravelers", Math.min(maxAllowed, Math.max(1, parsed)));
                  }}
                  className={`w-full h-12 bg-slate-50 border border-slate-200 focus:border-primary/40 focus:bg-white rounded-[var(--radius-control)] px-4 text-xs font-bold text-slate-900 focus:outline-none transition-all${fieldErrors.numberOfTravelers ? ` ${INVALID_FIELD}` : ""}`}
                />
                {stayMaxGuestLimit > 0 && !fieldErrors.numberOfTravelers && (
                  <p className="text-[11px] text-slate-500">
                    Selected rooms accommodate up to {stayMaxGuestLimit} guest{stayMaxGuestLimit !== 1 ? "s" : ""}.
                  </p>
                )}
                <FieldError message={fieldErrors.numberOfTravelers} />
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
                maxLength={CONTACT_LIMITS.emergencyContact}
                className={`w-full h-12 bg-slate-50 border border-slate-200 focus:border-primary/40 focus:bg-white rounded-[var(--radius-control)] px-4 text-xs font-bold text-slate-900 focus:outline-none transition-all${fieldErrors.emergencyContact ? ` ${INVALID_FIELD}` : ""}`}
              />
              <FieldError message={fieldErrors.emergencyContact} />
            </div>

            {hasSafariOrExperience && (
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-black text-slate-500 tracking-wider">
                  Hotel Name / Pickup Location (Optional)
                </label>
                <input
                  type="text"
                  value={form.pickupLocation}
                  onChange={(e) => handleChange("pickupLocation", e.target.value)}
                  placeholder="e.g., Hotel name or town for safari/experience pickup"
                  className="w-full h-12 bg-slate-50 border border-slate-200 focus:border-[#051f36]/40 focus:bg-white rounded-xl px-4 text-xs font-bold text-slate-900 focus:outline-none transition-all"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-black text-slate-500 tracking-wider">
                Special requests or notes
              </label>
              <textarea
                value={form.specialRequests}
                onChange={(e) => handleChange("specialRequests", e.target.value)}
                placeholder="Dietary requirements, accessibility needs, etc."
                rows={4}
                maxLength={CONTACT_LIMITS.specialRequests}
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
