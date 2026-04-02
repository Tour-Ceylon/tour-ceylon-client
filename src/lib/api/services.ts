import { apiRequest, ApiError } from "@/lib/api/client";
import type {
  BookingCreateRequest,
  BookingResponse,
  GuestReviewResponse,
  ListingResponse,
  ListingSearchRequest,
  ListingsPaginatedResponse,
  PackageResponse,
  ReviewMetricResponse,
  RoomResponse,
  UserCreateRequest,
  UserResponse,
} from "@/lib/api/types";

export async function getUserByEmail(email: string): Promise<UserResponse | null> {
  try {
    return await apiRequest<UserResponse>(`/users/email/${encodeURIComponent(email)}`, {
      requiresAuth: true,
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function createUser(payload: UserCreateRequest): Promise<UserResponse> {
  return apiRequest<UserResponse>("/users/", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify(payload),
  });
}

export async function syncCurrentUser(): Promise<UserResponse> {
  return apiRequest<UserResponse>("/users/sync", {
    method: "POST",
    requiresAuth: true,
  });
}

export async function getCurrentUser(): Promise<UserResponse> {
  return apiRequest<UserResponse>("/users/me", {
    requiresAuth: true,
  });
}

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

export async function createBooking(
  payload: BookingCreateRequest
): Promise<BookingResponse> {
  return apiRequest<BookingResponse>("/bookings/", {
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
