//helper

import type { WishlistItemType } from "@/lib/api/types";

export type FrontendTripType =
  | "tour"
  | "stay"
  | "experience"
  | "safari"
  | "transport"
  | "activity"
  | "transfer";

/**
 * Decide whether a frontend card belongs to Packages table or Listings table.
 * Adjust this mapping to match your real backend data model.
 */
export function mapFrontendTypeToWishlistType(type: string): WishlistItemType {
  if (type === "tour") {
    return "package";
  }

  return "listing";
}

export function mapListingTypeToUiGroup(listingType?: string): "stays" | "experiences" | "safaris" | "transport" | "other" {
  switch (listingType) {
    case "hotel":
      return "stays";
    case "experience":
      return "experiences";
    case "safari":
      return "safaris";
    case "transfer":
      return "transport";
    default:
      return "other";
  }
}