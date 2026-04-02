import type { TripItem } from "@/context/TripContext";
import type {
  CurrencyCode,
  ListingMediaResponse,
  ListingResponse,
  ListingType,
} from "@/lib/api/types";

export interface ListingDetailFact {
  label: string;
  value: string;
}

export interface UiListingMediaItem {
  id: string;
  url: string;
  alt: string;
  sortOrder: number;
  isCover: boolean;
  mediaType: string;
}

export interface UiListing {
  id: string;
  listingId: string;
  listingType: ListingType;
  tripType: TripItem["type"];
  typeLabel: string;
  title: string;
  location: string;
  description: string;
  image: string;
  imageAlt: string;
  mediaGallery: UiListingMediaItem[];
  price: number;
  baseCurrency: CurrencyCode;
  rating: number | null;
  reviewCount: number | null;
  policies: string[];
  highlights: string[];
  recommendation: string | null;
  includes: string[];
  excludes: string[];
  locationFacts: ListingDetailFact[];
  detailFacts: ListingDetailFact[];
  groupSize: number | null;
  latitude: number;
  longitude: number;
}

export const BROWSE_TABS = [
  "Stays",
  "Experiences",
  "Safaris",
  "Transport",
  "Guides",
] as const;

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1527631746610-bca00a040d60?auto=format&fit=crop&w=1200&q=80";

export type BrowseTab = (typeof BROWSE_TABS)[number];

export function browseTabToListingType(tab: BrowseTab): ListingType | null {
  if (tab === "Stays") return "hotel";
  if (tab === "Experiences") return "tour";
  if (tab === "Safaris") return "safari";
  if (tab === "Transport") return "transfer";
  return null;
}

export function searchParamToBrowseTab(value: string | null): BrowseTab {
  if (!value) return "Stays";
  const normalized = value.toLowerCase();

  if (normalized === "stays" || normalized === "stay" || normalized === "hotel") {
    return "Stays";
  }
  if (
    normalized === "experiences" ||
    normalized === "experience" ||
    normalized === "tour"
  ) {
    return "Experiences";
  }
  if (normalized === "safaris" || normalized === "safari") return "Safaris";
  if (
    normalized === "transport" ||
    normalized === "transfers" ||
    normalized === "transfer"
  ) {
    return "Transport";
  }
  if (normalized === "guides" || normalized === "guide") return "Guides";

  return "Stays";
}

function hasValue(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function createFact(label: string, value: string | null | undefined): ListingDetailFact | null {
  if (!hasValue(value)) return null;
  return { label, value: value.trim() };
}

function toTitleCase(value: string): string {
  return value
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase())
    .join(" ");
}

function formatTime(value: string | null | undefined): string | null {
  if (!hasValue(value)) return null;
  const [hours, minutes] = value.split(":");
  if (!hours || !minutes) return value.trim();

  const hourNumber = Number(hours);
  if (Number.isNaN(hourNumber)) return value.trim();

  const suffix = hourNumber >= 12 ? "PM" : "AM";
  const normalizedHour = hourNumber % 12 || 12;
  return `${normalizedHour}:${minutes} ${suffix}`;
}

function formatDurationDays(days: number | null | undefined): string | null {
  if (typeof days !== "number" || days <= 0) return null;
  return `${days} day${days === 1 ? "" : "s"}`;
}

function formatDurationMinutes(minutes: number | null | undefined): string | null {
  if (typeof minutes !== "number" || minutes <= 0) return null;

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours > 0 && remainingMinutes > 0) {
    return `${hours}h ${remainingMinutes}m`;
  }
  if (hours > 0) return `${hours}h`;
  return `${remainingMinutes}m`;
}

function formatBooleanLabel(value: boolean | null | undefined, positive: string, negative: string) {
  if (typeof value !== "boolean") return null;
  return value ? positive : negative;
}

