import { ApiError, apiRequest } from "@/lib/api/client";
import type {
  AuthResponse,
  BookingCancelPreview,
  CancelTransportBookingResponse,
  BookingCreateRequest,
  BookingInquiryRequest,
  BookingInquiryResponse,
  BookingInquiryPublicView,
  MyBookingInquiry,
  MyTransportBooking,
  QuoteRequestPayload,
  BookingResponse,
  BookingConfirmationPreview,
  BookingReceiptRequest,
  ClientNotification,
  ClientNotificationListResponse,
  GuestReviewCreateRequest,
  GuestReviewResponse,
  ListingReviewEligibilityResponse,
  MyReviewsResponse,
  ListingAddOnResponse,
  ListingAvailabilityResponse,
  ListingResponse,
  ListingSearchRequest,
  ListingsPaginatedResponse,
  PackageResponse,
  ReviewMetricResponse,
  StayPropertyResponse,
  TransportLocationSuggestion,
  TransportBookingRequest,
  PayLinkSummary,
  PaymentCheckoutRequest,
  PaymentCheckoutResponse,
  PaymentStatusResponse,
  TransportBookingResponse,
  TransportQuoteRequest,
  TransportQuoteResponse,
  FullWishlistResponse,
  WishlistItemType,
  WishlistToggleResponse,
} from "@/lib/api/types";

export async function searchListings(
  payload: ListingSearchRequest
): Promise<ListingsPaginatedResponse> {
  const queryParams = new URLSearchParams();
  const publicPayload: ListingSearchRequest = {
    ...payload,
    status: "published",
    is_active: true,
  };
  
  Object.entries(publicPayload).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      queryParams.append(key, String(value));
    }
  });

  const queryString = queryParams.toString();
  const path = `/listings/search${queryString ? `?${queryString}` : ""}`;

  return apiRequest<ListingsPaginatedResponse>(path, {
    method: "GET",
    requiresAuth: false, // Public browsing - no auth required
  });
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getListingById(listingId: string): Promise<ListingResponse> {
  const decoded = decodeURIComponent(listingId).trim();
  const normalizedSlug = decoded.toLowerCase().replace(/\s+/g, "-");

  // If it's a slug, use the /listings/slug/ endpoint directly
  if (!UUID_REGEX.test(decoded)) {
    try {
      return await apiRequest<ListingResponse>(`/listings/slug/${encodeURIComponent(normalizedSlug)}`, {
        requiresAuth: false,
      });
    } catch {
      if (normalizedSlug !== decoded) {
        try {
          return await apiRequest<ListingResponse>(`/listings/slug/${encodeURIComponent(decoded)}`, {
            requiresAuth: false,
          });
        } catch {
          // Fallback to general id endpoint
        }
      }
    }
  }

  try {
    return await apiRequest<ListingResponse>(`/listings/${encodeURIComponent(decoded)}/`, {
      requiresAuth: false, // Public browsing - no auth required
    });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 422)) {
      try {
        return await apiRequest<ListingResponse>(`/listings/slug/${encodeURIComponent(normalizedSlug)}`, {
          requiresAuth: false,
        });
      } catch {
        return apiRequest<ListingResponse>(`/listings/id/${encodeURIComponent(decoded)}/`, {
          requiresAuth: false,
        });
      }
    }
    throw error;
  }
}

export async function getStayPropertyByListingId(listingId: string): Promise<StayPropertyResponse> {
  return await apiRequest<StayPropertyResponse>(`/stays/public/listing/${listingId}`, {
    requiresAuth: false,
  });
}

export async function getGuestReviewsByListing(
  listingId: string
): Promise<GuestReviewResponse[]> {
  return apiRequest<GuestReviewResponse[]>(`/guest-reviews/listing/${listingId}`, {
    requiresAuth: false, // Public browsing - no auth required
  });
}

export async function getMyReviews(): Promise<MyReviewsResponse> {
  return apiRequest<MyReviewsResponse>("/guest-reviews/my", {
    requiresAuth: true,
  });
}

