export type UserRole = "admin" | "tourist" | "support";
export type ListingType = "stay" | "tour" | "activity" | "transfer";
export type BookingStatus =
  | "pending_payment"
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

export interface UserCreateRequest {
  email: string;
  full_name: string;
  country: string;
  role: UserRole;
  is_active: boolean;
}

export interface ListingResponse {
  id: string;
  type: ListingType;
  title: string;
  location: string;
  description: string;
  image: string;
  rating: number;
  review_count: number;
  cancellation_policy: string;
  includes: string[];
  excludes?: string[] | null;
  recommendation: string;
  group_size?: number | null;
  is_active: boolean;
  slug: string;
  location_city: string;
  location_district: string;
  latitude: number;
  longitude: number;
  base_currency: "LKR" | "USD" | "EUR" | "GBP";
  duration?: string | null;
  route?: string | null;
  price?: number | null;
  highlights?: string[] | null;
  activity_type?: string | null;
  difficulty?: string | null;
  origin?: string | null;
  destination?: string | null;
  vehicle_type?: string | null;
  service_highlights?: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface ListingSearchRequest {
  type?: ListingType;
  title?: string;
  location_city?: string;
  location_district?: string;
  base_currency?: "LKR" | "USD" | "EUR" | "GBP";
  is_active?: boolean;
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
}

export interface ReviewMetricResponse {
  id: string;
  listing_id: string;
  label: string;
  score: number;
}

export interface RoomResponse {
  id: string;
  listing_id: string;
  name: string;
  price_per_night: number;
  available: boolean;
}

export interface ListingAddOnResponse {
  id: string;
  listing_id: string;
  room_id?: string | null;
  name: string;
  description?: string | null;
  price: number;
  base_currency: "LKR" | "USD" | "EUR" | "GBP";
  is_active?: boolean;
}

export interface BookingCreateRequest {
  user_id: string;
  listing_id: string;
  travel_date: string;
  travel_count: number;
  unit_price_minor: number;
  total_price_minor: number;
  status: BookingStatus;
}

export interface BookingResponse {
  id: string;
  user_id: string;
  listing_id: string;
  travel_date: string;
  travel_count: number;
  unit_price_minor: number;
  total_price_minor: number;
  status: BookingStatus;
  created_at: string;
}

export interface PackageItineraryDay {
  day: number;
  title: string;
  description: string;
}

export interface PackageResponse {
  id: string;
  name: string;
  description: string;
  duration: number;
  route: string;
  basePrice: number;
  image: string;
  category: string;
  includes: string[];
  itinerary: PackageItineraryDay[];
  addOns: string[];
  isActive: boolean;
}
