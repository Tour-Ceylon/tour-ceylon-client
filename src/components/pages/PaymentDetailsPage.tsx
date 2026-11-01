"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { FormAlert } from "@/components/states";
import { Stepper } from "@/components/Stepper";
import { ArrowLeft, ShieldCheck, Loader2, CheckCircle, CreditCard, Clock } from "lucide-react";
import { createBookingInquiry, getListingAvailability } from "@/lib/api/services";
import { formatCurrency } from "@/lib/mappers/listings";
import { TAX_LABEL, cartDisplayTotals, cartItemDisplayTotal } from "@/lib/pricing/bookingTotals";
import { format } from "date-fns";

export function PaymentDetailsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const typeParam = searchParams.get("type");

  const { cart, dates, travelers, clearCart, setBookingConfirmation } = useTrip();

  const [contactDetails, setContactDetails] = useState<any>(null);
  const [paymentMethod, setPaymentMethod] = useState<"pay_at_property" | "bank_transfer">("pay_at_property");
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

  /* TWO SETS OF NUMBERS, DELIBERATELY.

     `subtotal` / `taxes` / `total` are what this screen DISPLAYS: every line
     at `price x nights`, plus the 12%. They match the stay page and the cart
     exactly, because all three call `cartDisplayTotals`.

     `payloadSubtotal` / `payloadTotal` are what still goes to
     createBookingInquiry: the old per-night sum, untouched. For a multi-night
     stay the submitted figure is therefore LOWER than the figure shown. That
     is a backend question, not something to quietly re-point — see the audit
     notes handed over with this change. */
  const { hasMixedCurrencies, summaryCurrency, subtotal, taxes, total } =
    cartDisplayTotals(cart);
  const payloadSubtotal = cart.reduce((sum, item) => sum + item.price, 0);
  const payloadTotal = payloadSubtotal + Math.round(payloadSubtotal * 0.12);

  const handleSubmit = async () => {
    if (!contactDetails) return;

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
        const endDate = (item as any).checkOutDate || (item as any).travelDateEnd || (rawDate.includes(" to ") ? rawDate.split(" to ")[1].trim() : undefined);
        return {
          listingId: item.listingId || item.id,
          title: item.title,
          travelDate: rawDate,
          travelDateEnd: endDate,
          travelDateRaw: rawDate,
          travelCount: item.travelCount || travelers || 1,
          price: item.price,
          baseCurrency: item.baseCurrency,
          selectedRooms: (item as any).selectedRooms,
        };
      });

      // Pre-submit availability verification
      for (const item of cartItems) {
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

      const inquiryResponse = await createBookingInquiry({
        firstName: contactDetails.firstName,
        lastName: contactDetails.lastName,
        email: contactDetails.email,
        phone: contactDetails.phone,
        nationality: contactDetails.nationality || "",
        emergencyContact: contactDetails.emergencyContact || undefined,
        numberOfTravelers: contactDetails.numberOfTravelers,
        specialRequests: contactDetails.specialRequests || undefined,
        cartItems,
        subtotal: payloadSubtotal,
        total: payloadTotal,
        currency: summaryCurrency || "USD",
      });

      if (!inquiryResponse.reference || !inquiryResponse.id) {
        throw new Error("Booking inquiry submission failed: missing confirmation reference from server.");
      }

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

      clearCart();
      sessionStorage.removeItem("bookingContactDetails");
      router.push("/confirmation");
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
              Stay • {travelers || 1} Guests • Check-in: {item.travelDate ? format(new Date(item.travelDate), "MMM d") : "TBD"}
            </div>
          );
        case "safari":
        case "experience":
          return (
            <div className="text-xs text-slate-500 mt-1">
              {type === "safari" ? "Safari" : "Experience"} • {travelers || 1} Guests • Date: {item.travelDate ? format(new Date(item.travelDate), "MMM d, h:mm a") : "TBD"}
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
          {cart.map((item) => (
             <div key={item.id} className="flex justify-between border-b border-border/50 pb-3 last:border-0 last:pb-0">
                <div className="pr-4">
                  <div className="line-clamp-2 font-bold text-slate-800">{item.title}</div>
                  {renderCartItemDetails(item, typeParam || item.type || "unknown")}
                </div>
                <span className="text-slate-900 font-bold shrink-0">{formatCurrency(item.price, item.baseCurrency)}</span>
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
            <p className="text-slate-500 font-medium mt-2">Verify your details and complete the booking request.</p>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 md:p-8 space-y-8">
            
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
              <h3 className="text-lg font-black text-slate-900 tracking-tight mb-4">Payment Method Selection</h3>
              
              <div className="grid sm:grid-cols-2 gap-4 mb-4">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("pay_at_property")}
                  className={`p-4 rounded-2xl border-2 text-left transition-all ${
                    paymentMethod === "pay_at_property"
                      ? "border-[#051f36] bg-[#051f36]/[0.02]"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-slate-900 text-sm">Pay at Property</span>
                    <span className={`w-4 h-4 rounded-full border-2 ${
                      paymentMethod === "pay_at_property" ? "border-[#051f36] bg-[#051f36]" : "border-slate-300"
                    }`} />
                  </div>
                  <p className="text-xs text-slate-500 font-medium">Pay cash or card upon check-in at property. Instant reservation confirmation.</p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod("bank_transfer")}
                  className={`p-4 rounded-2xl border-2 text-left transition-all ${
                    paymentMethod === "bank_transfer"
                      ? "border-[#051f36] bg-[#051f36]/[0.02]"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-slate-900 text-sm">Bank Transfer</span>
                    <span className={`w-4 h-4 rounded-full border-2 ${
                      paymentMethod === "bank_transfer" ? "border-[#051f36] bg-[#051f36]" : "border-slate-300"
                    }`} />
                  </div>
                  <p className="text-xs text-slate-500 font-medium">Transfer funds to bank account within 24 hours. Submit receipt to verify.</p>
                </button>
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
                    <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</>
                  ) : (
                    <><CheckCircle className="w-4 h-4 group-hover:scale-110 transition-transform" /> Confirm Booking Request</>
                  )}
                </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="sticky top-32">
             {renderBookingSummary()}
          </div>
        </div>
      </div>
    </div>
  );
}