function compareMediaOrder(left: ListingMediaResponse, right: ListingMediaResponse) {
  const leftSortOrder = left.sort_order ?? Number.MAX_SAFE_INTEGER;
  const rightSortOrder = right.sort_order ?? Number.MAX_SAFE_INTEGER;

  if (leftSortOrder !== rightSortOrder) {
    return leftSortOrder - rightSortOrder;
  }

  return left.created_at.localeCompare(right.created_at);
}

function normalizeListingMedia(listing: ListingResponse): UiListingMediaItem[] {
  return [...(listing.media ?? [])]
    .filter(
      (item) => item.media_type?.toLowerCase() === "image" && hasValue(item.url)
    )
    .sort(compareMediaOrder)
    .map((item) => ({
      id: item.id,
      url: item.url,
      alt: hasValue(item.alt_text) ? item.alt_text.trim() : listing.title,
      sortOrder: item.sort_order ?? Number.MAX_SAFE_INTEGER,
      isCover: item.is_cover,
      mediaType: item.media_type,
    }));
}

function getPrimaryListingImage(listing: ListingResponse) {
  const gallery = normalizeListingMedia(listing);
  const coverImage = gallery.find((item) => item.isCover) ?? gallery[0] ?? null;

  if (coverImage) {
    return {
      image: coverImage.url,
      imageAlt: coverImage.alt,
      mediaGallery: gallery,
    };
  }

  return {
    image: DEFAULT_IMAGE,
    imageAlt: listing.title,
    mediaGallery: [],
  };
}

export function formatCurrency(value: number, currency: CurrencyCode): string {
  const normalized = Number.isInteger(value) ? value.toString() : value.toFixed(2);
  if (currency === "USD") return `$${normalized}`;
  return `${currency} ${normalized}`;
}

export function listingToTripType(listing: ListingResponse): TripItem["type"] {
  if (listing.listing_type === "hotel") return "stay";
  if (listing.listing_type === "transfer") return "transport";
  if (listing.listing_type === "safari") return "safari";
  return "experience";
}

function createLocationFacts(listing: ListingResponse): ListingDetailFact[] {
  return [
    createFact("Destination", listing.destination.name),
    createFact("Type", toTitleCase(listing.destination.destination_type)),
  ].filter((fact): fact is ListingDetailFact => fact !== null);
}

function createDetailFacts(listing: ListingResponse): ListingDetailFact[] {
  if (listing.listing_type === "hotel" && listing.hotel_detail) {
    return [
      createFact(
        "Property type",
        hasValue(listing.hotel_detail.property_type)
          ? toTitleCase(listing.hotel_detail.property_type)
          : null
      ),
      createFact(
        "Star rating",
        typeof listing.hotel_detail.star_rating === "number"
          ? `${listing.hotel_detail.star_rating}-star`
          : null
      ),
      createFact("Check-in", formatTime(listing.hotel_detail.check_in_time)),
      createFact("Check-out", formatTime(listing.hotel_detail.check_out_time)),
      createFact("Child policy", listing.hotel_detail.child_policy),
    ].filter((fact): fact is ListingDetailFact => fact !== null);
  }

  if (listing.listing_type === "tour" && listing.tour_detail) {
    return [
      createFact("Duration", formatDurationDays(listing.tour_detail.duration_days)),
      createFact("Route", listing.tour_detail.route_summary),
      createFact("Meeting point", listing.tour_detail.meeting_point),
    ].filter((fact): fact is ListingDetailFact => fact !== null);
  }

  if (listing.listing_type === "safari" && listing.safari_detail) {
    return [
      createFact("National park", listing.safari_detail.national_park),
      createFact(
        "Safari type",
        hasValue(listing.safari_detail.safari_type)
          ? toTitleCase(listing.safari_detail.safari_type)
          : null
      ),
      createFact("Duration", formatDurationMinutes(listing.safari_detail.duration_minutes)),
      createFact(
        "Guide",
        formatBooleanLabel(
          listing.safari_detail.guide_included,
          "Included",
          "Not included"
        )
      ),
      createFact(
        "Pickup",
        formatBooleanLabel(
          listing.safari_detail.pickup_supported,
          "Supported",
          "Not supported"
        )
      ),
    ].filter((fact): fact is ListingDetailFact => fact !== null);
  }

  if (listing.listing_type === "transfer" && listing.transfer_detail) {
    return [
      createFact(
        "Origin type",
        hasValue(listing.transfer_detail.origin_type)
          ? toTitleCase(listing.transfer_detail.origin_type)
          : null
      ),
      createFact(
        "Destination type",
        hasValue(listing.transfer_detail.destination_type)
          ? toTitleCase(listing.transfer_detail.destination_type)
          : null
      ),
      createFact("Vehicle policy", listing.transfer_detail.vehicle_policy),
    ].filter((fact): fact is ListingDetailFact => fact !== null);
  }

  return [];
}

