import type { ClientRole, ServerRole } from "@/lib/roles";

/** What the API sends for `role`: the server enum, uppercase. Use `toClientRole` (lib/roles) for UI checks. */
export type UserRole = ServerRole;
export type { ClientRole };
export type ListingType = "hotel" | "tour" | "safari" | "transfer" | "experience";
export type CurrencyCode = "LKR" | "USD" | "EUR" | "GBP" | "AUD" | "INR" | "CNY";
export type BookingUnit =
  | "per_person"
  | "per_group"
  | "per_vehicle"
  | "per_room"
  | "per_day"
  | "per_seat"
  | "per_package";
/**
 * The cart / checkout intent a TripContext line carries. NOT the persisted booking state:
 * for that see `BookingLifecycleStatus` below, which mirrors the server enum
 * (pending, confirmed, cancelled, completed, expired, refunded).
 */
export type BookingStatus =
  | "pending_payment"
  | "pay_at_property"
  | "confirmed"
  | "cancelled"
  | "completed";

export interface UserResponse {
  id: string;
  email: string;
  full_name: string;
  country: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ListingDestination {
  id: string;
  name: string;
  destination_type: "city" | "airport" | "attraction" | string;
  latitude: number;
  longitude: number;
}

export interface HotelDetailResponse {
  id: string;
  property_type: string | null;
  star_rating: number | null;
  check_in_time: string | null;
  check_out_time: string | null;
  child_policy: string | null;
  property_name: string | null;
  short_location: string | null;
  address_line_1: string | null;
  address_line_2: string | null;
  city: string | null;
  district: string | null;
  postal_code: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  website: string | null;
  google_map_url: string | null;
  amenities: string[] | null;
  languages_spoken: string[] | null;
  room_count: number | null;
  max_guest_capacity: number | null;
  meal_plans: string[] | null;
  parking_available: boolean | null;
  wifi_available: boolean | null;
  pets_allowed: boolean | null;
  smoking_policy: string | null;
  cancellation_policy: string | null;
  extra_bed_policy: string | null;
  check_in_notes: string | null;
  check_out_notes: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface TourDetailResponse {
  id: string;
  duration_days: number | null;
  route_summary: string | null;
  meeting_point: string | null;
  category_id?: string | null;
  additional_categories?: string[] | null;
  itinerary_highlights: string[] | null;
  itinerary?: any[] | null;
  included_items: string[] | null;
  excluded_items: string[] | null;
  languages: string[] | null;
  difficulty_level: string | null;
  group_size_min: number | null;
  group_size_max: number | null;
  private_available: boolean | null;
  pickup_available: boolean | null;
  dropoff_available: boolean | null;
  pickup_notes: string | null;
  dropoff_notes: string | null;
  start_time: string | null;
  end_time: string | null;
  cancellation_policy: string | null;
  what_to_bring: string[] | null;
  child_policy: string | null;
  accessibility_info: string | null;
  pricing_config?: Record<string, any> | null;
  extra_details?: Record<string, any> | null;
  created_at?: string;
  updated_at?: string;
}

export interface SafariDetailResponse {
  id: string;
  national_park: string | null;
  safari_type: string | null;
  duration_minutes: number | null;
  guide_included: boolean | null;
  pickup_supported: boolean | null;
  start_time: string | null;
  end_time: string | null;
  included_items: string[] | null;
  excluded_items: string[] | null;
  languages: string[] | null;
  difficulty_level: string | null;
  age_restriction: string | null;
  private_available: boolean | null;
  group_size_min: number | null;
  group_size_max: number | null;
  pickup_notes: string | null;
  what_to_bring: string[] | null;
  cancellation_policy: string | null;
  accessibility_info: string | null;
  best_season: string | null;
  wildlife_highlights: string[] | null;
  extra_details?: Record<string, any> | null;
  created_at?: string;
  updated_at?: string;
}

export interface TransferDetailResponse {
  id: string;
  origin_type: string | null;
  destination_type: string | null;
  vehicle_policy: string | null;
  vehicle_types: string[] | null;
  max_passengers: number | null;
  max_luggage: number | null;
  air_conditioned: boolean | null;
  meet_and_greet_included: boolean | null;
  child_seats_available: boolean | null;
  pickup_instructions: string | null;
  dropoff_instructions: string | null;
  operating_start_time: string | null;
  operating_end_time: string | null;
  estimated_duration_minutes: number | null;
  route_notes: string | null;
  included_items: string[] | null;
  excluded_items: string[] | null;
  cancellation_policy: string | null;
  waiting_time_policy: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ActivityDetailResponse {
  id: string;
  activity_type: string | null;
  duration_minutes: number | null;
  meeting_point: string | null;
  start_time: string | null;
  end_time: string | null;
  included_items: string[] | null;
  excluded_items: string[] | null;
  languages: string[] | null;
  difficulty_level: string | null;
  age_restriction: string | null;
  private_available: boolean | null;
  group_size_min: number | null;
  group_size_max: number | null;
  pickup_supported: boolean | null;
  pickup_notes: string | null;
  what_to_bring: string[] | null;
  cancellation_policy: string | null;
  accessibility_info: string | null;
  highlights: string[] | null;
  availability_notes: string | null;
  extra_details?: Record<string, any> | null;
  created_at?: string;
  updated_at?: string;
}

export interface MediaSummary {
  id: string;
  url: string;
  alt_text: string | null;
}

export interface MediaGalleryItem {
  id: string;
  url: string;
  alt_text: string | null;
  sort_order: number | null;
  is_primary: boolean;
  width: number | null;
  height: number | null;
  format: string | null;
}

export interface ListingVariantPricingResponse {
  amount: number;
  currency: CurrencyCode;
  priority: number;
}

export interface ListingFromPriceResponse extends ListingVariantPricingResponse {
  variant_id: string;
  variant_name: string;
  booking_unit: BookingUnit;
}

export interface ListingVariantResponse {
  id: string;
  name: string;
  booking_unit: BookingUnit;
  capacity_min: number | null;
  capacity_max: number | null;
  is_default: boolean;
  pricing: ListingVariantPricingResponse | null;
}

export interface ListingResponse {
  id: string;
  listing_type: ListingType;
  destination_id: string;
  title: string;
  description: string | null;
  status: string;
  destination: ListingDestination;
  is_active: boolean;
  slug: string;
  latitude: number | null;
  longitude: number | null;
  base_currency: CurrencyCode;
  hotel_detail: HotelDetailResponse | null;
  tour_detail: TourDetailResponse | null;
  safari_detail: SafariDetailResponse | null;
  transfer_detail: TransferDetailResponse | null;
  activity_detail: ActivityDetailResponse | null;
  variants: ListingVariantResponse[];
  from_price: ListingFromPriceResponse | null;
  average_rating?: number | null;
  review_count?: number | null;
  cover_image: MediaSummary | null;
  gallery: MediaGalleryItem[];
  created_at: string;
  updated_at: string;
}

export interface ListingSearchRequest {
  listing_type?: ListingType;
  destination_id?: string;
  location?: string;
  title?: string;
  base_currency?: CurrencyCode;
  status?: string;
  is_active?: boolean;
  start_date?: string;
  end_date?: string;
  adults?: number;
  children?: number;
  rooms?: number;
  page?: number;
  per_page?: number;
}

export interface ListingsPaginatedResponse {
  listings: ListingResponse[];
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
}

export interface GuestReviewResponse {
  id: string;
  listing_id: string;
  author: string;
  quote: string;
  title?: string | null;
  rating?: number;
  category_ratings?: Record<string, number> | null;
  verified?: boolean;
  status?: string;
  booking_reference?: string | null;
  listing_title?: string | null;
  vendor_reply?: string | null;
  vendor_replied_at?: string | null;
  created_at?: string | null;
}

export interface GuestReviewCreateRequest {
  listing_id: string;
  rating: number;
  title?: string;
  comment?: string;
  category_ratings?: Record<string, number>;
  booking_reference?: string;
  inquiry_id?: string;
  booking_id?: string;
}

export interface EligibleReviewBooking {
  listing_id: string;
  listing_title: string;
  booking_reference: string;
  inquiry_id?: string | null;
  booking_id?: string | null;
  travel_date?: string | null;
  already_reviewed: boolean;
  existing_review_id?: string | null;
  existing_rating?: number | null;
}

export interface MyReviewsResponse {
  reviews: GuestReviewResponse[];
  eligible_bookings: EligibleReviewBooking[];
}

export interface ListingReviewEligibilityResponse {
  listing_id: string;
  can_review: boolean;
  already_reviewed: boolean;
  eligible_bookings: EligibleReviewBooking[];
  reason?: string | null;
}

export interface ReviewMetricResponse {
  id: string;
  listing_id: string;
  label: string;
  score: number;
}

export interface ListingAddOnResponse {
  id: string;
  listing_id: string;
  room_id?: string | null;
  name: string;
  description?: string | null;
  price: number;
  base_currency: CurrencyCode;
  is_active?: boolean;
}

export type PaymentMethod = "pay_at_property" | "bank_transfer" | "online";

export interface BookingItemCreatePayload {
  listing_id: string;
  variant_id: string;
  travel_date: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export interface BookingCreateRequest {
  /**
   * The server derives the booking owner from the authenticated Clerk token;
   * BookingCreate no longer exposes a user_id field, so anything sent here is
   * ignored. Left optional only so existing call sites keep compiling.
   */
  user_id?: string;
  payment_method?: PaymentMethod;
  guest_name?: string;
  guest_email?: string;
  guest_phone?: string;
  special_requests?: string;
  check_in_date?: string;
  check_out_date?: string;
  booking_items: BookingItemCreatePayload[];
}

/**
 * Booking lifecycle states, mirroring the server's BookingStatus enum
 * (app/models/enum.py). Kept as a union rather than `string` so the status
 * pill styling in the account page is exhaustive over the real set.
 *
 * NOT the same thing as `BookingStatus` above: that one is the cart/payment
 * intent vocabulary TripContext uses ("pending_payment", "pay_at_property")
 * and does not correspond to the persisted booking record's state.
 */
export type BookingLifecycleStatus =
  | "pending"
  | "confirmed"
  | "cancelled"
  | "completed"
  | "expired"
  | "refunded";

/** Mirrors the server's PaymentTransactionStatus enum (app/models/enum.py). */
export type PaymentTransactionStatus =
  | "pending"
  | "succeeded"
  | "failed"
  | "refunded"
  | "cancelled"
  | "not_required";

export interface BookingTravelerResponse {
  id: string;
  first_name: string;
  last_name: string;
  age: number;
  nationality: string | null;
  passport_no: string | null;
  special_notes: string | null;
}

export interface BookingItemResponse {
  id: string;
  listing_id: string;
  variant_id: string;
  travel_date: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  travelers: BookingTravelerResponse[];
  selected_rooms?: unknown[] | null;
}

/**
 * Full booking record as returned by GET /bookings/me, GET /bookings/{id} and
 * POST /bookings/ — mirrors the server's BookingResponse (BookingBase + items
 * + timestamps) in app/schemas/booking_schema.py.
 *
 * `total_amount` arrives as a JSON string because the column is a SQL Decimal
 * and pydantic serialises Decimal as a string; `payment_status` and `status`
 * are widened with `(string & {})` so an unrecognised server value still
 * type-checks rather than breaking the build.
 */
export interface BookingResponse {
  id: string;
  booking_reference: string | null;
  user_id: string;
  status: BookingLifecycleStatus | (string & {});
  payment_method: PaymentMethod;
  payment_status: PaymentTransactionStatus | (string & {});
  total_amount: string | number;
  currency: CurrencyCode | (string & {});
  booked_at: string | null;
  guest_name: string | null;
  guest_email: string | null;
  guest_phone: string | null;
  special_requests: string | null;
  booking_items: BookingItemResponse[];
  created_at: string;
  updated_at: string;
}

/** Item kinds the wishlist accepts (server: WishlistItemType). */
export type WishlistItemType = "tour_package" | "destination";

/**
 * GET /wishlist returns two buckets of raw rows: `packages` from the Packages
 * table and `destinations` from the Listings table. The server types them as
 * `list[dict]` and selects "*", so the columns are not contractually fixed —
 * hence `Record<string, unknown>` here and tolerant readers at the call site.
 */
export interface FullWishlistResponse {
  packages: Record<string, unknown>[];
  destinations: Record<string, unknown>[];
}

export interface WishlistToggleRequest {
  item_id: string;
  item_type: WishlistItemType;
}

export interface WishlistToggleResponse {
  status: string;
}

export interface NightlyAvailability {
  date: string;
  available_units: number;
  total_units: number;
  booked_units: number;
  blocked_units: number;
  price: number | null;
  status: string;
}

export interface ListingAvailabilityResponse {
  listing_id: string;
  start_date: string;
  end_date: string;
  nights: NightlyAvailability[];
}

export interface BookingReceiptRequest {
  receipt_reference: string;
  notes?: string;
}

export interface PackageItineraryDay {
  day: number;
  title: string;
  description: string;
  overnight?: string;
  meals?: string[] | null;
  activities?: string[] | null;
}

export interface PackageAddOnDetail {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
}

export interface PackageDestinationStop {
  id?: string | null;
  name: string;
  order?: number | null;
}

export interface PackageQuickFacts {
  airportTransferIncluded?: boolean;
  boardBasis?: string | null;
  hotelCategory?: string | null;
  privateTour?: boolean;
  bestFor: string[];
  transportMode?: string | null;
}

export interface PackageDayAccommodation {
  listingId?: string | null;
  hotelName?: string | null;
  roomType?: string | null;
  mealBasis?: string | null;
  note?: string | null;
}

export interface PackageDayMedia {
  url: string;
  altText?: string | null;
}

export interface PackageDayBlock {
  id?: string | null;
  type: "arrival" | "transfer" | "sightseeing" | "activity" | "safari" | "hotel" | "meal" | "leisure" | "departure" | "info";
  title: string;
  description?: string | null;
  linkedListingId?: string | null;
  linkedListingCategory?: "stay" | "tour" | "activity" | "transfer" | null;
  startTime?: string | null;
  endTime?: string | null;
  durationMinutes?: number | null;
  fromLabel?: string | null;
  toLabel?: string | null;
  badges: string[];
}

export interface StructuredPackageDay {
  day: number;
  dateLabel?: string | null;
  title: string;
  destination?: string | null;
  transferLabel?: string | null;
  overview?: string | null;
  description?: string | null;
  overnight?: string | null;
  meals?: string[] | null;
  activities?: string[] | null;
  accommodation?: PackageDayAccommodation | null;
  blocks?: PackageDayBlock[];
  media?: PackageDayMedia[];
}

export interface PackageListingRef {
  listingId: string;
  listingCategory: "stay" | "tour" | "activity" | "transfer";
  role: "overnight" | "transfer" | "activity" | "highlight";
}

export interface PackageResponse {
  id: string;
  name: string;
  summary: string | null;
  description: string;
  duration: number;
  nights: number | null;
  route: string;
  startLocation: string | null;
  endLocation: string | null;
  tripStyle: string | null;
  basePrice: number;
  image?: string | null;
  category: string;
  categoryId?: string;
  categoryName?: string;
  additionalCategories?: string[];
  tourType?: string;
  guideType?: string;
  languages?: string[];
  meetingPoint?: string | null;
  pickupAvailable?: boolean;
  dropoffAvailable?: boolean;
  pickupNotes?: string | null;
  dropoffNotes?: string | null;
  groupSizeMin?: number | null;
  groupSizeMax?: number | null;
  whatToBring?: string[];
  childPolicy?: string | null;
  accessibilityInfo?: string | null;
  cancellationPolicy?: string | null;
  extraDetails?: Record<string, any>;
  includes: string[];
  exclusions: string[];
  highlights: string[];
  quickFacts: PackageQuickFacts;
  destinations: PackageDestinationStop[];
  itinerary: PackageItineraryDay[];
  structuredItinerary: StructuredPackageDay[];
  listingRefs: PackageListingRef[];
  addOns: string[];
  addOnDetails: PackageAddOnDetail[];
  isActive: boolean;
  cover_image: MediaSummary | null;
  gallery: MediaGalleryItem[];
}

// Manual Auth Types
export interface VerifyUsernameRequest {
  email: string;
}

export interface SendVerificationRequest {
  email: string;
}

export interface VerifyCodeRequest {
  email: string;
  code: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  user_exists?: boolean;
}

// Booking Inquiry Types
export interface BookingInquiryRequest {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationality?: string;
  emergencyContact?: string;
  numberOfTravelers: number;
  specialRequests?: string;
  cartItems: Array<{
    listingId: string;
    title: string;
    travelDate?: string;
    travelDateEnd?: string;
    travelDateRaw?: string;
    travelCount: number;
    adultCount?: number;
    childCount?: number;
    childPrice?: number;
    selectedAddOns?: Array<{
      id: string;
      name: string;
      price: number;
      quantity: number;
    }>;
    price: number;
    baseCurrency: string;
    ratePlan?: "standard" | "non_refundable";
    passengers?: number;
    jeepCount?: number;
    selectedTimeSlot?: string;
    variantId?: string;
    variantName?: string;
    bookingUnit?: BookingUnit;
    selectedRooms?: Array<{
      roomId: string;
      roomTypeId?: string;
      roomName: string;
      qty: number;
      price: number;
      ratePlan?: "standard" | "non_refundable";
    }>;
  }>;
  /** How the guest intends to pay (FLOW-1): a real field, no longer text inside specialRequests. */
  paymentMethod?: PaymentMethodValue;
  /** Sent for backwards compatibility; recomputed server-side from the cart lines (FLOW-3). */
  subtotal?: number;
  total?: number;
  currency?: string;
}

export type PaymentMethodValue = "pay_at_property" | "bank_transfer" | "online";

export type InquiryStatus =
  | "pending_contact"
  | "contacted"
  | "quoted"
  | "converted_to_booking"
  | "cancelled";

export interface BookingCancelPreview {
  has_online_payment: boolean;
  payment_status: string | null;
  paid_amount: number;
  currency: string;
  refund_amount: number;
  refund_percent: number;
  policy_tag: string;
  is_non_refundable: boolean;
  summary: string;
}

export interface BookingInquiryResponse {
  id: string;
  reference: string;
  createdAt: string;
  status: InquiryStatus;
  /** Server-computed amounts (FLOW-3). */
  subtotal?: number;
  taxes?: number;
  total?: number;
  currency?: string;
  paymentMethod?: PaymentMethodValue | null;
}

/** One request as the customer sees it: from GET /booking-inquiries/reference/{ref} (no contact details). */
export interface BookingInquiryPublicView {
  id: string;
  reference: string;
  status: InquiryStatus;
  created_at: string;
  firstName: string;
  numberOfTravelers: number;
  cartItems: Array<{
    listingId: string;
    title: string;
    type?: string | null;
    travelDate?: string | null;
    travelDateEnd?: string | null;
    travelCount: number;
    childPrice?: number;
    price: number;
    baseCurrency: string;
    bookingUnit?: string | null;
    booking_unit?: string | null;
    variantName?: string | null;
    selectedTimeSlot?: string | null;
    jeepCount?: number | null;
    passengers?: number | null;
    adultCount?: number | null;
    childCount?: number | null;
    selectedAddOns?: Array<{ id?: string; name?: string; price?: number; quantity?: number }> | null;
    hotelTierId?: string | null;
    hotelTierName?: string | null;
    roomAllocation?: Record<string, number> | null;
    selectedRooms?: Array<{ roomName?: string; qty?: number }> | null;
  }>;
  subtotal: number;
  taxes: number;
  total: number;
  currency: string;
  paymentMethod?: PaymentMethodValue | null;
  payment_status?: string | null;
}

/** An inquiry from GET /booking-inquiries/me (the signed-in customer's own). */
export interface MyBookingInquiry {
  id: string;
  reference: string;
  status: InquiryStatus;
  created_at: string;
  email: string;
  cartItems: BookingInquiryPublicView["cartItems"];
  subtotal: number;
  total: number;
  currency: string;
  paymentMethod?: PaymentMethodValue | null;
  payment_status?: string | null;
  numberOfTravelers: number;
}

export interface MyTransportBooking {
  id: string;
  booking_reference: string;
  customer_email: string;
  pickup_location: string;
  destination_location: string;
  travel_date: string;
  pickup_time: string;
  passengers_count: number;
  total_price: number | string;
  currency: string;
  booking_status: string;
  payment_status: string;
  assignment_status?: string;
}

export interface CancelTransportBookingResponse extends MyTransportBooking {
  /** Set only when this cancel could not refund or release the money. */
  refund_warning: string | null;
}

export interface QuoteRequestPayload {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationality?: string;
  numberOfTravelers: number;
  listingId: string;
  listingTitle: string;
  preferredDate?: string;
  message?: string;
  currency?: string;
}

export interface TransportQuoteRequest {
  pickup_location: string;
  destination_location: string;
  travel_date: string;
  pickup_time: string;
  pickup_lat?: number;
  pickup_lng?: number;
  destination_lat?: number;
  destination_lng?: number;
}

export interface TransportLocationSuggestion {
  label: string;
  lat: number;
  lng: number;
  place_id: string | null;
  city: string | null;
  district: string | null;
  country: string | null;
}

export interface TransportVehicleEstimate {
  category_id: string;
  category_name: string;
  category_slug?: string | null;
  image_url: string | null;
  passenger_capacity: number;
  luggage_capacity: number;
  features: string[];
  base_fare: number;
  price_per_km: number;
  route_price: number;
  surcharges: number;
  total_price: number;
  currency: string;
}

export interface TransportBookingRequest {
  vehicle_category_id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  customer_country?: string;
  pickup_location: string;
  pickup_lat?: number;
  pickup_lng?: number;
  destination_location: string;
  destination_lat?: number;
  destination_lng?: number;
  /* The server works out the distance and price itself and ignores these. */
  distance_km?: number;
  estimated_duration_minutes?: number;
  travel_date: string;
  pickup_time: string;
  passengers_count: number;
  luggage_count: number;
  special_requests?: string;
  base_fare?: number;
  price_per_km?: number;
  route_price?: number;
  extra_charges?: number;
  total_price?: number;
  currency?: string;
}

export interface TransportBookingResponse {
  id: string;
  booking_reference: string;
  booking_status: string;
  payment_status: string;
  /** The fare the server saved, as a decimal string such as "67.50". */
  total_price: string;
  currency: string;
}

export interface PaymentCheckoutRequest {
  target_type: "transport_booking" | "booking_inquiry";
  target_id: string;
  booking_reference?: string;
  customer_email?: string;
  /** What the customer was shown; the server rejects the checkout if its own price differs. */
  expected_amount?: number;
}

export interface PaymentCheckoutResponse {
  payment_id: string;
  order_id: string;
  url: string;
  method: string;
  fields: Record<string, string>;
  amount: number | string;
  currency: string;
}

export type PaymentStatusValue =
  | "initiated"
  | "pending"
  | "authorized"
  | "succeeded"
  | "failed"
  | "cancelled"
  | "chargedback"
  | "voided"
  | "refunded"
  | "partially_refunded";

export interface PaymentStatusResponse {
  payment_id: string;
  order_id: string;
  status: PaymentStatusValue;
  amount: number | string;
  currency: string;
  payment_mode?: "charge" | "hold" | string;
  hold_expires_at?: string | null;
  void_reason?: string | null;
  refunded_amount?: number | string | null;
  refund_reason?: string | null;
}

export interface PayLinkLine {
  title: string;
  start: string;
  end?: string | null;
  nights: number;
  rooms: { name: string; qty: number }[];
  travelers: number;
  total: number | string;
}

/** What the emailed "pay for your stay" page shows. `state` says whether it can be paid right now. */
export interface PayLinkSummary {
  reference: string;
  customer_name: string;
  customer_email: string;
  state: "ready" | "paid" | "held" | "cancelled" | "not_approved" | "unavailable";
  message?: string | null;
  amount?: number | string | null;
  currency?: string | null;
  subtotal?: number | string | null;
  taxes?: number | string | null;
  lines: PayLinkLine[];
}

export interface TransportQuoteResponse {
  pickup_location: string;
  destination_location: string;
  distance_km: number;
  duration_minutes: number;
  estimates: TransportVehicleEstimate[];
}

// Client Notification Types
export type NotificationType = 
  | "booking_confirmed" 
  | "booking_cancelled" 
  | "booking_quoted";

export interface ClientNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  reference: string | null;
  bookingInquiryId: string | null;
  isRead: boolean;
  createdAt: string;
  payload: Record<string, any>;
}

export interface ClientNotificationListResponse {
  items: ClientNotification[];
  unreadCount: number;
  total: number;
}

export interface BookingConfirmationCustomer {
  name: string;
  email: string;
  phone: string;
  nationality: string;
}

export interface BookingConfirmationItem {
  title: string;
  listingId: string;
  type: string;
  travelDate: string | null;
  travelers: number;
  price: number;
  currency: string;
}

export interface BookingConfirmationPreview {
  reference: string;
  status: string;
  customer: BookingConfirmationCustomer;
  items: BookingConfirmationItem[];
  subtotal: number;
  total: number;
  currency: string;
  specialRequests: string | null;
  confirmedAt: string | null;
  updatedAt: string;
  support: {
    email: string;
    phone?: string;
  };
  nextSteps: string[];
  importantNotes: string[];
}

export interface StayAmenityResponse {
  id: string;
  name: string;
  value: boolean | string | number | any[] | Record<string, any> | null;
  category: string | null;
  valueType: string;
}

export interface StayRoomUnitResponse {
  id: string;
  roomNumber: string;
  floor: string | null;
  roomName: string | null;
  status: string;
}

export interface StayRoomTypeResponse {
  id: string;
  name: string;
  description: string | null;
  size: string | null;
  sizeUnit: string | null;
  maxGuests: string | null;
  basePrice: number | null;
  currency: string;
  smoking?: boolean | null;
  guestAccess?: boolean | null;
  bedConfiguration: Record<string, any>;
  bathroom: Record<string, any>;
  discounts: any[];
  images?: Array<{ url: string; alt?: string; sortOrder?: number; isPrimary?: boolean }>;
  metadata?: Record<string, any>;
  roomUnits: StayRoomUnitResponse[];
}

export interface StayPropertyResponse {
  id: string;
  vendorId: string;
  listingId: string | null;
  name: string;
  propertyType: string;
  description: string | null;
  address: string | null;
  city: string | null;
  district: string | null;
  latitude: number | null;
  longitude: number | null;
  status: string;
  applicationNote: string | null;
  contact: Record<string, any>;
  policies: Record<string, any>;
  media: any[];
  metadata: Record<string, any>;
  amenities: StayAmenityResponse[];
  roomTypes: StayRoomTypeResponse[];
  createdAt: string;
  updatedAt: string;
}
