import type { TripItem } from "@/context/TripContext";
import type { ListingResponse, ListingType } from "@/lib/api/types";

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

export interface PackageListingView {
  id: string;
  title: string;
  description: string;
  image: string;
  route: string;
  durationLabel: string;
  durationDays: number;
  includes: string[];
  price: number;
  category: string;
}

export function listingToPackageView(listing: ListingResponse): PackageListingView {
  const durationLabel = listing.duration || "Flexible duration";

  return {
    id: listing.id,
    title: listing.title,
    description: listing.description,
    image: listing.image,
    route: listing.route || listing.location,
    durationLabel,
    durationDays: durationTextToDays(durationLabel),
    includes: listing.includes,
    price: getListingPrice(listing),
    category: listing.type,
  };
}

function durationTextToDays(durationText: string): number {
  const normalized = durationText.toLowerCase();

  const dayMatch = normalized.match(/(\d+)\s*day/);
  if (dayMatch) {
    return Number(dayMatch[1]);
  }

  const hourMatch = normalized.match(/(\d+)\s*hour/);
  if (hourMatch) {
    return 1;
  }

  return 1;
}