function createHighlights(listing: ListingResponse): string[] {
  if (listing.listing_type === "hotel" && listing.hotel_detail) {
    return [
      hasValue(listing.hotel_detail.property_type)
        ? toTitleCase(listing.hotel_detail.property_type)
        : null,
      typeof listing.hotel_detail.star_rating === "number"
        ? `${listing.hotel_detail.star_rating}-star stay`
        : null,
      formatTime(listing.hotel_detail.check_in_time)
        ? `Check-in ${formatTime(listing.hotel_detail.check_in_time)}`
        : null,
      hasValue(listing.hotel_detail.child_policy) ? "Family-friendly policy" : null,
    ].filter((item): item is string => item !== null);
  }

  if (listing.listing_type === "tour" && listing.tour_detail) {
    return [
      formatDurationDays(listing.tour_detail.duration_days),
      listing.destination.name,
      hasValue(listing.tour_detail.meeting_point) ? "Guided meeting point" : null,
      hasValue(listing.tour_detail.route_summary) ? "Scenic route" : null,
    ].filter((item): item is string => item !== null);
  }

  if (listing.listing_type === "safari" && listing.safari_detail) {
    return [
      listing.safari_detail.national_park,
      hasValue(listing.safari_detail.safari_type)
        ? toTitleCase(listing.safari_detail.safari_type)
        : null,
      formatDurationMinutes(listing.safari_detail.duration_minutes),
      listing.safari_detail.pickup_supported ? "Pickup available" : null,
    ].filter((item): item is string => item !== null);
  }

  if (listing.listing_type === "transfer" && listing.transfer_detail) {
    return [
      hasValue(listing.transfer_detail.origin_type)
        ? `${toTitleCase(listing.transfer_detail.origin_type)} pickup`
        : null,
      hasValue(listing.transfer_detail.destination_type)
        ? `${toTitleCase(listing.transfer_detail.destination_type)} drop-off`
        : null,
      hasValue(listing.transfer_detail.vehicle_policy) ? "Private vehicle options" : null,
      listing.destination.name,
    ].filter((item): item is string => item !== null);
  }

  return [listing.destination.name];
}

function createPolicies(listing: ListingResponse): string[] {
  if (listing.listing_type === "hotel" && hasValue(listing.hotel_detail?.child_policy)) {
    return [listing.hotel_detail.child_policy.trim()];
  }

  if (listing.listing_type === "tour" && hasValue(listing.tour_detail?.meeting_point)) {
    return [`Meet at ${listing.tour_detail.meeting_point.trim()}`];
  }

  if (listing.listing_type === "safari" && listing.safari_detail) {
    const pickupPolicy = listing.safari_detail.pickup_supported
      ? "Pickup supported"
      : "Pickup not supported";
    return [pickupPolicy];
  }

  if (listing.listing_type === "transfer" && hasValue(listing.transfer_detail?.vehicle_policy)) {
    return [listing.transfer_detail.vehicle_policy.trim()];
  }

  return [];
}

