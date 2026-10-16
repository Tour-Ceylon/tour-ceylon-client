"use client";

import * as React from "react";
import { format } from "date-fns";
import { useSearchParams } from "next/navigation";
import {
  MapPin,
  Calendar as CalendarIcon,
  Users,
  Search,
  Clock,
  ArrowRight,
  ShieldCheck,
  Check,
  Info,
  Briefcase,
  Car,
  Plus,
  Minus,
  Loader2,
  CalendarCheck
} from "lucide-react";
import { TransportSummaryCard, formatUsd, formatUsdExact } from "@/components/transport/TransportSummaryCard";
import { PageHero } from "@/components/PageHero";
import { cn } from "@/components/ui/utils";
import { getTransportQuote, searchTransportLocations } from "@/lib/api/services";
import type { TransportLocationSuggestion, TransportVehicleEstimate } from "@/lib/api/types";

// Define backend data structures / mock databases
interface VehicleCategory {
  category_id?: string;
  name: string;
  slug: string;
  description: string;
  passenger_capacity: number;
  luggage_capacity: number;
  base_fare: number;
  price_per_km: number;
  minimum_fare: number;
  airport_surcharge: number;
  night_surcharge: number;
  currency: string;
  image_url: string;
  features: string[];
  is_active: boolean;
  sort_order: number;
  route_price?: number;
  surcharges?: number;
  total_price?: number;
}



// Popular locations list for auto-complete dropdowns
const POPULAR_LOCATIONS = [
  "Colombo Bandaranaike Airport (CMB)",
  "Colombo Fort / City Centre",
  "Kandy City",
  "Galle Fort / Beach",
  "Ella Town",
  "Negombo Beach / City",
  "Bentota Beach Resort",
  "Hikkaduwa Beach",
  "Mirissa Beach",
  "Weligama Bay",
  "Sigiriya Rock / Dambulla",
  "Nuwara Eliya Town",
  "Yala National Park"
];



const VEHICLE_CATEGORIES: VehicleCategory[] = [
  {
    name: "Standard Sedan",
    slug: "standard-sedan",
    description: "Modern air-conditioned cars ideal for couples, small families, or business travelers with standard luggage.",
    passenger_capacity: 3,
    luggage_capacity: 2,
    base_fare: 15,
    price_per_km: 0.6,
    minimum_fare: 22,
    airport_surcharge: 5,
    night_surcharge: 8,
    currency: "USD",
    image_url: "https://images.unsplash.com/photo-1617788138017-80ad40651399?auto=format&fit=crop&w=600&q=80",
    features: ["Fully Air Conditioned", "Meet & Greet Included", "Complimentary Flight Tracking", "All Highway Tolls Included", "Free Bottled Water"],
    is_active: true,
    sort_order: 1
  },
  {
    name: "Premium SUV",
    slug: "premium-suv",
    description: "Spacious crossover SUVs offering higher ground clearance, extra legroom, and increased cargo flexibility for scenic routes.",
    passenger_capacity: 4,
    luggage_capacity: 4,
    base_fare: 25,
    price_per_km: 0.8,
    minimum_fare: 35,
    airport_surcharge: 5,
    night_surcharge: 10,
    currency: "USD",
    image_url: "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=600&q=80",
    features: ["Spacious Cabin & Boot", "Elevated Comfort Ride", "Highway Tolls Included", "Meet & Greet Included", "Complimentary Flight Tracking", "Child Safety Seats Available"],
    is_active: true,
    sort_order: 2
  },
  {
    name: "Standard Passenger Van",
    slug: "standard-van",
    description: "Reliable, high-roof passenger vans with versatile seating arrangements. Perfect for groups, big families, or surfboards.",
    passenger_capacity: 7,
    luggage_capacity: 6,
    base_fare: 35,
    price_per_km: 1.0,
    minimum_fare: 50,
    airport_surcharge: 5,
    night_surcharge: 12,
    currency: "USD",
    image_url: "https://images.unsplash.com/photo-1549417229-aa67d3263c09?auto=format&fit=crop&w=600&q=80",
    features: ["Dual Air Conditioning", "High-Roof Space", "Large Rear Luggage Deck", "Highway Tolls Included", "Meet & Greet Included", "Flight Tracking Enabled"],
    is_active: true,
    sort_order: 3
  },
  {
    name: "Luxury VIP Alphard",
    slug: "luxury-vip-van",
    description: "The gold standard of luxury travel in Sri Lanka. Premium reclining captain seats, luxury leather, and exceptional soundproofing.",
    passenger_capacity: 5,
    luggage_capacity: 5,
    base_fare: 65,
    price_per_km: 1.5,
    minimum_fare: 85,
    airport_surcharge: 5,
    night_surcharge: 15,
    currency: "USD",
    image_url: "https://images.unsplash.com/photo-1616422285623-13ff0162193c?auto=format&fit=crop&w=600&q=80",
    features: ["Premium Leather Captain Chairs", "Electric Reclining & Footrests", "VIP Meet & Greet Service", "All Highway Tolls Included", "Highway Refreshments & Cold Towels", "Enhanced Sound Isolation"],
    is_active: true,
    sort_order: 4
  }
];

