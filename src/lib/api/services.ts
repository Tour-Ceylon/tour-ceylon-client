import { ApiError, apiRequest } from "@/lib/api/client";
import type {
  AuthResponse,
  BookingCreateRequest,
  BookingResponse,
  GuestReviewResponse,
  ListingAddOnResponse,
  ListingResponse,
  ListingSearchRequest,
  ListingsPaginatedResponse,
  PackageResponse,
  ReviewMetricResponse,
  FullWishlistResponse,
  WishlistItemType,
  WishlistStatusResponse,
  WishlistToggleResponse,
  SendVerificationRequest,
  VerifyCodeRequest,
  VerifyUsernameRequest,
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
  try {
    return await apiRequest<ListingResponse>(`/listings/${listingId}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return apiRequest<ListingResponse>(`/listings/id/${listingId}`);
    }
    throw error;
  }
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

export async function getListingAddOnsByListing(
  listingId: string
): Promise<ListingAddOnResponse[]> {
  return apiRequest<ListingAddOnResponse[]>(`/listing-addons/listing/${listingId}`);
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

// Manual Auth Services
export async function verifyUsername(
  payload: VerifyUsernameRequest
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/auth/verify-username", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function sendVerificationCode(
  payload: SendVerificationRequest
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/auth/send-verification", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function verifyCode(
  payload: VerifyCodeRequest
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/auth/verify-code", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}


//wishlist services
export async function getWishlist(): Promise<FullWishlistResponse> {
  return apiRequest<FullWishlistResponse>("/wishlist", {
    method: "GET",
    requiresAuth: true,
  });
}

export async function getWishlistStatus(
  itemId: string,
  itemType: WishlistItemType
): Promise<WishlistStatusResponse> {
  const params = new URLSearchParams({
    item_id: itemId,
    item_type: itemType,
  });

  return apiRequest<WishlistStatusResponse>(`/wishlist/status?${params.toString()}`, {
    method: "GET",
    requiresAuth: true,
  });
}

export async function toggleWishlist(
  itemId: string,
  itemType: WishlistItemType
): Promise<WishlistToggleResponse> {
  return apiRequest<WishlistToggleResponse>("/wishlist/toggle", {
    method: "POST",
    requiresAuth: true,
    body: JSON.stringify({
      item_id: itemId,
      item_type: itemType,
    }),
  });
}