function createIncludes(listing: ListingResponse): string[] {
  if (listing.listing_type === "hotel" && hasValue(listing.hotel_detail?.child_policy)) {
    return [listing.hotel_detail.child_policy.trim()];
  }

  if (listing.listing_type === "tour" && listing.tour_detail) {
    return [
      formatDurationDays(listing.tour_detail.duration_days),
      listing.tour_detail.route_summary,
      listing.tour_detail.meeting_point,
    ].filter((item): item is string => hasValue(item));
  }

  if (listing.listing_type === "safari" && listing.safari_detail) {
    return [
      listing.safari_detail.national_park,
      formatDurationMinutes(listing.safari_detail.duration_minutes),
      formatBooleanLabel(
        listing.safari_detail.guide_included,
        "Guide included",
        "Guide not included"
      ),
      formatBooleanLabel(
        listing.safari_detail.pickup_supported,
        "Pickup supported",
        "Pickup not supported"
      ),
    ].filter((item): item is string => item !== null);
  }

  if (listing.listing_type === "transfer" && listing.transfer_detail) {
    return [
      hasValue(listing.transfer_detail.origin_type)
        ? `${toTitleCase(listing.transfer_detail.origin_type)} origin`
        : null,
      hasValue(listing.transfer_detail.destination_type)
        ? `${toTitleCase(listing.transfer_detail.destination_type)} destination`
        : null,
      listing.transfer_detail.vehicle_policy,
    ].filter((item): item is string => item !== null && item.trim().length > 0);
  }

  return [];
}

export function normalizeListing(listing: ListingResponse): UiListing {
  const tripType = listingToTripType(listing);
  const media = getPrimaryListingImage(listing);
  const typeLabel =
    tripType === "stay"
      ? "Stay"
      : tripType === "transport"
        ? "Transport"
        : tripType === "safari"
          ? "Safari"
          : "Experience";

  return {
    id: listing.id,
    listingId: listing.id,
    listingType: listing.listing_type,
    tripType,
    typeLabel,
    title: listing.title,
    location: listing.destination.name,
    description: listing.description,
    image: media.image,
    imageAlt: media.imageAlt,
    mediaGallery: media.mediaGallery,
    price: 0,
    baseCurrency: listing.base_currency,
    rating: null,
    reviewCount: null,
    policies: createPolicies(listing),
    highlights: createHighlights(listing).slice(0, 4),
    recommendation: null,
    includes: createIncludes(listing),
    excludes: [],
    locationFacts: createLocationFacts(listing),
    detailFacts: createDetailFacts(listing),
    groupSize: null,
    latitude: listing.latitude,
    longitude: listing.longitude,
  };
}

export function listingToTripItem(listing: ListingResponse): TripItem {
  const normalized = normalizeListing(listing);

  return {
    id: normalized.id,
    listingId: normalized.listingId,
    type: normalized.tripType,
    title: normalized.title,
    location: normalized.location,
    price: normalized.price,
    image: normalized.image,
    cancellation: normalized.policies[0],
    baseCurrency: normalized.baseCurrency,
    unitPriceMinor: toMinor(normalized.price),
  };
}

export function getListingPrice(listing: ListingResponse): number {
  return normalizeListing(listing).price;
}

export function toMinor(value: number): number {
  return Math.round(value * 100);
}

export function listingHighlights(listing: ListingResponse): string[] {
  return normalizeListing(listing).highlights;
}

export function listingPolicies(listing: ListingResponse): string[] {
  return normalizeListing(listing).policies;
}

export function formatListingTypeLabel(listing: ListingResponse): string {
  return normalizeListing(listing).typeLabel;
}

export function listingLocationFacts(listing: ListingResponse): ListingDetailFact[] {
  return normalizeListing(listing).locationFacts;
}

export function listingDetailFacts(listing: ListingResponse): ListingDetailFact[] {
  return normalizeListing(listing).detailFacts;
}
