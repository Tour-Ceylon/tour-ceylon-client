"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { FormAlert } from "@/components/states";
import { Stepper } from "@/components/Stepper";
import { ArrowLeft, ShieldCheck, Loader2, CheckCircle, CreditCard, Building2, Lock, Sparkles } from "lucide-react";
import { createBookingInquiry, createPaymentCheckout, getListingAvailability } from "@/lib/api/services";
import { ONLINE_PAYMENTS_ENABLED, savePendingPayment, startOnsitePayment } from "@/lib/payments";
import { formatCurrency } from "@/lib/mappers/listings";
import { TAX_LABEL, cartDisplayTotals, cartItemDisplayTotal, cartItemQuantity } from "@/lib/pricing/bookingTotals";
import { format } from "date-fns";
import { useAuth } from "@clerk/nextjs";
import { useAuthModal } from "@/components/auth/AuthModalProvider";

/* Stay lines store their date as "check-in to check-out"; new Date() on that is
   Invalid Date and date-fns throws, which used to blank this whole page. Show
   the first date, or TBD if it cannot be read. */
function formatCartDate(value: string | undefined, pattern: string): string {
  const first = (value || "").split(" to ")[0].trim();
  const parsed = new Date(first);
  return first && !Number.isNaN(parsed.getTime()) ? format(parsed, pattern) : "TBD";
}