export async function getListingReviewEligibility(
  listingId: string
): Promise<ListingReviewEligibilityResponse> {
  return apiRequest<ListingReviewEligibilityResponse>(`/guest-reviews/eligibility/${listingId}`, {
    requiresAuth: true,
  });
}

export async function submitGuestReview(
  payload: GuestReviewCreateRequest
): Promise<GuestReviewResponse> {
  return apiRequest<GuestReviewResponse>("/guest-reviews/", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(payload),
  });
}

export async function getReviewMetricsByListing(
  listingId: string
): Promise<ReviewMetricResponse[]> {
  return apiRequest<ReviewMetricResponse[]>(`/review-metrics/listing/${listingId}/`, {
    requiresAuth: false, // Public browsing - no auth required
  });
}

export async function getListingAddOnsByListing(
  listingId: string
): Promise<ListingAddOnResponse[]> {
  return apiRequest<ListingAddOnResponse[]>(`/listing-addons/listing/${listingId}/`, {
    requiresAuth: false, // Public browsing - no auth required
  });
}

export async function createBooking(
  payload: BookingCreateRequest
): Promise<BookingResponse> {
  return apiRequest<BookingResponse>("/bookings/", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(payload),
  });
}

/**
 * Bookings belonging to the signed-in user.
 *
 * Uses GET /bookings/me, which scopes to the caller's token server-side — not
 * /bookings/user/{user_id}, which takes a forgeable id in the URL.
 */
export async function getMyBookings(): Promise<BookingResponse[]> {
  return apiRequest<BookingResponse[]>("/bookings/me", {
    method: "GET",
    requiresAuth: true,
  });
}

/** The signed-in user's saved packages and destinations. */
export async function getWishlist(): Promise<FullWishlistResponse> {
  return apiRequest<FullWishlistResponse>("/wishlist", {
    method: "GET",
    requiresAuth: true,
  });
}

/**
 * Add or remove a wishlist item. The endpoint is a toggle, so calling it on a
 * saved item removes it; the response `status` reports which way it went.
 */
export async function toggleWishlistItem(
  itemId: string,
  itemType: WishlistItemType
): Promise<WishlistToggleResponse> {
  return apiRequest<WishlistToggleResponse>("/wishlist/toggle", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify({ item_id: itemId, item_type: itemType }),
  });
}

export async function getListingAvailability(
  listingId: string,
  startDate: string,
  endDate: string,
  options?: { variantId?: string | null; timeSlot?: string | null }
): Promise<ListingAvailabilityResponse> {
  const params = new URLSearchParams({
    listingId,
    startDate,
    endDate,
  });
  if (options?.variantId && UUID_REGEX.test(options.variantId)) {
    params.set("variantId", options.variantId);
  }
  if (options?.timeSlot) {
    params.set("timeSlot", options.timeSlot);
  }
  return apiRequest<ListingAvailabilityResponse>(
    `/bookings/availability?${params.toString()}`,
    {
      method: "GET",
      requiresAuth: false,
    }
  );
}

export async function checkStayAvailability(
  propertyId: string,
  checkInDate: string,
  checkOutDate: string,
  guests: number = 1
): Promise<{
  propertyId: string;
  checkInDate: string;
  checkOutDate: string;
  requestedGuests?: number;
  totalAvailableUnits?: number;
  totalAvailableGuestCapacity?: number;
  canAccommodateGuests?: boolean;
  roomTypes: {
    roomTypeId: string;
    roomTypeName: string;
    availableCount: number;
    maxGuests?: number | null;
    totalPrice: number;
  }[];
}> {
  return apiRequest(`/stays/availability`, {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify({
      propertyId,
      checkInDate,
      checkOutDate,
      guests,
    }),
  });
}

export async function submitBookingReceipt(
  bookingId: string,
  payload: BookingReceiptRequest
): Promise<BookingResponse> {
  return apiRequest<BookingResponse>(`/bookings/${bookingId}/receipt`, {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(payload),
  });
}

