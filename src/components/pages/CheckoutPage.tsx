"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { FormAlert } from "@/components/states";
import { Stepper } from "@/components/Stepper";
import { ArrowRight, ArrowLeft, ShieldCheck, Sparkles, CreditCard, Building2, Lock, AlertTriangle } from "lucide-react";
import { checkStayAvailability, createBookingInquiry, createPaymentCheckout, getListingAvailability } from "@/lib/api/services";
import {
  ONLINE_PAYMENTS_ENABLED,
  clearCreatedInquiry,
  readCreatedInquiry,
  saveCreatedInquiry,
  savePendingPayment,
  startOnsitePayment,
} from "@/lib/payments";
import { cleanRoomTypeName, formatCurrency } from "@/lib/mappers/listings";
import { TAX_LABEL, toChargeAmount, cartDisplayTotals, cartItemDisplayTotal, cartItemQuantity } from "@/lib/pricing/bookingTotals";
import type { BookingInquiryResponse } from "@/lib/api/types";
import { useAuth, useUser } from "@clerk/nextjs";
import { useAuthModal } from "@/components/auth/AuthModalProvider";
import { PhoneInput } from "@/components/ui/PhoneInput";
import { FieldError, INVALID_FIELD } from "@/components/states";
import { CONTACT_LIMITS, suggestEmail, validateContact } from "@/lib/forms/contactValidation";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/Chip";