export function PaymentDetailsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const typeParam = searchParams.get("type");

  const { cart, dates, travelers, clearCart, removeFromCart, isHydrated, setBookingConfirmation } = useTrip();
  const { isLoaded: isAuthLoaded, isSignedIn } = useAuth();
  const { openAuthModal } = useAuthModal();
  const [pendingSubmit, setPendingSubmit] = useState(false);

  const [contactDetails, setContactDetails] = useState<any>(null);
  // Card Payment is ALWAYS enabled across every property/listing; Pay at Property is optional per property.
  const onlineAtCheckout = ONLINE_PAYMENTS_ENABLED;
  const allowPayAtProperty = cart.every(
    (item: any) =>
      item.allowPayAtProperty !== false &&
      !["full_online_payment", "online_only", "online_payment"].includes(
        String(item.paymentPolicy || "").toLowerCase()
      )
  );
  const [paymentMethod, setPaymentMethod] = useState<"pay_at_property" | "online">(
    ONLINE_PAYMENTS_ENABLED ? "online" : "pay_at_property"
  );
  // Set once the server has the booking request, so retrying a failed payment never creates a second one.
  useEffect(() => {
    if (!onlineAtCheckout && paymentMethod === "online") setPaymentMethod("pay_at_property");
    if (!allowPayAtProperty && onlineAtCheckout && paymentMethod === "pay_at_property") setPaymentMethod("online");
  }, [onlineAtCheckout, allowPayAtProperty, paymentMethod]);
  const createdInquiry = useRef<{ id: string; reference: string; createdAt?: string } | null>(null);
  const idempotencyKeyRef = useRef<string | null>(null);
  const payingOnline = onlineAtCheckout && (!allowPayAtProperty || paymentMethod === "online");
  const [isLoaded, setIsLoaded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    const contactStr = sessionStorage.getItem("bookingContactDetails");
    if (contactStr) {
      setContactDetails(JSON.parse(contactStr));
    } else {
      router.push("/booking/contact");
      return;
    }

    setIsLoaded(true);
  }, [typeParam, router]);

  /* These are what this screen DISPLAYS: every line at `price x nights`, plus 12% tax.
     The server works out the real totals itself from the cart lines (FLOW-3) and the
     confirmation page shows its figure, so no totals are sent with the request. */
  const { hasMixedCurrencies, summaryCurrency, subtotal, taxes, total } =
    cartDisplayTotals(cart);

  const inquiryFingerprint = JSON.stringify({
    cartIds: cart.map((c) => `${c.id}:${c.price}:${c.travelDate}:${c.travelCount}`),
    paymentMethod,
    contact: contactDetails
      ? {
          firstName: contactDetails.firstName,
          lastName: contactDetails.lastName,
          email: contactDetails.email,
          phone: contactDetails.phone,
          nationality: contactDetails.nationality,
          numberOfTravelers: contactDetails.numberOfTravelers,
          specialRequests: contactDetails.specialRequests,
        }
      : null,
  });
  useEffect(() => {
    createdInquiry.current = null;
    idempotencyKeyRef.current = null;
  }, [inquiryFingerprint]);

  // Removing the last item leaves nothing to book, so go back to the cart.
  useEffect(() => {
    if (isHydrated && cart.length === 0 && !createdInquiry.current) router.replace("/cart");
  }, [isHydrated, cart.length, router]);

  useEffect(() => {
    if (pendingSubmit && isSignedIn) {
      setPendingSubmit(false);
      handleSubmit();
    }
  }, [pendingSubmit, isSignedIn]);

  const handleSubmit = async () => {
    if (!contactDetails) return;

    if (!isSignedIn) {
      setPendingSubmit(true);
      openAuthModal({ mode: "sign-in" });
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      // Standard Cart Booking (Packages, Safari, Experiences)
      if (cart.length === 0) {
        setSubmitError("Your cart is empty.");
        setIsSubmitting(false);
        return;
      }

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
          selectedRooms: (item as any).selectedRooms,
          roomAllocation: (item as any).roomAllocation,
          hotelTierId: (item as any).hotelTierId,
          hotelTierName: (item as any).hotelTierName,
          variantId: item.variantId,
          variantName: item.variantName,
          bookingUnit: item.bookingUnit,
          selectedTimeSlot: (item as any).selectedTimeSlot,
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
              const avail = await getListingAvailability(item.listingId, startDateStr, endDateStr);
              if (avail?.nights?.some((n) => n.available_units <= 0 || n.status === "blocked")) {
                throw new Error(`"${item.title}" is no longer available for ${startDateStr}. Please choose alternative dates.`);
              }
            }
          } catch (availErr: any) {
            if (availErr?.message?.includes("no longer available")) {
              throw availErr;
            }
          }
        }
      }

      const inquiryResponse = createdInquiry.current
        ? { id: createdInquiry.current.id, reference: createdInquiry.current.reference, createdAt: createdInquiry.current.createdAt }
        : await createBookingInquiry({
          firstName: contactDetails.firstName,
          lastName: contactDetails.lastName,
          email: contactDetails.email,
          phone: contactDetails.phone,
          nationality: contactDetails.nationality || "",
          emergencyContact: contactDetails.emergencyContact || undefined,
          numberOfTravelers: contactDetails.numberOfTravelers,
          specialRequests: contactDetails.specialRequests || undefined,
          paymentMethod,
          cartItems,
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

      setBookingConfirmation({
        reference: inquiryResponse.reference || `TRT-${Math.floor(100000 + Math.random() * 900000)}`,
        createdAt: inquiryResponse.createdAt || new Date().toISOString(),
        items: cartItems.map((item) => ({
          bookingId: inquiryResponse.id || `bkg_${Date.now()}`,
          listingId: item.listingId,
          title: item.title,
          status: "pending_payment" as any,
          /* `price` is already `unit price x rooms`, and `travelCount` IS
             that room count — multiplying by it here charged every room
             twice (two rooms at LKR 120.31 showed 240.62 in the cart and
             481.24 here). The line total is `price x nights`, the same
             number the cart row shows. */
          totalPriceMinor: Math.round(cartItemDisplayTotal(item) * 100),
          currency: item.baseCurrency,
          travelDate: item.travelDate,
        })),
      });

      if (payingOnline) {
        try {
          if (!idempotencyKeyRef.current) {
            idempotencyKeyRef.current = `inq-${inquiryResponse.id}-${crypto.randomUUID()}`;
          }
          const checkout = await createPaymentCheckout(
            {
              target_type: "booking_inquiry",
              target_id: inquiryResponse.id,
              booking_reference: inquiryResponse.reference,
              customer_email: contactDetails.email,
              expected_amount: hasMixedCurrencies ? undefined : total,
            },
            idempotencyKeyRef.current
          );
          savePendingPayment({
            paymentId: checkout.payment_id,
            reference: inquiryResponse.reference,
            email: contactDetails.email,
            amount: Number(checkout.amount),
            currency: checkout.currency,
          });
          // Keep cart & contact details intact until /payment/return confirms the hold/charge.
          await startOnsitePayment(checkout.url, checkout.method, checkout.fields, {
            onDismissed: () => {
              setIsSubmitting(false);
              setSubmitError("Payment window was closed. Your booking details are still saved — you can retry anytime.");
            },
            onError: (msg) => {
              setIsSubmitting(false);
              setSubmitError(msg);
            },
          });
          return;
        } catch (paymentError) {
          // The request is saved already; keep the cart so the customer can retry the payment.
          console.error("Could not start online payment", paymentError);
          const reason =
            paymentError instanceof Error && paymentError.message ? ` ${paymentError.message}` : "";
          setSubmitError(
            `Your booking request ${inquiryResponse.reference} is saved, but we couldn't start the payment.${reason} ` +
            `Press the button to try again, or choose another payment method and we will contact you.`
          );
          return;
        }
      }

      clearCart();
      sessionStorage.removeItem("bookingContactDetails");
      router.push(`/confirmation?ref=${encodeURIComponent(inquiryResponse.reference)}`);
    } catch (err) {
      // Never show a confirmation for a booking the server did not accept.
      console.error(err);
      setSubmitError(
        err instanceof Error && err.message
          ? `We couldn't submit your booking: ${err.message}`
          : "We couldn't submit your booking. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isLoaded || !contactDetails) return null;

  const renderBookingSummary = () => {
    // Base Cart Summary Logic (for generic or mixed cart)
    const renderCartItemDetails = (item: any, type: string) => {
      switch (type) {
        case "package":
        case "tour":
          return (
            <div className="text-xs text-slate-500 mt-1">
              Package • {travelers || 1} Travelers
            </div>
          );
        case "stay":
          return (
            <div className="text-xs text-slate-500 mt-1">
              Stay • {travelers || 1} Guests • Check-in: {item.travelDate ? formatCartDate(item.travelDate, "MMM d") : "TBD"}
            </div>
          );
        case "safari":
        case "experience":
          return (
            <div className="text-xs text-slate-500 mt-1">
              {type === "safari" ? "Safari" : "Experience"} • {travelers || 1} Guests • Date: {item.travelDate ? formatCartDate(item.travelDate, "MMM d, h:mm a") : "TBD"}
            </div>
          );
        default:
          return null;
      }
    };

    return (
      <div className="bg-muted/50 rounded-2xl p-6 border border-border">
        <h3 className="font-black text-lg text-slate-900 mb-4 tracking-tight">Booking Summary</h3>
        <div className="space-y-4 text-sm font-medium text-slate-600">
          {cart.map((item) => {
            const quantity = cartItemQuantity(item);
            return (
              <div key={item.id} className="flex justify-between gap-3 border-b border-border/50 pb-3 last:border-0 last:pb-0">
                <div className="pr-2 min-w-0">
                  <div className="line-clamp-2 font-bold text-slate-800">{item.title}</div>
                  {renderCartItemDetails(item, typeParam || item.type || "unknown")}
                  {quantity > 1 && (
                    <div className="text-xs text-slate-500 mt-1">
                      {formatCurrency(item.price, item.baseCurrency)} x {quantity} travelers
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="text-slate-900 font-bold">{formatCurrency(cartItemDisplayTotal(item), item.baseCurrency)}</span>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.id)}
                    disabled={isSubmitting || Boolean(createdInquiry.current)}
                    aria-label={`Remove ${item.title} from your booking`}
                    title={createdInquiry.current ? "Your request has been sent, so items can no longer be removed" : "Remove this item"}
                    className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-slate-400"
                  >
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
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
            <span className="font-black text-xl text-[#051f36]">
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
        <Stepper current={2} />
      </div>

      <div className="grid lg:grid-cols-3 gap-10 items-start">
        <div className="lg:col-span-2 space-y-8">
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Review & Payment</h1>
            <p className="text-slate-500 font-medium mt-2">
              {payingOnline ? "Verify your details, then continue to our secure payment page." : "Verify your details and complete the booking request."}
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 md:p-8 space-y-8">
            {isAuthLoaded && !isSignedIn && (
              <div className="bg-gradient-to-r from-blue-50/80 to-indigo-50/80 border border-blue-200/70 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-800">Have a Travel Ready Tours account?</p>
                    <p className="text-slate-600">Sign in to attach this booking to your account and track its status.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openAuthModal({ mode: 'sign-in' })}
                  className="px-4 py-2 bg-white hover:bg-slate-50 text-[#051f36] border border-slate-300 font-bold rounded-xl shadow-xs transition-colors shrink-0 text-center cursor-pointer"
                >
                  Sign in
                </button>
              </div>
            )}

            {/* Contact Summary */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-black text-slate-900 tracking-tight">Customer Details</h3>
                <button
                  onClick={() => router.back()}
                  className="text-[10px] font-black uppercase tracking-widest text-[#051f36] hover:underline"
                >
                  Edit
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-4 text-sm font-medium text-slate-600 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <div>
                  <span className="block text-[10px] uppercase font-black text-slate-400 tracking-wider mb-1">Name</span>
                  <span className="text-slate-900">{contactDetails.firstName} {contactDetails.lastName}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-black text-slate-400 tracking-wider mb-1">Email</span>
                  <span className="text-slate-900">{contactDetails.email}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-black text-slate-400 tracking-wider mb-1">Phone</span>
                  <span className="text-slate-900">{contactDetails.phone}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-black text-slate-400 tracking-wider mb-1">Travelers</span>
                  <span className="text-slate-900">{contactDetails.numberOfTravelers}</span>
                </div>
              </div>
            </div>

            {/* Payment Section */}
            <div>
              <h3 className="text-lg font-black text-slate-900 tracking-tight mb-4">Payment Method</h3>

              <div className="space-y-3.5 mb-4">
                {onlineAtCheckout && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("online")}
                    className={`w-full flex items-start gap-4 p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      paymentMethod === "online"
                        ? "border-[#051f36] bg-[#051f36]/[0.03] shadow-xs"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        paymentMethod === "online"
                          ? "bg-[#051f36] text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      <CreditCard className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">Card Payment</span>
                          <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700">
                            Recommended
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="hidden sm:flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                            <span className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50">VISA</span>
                            <span className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50">Mastercard</span>
                            <span className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50">AMEX</span>
                          </span>
                          <span
                            className={`w-4 h-4 rounded-full border-2 shrink-0 ${
                              paymentMethod === "online" ? "border-[#051f36] bg-[#051f36]" : "border-slate-300"
                            }`}
                          />
                        </div>
                      </div>
                      <p className="text-xs text-slate-500 font-medium leading-relaxed">
                        Pay securely by card. Your card is only held until your booking is confirmed — no charge if declined, and free 100% refund if cancelled 24+ hours before start.
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-2">
                        <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>256-bit encrypted checkout</span>
                      </div>
                    </div>
                  </button>
                )}

                {allowPayAtProperty && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod("pay_at_property")}
                  className={`w-full flex items-start gap-4 p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                    paymentMethod === "pay_at_property"
                      ? "border-[#051f36] bg-[#051f36]/[0.03] shadow-xs"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      paymentMethod === "pay_at_property"
                        ? "bg-[#051f36] text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-slate-900 text-sm">Pay at Property</span>
                      <span
                        className={`w-4 h-4 rounded-full border-2 shrink-0 ${
                          paymentMethod === "pay_at_property" ? "border-[#051f36] bg-[#051f36]" : "border-slate-300"
                        }`}
                      />
                    </div>
                    <p className="text-xs text-slate-500 font-medium leading-relaxed">
                      Pay directly at the property upon check-in or arrival. Availability will be verified and confirmed by the host.
                    </p>
                  </div>
                </button>
                )}
              </div>
            </div>

            <FormAlert message={submitError} />

            <div className="flex flex-col sm:flex-row gap-4 pt-4 border-t border-slate-100">
              <button
                onClick={() => router.back()}
                className="h-14 px-8 rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center justify-center gap-2 font-black text-xs uppercase tracking-widest text-slate-600 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="flex-1 h-14 bg-[#051f36] hover:bg-[#0a2e4c] disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed rounded-xl flex items-center justify-center gap-2 font-black text-xs uppercase tracking-widest text-white shadow-xl shadow-[#051f36]/20 transition-all group"
              >
                {isSubmitting ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> {payingOnline ? "Redirecting to secure payment..." : "Processing..."}</>
                ) : (
                  <><CheckCircle className="w-4 h-4 group-hover:scale-110 transition-transform" /> {payingOnline ? "Continue to Card Payment" : "Confirm Booking Request"}</>
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="sticky top-[calc(var(--header-offset)_+_1.5rem)]">
            {renderBookingSummary()}
          </div>
        </div>
      </div>
    </div>
  );
}