export async function createBookingInquiry(
  payload: BookingInquiryRequest
): Promise<BookingInquiryResponse> {
  return apiRequest<BookingInquiryResponse>("/booking-inquiries/", {
    method: "POST",
    requiresAuth: false,
    optionalAuth: true,
    body: JSON.stringify(payload),
  });
}

/** FLOW-7: load a request by its reference (confirmation page, email links). No contact details come back. */
export async function getInquiryByReference(reference: string): Promise<BookingInquiryPublicView> {
  return apiRequest<BookingInquiryPublicView>(
    `/booking-inquiries/reference/${encodeURIComponent(reference)}`,
    { requiresAuth: false }
  );
}

/** FLOW-2: the signed-in customer's own requests. */
export async function listMyInquiries(): Promise<MyBookingInquiry[]> {
  return apiRequest<MyBookingInquiry[]>("/booking-inquiries/me", { requiresAuth: true });
}

/** Preview the exact cancellation refund policy (0%, 50%, 100%) before a guest confirms cancellation. */
export async function getBookingCancelPreview(
  reference: string,
  email: string
): Promise<BookingCancelPreview> {
  const params = new URLSearchParams({ email });
  return apiRequest<BookingCancelPreview>(
    `/booking-inquiries/reference/${encodeURIComponent(reference)}/cancel-preview?${params.toString()}`,
    { requiresAuth: false }
  );
}

/** FLOW-6: cancel a request. The email used to book proves ownership, so guests can cancel too. */
export async function cancelInquiry(reference: string, email: string): Promise<BookingInquiryPublicView> {
  return apiRequest<BookingInquiryPublicView>(
    `/booking-inquiries/reference/${encodeURIComponent(reference)}/cancel`,
    { method: "POST", requiresAuth: false, body: JSON.stringify({ email }) }
  );
}

/** FLOW-4: a custom-quote request (no cart, no payment). */
export async function createQuoteRequest(payload: QuoteRequestPayload): Promise<BookingInquiryResponse> {
  return apiRequest<BookingInquiryResponse>("/booking-inquiries/quote-request", {
    method: "POST",
    requiresAuth: false,
    optionalAuth: true,
    body: JSON.stringify(payload),
  });
}

/** FLOW-6: the signed-in customer's own transfers. */
export async function listMyTransportBookings(): Promise<MyTransportBooking[]> {
  return apiRequest<MyTransportBooking[]>("/transport/bookings/me", { requiresAuth: true });
}

/** Swaps the server's rate limit wording for a message a traveller can act on. */
async function withFriendlyRateLimit<T>(request: Promise<T>): Promise<T> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError && error.status === 429) {
      throw new ApiError(429, "Too many attempts just now. Please wait a minute and try again.");
    }
    throw error;
  }
}

export async function getTransportBookingByReference(reference: string): Promise<MyTransportBooking> {
  return withFriendlyRateLimit(
    apiRequest<MyTransportBooking>(`/transport/bookings/${encodeURIComponent(reference)}`, { requiresAuth: false })
  );
}

export async function cancelTransportBooking(reference: string, email: string): Promise<CancelTransportBookingResponse> {
  return withFriendlyRateLimit(
    apiRequest<CancelTransportBookingResponse>(`/transport/bookings/${encodeURIComponent(reference)}/cancel`, {
      method: "POST",
      requiresAuth: false,
      body: JSON.stringify({ email }),
    })
  );
}

export async function getTransportQuote(
  payload: TransportQuoteRequest
): Promise<TransportQuoteResponse> {
  return apiRequest<TransportQuoteResponse>("/transport/quote", {
    method: "POST",
    requiresAuth: false,
    body: JSON.stringify(payload),
  });
}

export async function createTransportBooking(
  payload: TransportBookingRequest
): Promise<TransportBookingResponse> {
  return apiRequest<TransportBookingResponse>("/transport/bookings", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(payload),
  });
}

