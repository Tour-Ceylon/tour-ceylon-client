import type { TripItem } from "@/context/TripContext";
import type { ListingResponse, ListingType } from "@/lib/api/types";

export interface ListingDetailFact {
  label: string;
  value: string;
}

export const BROWSE_TABS = [
  "Stays",
  "Experiences",
  "Safaris",
  "Transport",
  "Guides",
] as const;

export type BrowseTab = (typeof BROWSE_TABS)[number];

export function browseTabToListingType(tab: BrowseTab): ListingType {
  if (tab === "Stays") return "stay";
  if (tab === "Transport") return "transfer";
  return "activity";
}

export function searchParamToBrowseTab(value: string | null): BrowseTab {
  if (!value) return "Stays";
  const normalized = value.toLowerCase();

  if (normalized === "stays" || normalized === "stay") return "Stays";
  if (normalized === "experiences" || normalized === "experience")
    return "Experiences";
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

export function listingToTripType(listing: ListingResponse): TripItem["type"] {
  if (listing.type === "stay") return "stay";
  if (listing.type === "transfer") return "transport";

  const title = listing.title.toLowerCase();
  if (title.includes("safari")) return "safari";
  if (title.includes("guide")) return "guide";
  return "experience";
}

export function listingToTripItem(listing: ListingResponse): TripItem {
  const price = getListingPrice(listing);

  return {
    id: listing.id,
    listingId: listing.id,
    type: listingToTripType(listing),
    title: listing.title,
    location: listing.location,
    price,
    image: listing.image,
    cancellation: listing.cancellation_policy,
    unitPriceMinor: toMinor(price),
  };
}

export function getListingPrice(listing: ListingResponse): number {
  if (typeof listing.price === "number") return listing.price;
  return 0;
}

export function toMinor(value: number): number {
  return Math.round(value * 100);
}

export function listingHighlights(listing: ListingResponse): string[] {
  if (listing.highlights && listing.highlights.length > 0) {
    return listing.highlights.slice(0, 4);
  }

  if (listing.service_highlights && listing.service_highlights.length > 0) {
    return listing.service_highlights.slice(0, 4);
  }

  return listing.includes.slice(0, 4);
}

export function listingPolicies(listing: ListingResponse): string[] {
  const policies = [listing.cancellation_policy];

  if (
    listing.includes.some((value) => value.toLowerCase().includes("breakfast"))
  ) {
    policies.push("Breakfast included");
  }

  return policies;
}

function hasValue(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function toTitleCase(value: string): string {
  return value
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase())
    .join(" ");
}

function createFact(label: string, value: string | null | undefined): ListingDetailFact | null {
  if (!hasValue(value)) return null;
  return { label, value: value.trim() };
}

export function formatListingTypeLabel(listing: ListingResponse): string {
  if (listing.type === "transfer") return "Transport";

  const tripType = listingToTripType(listing);
  if (tripType === "experience") return "Experience";
  if (tripType === "guide") return "Guide";
  if (tripType === "safari") return "Safari";
  if (tripType === "transport") return "Transport";
  return "Stay";
}

export function getTransferRouteLabel(listing: ListingResponse): string | null {
  if (hasValue(listing.route)) return listing.route.trim();
  if (hasValue(listing.origin) && hasValue(listing.destination)) {
    return `${listing.origin.trim()} -> ${listing.destination.trim()}`;
  }
  return null;
}

export function listingLocationFacts(listing: ListingResponse): ListingDetailFact[] {
  return [
    createFact("City", listing.location_city),
    createFact("District", listing.location_district),
  ].filter((fact): fact is ListingDetailFact => fact !== null);
}

export function listingDetailFacts(listing: ListingResponse): ListingDetailFact[] {
  const activityFacts = [
    createFact("Duration", listing.duration),
    createFact(
      "Activity type",
      hasValue(listing.activity_type) ? toTitleCase(listing.activity_type) : null
    ),
    createFact(
      "Difficulty",
      hasValue(listing.difficulty) ? toTitleCase(listing.difficulty) : null
    ),
  ];

  const transferFacts = [
    createFact("Origin", listing.origin),
    createFact("Destination", listing.destination),
    createFact(
      "Vehicle type",
      hasValue(listing.vehicle_type) ? toTitleCase(listing.vehicle_type) : null
    ),
    createFact("Route", getTransferRouteLabel(listing)),
  ];

  if (listing.type === "transfer") {
    return transferFacts.filter((fact): fact is ListingDetailFact => fact !== null);
  }

  if (listing.type === "activity" || listing.type === "tour") {
    return activityFacts.filter((fact): fact is ListingDetailFact => fact !== null);
  }

  return [];
}