export function CheckoutPage() {
  const router = useRouter();
  const {
    cart,
    clearCart,
    dates,
    travelers,
    isHydrated,
    setBookingConfirmation,
  } = useTrip();
  const { isLoaded: isAuthLoaded, isSignedIn } = useAuth();
  const { user, isLoaded: isUserLoaded } = useUser();
  const { openAuthModal } = useAuthModal();

  const [step, setStep] = useState<1 | 2>(1);
  const nationalityManuallyEditedRef = useRef(false);
  const [pendingStep2, setPendingStep2] = useState(false);
  const [pendingSubmit, setPendingSubmit] = useState(false);
  const allowPayAtProperty = cart.every(
    (item: any) =>
      item.allowPayAtProperty !== false &&
      !["full_online_payment", "online_only", "online_payment"].includes(
        String(item.paymentPolicy || "").toLowerCase()
      )
  );
  const hasNonStayItems = cart.some((item) => item.type !== "stay");
  const [paymentPreference, setPaymentPreference] = useState<"online" | "pay_at_property">(
    ONLINE_PAYMENTS_ENABLED ? "online" : "pay_at_property"
  );
  const createdInquiry = useRef<{ id: string; reference: string; createdAt?: string } | null>(null);
  const idempotencyKeyRef = useRef<string | null>(null);
  const effectivePreference = !allowPayAtProperty && ONLINE_PAYMENTS_ENABLED ? "online" : paymentPreference;
  const payingOnline = ONLINE_PAYMENTS_ENABLED && effectivePreference === "online";
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [contactLoaded, setContactLoaded] = useState(false);

  /* These are what this screen DISPLAYS: every line at `price x nights`, plus 12% tax.
     The server works out the real totals itself from the cart lines (FLOW-3) and the
     confirmation page shows its figure, so no totals are sent with the request. */
  const { hasMixedCurrencies, summaryCurrency, subtotal, taxes, total } =
    cartDisplayTotals(cart);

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

  const initialTravelers = useMemo(() => {
    const cartPassengers = cart.reduce((max, item) => Math.max(max, (item as any).passengers || 0), 0);
    const raw = cartPassengers > 0 ? cartPassengers : (stayMaxGuestLimit > 0 ? Math.min(travelers || 1, stayMaxGuestLimit) : travelers || 1);
    return stayMaxGuestLimit > 0 ? Math.min(stayMaxGuestLimit, Math.max(1, raw)) : Math.max(1, raw);
  }, [cart, travelers, stayMaxGuestLimit]);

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

  // Restore contact draft from sessionStorage on mount (never overwrite cart's guest count with a stale value)
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("bookingContactDetails");
      if (saved) {
        const { numberOfTravelers: _staleCount, ...contactOnly } = JSON.parse(saved);
        setForm((prev) => ({ ...prev, ...contactOnly }));
      }
    } catch {}
    setContactLoaded(true);
  }, []);

  // Auto-fill from signed-in user if empty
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

  // Always sync traveler count to the current cart selection (never stale from an earlier booking)
  useEffect(() => {
    if (initialTravelers > 0) {
      setForm((prev) =>
        prev.numberOfTravelers === initialTravelers
          ? prev
          : { ...prev, numberOfTravelers: initialTravelers }
      );
    }
  }, [initialTravelers]);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleChange = (field: string, value: string | number) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      try {
        sessionStorage.setItem("bookingContactDetails", JSON.stringify(next));
      } catch {}
      return next;
    });
    // Stop scolding a field as soon as the guest starts fixing it.
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  useEffect(() => {
    if (pendingStep2 && isSignedIn) {
      setPendingStep2(false);
      setStep(2);
    }
  }, [pendingStep2, isSignedIn]);

  useEffect(() => {
    if (pendingSubmit && isSignedIn) {
      setPendingSubmit(false);
      submitBookingInquiry();
    }
  }, [pendingSubmit, isSignedIn]);

  // Reset cached inquiry if cart, payment preference, or contact details change before retry
  const inquiryFingerprint = JSON.stringify({
    cartIds: cart.map((c) => ({
      id: c.id,
      price: c.price,
      travelDate: c.travelDate,
      checkOutDate: c.checkOutDate || c.travelDateEnd || "",
      travelCount: c.travelCount,
      passengers: c.passengers || 0,
      jeepCount: c.jeepCount || 0,
      selectedTimeSlot: c.selectedTimeSlot || "",
      ratePlan: (c as any).ratePlan || "",
      selectedRooms: (c as any).selectedRooms || [],
      selectedAddOns: c.selectedAddOns || [],
      roomAllocation: c.roomAllocation || null,
    })),
    effectivePreference,
    firstName: form.firstName,
    lastName: form.lastName,
    email: form.email,
    phone: form.phone,
    nationality: form.nationality,
    numberOfTravelers: form.numberOfTravelers,
    specialRequests: form.specialRequests,
  });
  useEffect(() => {
    if (!isHydrated || !contactLoaded) return;
    const cached = readCreatedInquiry();
    if (cached && cached.cartSig === inquiryFingerprint) {
      createdInquiry.current = {
        id: cached.id,
        reference: cached.reference,
        createdAt: cached.createdAt,
      };
    } else {
      createdInquiry.current = null;
      if (cached) clearCreatedInquiry();
    }
    idempotencyKeyRef.current = null;
  }, [inquiryFingerprint, isHydrated, contactLoaded]);

  const emailSuggestion = suggestEmail(form.email);

  const handleNextToPayment = () => {
    const found = validateContact(form);
    setFieldErrors(found);
    if (Object.keys(found).length > 0) {
      setSubmitError("Please correct the highlighted fields before continuing.");
      return;
    }
    setSubmitError(null);
    try {
      sessionStorage.setItem("bookingContactDetails", JSON.stringify(form));
    } catch {}

    if (!isSignedIn) {
      setPendingStep2(true);
      openAuthModal({ mode: "sign-in" });
      return;
    }

    setStep(2);
  };

  const submitBookingInquiry = async () => {
    if (cart.length === 0) {
      setSubmitError("Your cart is empty.");
      return;
    }

    if (hasMixedCurrencies) {
      setSubmitError("Your cart contains items priced in different currencies. Please book different-currency items separately.");
      return;
    }

    const contactErrors = validateContact(form);
    if (Object.keys(contactErrors).length > 0) {
      setFieldErrors(contactErrors);
      setSubmitError("Please correct the highlighted fields before continuing.");
      setStep(1);
      return;
    }

    if (!isSignedIn) {
      setPendingSubmit(true);
      openAuthModal({ mode: "sign-in" });
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const cartItems = cart.map((item) => {
        const rawDate = item.travelDate || `${dates.start}T09:00:00`;
        const rangeParts = rawDate.includes(" to ") ? rawDate.split(" to ").map((p) => p.trim()) : null;
        const startOnly = rangeParts ? rangeParts[0] : rawDate.split("T")[0].trim();
        const normalizedStart = /^\d{4}-\d{2}-\d{2}$/.test(startOnly) ? `${startOnly}T09:00:00` : startOnly;
        const rawEnd = (item as any).checkOutDate || (item as any).travelDateEnd || (rangeParts ? rangeParts[1] : undefined);
        const endOnly = typeof rawEnd === "string" ? rawEnd.split("T")[0].trim() : undefined;
        const normalizedEnd = endOnly && /^\d{4}-\d{2}-\d{2}$/.test(endOnly) ? `${endOnly}T11:00:00` : rawEnd;
        return {
          listingId: item.listingId || item.id,
          title: item.title,
          travelDate: normalizedStart,
          travelDateEnd: normalizedEnd,
          travelDateRaw: rawDate,
          // Stays send their room count; flat package lines send their true traveler headcount.
          travelCount:
            (item as any).selectedRooms?.length ||
            (item as any).checkInDate ||
            (item as any).roomAllocation ||
            String(item.bookingUnit || "").toLowerCase() === "per_package"
              ? item.travelCount || travelers || 1
              : cartItemQuantity(item),
          price: item.price,
          baseCurrency: item.baseCurrency,
          ratePlan: (item as any).ratePlan,
          passengers: item.passengers,
          jeepCount: item.jeepCount,
          adultCount: item.adultCount,
          childCount: item.childCount,
          childPrice: item.childPrice,
          selectedAddOns: item.selectedAddOns,
          selectedRooms: (item as any).selectedRooms,
          roomAllocation: (item as any).roomAllocation,
          hotelTierId: (item as any).hotelTierId,
          hotelTierName: (item as any).hotelTierName,
          variantId: item.variantId,
          variantName: item.variantName,
          bookingUnit: item.bookingUnit,
          selectedTimeSlot: item.selectedTimeSlot,
        };
      });

      // Pre-submit availability verification
      for (const item of createdInquiry.current ? [] : cartItems) {
        if (item.listingId && item.travelDate) {
          try {
            let startDateStr = item.travelDate.split("T")[0];
            let endDateStr = (item.travelDateEnd || item.travelDate).split("T")[0];
            if (startDateStr.includes(" to ")) {
              const parts = startDateStr.split(" to ");
              startDateStr = parts[0].trim();
              endDateStr = parts[1]?.trim() || endDateStr;
            }
            if (endDateStr.includes(" to ")) {
              const parts = endDateStr.split(" to ");
              endDateStr = parts[1]?.trim() || parts[0].trim();
            }
            if (/^\d{4}-\d{2}-\d{2}$/.test(startDateStr) && /^\d{4}-\d{2}-\d{2}$/.test(endDateStr)) {
              if (Array.isArray(item.selectedRooms) && item.selectedRooms.length > 0) {
                let effectiveEnd = endDateStr;
                if (effectiveEnd <= startDateStr) {
                  const nextDay = new Date(`${startDateStr}T00:00:00Z`);
                  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
                  effectiveEnd = nextDay.toISOString().slice(0, 10);
                }
                const rawGuests = Math.max(
                  1,
                  Number(item.passengers || form.numberOfTravelers || travelers || 1)
                );
                const stayAvail = await checkStayAvailability(
                  item.listingId,
                  startDateStr,
                  effectiveEnd,
                  rawGuests
                );
                if (stayAvail && Array.isArray(stayAvail.roomTypes)) {
                  let totalSelectedCapacity = 0;
                  for (const sr of item.selectedRooms) {
                    const requestedQty = Math.max(1, Number(sr?.qty) || 1);
                    const srRoomTypeId = sr?.roomTypeId || sr?.roomId;
                    const srNameRaw = String(sr?.roomName || "").toLowerCase().trim();
                    const srNameClean = cleanRoomTypeName(String(sr?.roomName || "")).toLowerCase().trim();
                    const matchedRoom = stayAvail.roomTypes.find((rt) => {
                      if (srRoomTypeId && rt.roomTypeId === srRoomTypeId) return true;
                      const rtRaw = rt.roomTypeName.toLowerCase().trim();
                      const rtClean = cleanRoomTypeName(rt.roomTypeName).toLowerCase().trim();
                      return Boolean(srNameRaw) && (rtRaw === srNameRaw || rtClean === srNameClean);
                    });
                    if (!matchedRoom || matchedRoom.availableCount < requestedQty) {
                      throw new Error(
                        `"${sr?.roomName || item.title}" is no longer available in the requested quantity (${requestedQty}) for ${startDateStr} to ${effectiveEnd}. Please choose alternative dates or rooms.`
                      );
                    }
                    const roomMax = Math.max(1, Number(matchedRoom.maxGuests || sr?.maxGuests || 2));
                    totalSelectedCapacity += roomMax * requestedQty;
                  }
                  if (rawGuests > totalSelectedCapacity) {
                    throw new Error(
                      `Your selected rooms for "${item.title}" accommodate up to ${totalSelectedCapacity} guest(s), but ${rawGuests} guest(s) were requested. Please add more rooms or reduce guests.`
                    );
                  }
                }
              } else {
                const avail = await getListingAvailability(item.listingId, startDateStr, endDateStr, {
                  variantId: item.variantId,
                  timeSlot: item.selectedTimeSlot,
                });
                if (avail?.nights?.some((n) => n.available_units <= 0 || n.status === "blocked")) {
                  throw new Error(`"${item.title}" is no longer available for ${startDateStr}. Please choose alternative dates.`);
                }
              }
            }
          } catch (availErr: any) {
            if (
              availErr?.message?.includes("no longer available") ||
              availErr?.message?.includes("accommodate up to")
            ) {
              throw availErr;
            }
          }
        }
      }

      const inquiryResponse = createdInquiry.current
        ? { id: createdInquiry.current.id, reference: createdInquiry.current.reference, createdAt: createdInquiry.current.createdAt }
        : await createBookingInquiry({
            firstName: form.firstName,
            lastName: form.lastName,
            email: form.email,
            phone: form.phone,
            nationality: form.nationality || "",
            emergencyContact: form.emergencyContact || undefined,
            numberOfTravelers: form.numberOfTravelers,
            specialRequests: form.specialRequests || undefined,
            paymentMethod: effectivePreference,
            cartItems,
            subtotal,
            total,
            currency: summaryCurrency || "LKR",
          });

      if (!inquiryResponse.reference || !inquiryResponse.id) {
        throw new Error("Booking inquiry submission failed: missing confirmation reference from server.");
      }
      createdInquiry.current = {
        id: inquiryResponse.id,
        reference: inquiryResponse.reference,
        createdAt: inquiryResponse.createdAt,
      };
      saveCreatedInquiry({
        id: inquiryResponse.id,
        reference: inquiryResponse.reference,
        createdAt: inquiryResponse.createdAt,
        cartSig: inquiryFingerprint,
      });

      setBookingConfirmation({
        reference: inquiryResponse.reference,
        createdAt: inquiryResponse.createdAt || new Date().toISOString(),
        items: cartItems.map((item) => ({
          bookingId: inquiryResponse.id,
          listingId: item.listingId,
          title: item.title,
          status: effectivePreference === "pay_at_property" ? "pay_at_property" : "pending_payment",
          totalPriceMinor: Math.round(cartItemDisplayTotal(item) * 100),
          currency: item.baseCurrency,
          travelDate: item.travelDate,
          variantName: item.variantName,
          hotelTierName: item.hotelTierName,
          travelCount: item.travelCount,
        })),
      });

      if (payingOnline) {
        if (!idempotencyKeyRef.current) {
          idempotencyKeyRef.current = `chk-${inquiryResponse.id}-${crypto.randomUUID()}`;
        }
        const checkout = await createPaymentCheckout(
          {
            target_type: "booking_inquiry",
            target_id: inquiryResponse.id,
            booking_reference: inquiryResponse.reference,
            customer_email: form.email,
            expected_amount: hasMixedCurrencies ? undefined : toChargeAmount(total, summaryCurrency),
          },
          idempotencyKeyRef.current
        );
        savePendingPayment({
          paymentId: checkout.payment_id,
          reference: inquiryResponse.reference,
          email: form.email,
          amount: Number(checkout.amount),
          currency: checkout.currency,
          returnPath: "/checkout",
        });
        // Keep the cart & contact details intact until /payment/return confirms the hold/charge,
        // so dismissing the PayHere popup never drops the guest into an empty cart.
        await startOnsitePayment(checkout.url, checkout.method, checkout.fields, {
          onDismissed: () => {
            idempotencyKeyRef.current = null;
            setIsSubmitting(false);
            setSubmitError("Payment window was closed. Your details are still saved — click Pay again whenever you're ready.");
          },
          onError: (msg) => {
            idempotencyKeyRef.current = null;
            setIsSubmitting(false);
            setSubmitError(msg);
          },
        });
        return;
      }

      clearCreatedInquiry();
      clearCart();
      try {
        sessionStorage.removeItem("bookingContactDetails");
      } catch {}
      router.push(`/confirmation?ref=${encodeURIComponent(inquiryResponse.reference)}`);
    } catch (err) {
      idempotencyKeyRef.current = null;
      setSubmitError(err instanceof Error ? err.message : "Failed to submit booking inquiry");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      <Stepper current={step} />

      <div className="max-w-2xl mx-auto mt-8">
        {step === 1 ? (
          <>
            <h1 className="mb-2" style={{ fontSize: "1.5rem", fontWeight: 600 }}>
              Traveler Information
            </h1>
            <p className="text-muted-foreground mb-8" style={{ fontSize: "0.9375rem" }}>
              Please provide your details for the booking request
            </p>

            <div className="bg-white rounded-[var(--radius-card)] border border-border p-6 space-y-5">
              {isAuthLoaded && !isSignedIn && (
                <div className="bg-primary/5 border border-primary/15 rounded-[var(--radius-card)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs mb-2">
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

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                    First name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.firstName}
                    onChange={(e) => handleChange("firstName", e.target.value)}
                    placeholder="As on passport"
                    autoComplete="given-name"
                    maxLength={CONTACT_LIMITS.name}
                    className={`w-full px-4 py-3 rounded-[var(--radius-control)] border border-border bg-input-background focus:outline-primary${fieldErrors.firstName ? ` ${INVALID_FIELD}` : ""}`}
                  />
                  <FieldError message={fieldErrors.firstName} />
                </div>
                <div>
                  <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                    Last name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.lastName}
                    onChange={(e) => handleChange("lastName", e.target.value)}
                    placeholder="As on passport"
                    autoComplete="family-name"
                    maxLength={CONTACT_LIMITS.name}
                    className={`w-full px-4 py-3 rounded-[var(--radius-control)] border border-border bg-input-background focus:outline-primary${fieldErrors.lastName ? ` ${INVALID_FIELD}` : ""}`}
                  />
                  <FieldError message={fieldErrors.lastName} />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                    Email address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => handleChange("email", e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    maxLength={CONTACT_LIMITS.email}
                    className={`w-full px-4 py-3 rounded-[var(--radius-control)] border border-border bg-input-background focus:outline-primary${fieldErrors.email ? ` ${INVALID_FIELD}` : ""}`}
                  />
                  {emailSuggestion && (
                    <button
                      type="button"
                      onClick={() => handleChange("email", emailSuggestion)}
                      className="mt-1.5 text-xs text-primary underline underline-offset-2"
                    >
                      Did you mean {emailSuggestion}?
                    </button>
                  )}
                  <FieldError message={fieldErrors.email} />
                </div>
                <div>
                  <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                    Phone number <span className="text-red-500">*</span>
                  </label>
                  <PhoneInput
                    value={form.phone}
                    onChange={(val) => handleChange("phone", val)}
                    onCountryDetected={(country) => {
                      if (!nationalityManuallyEditedRef.current) {
                        handleChange("nationality", country.name);
                      }
                    }}
                    placeholder="77 123 4567"
                    invalid={Boolean(fieldErrors.phone)}
                    inputClassName="!h-[50px] !bg-input-background !border-border !font-normal !text-sm"
                    buttonClassName="!h-[50px] !border-border"
                  />
                  <FieldError message={fieldErrors.phone} />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                    Nationality <span className="text-red-500">*</span>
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
                    className={`w-full px-4 py-3 rounded-[var(--radius-control)] border border-border bg-input-background focus:outline-primary${fieldErrors.nationality ? ` ${INVALID_FIELD}` : ""}`}
                  />
                  <FieldError message={fieldErrors.nationality} />
                </div>
                <div>
                  <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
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
                    inputMode="numeric"
                    className={`w-full px-4 py-3 rounded-[var(--radius-control)] border border-border bg-input-background focus:outline-primary${fieldErrors.numberOfTravelers ? ` ${INVALID_FIELD}` : ""}`}
                  />
                  <FieldError message={fieldErrors.numberOfTravelers} />
                </div>
              </div>

              <div>
                <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                  Emergency contact
                </label>
                <input
                  type="text"
                  value={form.emergencyContact}
                  onChange={(e) => handleChange("emergencyContact", e.target.value)}
                  placeholder="Name and phone number"
                  maxLength={CONTACT_LIMITS.emergencyContact}
                  className={`w-full px-4 py-3 rounded-[var(--radius-control)] border border-border bg-input-background focus:outline-primary${fieldErrors.emergencyContact ? ` ${INVALID_FIELD}` : ""}`}
                />
                <FieldError message={fieldErrors.emergencyContact} />
              </div>

              <div>
                <label className="block mb-1.5" style={{ fontSize: "0.875rem" }}>
                  Special requests or notes
                </label>
                <textarea
                  value={form.specialRequests}
                  onChange={(e) => handleChange("specialRequests", e.target.value)}
                  placeholder="Dietary requirements, accessibility needs, etc."
                  rows={3}
                  maxLength={CONTACT_LIMITS.specialRequests}
                  className="w-full px-4 py-3 rounded-[var(--radius-control)] border border-border bg-input-background focus:outline-primary resize-none"
                />
                <p className="mt-1 text-right text-xs text-muted-foreground">
                  {form.specialRequests.length} / {CONTACT_LIMITS.specialRequests}
                </p>
              </div>
            </div>
          </>
        ) : (
          <>
            <h1 className="mb-2" style={{ fontSize: "1.5rem", fontWeight: 600 }}>
              Payment Method Option
            </h1>
            <p className="text-muted-foreground mb-8" style={{ fontSize: "0.9375rem" }}>
              Select how you would like to handle payment for this booking
            </p>

            <div className="bg-white rounded-[var(--radius-card)] border border-border p-6 space-y-4">
              {ONLINE_PAYMENTS_ENABLED && (
                <label
                  onClick={() => setPaymentPreference("online")}
                  className={`flex items-start gap-4 p-4 rounded-[var(--radius-card)] border-2 cursor-pointer transition-all ${
                    paymentPreference === "online"
                      ? "border-primary bg-primary/[0.03] shadow-xs"
                      : "border-border hover:border-slate-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentPreference"
                    checked={paymentPreference === "online"}
                    onChange={() => setPaymentPreference("online")}
                    className="mt-2.5 size-4 accent-primary shrink-0"
                  />
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      paymentPreference === "online"
                        ? "bg-primary text-primary-foreground"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-foreground flex flex-wrap items-center gap-2" style={{ fontSize: "0.9375rem" }}>
                      <span>Card Payment</span>
                      <Chip tone="success" className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5">
                        Recommended
                      </Chip>
                      <span className="ml-auto flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                        <span className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50">VISA</span>
                        <span className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50">Mastercard</span>
                        <span className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50">AMEX</span>
                      </span>
                    </div>
                    <p className="text-muted-foreground text-xs mt-1.5 leading-relaxed">
                      Secure card payment via PayHere · Refunds follow each listing&apos;s cancellation policy.
                    </p>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-2">
                      <Lock className="w-3.5 h-3.5 text-[color:var(--forest-green)] shrink-0" />
                      <span>256-bit encrypted checkout</span>
                    </div>
                  </div>
                </label>
              )}

              {allowPayAtProperty && (
                <label
                  onClick={() => setPaymentPreference("pay_at_property")}
                  className={`flex items-start gap-4 p-4 rounded-[var(--radius-card)] border-2 cursor-pointer transition-all ${
                    effectivePreference === "pay_at_property"
                      ? "border-primary bg-primary/[0.03] shadow-xs"
                      : "border-border hover:border-slate-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentPreference"
                    checked={effectivePreference === "pay_at_property"}
                    onChange={() => setPaymentPreference("pay_at_property")}
                    className="mt-2.5 size-4 accent-primary shrink-0"
                  />
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      effectivePreference === "pay_at_property"
                        ? "bg-primary text-primary-foreground"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-foreground flex items-center gap-2" style={{ fontSize: "0.9375rem" }}>
                      <span>{hasNonStayItems ? "Pay on Arrival" : "Pay at Property"}</span>
                    </div>
                    <p className="text-muted-foreground text-xs mt-1.5 leading-relaxed">
                      {hasNonStayItems
                        ? "Reserve now and pay directly upon arrival or at pickup. Availability will be confirmed by the operator."
                        : "Instant confirmation — reserve your room now and pay directly at the property upon check-in."}
                    </p>
                  </div>
                </label>
              )}
            </div>
          </>
        )}

        {hasMixedCurrencies && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-3 rounded-[var(--radius-card)] border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
            <div>
              <p className="font-semibold">Mixed currencies in your cart</p>
              <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
                Your cart includes items priced in different currencies. Please return to your cart and book different-currency items separately.
              </p>
            </div>
          </div>
        )}

        {/* Pricing Summary */}
        <div className="bg-muted rounded-[var(--radius-card)] p-4 mt-6 space-y-2" style={{ fontSize: "0.875rem" }}>
          <div className="flex justify-between">
            <span>Currency</span>
            <span>
              {summaryCurrency && !hasMixedCurrencies
                ? summaryCurrency === "LKR" || summaryCurrency === "USD"
                  ? "USD"
                  : summaryCurrency
                : "Mixed"}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>
              {summaryCurrency && !hasMixedCurrencies
                ? formatCurrency(subtotal, summaryCurrency, true)
                : "Mixed currencies"}
            </span>
          </div>
          <div className="flex justify-between">
            <span>{TAX_LABEL}</span>
            <span>
              {summaryCurrency && !hasMixedCurrencies
                ? formatCurrency(taxes, summaryCurrency, true)
                : "Calculated later"}
            </span>
          </div>
          <div className="flex justify-between border-t border-border pt-2" style={{ fontWeight: 600 }}>
            <span>Total</span>
            <span className="text-primary">
              {summaryCurrency && !hasMixedCurrencies
                ? formatCurrency(total, summaryCurrency, true)
                : "Mixed currencies"}
            </span>
          </div>
        </div>

        <FormAlert message={submitError} className="mt-4" />

        <div className="flex gap-3 mt-6">
          {step === 1 ? (
            <>
              <Button
                variant="secondary"
                onClick={() => router.push("/cart")}
                className="flex-1"
              >
                <ArrowLeft className="w-4 h-4" /> Back to cart
              </Button>
              <Button
                onClick={handleNextToPayment}
                className="flex-1"
              >
                Next: Payment Option <ArrowRight className="w-4 h-4" />
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="secondary"
                onClick={() => setStep(1)}
                className="flex-1"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Traveler Info
              </Button>
              <Button
                onClick={submitBookingInquiry}
                disabled={isSubmitting || hasMixedCurrencies}
                className={`flex-1${isSubmitting || hasMixedCurrencies ? " bg-muted text-muted-foreground" : ""}`}
              >
                <ShieldCheck className="w-4 h-4" />
                {isSubmitting
                  ? payingOnline
                    ? "Redirecting to secure payment..."
                    : "Submitting request..."
                  : payingOnline
                    ? "Continue to Card Payment"
                    : "Submit Booking Request"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