export async function createPaymentCheckout(
  payload: PaymentCheckoutRequest,
  idempotencyKey?: string
): Promise<PaymentCheckoutResponse> {
  return apiRequest<PaymentCheckoutResponse>("/payments/checkout", {
    method: "POST",
    requiresAuth: false,
    optionalAuth: true,
    headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
    body: JSON.stringify(payload),
  });
}

export async function getPayLink(token: string): Promise<PayLinkSummary> {
  return apiRequest<PayLinkSummary>(`/payments/pay-link/${encodeURIComponent(token)}`, {
    requiresAuth: false,
  });
}

export async function startPayLinkCheckout(
  token: string,
  idempotencyKey?: string
): Promise<PaymentCheckoutResponse> {
  return apiRequest<PaymentCheckoutResponse>(`/payments/pay-link/${encodeURIComponent(token)}/checkout`, {
    method: "POST",
    requiresAuth: false,
    headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
  });
}

export async function getPaymentStatus(
  paymentId: string,
  email?: string
): Promise<PaymentStatusResponse> {
  const params = new URLSearchParams();
  if (email) params.set("email", email);
  const query = params.toString();

  return apiRequest<PaymentStatusResponse>(
    `/payments/${encodeURIComponent(paymentId)}/status${query ? `?${query}` : ""}`,
    { requiresAuth: false, optionalAuth: true }
  );
}

export async function searchTransportLocations(
  query: string
): Promise<TransportLocationSuggestion[]> {
  const params = new URLSearchParams({ q: query });

  return apiRequest<TransportLocationSuggestion[]>(
    `/transport/locations/search?${params.toString()}`,
    {
      method: "GET",
      requiresAuth: false,
    }
  );
}

export const TOUR_CATEGORIES_METADATA: Record<string, { name: string; slug: string; description: string; heroImage: string }> = {
  honeymoon: {
    name: "Honeymoon Tours",
    slug: "honeymoon-tours",
    description: "Romantic escapes designed for couples seeking paradise. Discover pristine beaches, luxury resorts, misty tea hills, scenic train rides, and unforgettable sunsets across Sri Lanka.",
    heroImage: "https://res.cloudinary.com/dzpcned7u/image/upload/v1784142042/couple_f8oorx.jpg",
  },
  wildlife: {
    name: "Wildlife & Fauna Tours",
    slug: "wildlife-fauna-tours",
    description: "Expert-guided encounters with Sri Lanka's extraordinary wildlife. Track leopards, witness the elephant gathering, observe blue whales, and explore the island's finest national parks.",
    heroImage: "https://images.unsplash.com/photo-1564760055775-d63b17a55c44?w=1600&h=900&fit=crop&auto=format",
  },
  family: {
    name: "Family Tours",
    slug: "family-tours",
    description: "Fun-filled adventures crafted for families of all ages. Wildlife safaris, cultural wonders, beach days, and experiences that create lasting memories for every member of the family.",
    heroImage: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1600&h=900&fit=crop&auto=format",
  },
  cultural: {
    name: "Cultural & Heritage Tours",
    slug: "cultural-tours",
    description: "Journey through ancient kingdoms and UNESCO heritage sites. Sacred temples, rock fortresses, colonial architecture, and living traditions across 2,500 years of civilisation.",
    heroImage: "https://images.unsplash.com/photo-1608485168791-b88943c5c1c9?w=1600&h=900&fit=crop&auto=format",
  },
  wellness: {
    name: "Wellness & Ayurvedic Tours",
    slug: "wellness-tours",
    description: "Rejuvenate mind, body, and soul with authentic Ayurvedic treatments, yoga retreats, and serene natural settings. Sri Lanka's ancient healing traditions in their most beautiful context.",
    heroImage: "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=1600&h=900&fit=crop&auto=format",
  },
  adventure: {
    name: "Adventure Tours",
    slug: "adventure-tours",
    description: "Thrill-seeking experiences across Sri Lanka's dramatic landscapes. White water rafting, rock climbing, surfing, mountain trekking, and diving across a tropical island built for adventure.",
    heroImage: "https://images.unsplash.com/photo-1551632811-561732d1e306?w=1600&h=900&fit=crop&auto=format",
  },
  beach: {
    name: "Beach Tours",
    slug: "beach-tours",
    description: "Sun, sand, and sea along Sri Lanka's finest coastlines. Golden beaches, coral reefs, surf breaks, colonial ports, and coastal sunsets that define the tropical escape.",
    heroImage: "https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=1600&h=900&fit=crop&auto=format",
  },
  "hill-country": {
    name: "Hill Country Tours",
    slug: "hill-country-tours",
    description: "Discover Sri Lanka's misty mountains, emerald tea gardens, scenic train journeys, waterfalls, and charming highland towns.",
    heroImage: "https://images.unsplash.com/photo-1585171328560-947fbd92d6f0?w=1600&h=900&fit=crop&auto=format",
  },
};

