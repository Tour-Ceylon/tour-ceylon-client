import { ApiError, apiRequest } from "@/lib/api/client";
import type {
  AuthResponse,
  BookingCreateRequest,
  BookingInquiryRequest,
  BookingInquiryResponse,
  BookingResponse,
  BookingConfirmationPreview,
  BookingReceiptRequest,
  ClientNotification,
  ClientNotificationListResponse,
  GuestReviewResponse,
  ListingAddOnResponse,
  ListingAvailabilityResponse,
  ListingResponse,
  ListingSearchRequest,
  ListingsPaginatedResponse,
  PackageResponse,
  ReviewMetricResponse,
  SendVerificationRequest,
  StayPropertyResponse,
  TransportLocationSuggestion,
  TransportQuoteRequest,
  TransportQuoteResponse,
  VerifyCodeRequest,
  VerifyUsernameRequest,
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

export async function getListingById(listingId: string): Promise<ListingResponse> {
  try {
    return await apiRequest<ListingResponse>(`/listings/${listingId}/`, {
      requiresAuth: false, // Public browsing - no auth required
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return apiRequest<ListingResponse>(`/listings/id/${listingId}/`, {
        requiresAuth: false, // Public browsing - no auth required
      });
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
  return apiRequest<GuestReviewResponse[]>(`/guest-reviews/listing/${listingId}/`, {
    requiresAuth: false, // Public browsing - no auth required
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

export async function getListingAvailability(
  listingId: string,
  startDate: string,
  endDate: string
): Promise<ListingAvailabilityResponse> {
  const params = new URLSearchParams({
    listingId,
    startDate,
    endDate,
  });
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
  roomTypes: {
    roomTypeId: string;
    roomTypeName: string;
    availableCount: number;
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
    body: JSON.stringify(payload),
  });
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

export async function getClientPackages(): Promise<PackageResponse[]> {
  return apiRequest<PackageResponse[]>("/packages/", {
    requiresAuth: false, // Public browsing - no auth required
  });
}

export async function getClientPackageById(
  packageId: string
): Promise<PackageResponse> {
  return apiRequest<PackageResponse>(`/packages/${packageId}/`, {
    requiresAuth: false, // Public browsing - no auth required
  });
}

// Manual Auth Services
export async function verifyUsername(
  payload: VerifyUsernameRequest
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/auth/verify-username/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function sendVerificationCode(
  payload: SendVerificationRequest
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/auth/send-verification/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function verifyCode(
  payload: VerifyCodeRequest
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/auth/verify-code/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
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