function slugifyVehicleName(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function vehicleFromEstimate(estimate: TransportVehicleEstimate, index: number): VehicleCategory {
  return {
    category_id: estimate.category_id,
    name: estimate.category_name,
    // The booking id is `transfer-<slug>` and the server resolves the vehicle by the
    // category's real slug, so a name-derived slug would silently drop the booking.
    slug: estimate.category_slug || slugifyVehicleName(estimate.category_name || estimate.category_id),
    description: "A private vehicle and driver for your whole party, priced for your exact route.",
    passenger_capacity: estimate.passenger_capacity,
    luggage_capacity: estimate.luggage_capacity,
    base_fare: Number(estimate.base_fare),
    price_per_km: Number(estimate.price_per_km),
    minimum_fare: Number(estimate.route_price),
    airport_surcharge: 0,
    night_surcharge: 0,
    currency: estimate.currency,
    image_url: estimate.image_url || VEHICLE_CATEGORIES[index % VEHICLE_CATEGORIES.length].image_url,
    features: estimate.features.length > 0 ? estimate.features : ["Route-priced fare", "Private transfer", "Driver assigned after confirmation"],
    is_active: true,
    sort_order: index + 1,
    route_price: Number(estimate.route_price),
    surcharges: Number(estimate.surcharges),
    total_price: Number(estimate.total_price),
  };
}

function savedLocationSuggestion(label: string): TransportLocationSuggestion {
  return {
    label,
    lat: 0,
    lng: 0,
    place_id: null,
    city: null,
    district: null,
    country: "Sri Lanka",
  };
}

export function TransportPage() {
  const searchParams = useSearchParams();
  
  // Booking Form State
  const [pickup, setPickup] = React.useState(searchParams.get("pickup") || "");
  const [destination, setDestination] = React.useState(searchParams.get("destination") || "");
  const [date, setDate] = React.useState(searchParams.get("date") || "");
  const [time, setTime] = React.useState(searchParams.get("time") || "12:00");
  const [passengers, setPassengers] = React.useState(Number(searchParams.get("passengers")) || 2);
  const [luggage, setLuggage] = React.useState(Number(searchParams.get("luggage")) || 2);
  const [isReturn, setIsReturn] = React.useState(false);
  const [returnDate, setReturnDate] = React.useState("");
  const [returnTime, setReturnTime] = React.useState("12:00");

  React.useEffect(() => {
    if (searchParams.get("pickup") && searchParams.get("destination")) {
      setHasSearched(false);
      setSelectedVehicle(null);
      setQuotedVehicles([]);
      setCalculatedDistance(null);
      setCalculatedDuration(null);
    }
  }, [searchParams]);
  
  // Search Search State
  const [showPickupDropdown, setShowPickupDropdown] = React.useState(false);
  const [showDestDropdown, setShowDestDropdown] = React.useState(false);
  const [hasSearched, setHasSearched] = React.useState(false);
  const [isQuoteLoading, setIsQuoteLoading] = React.useState(false);
  const [quoteError, setQuoteError] = React.useState<string | null>(null);
  const [quotedRoute, setQuotedRoute] = React.useState<{ pickup: string; destination: string } | null>(null);
  const [continueError, setContinueError] = React.useState<string | null>(null);
  const [quotedVehicles, setQuotedVehicles] = React.useState<VehicleCategory[]>([]);
  const [pickupSuggestions, setPickupSuggestions] = React.useState<TransportLocationSuggestion[]>([]);
  const [destinationSuggestions, setDestinationSuggestions] = React.useState<TransportLocationSuggestion[]>([]);
  const [pickupSelection, setPickupSelection] = React.useState<TransportLocationSuggestion | null>(null);
  const [destinationSelection, setDestinationSelection] = React.useState<TransportLocationSuggestion | null>(null);
  const [isPickupSearching, setIsPickupSearching] = React.useState(false);
  const [isDestinationSearching, setIsDestinationSearching] = React.useState(false);
  const [calculatedDistance, setCalculatedDistance] = React.useState<number | null>(null);
  const [calculatedDuration, setCalculatedDuration] = React.useState<number | null>(null);

  // Vehicle Selection State
  const [selectedVehicle, setSelectedVehicle] = React.useState<VehicleCategory | null>(null);


  // Popular list filtering
  const filteredPickups = React.useMemo(() => {
    return POPULAR_LOCATIONS.filter(loc => 
      loc.toLowerCase().includes(pickup.toLowerCase()) && loc !== destination
    );
  }, [pickup, destination]);

  const filteredDestinations = React.useMemo(() => {
    return POPULAR_LOCATIONS.filter(loc => 
      loc.toLowerCase().includes(destination.toLowerCase()) && loc !== pickup
    );
  }, [destination, pickup]);

  React.useEffect(() => {
    const query = pickup.trim();
    if (pickupSelection?.label === pickup || query.length < 2) {
      setPickupSuggestions([]);
      setIsPickupSearching(false);
      return;
    }

    let cancelled = false;
    setIsPickupSearching(true);
    const timeoutId = window.setTimeout(async () => {
      try {
        const results = await searchTransportLocations(query);
        if (!cancelled) setPickupSuggestions(results);
      } catch {
        if (!cancelled) setPickupSuggestions([]);
      } finally {
        if (!cancelled) setIsPickupSearching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [pickup, pickupSelection]);

  React.useEffect(() => {
    const query = destination.trim();
    if (destinationSelection?.label === destination || query.length < 2) {
      setDestinationSuggestions([]);
      setIsDestinationSearching(false);
      return;
    }

    let cancelled = false;
    setIsDestinationSearching(true);
    const timeoutId = window.setTimeout(async () => {
      try {
        const results = await searchTransportLocations(query);
        if (!cancelled) setDestinationSuggestions(results);
      } catch {
        if (!cancelled) setDestinationSuggestions([]);
      } finally {
        if (!cancelled) setIsDestinationSearching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [destination, destinationSelection]);

  const pickupOptions = pickupSuggestions.length > 0
    ? pickupSuggestions
    : filteredPickups.map(savedLocationSuggestion);
  const destinationOptions = destinationSuggestions.length > 0
    ? destinationSuggestions
    : filteredDestinations.map(savedLocationSuggestion);

  const selectedPickupCoordinates = pickupSelection?.label === pickup && pickupSelection.lat !== 0 && pickupSelection.lng !== 0
    ? pickupSelection
    : null;
  const selectedDestinationCoordinates = destinationSelection?.label === destination && destinationSelection.lat !== 0 && destinationSelection.lng !== 0
    ? destinationSelection
    : null;



  // The quote is priced for one route; once the route text changes it no longer applies.
  React.useEffect(() => {
    if (!quotedRoute) return;
    if (pickup === quotedRoute.pickup && destination === quotedRoute.destination) return;
    setQuotedRoute(null);
    setHasSearched(false);
    setSelectedVehicle(null);
    setQuotedVehicles([]);
    setCalculatedDistance(null);
    setCalculatedDuration(null);
  }, [pickup, destination, quotedRoute]);

  // Find Route/Calculate Distance
  const handleFindVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickup || !destination) return;

    // Set default date if empty
    let travelDate = date;
    if (!date) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      travelDate = toLocalISODate(tomorrow);
      setDate(travelDate);
    }

    setIsQuoteLoading(true);
    setQuoteError(null);

    try {
      const quote = await getTransportQuote({
        pickup_location: pickup,
        destination_location: destination,
        travel_date: travelDate,
        pickup_time: time,
        pickup_lat: selectedPickupCoordinates?.lat,
        pickup_lng: selectedPickupCoordinates?.lng,
        destination_lat: selectedDestinationCoordinates?.lat,
        destination_lng: selectedDestinationCoordinates?.lng,
      });

      setCalculatedDistance(quote.distance_km);
      setCalculatedDuration(quote.duration_minutes);
      const nextVehicles = quote.estimates.map(vehicleFromEstimate);
      if (nextVehicles.length === 0) {
        throw new Error("No vehicles are available for this route right now. Please try again later.");
      }
      setQuotedVehicles(nextVehicles);
      setQuotedRoute({ pickup, destination });
      setHasSearched(true);
      setSelectedVehicle(nextVehicles[0]);

      scrollToSection("vehicles-section");
    } catch (error) {
      setHasSearched(false);
      setSelectedVehicle(null);
      setQuotedVehicles([]);
      setCalculatedDistance(null);
      setCalculatedDuration(null);
      setQuoteError(error instanceof Error ? error.message : "Could not calculate this route.");
    } finally {
      setIsQuoteLoading(false);
    }
  };

  // Cost calculator
  const calculateVehiclePrice = (vehicle: VehicleCategory) => {
    const dist = calculatedDistance ?? 30; // default to 30km if not searched
    
    // Base pricing formula: base_fare + (distance * price_per_km)
    let calculated = vehicle.base_fare + (dist * vehicle.price_per_km);
    
    // Enforce minimum fare
    if (calculated < vehicle.minimum_fare) {
      calculated = vehicle.minimum_fare;
    }

    // Surcharges
    let surcharges = 0;
    
    // Airport Surcharge
    const hasAirport = pickup.toLowerCase().includes("airport") || destination.toLowerCase().includes("airport");
    if (hasAirport) {
      surcharges += vehicle.airport_surcharge;
    }

    // Night Surcharge (pickups between 22:00 and 06:00)
    const hour = parseInt(time.split(":")[0]);
    const isNight = hour >= 22 || hour < 6;
    if (isNight) {
      surcharges += vehicle.night_surcharge;
    }

    // The return-trip multiplier is applied once, in getDisplayedVehiclePrice.
    return calculated + surcharges;
  };

  const getDisplayedVehiclePrice = (vehicle: VehicleCategory) => {
    const oneWayTotal = vehicle.total_price ?? calculateVehiclePrice(vehicle);
    return isReturn ? oneWayTotal * 2 * 0.95 : oneWayTotal;
  };

  // Estimate breakdown
  const getPriceBreakdown = (vehicle: VehicleCategory) => {
    const dist = calculatedDistance ?? 30;
    if (vehicle.route_price !== undefined || vehicle.total_price !== undefined) {
      const routePrice = vehicle.route_price ?? vehicle.total_price ?? 0;
      const surcharges = vehicle.surcharges ?? 0;
      return {
        distanceCost: Math.max(0, routePrice - vehicle.base_fare).toFixed(2),
        baseFare: vehicle.base_fare,
        minApplied: false,
        airportCharge: 0,
        nightCharge: surcharges,
        discount: isReturn ? ((routePrice + surcharges) * 2 * 0.05).toFixed(2) : "0.00"
      };
    }
    let base = vehicle.base_fare + (dist * vehicle.price_per_km);
    let wasMinApplied = false;
    if (base < vehicle.minimum_fare) {
      base = vehicle.minimum_fare;
      wasMinApplied = true;
    }

    let airportCharge = 0;
    const hasAirport = pickup.toLowerCase().includes("airport") || destination.toLowerCase().includes("airport");
    if (hasAirport) {
      airportCharge = vehicle.airport_surcharge;
    }

    let nightCharge = 0;
    const hour = parseInt(time.split(":")[0]);
    const isNight = hour >= 22 || hour < 6;
    if (isNight) {
      nightCharge = vehicle.night_surcharge;
    }

    return {
      distanceCost: (dist * vehicle.price_per_km).toFixed(2),
      baseFare: vehicle.base_fare,
      minApplied: wasMinApplied,
      airportCharge,
      nightCharge,
      discount: isReturn ? ((base + airportCharge + nightCharge) * 2 * 0.05).toFixed(2) : "0.00"
    };
  };

  const scrollToSection = (id: string) => {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "start",
      });
    }, 100);
  };

  const handleSelectVehicle = (vehicle: VehicleCategory) => {
    setSelectedVehicle(vehicle);
    setContinueError(null);
    // On wide screens the summary is already beside the list.
    if (window.matchMedia("(max-width: 1023px)").matches) scrollToSection("transfer-summary");
  };

  const vehiclesToShow = quotedVehicles.length > 0 ? quotedVehicles : VEHICLE_CATEGORIES;
  const totalCalculatedPrice = selectedVehicle ? getDisplayedVehiclePrice(selectedVehicle) : 0;
  const today = toLocalISODate(new Date());

  const handleContinue = () => {
    if (!selectedVehicle) return;
    if (passengers > selectedVehicle.passenger_capacity || luggage > selectedVehicle.luggage_capacity) {
      setContinueError(`${selectedVehicle.name} fits ${selectedVehicle.passenger_capacity} passengers and ${selectedVehicle.luggage_capacity} bags. Choose a larger vehicle or reduce your party.`);
      return;
    }
    if (isReturn && (!returnDate || returnDate < date)) {
      setContinueError("Choose a return date on or after your outbound date.");
      return;
    }
    setContinueError(null);
    const draft = {
      bookingType: "transport",
      vehicle: selectedVehicle,
      pickup,
      destination,
      pickupLat: selectedPickupCoordinates?.lat ?? null,
      pickupLng: selectedPickupCoordinates?.lng ?? null,
      destinationLat: selectedDestinationCoordinates?.lat ?? null,
      destinationLng: selectedDestinationCoordinates?.lng ?? null,
      date,
      time,
      passengers,
      luggage,
      isReturn,
      returnDate,
      returnTime,
      distance: calculatedDistance,
      duration: calculatedDuration,
      totalPrice: totalCalculatedPrice,
      currency: "USD",
    };
    sessionStorage.setItem("transportBookingDraft", JSON.stringify(draft));
    window.location.href = "/booking/transport";
  };

  return (
    <div className="min-h-screen bg-background text-foreground antialiased">
      <PageHero
        category="Transport"
        eyebrow="Premium Private Transfers"
        titleLead="Private transfers"
        titleEmphasis="across Sri Lanka"
        subtitle="Trusted local drivers, transparent pricing, nothing to pay today"
      />

      {/* The page's own lead-in. It stays below the hero rather than inside it
          because the hero's subtitle is a single clamped line, and this
          paragraph is the full description. Its bottom padding is what the
          search card's -mt-8 overlaps. */}
      <section className="mx-auto max-w-7xl px-4 pb-14 pt-10 text-center sm:px-6">
        <p className="mx-auto max-w-2xl text-base font-medium leading-relaxed text-muted-foreground md:text-lg">
          Airport pickups, city transfers, hotel-to-hotel journeys, and custom routes with trusted local drivers. Enjoy a transparent, premium experience with no payment required today.
        </p>
      </section>

      {/* Search */}
      <section className="relative z-10 mx-auto mb-16 -mt-8 max-w-7xl px-4 sm:px-6" aria-labelledby="transfer-search-title">
        <div className="rounded-3xl border border-border bg-card p-6 shadow-xl shadow-primary/5 md:p-8">
          <form onSubmit={handleFindVehicle} className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 id="transfer-search-title" className="text-xl font-black tracking-tight text-foreground">
                Where Are We Taking You?
              </h2>
              <div role="group" aria-label="Trip type" className="inline-flex rounded-xl bg-muted p-1">
                {([false, true] as const).map((returnTrip) => (
                  <button
                    key={String(returnTrip)}
                    type="button"
                    aria-pressed={isReturn === returnTrip}
                    onClick={() => setIsReturn(returnTrip)}
                    className={cn(
                      "inline-flex h-10 touch-manipulation items-center gap-2 rounded-lg px-4 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isReturn === returnTrip
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {returnTrip ? "Return Trip" : "One Way"}
                    {returnTrip && (
                      <span className="rounded-md bg-accent px-1.5 py-0.5 text-[11px] font-black text-accent-foreground">
                        5% off
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <LocationField
                id="transfer-pickup"
                label="Pickup location"
                placeholder="e.g. Bandaranaike Airport…"
                value={pickup}
                options={pickupOptions}
                isSearching={isPickupSearching}
                open={showPickupDropdown}
                onOpenChange={setShowPickupDropdown}
                onType={(value) => {
                  setPickup(value);
                  setPickupSelection(null);
                }}
                onPick={(loc) => {
                  setPickup(loc.label);
                  setPickupSelection(loc.lat !== 0 && loc.lng !== 0 ? loc : null);
                }}
              />

              <LocationField
                id="transfer-destination"
                label="Drop-off location"
                placeholder="e.g. Sigiriya Rock…"
                value={destination}
                options={destinationOptions}
                isSearching={isDestinationSearching}
                open={showDestDropdown}
                onOpenChange={setShowDestDropdown}
                onType={(value) => {
                  setDestination(value);
                  setDestinationSelection(null);
                }}
                onPick={(loc) => {
                  setDestination(loc.label);
                  setDestinationSelection(loc.lat !== 0 && loc.lng !== 0 ? loc : null);
                }}
              />

              <fieldset className="space-y-1.5">
                <legend className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <CalendarIcon className="h-4 w-4 text-primary" aria-hidden /> Pickup date and time
                </legend>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    name="pickup-date"
                    autoComplete="off"
                    required
                    aria-label="Pickup date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    min={today}
                    className={FIELD_CLASS}
                  />
                  <input
                    type="time"
                    name="pickup-time"
                    autoComplete="off"
                    required
                    aria-label="Pickup time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className={FIELD_CLASS}
                  />
                </div>
              </fieldset>

              <fieldset className="space-y-1.5">
                <legend className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <Users className="h-4 w-4 text-primary" aria-hidden /> Passengers and bags
                </legend>
                <div className="grid grid-cols-2 gap-2">
                  <Counter label="passengers" unit="pax" value={passengers} min={1} max={15} onChange={setPassengers} />
                  <Counter label="bags" unit="bags" value={luggage} min={0} max={10} onChange={setLuggage} />
                </div>
              </fieldset>
            </div>

            {isReturn && (
              <fieldset className="grid gap-4 rounded-2xl border border-border bg-muted/50 p-4 md:grid-cols-2 md:items-center">
                <div>
                  <legend className="flex items-center gap-2 text-sm font-bold text-foreground">
                    <CalendarCheck className="h-4 w-4 text-[color:var(--forest-green)]" aria-hidden /> Return Journey
                  </legend>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Tell us when the driver should collect you for the way back. The 5% return discount is already applied.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    name="return-date"
                    autoComplete="off"
                    required
                    aria-label="Return date"
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    min={date || today}
                    className={FIELD_CLASS}
                  />
                  <input
                    type="time"
                    name="return-time"
                    autoComplete="off"
                    required
                    aria-label="Return time"
                    value={returnTime}
                    onChange={(e) => setReturnTime(e.target.value)}
                    className={FIELD_CLASS}
                  />
                </div>
              </fieldset>
            )}

            <div className="flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                Need a multi-stop itinerary? Add the details in the notes on the next step.
              </p>
              <button
                type="submit"
                disabled={isQuoteLoading}
                className="inline-flex h-12 touch-manipulation items-center justify-center gap-2 rounded-xl bg-primary px-8 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isQuoteLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Search className="h-4 w-4" aria-hidden />}
                {isQuoteLoading ? "Calculating Fares…" : "Find Vehicles"}
              </button>
            </div>

            <div aria-live="polite">
              {quoteError && (
                <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm font-semibold text-destructive">
                  {quoteError}
                </p>
              )}
            </div>
          </form>
        </div>
      </section>

      {/* Vehicles + summary */}
      {(hasSearched || selectedVehicle) && (
        <section className="mx-auto max-w-7xl scroll-mt-[var(--navbar-pinned-anchor)] border-t border-border px-4 py-12 sm:px-6" id="vehicles-section" aria-labelledby="vehicles-title">
          <div className="grid items-start gap-8 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <div>
                <h2 id="vehicles-title" className="text-2xl font-black tracking-tight text-foreground md:text-3xl text-balance">
                  Choose Your Vehicle
                </h2>
                {calculatedDistance && (
                  <p className="mt-1 max-w-prose text-sm text-muted-foreground">
                    Fares for <strong className="font-semibold text-foreground">{calculatedDistance} km</strong> from{" "}
                    <strong className="font-semibold text-foreground">{pickup}</strong> to{" "}
                    <strong className="font-semibold text-foreground">{destination}</strong>. Each price covers the whole vehicle, not a seat.
                  </p>
                )}
              </div>

              <ul className="space-y-5">
                {vehiclesToShow.map((vehicle) => {
                  const isSelected = selectedVehicle?.slug === vehicle.slug;
                  const estimatedPrice = getDisplayedVehiclePrice(vehicle);
                  const breakdown = getPriceBreakdown(vehicle);
                  const fits = passengers <= vehicle.passenger_capacity && luggage <= vehicle.luggage_capacity;

                  return (
                    <li key={vehicle.slug}>
                      <article
                        className={cn(
                          "grid overflow-hidden rounded-3xl border bg-card transition-shadow md:grid-cols-[13rem_minmax(0,1fr)_13rem]",
                          isSelected ? "border-primary shadow-lg ring-2 ring-accent" : "border-border hover:shadow-md"
                        )}
                      >
                        <div className="relative h-48 bg-muted md:h-auto">
                          <img
                            src={vehicle.image_url}
                            alt={vehicle.name}
                            loading="lazy"
                            width={416}
                            height={320}
                            className="h-full w-full object-cover"
                          />
                          {isSelected && (
                            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 text-xs font-black text-accent-foreground shadow-sm">
                              <Check className="h-3.5 w-3.5 stroke-[3px]" aria-hidden /> Selected
                            </span>
                          )}
                        </div>

                        <div className="flex min-w-0 flex-col gap-3 p-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-lg font-black tracking-tight text-foreground">{vehicle.name}</h3>
                            <p className="flex items-center gap-3 text-sm font-semibold text-muted-foreground">
                              <span className="inline-flex items-center gap-1.5">
                                <Users className="h-4 w-4 text-primary" aria-hidden /> Up to {vehicle.passenger_capacity}
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <Briefcase className="h-4 w-4 text-primary" aria-hidden /> {vehicle.luggage_capacity} bags
                              </span>
                            </p>
                          </div>

                          {!fits && (
                            <p className="text-sm font-semibold text-destructive">
                              Too small for {passengers} passengers and {luggage} bags.
                            </p>
                          )}

                          <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{vehicle.description}</p>

                          <ul className="mt-auto grid gap-1.5 text-sm text-foreground/80 sm:grid-cols-2">
                            {vehicle.features.slice(0, 4).map((feature) => (
                              <li key={feature} className="flex items-start gap-2">
                                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--forest-green)]" aria-hidden />
                                {feature}
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="flex flex-col justify-between gap-4 border-t border-border bg-muted/40 p-5 md:border-l md:border-t-0">
                          <div>
                            <p className="text-xs text-muted-foreground">{isReturn ? "Round trip" : "One way"}</p>
                            <p className="text-3xl font-black tracking-tight text-primary tabular-nums">{formatUsd(estimatedPrice)}</p>
                            <p className="text-xs text-muted-foreground">USD for the whole vehicle</p>

                            <details className="mt-3 text-sm">
                              <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                                <Info className="h-4 w-4" aria-hidden /> Fare Breakdown
                              </summary>
                              <dl className="mt-2 space-y-1.5 text-muted-foreground">
                                <div className="flex justify-between gap-3">
                                  <dt>Base fare</dt>
                                  <dd className="font-semibold text-foreground tabular-nums">{formatUsdExact(vehicle.base_fare)}</dd>
                                </div>
                                <div className="flex justify-between gap-3">
                                  <dt>Distance ({calculatedDistance ?? "—"} km)</dt>
                                  <dd className="font-semibold text-foreground tabular-nums">{formatUsdExact(Number(breakdown.distanceCost))}</dd>
                                </div>
                                {Number(breakdown.airportCharge) > 0 && (
                                  <div className="flex justify-between gap-3">
                                    <dt>Airport surcharge</dt>
                                    <dd className="font-semibold text-foreground tabular-nums">+{formatUsdExact(Number(breakdown.airportCharge))}</dd>
                                  </div>
                                )}
                                {Number(breakdown.nightCharge) > 0 && (
                                  <div className="flex justify-between gap-3">
                                    <dt>Surcharges</dt>
                                    <dd className="font-semibold text-foreground tabular-nums">+{formatUsdExact(Number(breakdown.nightCharge))}</dd>
                                  </div>
                                )}
                                {isReturn && (
                                  <div className="flex justify-between gap-3 border-t border-border pt-1.5">
                                    <dt>Return discount (5%)</dt>
                                    <dd className="font-semibold text-[color:var(--forest-green)] tabular-nums">−{formatUsdExact(Number(breakdown.discount))}</dd>
                                  </div>
                                )}
                              </dl>
                            </details>
                          </div>

                          <button
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => handleSelectVehicle(vehicle)}
                            className={cn(
                              "h-11 w-full touch-manipulation rounded-xl text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                              isSelected
                                ? "bg-primary text-primary-foreground"
                                : "border border-primary bg-card text-primary hover:bg-primary hover:text-primary-foreground"
                            )}
                          >
                            {isSelected ? "Selected" : "Select This Vehicle"}
                          </button>
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="lg:sticky lg:top-[calc(var(--navbar-pinned-top)+1rem)]">
              <TransportSummaryCard
                id="transfer-summary"
                data={{
                  pickup,
                  destination,
                  date,
                  time,
                  isReturn,
                  returnDate,
                  returnTime,
                  vehicleName: selectedVehicle?.name,
                  vehicleImage: selectedVehicle?.image_url,
                  passengers,
                  luggage,
                  distanceKm: calculatedDistance,
                  durationMinutes: calculatedDuration,
                  total: selectedVehicle ? totalCalculatedPrice : null,
                }}
              >
                <div aria-live="polite">
                  {continueError && (
                    <p role="alert" className="mb-3 text-sm font-semibold text-destructive">{continueError}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleContinue}
                  disabled={!selectedVehicle}
                  className="group inline-flex h-12 w-full touch-manipulation items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {selectedVehicle ? "Continue to Your Details" : "Select a Vehicle to Continue"}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" aria-hidden />
                </button>
                <p className="text-center text-xs text-muted-foreground">No payment is taken today.</p>
              </TransportSummaryCard>
            </div>
          </div>
        </section>
      )}

      {/* Reassurance */}
      <section className="border-y border-border bg-muted/50 py-16" aria-labelledby="transfer-assurance-title">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 id="transfer-assurance-title" className="mx-auto mb-10 max-w-xl text-center text-2xl font-black tracking-tight text-foreground md:text-3xl text-balance">
            Why Travel With Us
          </h2>

          <ul className="grid gap-5 md:grid-cols-3">
            {[
              { icon: ShieldCheck, title: "Free Cancellation", body: "Cancel for free at any point before the vehicle arrives. We believe in flexible travel." },
              { icon: Clock, title: "Flight Tracking Included", body: "Share your flight number and your driver follows your landing in real time. No waiting charges." },
              { icon: Car, title: "Verified Local Drivers", body: "Vetted, licensed professionals with safe-driver certificates, in commercially insured cars." },
            ].map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex items-start gap-4 rounded-3xl border border-border bg-card p-6">
                <span className="shrink-0 rounded-2xl bg-primary p-3 text-accent">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-foreground">{title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

const FIELD_CLASS =
  "h-12 w-full rounded-xl border border-input bg-card px-4 text-sm font-medium text-foreground placeholder:text-muted-foreground/70 transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40";

function toLocalISODate(value: Date) {
  return format(value, "yyyy-MM-dd");
}

function Counter({
  label,
  unit,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
}) {
  const stepButton =
    "grid h-8 w-8 touch-manipulation place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40 disabled:hover:bg-transparent";

  return (
    <div className="flex h-12 items-center justify-between rounded-xl border border-input bg-card px-1.5">
      <button
        type="button"
        aria-label={`Fewer ${label}`}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className={stepButton}
      >
        <Minus className="h-4 w-4" aria-hidden />
      </button>
      <span className="text-sm font-bold tabular-nums text-foreground" aria-live="polite">
        {value} <span className="font-medium text-muted-foreground">{unit}</span>
      </span>
      <button
        type="button"
        aria-label={`More ${label}`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className={stepButton}
      >
        <Plus className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

function LocationField({
  id,
  label,
  placeholder,
  value,
  options,
  isSearching,
  open,
  onOpenChange,
  onType,
  onPick,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  options: TransportLocationSuggestion[];
  isSearching: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onType: (value: string) => void;
  onPick: (location: TransportLocationSuggestion) => void;
}) {
  const listId = `${id}-options`;
  const showList = open && (options.length > 0 || isSearching);

  return (
    <div className="relative space-y-1.5">
      <label htmlFor={id} className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
        <MapPin className="h-4 w-4 text-primary" aria-hidden /> {label}
      </label>
      <input
        id={id}
        name={id}
        type="text"
        required
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onType(e.target.value);
          onOpenChange(true);
        }}
        onFocus={() => onOpenChange(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onOpenChange(false);
        }}
        className={FIELD_CLASS}
      />
      {showList && (
        <>
          <div className="fixed inset-0 z-10" aria-hidden onClick={() => onOpenChange(false)} />
          <ul
            id={listId}
            role="listbox"
            aria-label={label}
            className="absolute left-0 right-0 top-full z-20 mt-2 max-h-60 overflow-y-auto rounded-2xl border border-border bg-popover p-1.5 shadow-xl"
          >
            {isSearching && (
              <li className="flex items-center gap-2 p-3 text-sm text-muted-foreground" role="presentation">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Searching Sri Lanka locations…
              </li>
            )}
            {options.map((loc) => (
              <li key={`${loc.label}-${loc.place_id || "saved"}`} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={loc.label === value}
                  onClick={() => {
                    onPick(loc);
                    onOpenChange(false);
                  }}
                  className="w-full rounded-xl p-3 text-left text-sm transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                >
                  <span className="block font-semibold leading-snug text-foreground">{loc.label}</span>
                  {loc.city || loc.district ? (
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {[loc.city, loc.district].filter(Boolean).join(", ")}
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
