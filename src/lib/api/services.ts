import { apiRequest } from "@/lib/api/client";
import type {
  BookingCreateRequest,
  BookingResponse,
  GuestReviewResponse,
  ListingAddOnResponse,
  ListingResponse,
  ListingSearchRequest,
  ListingsPaginatedResponse,
  PackageResponse,
  ReviewMetricResponse,
  RoomResponse,
} from "@/lib/api/types";

export async function searchListings(
  payload: ListingSearchRequest
): Promise<ListingsPaginatedResponse> {
  return apiRequest<ListingsPaginatedResponse>("/listings/search", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getListingById(listingId: string): Promise<ListingResponse> {
  return apiRequest<ListingResponse>(`/listings/${listingId}`);
}

export async function getGuestReviewsByListing(
  listingId: string
): Promise<GuestReviewResponse[]> {
  return apiRequest<GuestReviewResponse[]>(`/guest-reviews/listing/${listingId}`);
}

export async function getReviewMetricsByListing(
  listingId: string
): Promise<ReviewMetricResponse[]> {
  return apiRequest<ReviewMetricResponse[]>(`/review-metrics/listing/${listingId}`);
}

export async function getRoomsByListing(listingId: string): Promise<RoomResponse[]> {
  return apiRequest<RoomResponse[]>(`/rooms/listing/${listingId}`);
}

export async function getListingAddOnsByListing(
  listingId: string
): Promise<ListingAddOnResponse[]> {
  return apiRequest<ListingAddOnResponse[]>(`/listing-addons/listing/${listingId}`);
}

export async function createBooking(
  payload: BookingCreateRequest
): Promise<BookingResponse> {
  return apiRequest<BookingResponse>("/bookings/checkout", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(payload),
  });
}

export async function getClientPackages(): Promise<PackageResponse[]> {
  return apiRequest<PackageResponse[]>("/packages/");
}

export async function getClientPackageById(
  packageId: string
): Promise<PackageResponse> {
  return apiRequest<PackageResponse>(`/packages/${packageId}`);
}