function shimListingToPackage(listing: any) {
  const tourDetail = listing.tour_detail || listing.tourDetail || {};
  const coverUrl =
    listing.cover_image?.url ||
    listing.cover_image?.secure_url ||
    listing.gallery?.[0]?.url ||
    listing.gallery?.[0]?.secure_url ||
    "";

  const galleryUrls = (listing.gallery || [])
    .map((m: any) => m.url || m.secure_url)
    .filter(Boolean);

  const days = tourDetail.duration_days || 1;
  const nights = Math.max(0, days - 1);
  const durationLabel = `${days} Days / ${nights} Nights`;

  const destinationNames: string[] = tourDetail.route_summary
    ? String(tourDetail.route_summary)
        .split(/\s*(?:•|→|->|\|)\s*/)
        .map((s: string) => s.trim())
        .filter(Boolean)
    : listing.destination?.name
    ? [String(listing.destination.name).trim()]
    : [];
  const destinationObjects = destinationNames.map((name) => ({ name }));
  const includedItems: any[] = Array.isArray(tourDetail.included_items) ? tourDetail.included_items : [];
  const includesAirportTransfer =
    typeof tourDetail.airport_transfer_included === "boolean"
      ? tourDetail.airport_transfer_included
      : typeof tourDetail.airportTransferIncluded === "boolean"
      ? tourDetail.airportTransferIncluded
      : includedItems.some((item) => {
          const text = typeof item === "string" ? item : String(item?.title || item?.name || item?.text || "");
          return /airport/i.test(text);
        });
  const isPrivateTour = tourDetail.private_available !== false;
  const tourType = tourDetail.private_available === false ? "Small Group Tour" : "Private Tour";

  const languages: string[] = Array.isArray(tourDetail.languages)
    ? tourDetail.languages.map((l: any) => String(l || "").trim()).filter(Boolean)
    : [];
  const guideType =
    languages.length > 0
      ? `${languages.join(", ")}-speaking guide`
      : "English-speaking chauffeur guide";

  const cid = tourDetail.category_id || "adventure";
  const catMeta = TOUR_CATEGORIES_METADATA[cid];
  const formattedCid = String(cid)
    .split(/[-_ ]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
  const categoryName = catMeta?.name || formattedCid;

  const additionalCategories: string[] = Array.isArray(tourDetail.additional_categories)
    ? tourDetail.additional_categories
    : Array.isArray(tourDetail.additionalCategories)
    ? tourDetail.additionalCategories
    : [];

  const whatToBring: string[] = Array.isArray(tourDetail.what_to_bring)
    ? tourDetail.what_to_bring
    : Array.isArray(tourDetail.whatToBring)
    ? tourDetail.whatToBring
    : [];

  const startLocation =
    listing.startLocation ||
    tourDetail.start_location ||
    (destinationNames.length > 0 ? destinationNames[0] : null);
  const endLocation =
    listing.endLocation ||
    tourDetail.end_location ||
    (destinationNames.length > 0 ? destinationNames[destinationNames.length - 1] : null);

  const pricingConfig = tourDetail.pricing_config || tourDetail.pricingConfig || null;
  const enabledHotelTiers: any[] = Array.isArray(pricingConfig?.hotelTiers || pricingConfig?.hotel_tiers)
    ? (pricingConfig.hotelTiers || pricingConfig.hotel_tiers).filter((ht: any) => ht && ht.enabled !== false)
    : [];
  const primaryTierList: any[] =
    enabledHotelTiers.length > 0
      ? enabledHotelTiers[0].paxTiers || enabledHotelTiers[0].pax_tiers || []
      : pricingConfig?.paxTiers || pricingConfig?.pax_tiers || [];
  const tierPrices: number[] = Array.isArray(primaryTierList)
    ? primaryTierList
        .map((t: any) => Number(t?.pricePerPerson ?? t?.price_per_person))
        .filter((n: number) => Number.isFinite(n) && n > 0)
    : [];
  const twoPaxTier = Array.isArray(primaryTierList)
    ? primaryTierList.find((t: any) => {
        const minP = Number(t?.minPax ?? t?.min_pax);
        const maxP = t?.maxPax ?? t?.max_pax;
        return minP <= 2 && (maxP === null || maxP === undefined || Number(maxP) >= 2);
      })
    : null;
  const computedBasePrice =
    Number(twoPaxTier?.pricePerPerson ?? twoPaxTier?.price_per_person) ||
    (tierPrices.length > 0 ? Math.min(...tierPrices) : 0) ||
    Number(listing.from_price?.amount || 0) ||
    Number(listing.variants?.[0]?.pricing?.amount || 0) ||
    0;

  return {
    ...listing,
    id: listing.id,
    slug: listing.slug || listing.id,
    title: listing.title || "",
    name: listing.title || "",
    subtitle: listing.description || "",
    overview: listing.description || "",
    card_image: coverUrl,
    hero_image: coverUrl,
    cardImage: coverUrl,
    heroImage: coverUrl,
    gallery: galleryUrls.length > 0 ? galleryUrls : coverUrl ? [coverUrl] : [],
    structuredItinerary: tourDetail.itinerary || [],
    nights,
    days,
    duration: days,
    durationObject: {
      days,
      nights,
      label: durationLabel,
    },
    durationLabel,
    route: tourDetail.route_summary || listing.destination?.name || "",
    startLocation,
    endLocation,
    destinations: destinationObjects,
    signatureDestinations: destinationNames,
    quickFacts: {
      privateTour: isPrivateTour,
      airportTransferIncluded: includesAirportTransfer,
    },
    pickupLocation: tourDetail.pickup_location || null,
    dropoffLocation: tourDetail.dropoff_location || null,
    meetingPoint: tourDetail.meeting_point ?? tourDetail.meetingPoint ?? null,
    pickupAvailable: Boolean(tourDetail.pickup_available ?? tourDetail.pickupAvailable),
    dropoffAvailable: Boolean(tourDetail.dropoff_available ?? tourDetail.dropoffAvailable),
    pickupNotes: tourDetail.pickup_notes ?? tourDetail.pickupNotes ?? null,
    dropoffNotes: tourDetail.dropoff_notes ?? tourDetail.dropoffNotes ?? null,
    groupSizeMin: tourDetail.group_size_min ?? tourDetail.groupSizeMin ?? null,
    groupSizeMax: tourDetail.group_size_max ?? tourDetail.groupSizeMax ?? null,
    whatToBring,
    childPolicy: tourDetail.child_policy ?? tourDetail.childPolicy ?? null,
    accessibilityInfo: tourDetail.accessibility_info ?? tourDetail.accessibilityInfo ?? null,
    cancellationPolicy: tourDetail.cancellation_policy ?? tourDetail.cancellationPolicy ?? null,
    extraDetails: tourDetail.extra_details ?? tourDetail.extraDetails ?? {},
    languages,
    tripStyle: tourDetail.difficulty_level || "Private Tour",
    audienceTag: tourDetail.difficulty_level || categoryName || "Private Tour",
    tourType,
    guideType,
    category: categoryName,
    categoryId: cid,
    categoryName,
    additionalCategories,
    basePrice: computedBasePrice,
    base_price: computedBasePrice,
    pricingConfig,
    base_currency: pricingConfig?.currency || listing.from_price?.currency || listing.base_currency || "LKR",
    includes: tourDetail.included_items || [],
    included: tourDetail.included_items || [],
    excludes: tourDetail.excluded_items || [],
    excluded: tourDetail.excluded_items || [],
    highlights: tourDetail.itinerary_highlights || [],
    itinerary: tourDetail.itinerary || [],
  };
}

export async function getClientPackages(): Promise<any[]> {
  const res = await searchListings({ listing_type: "tour", per_page: 100 } as any);
  return (res.listings || []).map(shimListingToPackage);
}

export async function getClientPackageById(
  packageId: string
): Promise<any> {
  const listing = await getListingById(packageId);
  return shimListingToPackage(listing);
}

export async function getClientTourCategories(): Promise<any[]> {
  const packages = await getClientPackages();
  
  const grouped: Record<string, any[]> = {};
  for (const pkg of packages) {
    const cid = pkg.categoryId || "adventure";
    if (!grouped[cid]) grouped[cid] = [];
    grouped[cid].push(pkg);
  }
  
  // Prioritize canonical order of the 8 categories
  const canonicalOrder = [
    "honeymoon",
    "wildlife",
    "family",
    "cultural",
    "wellness",
    "adventure",
    "beach",
    "hill-country",
  ];

  const result: any[] = [];
  const processedCids = new Set<string>();

  for (const cid of canonicalOrder) {
    const meta = TOUR_CATEGORIES_METADATA[cid];
    const pkgs = grouped[cid] || [];
    processedCids.add(cid);

    result.push({
      id: cid,
      name: meta?.name || cid,
      slug: meta?.slug || `${cid}-tours`,
      description: meta?.description || "",
      heroImage: meta?.heroImage || pkgs[0]?.card_image || "",
      packages: pkgs,
    });
  }

  // Include any custom categories created via Admin Portal
  for (const [cid, pkgs] of Object.entries(grouped)) {
    if (!processedCids.has(cid)) {
      const formattedName = cid
        .split(/[-_ ]+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(" ");

      result.push({
        id: cid,
        name: formattedName,
        slug: `${cid}-tours`,
        description: `Curated ${formattedName} in Sri Lanka.`,
        heroImage: pkgs[0]?.card_image || "",
        packages: pkgs,
      });
    }
  }

  return result;
}

export async function getClientTourPackageBySlug(
  slug: string
): Promise<any> {
  return await getClientPackageById(slug);
}

// Client Notification Services
export async function getMyNotifications(
  limit: number = 20,
  offset: number = 0
): Promise<ClientNotificationListResponse> {
  const params = new URLSearchParams({
    limit: limit.toString(),
    offset: offset.toString(),
  });

  return apiRequest<ClientNotificationListResponse>(
    `/notifications/?${params.toString()}`,
    {
      method: "GET",
      requiresAuth: true,
    }
  );
}

export async function markNotificationRead(
  notificationId: string
): Promise<ClientNotification> {
  return apiRequest<ClientNotification>(
    `/notifications/${notificationId}/read`,
    {
      method: "PATCH",
      requiresAuth: true,
    }
  );
}

export async function markAllNotificationsRead(): Promise<{ message: string; updated_count: number }> {
  return apiRequest<{ message: string; updated_count: number }>(
    `/notifications/read-all`,
    {
      method: "PATCH",
      requiresAuth: true,
    }
  );
}

export async function getNotificationConfirmationPreview(
  notificationId: string
): Promise<BookingConfirmationPreview> {
  return apiRequest<BookingConfirmationPreview>(
    `/notifications/${notificationId}/confirmation-preview`,
    {
      method: "GET",
      requiresAuth: true,
    }
  );
}