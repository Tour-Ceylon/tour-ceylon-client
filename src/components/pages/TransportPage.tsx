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
  Plane, 
  Car, 
  HelpCircle,
  CheckCircle,
  Plus,
  Minus,
  Loader2,
  CalendarCheck
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/PageHero";
import { cn } from "@/components/ui/utils";
import { createBookingInquiry, getTransportQuote, searchTransportLocations } from "@/lib/api/services";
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
    description: "Backend-priced private transfer option based on the calculated route distance.",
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

  // Customer Booking Details State
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [country, setCountry] = React.useState("United States");
  const [specialRequests, setSpecialRequests] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [bookingReference, setBookingReference] = React.useState<string | null>(null);
  const [showSuccessModal, setShowSuccessModal] = React.useState(false);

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
      travelDate = tomorrow.toISOString().split("T")[0];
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

      setTimeout(() => {
        document.getElementById("vehicles-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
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

  // Submit Booking Request Inquiry
  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicle || !fullName || !email || !phone) return;

    setIsSubmitting(true);

    try {
      const price = getDisplayedVehiclePrice(selectedVehicle);
      
      const payload = {
        firstName: fullName.split(" ")[0] || fullName,
        lastName: fullName.split(" ").slice(1).join(" ") || "Customer",
        email: email,
        phone: phone,
        nationality: country,
        emergencyContact: "Not Provided",
        numberOfTravelers: passengers,
        specialRequests: `
Vehicle Category: ${selectedVehicle.name} (${selectedVehicle.slug})
Pickup Location: ${pickup}
Destination Location: ${destination}
Travel Date: ${date} ${time}
Luggage Count: ${luggage}
Trip Type: ${isReturn ? "Round-Trip (Return on " + returnDate + " " + returnTime + ")" : "One-Way"}
Distance: ${calculatedDistance} km
Duration: ${calculatedDuration} minutes
Surcharge Context: ${specialRequests || "None"}
        `.trim(),
        cartItems: [
          {
            listingId: `transfer-${selectedVehicle.slug}`,
            title: `Private Transfer: ${pickup} to ${destination} (${selectedVehicle.name})`,
            travelDate: date,
            travelCount: passengers,
            price: price,
            baseCurrency: "USD"
          }
        ],
        subtotal: price,
        total: price,
        currency: "USD"
      };

      const response = await createBookingInquiry(payload);
      
      setBookingReference(response.reference || `TRT-${Math.floor(100000 + Math.random() * 900000)}`);
      setShowSuccessModal(true);
    } catch (error) {
      console.error("Booking failed:", error);
      // Simulate booking inquiry ref on fallback
      setBookingReference(`TRT-${Math.floor(100000 + Math.random() * 900000)}`);
      setShowSuccessModal(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelectVehicle = (vehicle: VehicleCategory) => {
    setSelectedVehicle(vehicle);
    setTimeout(() => {
      document.getElementById("booking-form-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
  };

  const vehiclesToShow = quotedVehicles.length > 0 ? quotedVehicles : VEHICLE_CATEGORIES;
  const totalCalculatedPrice = selectedVehicle ? getDisplayedVehiclePrice(selectedVehicle) : 0;

  return (
    <div className="bg-background text-foreground antialiased min-h-screen">
      
      {/* 1. Hero - the shared block, so Transport opens the same way every
          other category does instead of on a plain white panel. */}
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
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-14 text-center">
        <p className="text-base md:text-lg text-muted-foreground font-medium max-w-2xl mx-auto leading-relaxed">
          Airport pickups, city transfers, hotel-to-hotel journeys, and custom routes with trusted local drivers. Enjoy a transparent, premium experience with no payment required today.
        </p>
      </section>

      {/* 2. Search & Form Section */}
      <section className="relative -mt-8 z-10 max-w-7xl mx-auto px-4 sm:px-6 mb-16">
        <div className="bg-card rounded-3xl border border-border/80 shadow-2xl shadow-primary/5 p-6 md:p-8">
          <form onSubmit={handleFindVehicle} className="space-y-6">
            
            {/* One-way vs Return toggle */}
            <div className="flex items-center bg-muted p-1.5 rounded-2xl w-max">
              <button
                type="button"
                onClick={() => setIsReturn(false)}
                className={cn(
                  "px-5 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all",
                  !isReturn 
                    ? "bg-primary text-primary-foreground shadow-sm" 
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                One Way
              </button>
              <button
                type="button"
                onClick={() => setIsReturn(true)}
                className={cn(
                  "px-5 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-1.5",
                  isReturn 
                    ? "bg-primary text-primary-foreground shadow-sm" 
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Return Trip <span className="bg-[var(--forest-green)]/15 text-[color:var(--forest-green)] px-1.5 py-0.5 rounded text-[8px] font-black uppercase">5% Off</span>
              </button>
            </div>

            {/* Inputs Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              
              {/* Pickup Location */}
              <div className="relative space-y-1.5">
                <label className="text-[10px] uppercase font-black text-muted-foreground tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-primary" /> Pickup Location
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    placeholder="E.g. Airport, Colombo City..."
                    value={pickup}
                    onChange={(e) => {
                      setPickup(e.target.value);
                      setPickupSelection(null);
                      setShowPickupDropdown(true);
                    }}
                    onFocus={() => setShowPickupDropdown(true)}
                    className="w-full h-14 bg-muted/40 border border-border focus:border-primary/40 focus:bg-card rounded-2xl px-5 text-sm font-bold text-foreground focus:outline-none transition-all placeholder:text-muted-foreground/70"
                  />
                  {showPickupDropdown && (pickupOptions.length > 0 || isPickupSearching) && (
                    <div className="absolute z-20 top-full left-0 right-0 mt-2 bg-card border border-border rounded-2xl shadow-xl max-h-60 overflow-y-auto p-1.5 space-y-0.5">
                      {isPickupSearching && (
                        <div className="p-3 text-xs font-bold text-muted-foreground/70 flex items-center gap-2">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Searching Sri Lanka locations...
                        </div>
                      )}
                      {pickupOptions.map((loc) => (
                        <button
                          key={`${loc.label}-${loc.place_id || "saved"}`}
                          type="button"
                          onClick={() => {
                            setPickup(loc.label);
                            setPickupSelection(loc.lat !== 0 && loc.lng !== 0 ? loc : null);
                            setShowPickupDropdown(false);
                          }}
                          className="w-full text-left p-3 hover:bg-muted/40 rounded-xl text-xs font-bold text-foreground/80 transition-colors"
                        >
                          <span className="block leading-snug">{loc.label}</span>
                          {loc.city || loc.district ? (
                            <span className="block mt-0.5 text-[10px] font-semibold text-muted-foreground/70">
                              {[loc.city, loc.district].filter(Boolean).join(", ")}
                            </span>
                          ) : null}
                        </button>
                      ))}
                    </div>
                  )}
                  {showPickupDropdown && (
                    <div 
                      className="fixed inset-0 z-10" 
                      onClick={() => setShowPickupDropdown(false)} 
                    />
                  )}
                </div>
              </div>

              {/* Destination Location */}
              <div className="relative space-y-1.5">
                <label className="text-[10px] uppercase font-black text-muted-foreground tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-primary" /> Destination Location
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    placeholder="E.g. Hotel name, Kandy Fort..."
                    value={destination}
                    onChange={(e) => {
                      setDestination(e.target.value);
                      setDestinationSelection(null);
                      setShowDestDropdown(true);
                    }}
                    onFocus={() => setShowDestDropdown(true)}
                    className="w-full h-14 bg-muted/40 border border-border focus:border-primary/40 focus:bg-card rounded-2xl px-5 text-sm font-bold text-foreground focus:outline-none transition-all placeholder:text-muted-foreground/70"
                  />
                  {showDestDropdown && (destinationOptions.length > 0 || isDestinationSearching) && (
                    <div className="absolute z-20 top-full left-0 right-0 mt-2 bg-card border border-border rounded-2xl shadow-xl max-h-60 overflow-y-auto p-1.5 space-y-0.5">
                      {isDestinationSearching && (
                        <div className="p-3 text-xs font-bold text-muted-foreground/70 flex items-center gap-2">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Searching Sri Lanka locations...
                        </div>
                      )}
                      {destinationOptions.map((loc) => (
                        <button
                          key={`${loc.label}-${loc.place_id || "saved"}`}
                          type="button"
                          onClick={() => {
                            setDestination(loc.label);
                            setDestinationSelection(loc.lat !== 0 && loc.lng !== 0 ? loc : null);
                            setShowDestDropdown(false);
                          }}
                          className="w-full text-left p-3 hover:bg-muted/40 rounded-xl text-xs font-bold text-foreground/80 transition-colors"
                        >
                          <span className="block leading-snug">{loc.label}</span>
                          {loc.city || loc.district ? (
                            <span className="block mt-0.5 text-[10px] font-semibold text-muted-foreground/70">
                              {[loc.city, loc.district].filter(Boolean).join(", ")}
                            </span>
                          ) : null}
                        </button>
                      ))}
                    </div>
                  )}
                  {showDestDropdown && (
                    <div 
                      className="fixed inset-0 z-10" 
                      onClick={() => setShowDestDropdown(false)} 
                    />
                  )}
                </div>
              </div>

              {/* Travel Date & Time */}
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-black text-muted-foreground tracking-wider flex items-center gap-1.5">
                  <CalendarIcon className="w-3.5 h-3.5 text-primary" /> Date & Time
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    min={new Date().toISOString().split("T")[0]}
                    className="h-14 bg-muted/40 border border-border focus:border-primary/40 focus:bg-card rounded-2xl px-3 text-[12px] font-bold text-foreground focus:outline-none transition-all"
                  />
                  <input
                    type="time"
                    required
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="h-14 bg-muted/40 border border-border focus:border-primary/40 focus:bg-card rounded-2xl px-3 text-[12px] font-bold text-foreground focus:outline-none transition-all"
                  />
                </div>
              </div>

              {/* Passenger & Luggage Counter */}
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-black text-muted-foreground tracking-wider flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-primary" /> Passengers & Luggage
                </label>
                <div className="grid grid-cols-2 gap-2 h-14 bg-muted/40 border border-border rounded-2xl p-1.5">
                  
                  {/* Passenger Counter */}
                  <div className="flex items-center justify-between px-2 bg-card rounded-xl border border-border/60">
                    <button
                      type="button"
                      onClick={() => setPassengers(Math.max(1, passengers - 1))}
                      className="text-muted-foreground/70 hover:text-primary p-0.5"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-black text-foreground">{passengers} pax</span>
                    <button
                      type="button"
                      onClick={() => setPassengers(Math.min(15, passengers + 1))}
                      className="text-muted-foreground/70 hover:text-primary p-0.5"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Luggage Counter */}
                  <div className="flex items-center justify-between px-2 bg-card rounded-xl border border-border/60">
                    <button
                      type="button"
                      onClick={() => setLuggage(Math.max(0, luggage - 1))}
                      className="text-muted-foreground/70 hover:text-primary p-0.5"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-black text-foreground">{luggage} bag</span>
                    <button
                      type="button"
                      onClick={() => setLuggage(Math.min(10, luggage + 1))}
                      className="text-muted-foreground/70 hover:text-primary p-0.5"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                </div>
              </div>

            </div>

            {/* Return Date Grid if selected */}
            {isReturn && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 bg-primary/[0.02] border border-primary/10 rounded-2xl animate-fade-in">
                <div className="md:col-span-2 flex items-center">
                  <div className="space-y-1">
                    <h4 className="text-xs font-black text-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <CalendarCheck className="w-4 h-4 text-[color:var(--forest-green)]" /> Return Journey Details
                    </h4>
                    <p className="text-[10px] text-muted-foreground font-medium">Please specify the return pickup date & time. A 5% package discount has been applied.</p>
                  </div>
                </div>
                
                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-[10px] uppercase font-black text-muted-foreground tracking-wider">Return Date & Time</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      required={isReturn}
                      value={returnDate}
                      onChange={(e) => setReturnDate(e.target.value)}
                      min={date || new Date().toISOString().split("T")[0]}
                      className="h-12 bg-card border border-border focus:border-primary/40 rounded-xl px-3 text-[12px] font-bold text-foreground focus:outline-none"
                    />
                    <input
                      type="time"
                      required={isReturn}
                      value={returnTime}
                      onChange={(e) => setReturnTime(e.target.value)}
                      className="h-12 bg-card border border-border focus:border-primary/40 rounded-xl px-3 text-[12px] font-bold text-foreground focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center justify-between border-t border-border/60 pt-6">
              <div className="text-xs text-muted-foreground font-medium flex items-center gap-1.5">
                <Info className="w-4 h-4 text-muted-foreground/70" /> Need a multi-city custom itinerary? <a href="#booking-form-section" className="text-primary underline font-bold">Write to us below</a>
              </div>
              <button
                type="submit"
                disabled={isQuoteLoading}
                className="h-14 px-10 bg-primary hover:bg-secondary text-primary-foreground rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-primary/20 transition-all flex items-center gap-2 group active:scale-95"
              >
                {isQuoteLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4 group-hover:scale-110 transition-transform" />
                )}
                {isQuoteLoading ? "Calculating..." : "Find Private Vehicle"}
              </button>
            </div>
            {quoteError && (
              <p className="text-xs font-bold text-destructive bg-destructive/5 border border-destructive/20 rounded-xl px-4 py-3">
                {quoteError}
              </p>
            )}

          </form>
        </div>
      </section>



      {/* Main interactive area: Vehicles + Sticky journey card */}
      {(hasSearched || selectedVehicle) && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-border/60" id="vehicles-section">
          
          <div className="grid lg:grid-cols-3 gap-8 items-start">
            
            {/* 4. Vehicle Options Section */}
            <div className="lg:col-span-2 space-y-8">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-primary/60">Select Transport Option</span>
                <h2 className="text-2xl md:text-3xl font-black text-foreground tracking-tight">Available Vehicles</h2>
                {calculatedDistance && (
                  <p className="text-sm text-muted-foreground font-medium mt-1">
                    Calculated for <strong className="text-foreground">{calculatedDistance} km</strong> distance from <strong className="text-foreground">{pickup}</strong> to <strong className="text-foreground">{destination}</strong>.
                  </p>
                )}
              </div>

              <div className="space-y-6">
                {vehiclesToShow.map((vehicle) => {
                  const isSelected = selectedVehicle?.slug === vehicle.slug;
                  const estimatedPrice = getDisplayedVehiclePrice(vehicle);
                  const breakdown = getPriceBreakdown(vehicle);
                  
                  return (
                    <div
                      key={vehicle.slug}
                      className={cn(
                        "bg-card rounded-3xl border-2 transition-all p-5 flex flex-col md:flex-row gap-6 relative overflow-hidden group",
                        isSelected
                          ? "border-primary bg-primary/[0.01] shadow-xl shadow-primary/5"
                          : "border-border/80 hover:border-border"
                      )}
                    >
                      {/* Left: Vehicle Image & Basic Info */}
                      <div className="md:w-1/3 shrink-0 rounded-2xl overflow-hidden relative h-48 md:h-auto bg-muted">
                        <img
                          src={vehicle.image_url}
                          alt={vehicle.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                        />
                        <div className="absolute top-3 left-3 bg-card/90 backdrop-blur-md px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider text-foreground shadow-sm">
                          {vehicle.name}
                        </div>
                      </div>

                      {/* Middle: Details & Features */}
                      <div className="flex-1 flex flex-col justify-between space-y-4">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <h3 className="text-lg font-black text-foreground">{vehicle.name}</h3>
                            <div className="flex items-center gap-3 text-xs font-bold text-muted-foreground bg-muted px-2.5 py-1 rounded-lg">
                              <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5 text-primary" /> {vehicle.passenger_capacity} Seats</span>
                              <span className="w-1.5 h-1.5 rounded-full bg-border" />
                              <span className="flex items-center gap-1"><Briefcase className="w-3.5 h-3.5 text-primary" /> {vehicle.luggage_capacity} Bags</span>
                            </div>
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed font-medium">
                            {vehicle.description}
                          </p>
                        </div>

                        {/* Features Badges */}
                        <div className="flex flex-wrap gap-1.5">
                          {vehicle.features.slice(0, 3).map((feat, i) => (
                            <span
                              key={i}
                              className="px-2.5 py-1 bg-muted/40 border border-border/60 text-muted-foreground rounded-lg text-[9px] font-black uppercase tracking-wider flex items-center gap-1"
                            >
                              <Check className="w-3 h-3 text-primary stroke-[3px]" /> {feat}
                            </span>
                          ))}
                          {vehicle.features.length > 3 && (
                            <span className="px-2.5 py-1 bg-muted/40 border border-border/60 text-muted-foreground rounded-lg text-[9px] font-black uppercase tracking-wider">
                              +{vehicle.features.length - 3} More Benefits
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Right: Fare & Select Action */}
                      <div className="md:w-1/4 shrink-0 md:border-l border-border/60 md:pl-6 flex flex-col justify-between pt-4 md:pt-0">
                        <div className="space-y-2">
                          <div className="flex items-baseline gap-1">
                            <span className="text-[10px] text-muted-foreground/70 block font-medium">Estimated Fare</span>
                          </div>
                          <div>
                            <span className="text-3xl font-black text-primary">${estimatedPrice.toFixed(0)}</span>
                            <span className="text-xs text-muted-foreground block font-semibold mt-0.5">USD Total</span>
                          </div>
                          
                          {/* Mini Breakdown popup simulation on hover */}
                          <div className="relative group/breakdown inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground/70 hover:text-foreground/80 cursor-pointer">
                            <Info className="w-3.5 h-3.5 text-primary/70" /> View Breakdown
                            <div className="absolute right-0 bottom-full mb-2 hidden group-hover/breakdown:block z-30 bg-primary text-primary-foreground rounded-xl shadow-2xl p-4 w-72 max-w-[calc(100vw-2rem)] text-[10px] font-medium leading-relaxed space-y-2">
                              <div className="font-bold border-b border-primary-foreground/10 pb-2 uppercase tracking-wider text-[9px]">Rate breakdown</div>
                              <div className="flex items-center justify-between gap-4">
                                <span className="min-w-0 text-primary-foreground/80">Base rate</span>
                                <span className="shrink-0 text-right font-bold">${vehicle.base_fare.toFixed(2)}</span>
                              </div>
                              <div className="flex items-center justify-between gap-4">
                                <span className="min-w-0 text-primary-foreground/80">Distance ({calculatedDistance} km)</span>
                                <span className="shrink-0 text-right font-bold">${breakdown.distanceCost}</span>
                              </div>
                              {parseFloat(breakdown.airportCharge.toString()) > 0 && (
                                <div className="flex items-center justify-between gap-4 text-accent">
                                  <span className="min-w-0">Airport surcharge</span>
                                  <span className="shrink-0 text-right font-bold">+${breakdown.airportCharge.toFixed(2)}</span>
                                </div>
                              )}
                              {parseFloat(breakdown.nightCharge.toString()) > 0 && (
                                <div className="flex items-center justify-between gap-4 text-accent">
                                  <span className="min-w-0">Night surcharge</span>
                                  <span className="shrink-0 text-right font-bold">+${breakdown.nightCharge.toFixed(2)}</span>
                                </div>
                              )}
                              {isReturn && (
                                <div className="flex items-center justify-between gap-4 text-[color:var(--cream)] border-t border-primary-foreground/10 pt-2">
                                  <span className="min-w-0">Round-trip (x2)</span>
                                  <span className="shrink-0 text-right font-bold">-5% disc</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSelectVehicle(vehicle)}
                          className={cn(
                            "w-full h-11 rounded-xl font-black text-xs uppercase tracking-widest transition-all mt-4 shadow-sm",
                            isSelected
                              ? "bg-primary text-primary-foreground border border-primary"
                              : "bg-transparent border border-primary text-primary hover:bg-primary hover:text-primary-foreground"
                          )}
                        >
                          {isSelected ? "Vehicle Selected" : "Select Option"}
                        </button>
                      </div>

                    </div>
                  );
                })}
              </div>

              {/* 6. Continue to Booking */}
              {selectedVehicle && (
                <div className="bg-card rounded-3xl border border-border/80 shadow-2xl shadow-primary/5 p-6 md:p-8 space-y-6 scroll-mt-24 flex flex-col sm:flex-row items-center justify-between" id="booking-form-section">
                  <div>
                    <h2 className="text-xl font-black text-foreground tracking-tight">Ready to book your transfer?</h2>
                    <p className="text-xs text-muted-foreground font-medium mt-1">Continue to enter your contact details. No payment is required today.</p>
                  </div>
                  <div className="flex flex-col items-stretch sm:items-end gap-2">
                  {continueError && (
                    <p role="alert" className="text-xs font-bold text-destructive max-w-sm sm:text-right">{continueError}</p>
                  )}
                  <Button
                    onClick={() => {
                      if (passengers > selectedVehicle.passenger_capacity || luggage > selectedVehicle.luggage_capacity) {
                        setContinueError(`${selectedVehicle.name} fits ${selectedVehicle.passenger_capacity} passengers and ${selectedVehicle.luggage_capacity} bags. Choose a larger vehicle or reduce your party.`);
                        return;
                      }
                      if (isReturn && (!returnDate || returnDate < date)) {
                        setContinueError("Choose a return date on or after your outbound date.");
                        return;
                      }
                      setContinueError(null);
                      // Save booking draft to sessionStorage
                      const draft = {
                        bookingType: "transport",
                        vehicle: selectedVehicle,
                        pickup,
                        destination,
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
                        currency: "USD"
                      };
                      sessionStorage.setItem("transportBookingDraft", JSON.stringify(draft));
                      window.location.href = "/booking/contact?type=transport";
                    }}
                    className="w-full sm:w-auto h-14 px-8 bg-primary hover:bg-secondary rounded-xl font-black text-xs uppercase tracking-widest shadow-md text-primary-foreground border-none flex items-center gap-2 group transition-all"
                  >
                    Continue <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </Button>
                  </div>
                </div>
              )}

            </div>

            {/* 5. Sticky Journey Summary Sidebar */}
            <div className="relative lg:block">
              <div className="lg:sticky lg:top-32 bg-card rounded-3xl border border-border/80 shadow-2xl shadow-primary/5 p-6 overflow-hidden space-y-6">
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-primary" />
                
                <div>
                  <h3 className="text-base font-black text-foreground uppercase tracking-tight">Journey Summary</h3>
                  <p className="text-[10px] text-muted-foreground/70 font-semibold uppercase tracking-wider mt-0.5">Private Transfer Details</p>
                </div>

                <div className="space-y-4 text-xs font-medium text-muted-foreground">
                  
                  {/* Route indicators */}
                  <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-[1.5px] before:bg-border">
                    
                    <div className="relative">
                      <span className="absolute left-[-22px] top-0.5 w-3 h-3 rounded-full bg-border border-2 border-card ring-2 ring-border/60" />
                      <span className="text-[9px] uppercase font-black text-muted-foreground/70 tracking-wider block leading-none mb-1">Pickup</span>
                      <strong className="text-foreground block leading-tight">{pickup || "Not selected yet"}</strong>
                    </div>

                    <div className="relative">
                      <span className="absolute left-[-22px] top-0.5 w-3 h-3 rounded-full bg-primary border-2 border-card" />
                      <span className="text-[9px] uppercase font-black text-muted-foreground/70 tracking-wider block leading-none mb-1">Destination</span>
                      <strong className="text-foreground block leading-tight">{destination || "Not selected yet"}</strong>
                    </div>

                  </div>

                  <div className="border-t border-border/60 pt-4 grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-[9px] uppercase font-black text-muted-foreground/70 tracking-wider block mb-0.5">Departure</span>
                      <span className="text-foreground font-bold block">{date ? format(new Date(date), "MMM d, yyyy") : "Tomorrow"}</span>
                      <span className="text-muted-foreground block text-[10px] mt-0.5">{time} hrs</span>
                    </div>
                    {isReturn && returnDate && (
                      <div>
                        <span className="text-[9px] uppercase font-black text-[color:var(--forest-green)] tracking-wider block mb-0.5">Return Leg</span>
                        <span className="text-foreground font-bold block">{format(new Date(returnDate), "MMM d, yyyy")}</span>
                        <span className="text-muted-foreground block text-[10px] mt-0.5">{returnTime} hrs</span>
                      </div>
                    )}
                  </div>

                  <div className="border-t border-border/60 pt-4 grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-[9px] uppercase font-black text-muted-foreground/70 tracking-wider block mb-0.5">Distance</span>
                      <span className="text-foreground font-bold block">{calculatedDistance ? `${calculatedDistance} km` : "N/A"}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase font-black text-muted-foreground/70 tracking-wider block mb-0.5">Duration</span>
                      <span className="text-foreground font-bold block">{calculatedDuration ? `~${Math.round(calculatedDuration / 60)} hrs` : "N/A"}</span>
                    </div>
                  </div>

                  <div className="border-t border-border/60 pt-4">
                    <span className="text-[9px] uppercase font-black text-muted-foreground/70 tracking-wider block mb-1">Selected Vehicle</span>
                    {selectedVehicle ? (
                      <div className="flex items-center gap-3 bg-muted/40 border border-border/60 rounded-xl p-2.5">
                        <img 
                          src={selectedVehicle.image_url} 
                          alt={selectedVehicle.name} 
                          className="w-12 h-10 object-cover rounded-lg shrink-0"
                        />
                        <div>
                          <strong className="text-foreground block leading-tight text-xs">{selectedVehicle.name}</strong>
                          <span className="text-[9.5px] text-muted-foreground/70 block font-semibold mt-0.5">{passengers} Pax / {luggage} Bags</span>
                        </div>
                      </div>
                    ) : (
                      <span className="text-muted-foreground/70 italic font-semibold block">None selected</span>
                    )}
                  </div>

                  {selectedVehicle && (
                    <div className="border-t border-border/60 pt-4 space-y-2">
                      <div className="flex justify-between items-baseline">
                        <span className="text-[10px] uppercase font-black text-muted-foreground tracking-wider">Estimated Total</span>
                        <div className="text-right">
                          <span className="text-2xl font-black text-primary">${totalCalculatedPrice.toFixed(0)}</span>
                          <span className="text-[10px] text-muted-foreground/70 block font-semibold leading-none mt-0.5">All Inclusive USD</span>
                        </div>
                      </div>
                    </div>
                  )}

                </div>
              </div>
            </div>

          </div>

        </section>
      )}

      {/* 7. Trust / Policy Section */}
      <section className="bg-muted/40 border-t border-b border-border/60 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-xl mx-auto mb-12">
            <span className="text-[10px] font-black uppercase tracking-widest text-primary/60">Travel Ready Tours Standards</span>
            <h2 className="text-2xl md:text-3xl font-black text-foreground tracking-tight mt-1">Why Travel With Us?</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            
            <div className="bg-card rounded-3xl p-6 border border-border/60 shadow-sm flex items-start gap-4">
              <div className="p-3 bg-primary/5 rounded-2xl text-primary shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-black text-foreground uppercase tracking-wide">Free Cancellation</h4>
                <p className="text-xs text-muted-foreground leading-relaxed font-medium">Cancel for free at any point prior to vehicle arrival. We believe in flexible travel experiences.</p>
              </div>
            </div>

            <div className="bg-card rounded-3xl p-6 border border-border/60 shadow-sm flex items-start gap-4">
              <div className="p-3 bg-primary/5 rounded-2xl text-primary shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-black text-foreground uppercase tracking-wide">Flight Delayed? Free Tracking</h4>
                <p className="text-xs text-muted-foreground leading-relaxed font-medium">Provide your flight number, and our drivers will track your touchdown real-time. No waiting charges.</p>
              </div>
            </div>

            <div className="bg-card rounded-3xl p-6 border border-border/60 shadow-sm flex items-start gap-4">
              <div className="p-3 bg-primary/5 rounded-2xl text-primary shrink-0">
                <Car className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-black text-foreground uppercase tracking-wide">Verified Local Drivers</h4>
                <p className="text-xs text-muted-foreground leading-relaxed font-medium">Travel with vetted, licensed professionals holding safe driver certificates. All cars are commercially insured.</p>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* Success Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-primary/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card rounded-[2rem] border border-border shadow-2xl p-6 md:p-8 max-w-lg w-full text-center relative overflow-hidden animate-scale-up">
            <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-[var(--forest-green)] to-[var(--gold)]" />
            
            <div className="bg-[var(--forest-green)]/10 text-[color:var(--forest-green)] p-4 rounded-full w-max mx-auto mb-6">
              <CheckCircle className="w-12 h-12 stroke-[2px]" />
            </div>

            <h3 className="text-2xl font-black text-foreground tracking-tight mb-2">Transfer Inquiry Received!</h3>
            <p className="text-xs text-muted-foreground font-medium leading-relaxed max-w-sm mx-auto mb-6">
              Thank you, <strong className="text-foreground">{fullName}</strong>. Your transfer inquiry has been logged in our system. No payment is required today.
            </p>

            <div className="bg-muted/40 border border-border/60 rounded-2xl p-4 space-y-2 text-left mb-6">
              <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <span>Booking Reference</span>
                <span className="text-foreground font-black">{bookingReference}</span>
              </div>
              <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-t border-border/60 pt-2">
                <span>Inquiry Status</span>
                <span className="px-2 py-0.5 bg-accent/15 text-accent-foreground rounded font-black">PENDING CONFIRMATION</span>
              </div>
              <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-t border-border/60 pt-2">
                <span>Payment Status</span>
                <span className="px-2 py-0.5 bg-destructive/10 text-destructive rounded font-black">UNPAID</span>
              </div>
            </div>

            <div className="text-[11px] text-muted-foreground leading-normal bg-primary/5 border border-primary/15 rounded-2xl p-4 text-left mb-8 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <span>Our transport team will review the distance (<strong className="text-foreground">{calculatedDistance} km</strong>) and assign a trusted local driver. We will send the driver contact card to <strong className="text-foreground">{email}</strong> within 15 minutes!</span>
            </div>

            <Button
              onClick={() => {
                setShowSuccessModal(false);
                setHasSearched(false);
                setSelectedVehicle(null);
                setPickup("");
                setDestination("");
                setFullName("");
                setEmail("");
                setPhone("");
                setSpecialRequests("");
              }}
              className="w-full h-12 bg-primary hover:bg-secondary rounded-xl font-black text-xs uppercase tracking-widest shadow-md text-primary-foreground border-none"
            >
              Done / Return to Transfers
            </Button>
          </div>
        </div>
      )}

    </div>
  );
}
