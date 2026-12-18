import type { PackageResponse } from "@/lib/api/types";
import { formatCurrency } from "@/lib/mappers/listings";

export interface PackageCardView {
  id: string;
  name: string;
  summary: string;
  description: string;
  image: string;
  imageAlt: string;
  route: string;
  durationLabel: string;
  nightsLabel: string;
  includes: string[];
  highlights: string[];
  destinationNames: string[];
  basePrice: number;
  /** ISO currency of `basePrice`: the listing's own `base_currency` (DATA-2). */
  currency: string;
  category: string;
  categoryLabel: string;
  tripStyle: string;
  tripType: "tour";
}

export interface NormalizedPackageView extends PackageCardView {
  gallery: Array<{
    id: string;
    url: string;
    alt: string;
    sortOrder: number;
    isPrimary: boolean;
  }>;
}

const DEFAULT_PACKAGE_IMAGE =
  "https://images.unsplash.com/photo-1527631746610-bca00a040d60?auto=format&fit=crop&w=1200&q=80";

function hasValue(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function normalizePackageGallery(pkg: any) {
  return [...(pkg.gallery ?? [])]
    .filter((item) => hasValue(item.url || item.secure_url))
    .sort((left, right) => (left.sort_order ?? Number.MAX_SAFE_INTEGER) - (right.sort_order ?? Number.MAX_SAFE_INTEGER))
    .map((item) => ({
      id: item.id,
      url: item.url || item.secure_url,
      alt: hasValue(item.alt_text) ? item.alt_text.trim() : (pkg.name || pkg.title),
      sortOrder: item.sort_order ?? Number.MAX_SAFE_INTEGER,
      isPrimary: item.is_primary ?? false,
    }));
}

function resolvePackageMedia(pkg: any) {
  const gallery = normalizePackageGallery(pkg);
  const coverObj = pkg.cover_image || pkg.coverMedia;
  const coverUrl = coverObj?.url || coverObj?.secure_url;
  
  const coverFromSummary =
    coverObj && hasValue(coverUrl)
      ? {
          id: coverObj.id || "cover",
          url: coverUrl,
          alt: hasValue(coverObj.alt_text) ? coverObj.alt_text.trim() : (pkg.name || pkg.title),
          sortOrder: -1,
          isPrimary: true,
        }
      : null;

  const hero = coverFromSummary ?? gallery.find((item) => item.isPrimary) ?? gallery[0] ?? null;

  return {
    image: hero?.url ?? DEFAULT_PACKAGE_IMAGE,
    imageAlt: hero?.alt ?? (pkg.name || pkg.title),
    gallery: gallery.length > 0 ? gallery : coverFromSummary ? [coverFromSummary] : [],
  };
}

/** The package's own stops, in itinerary order. `pkg.destinations` (a real
 *  array of destination records) wins when present; most "tour" listings
 *  only ever carry a single `destination`, though, with the REAL multi-stop
 *  itinerary living in the route string instead (tour_detail.route_summary,
 *  e.g. "Colombo • Kandy • Ella • Galle") — so that string is split on its
 *  own "•"/"·" separator as the next fallback, before finally falling back
 *  to the one `destination` this listing does carry. Used both for the
 *  package card's own "route" line and (src/components/home/TripQuiz.tsx)
 *  to look each stop up in src/lib/geo/sriLankaTowns.ts for the results
 *  island's route line. */
function destinationNamesOf(pkg: any, route: string): string[] {
  if (pkg.destinations && pkg.destinations.length > 0) {
    return pkg.destinations
      .map((d: any) => d.name || d.destination_name || "")
      .filter(hasValue);
  }
  if (route) {
    const stops = route
      .split(/[•·]/)
      .map((stop: string) => stop.trim())
      .filter(Boolean);
    if (stops.length > 0) return stops;
  }
  return pkg.destination?.name ? [pkg.destination.name] : [];
}

export function packageToCardView(pkg: any): PackageCardView {
  const media = resolvePackageMedia(pkg);
  const tourDetail = pkg.tour_detail || pkg.tourDetail || {};
  const route = pkg.route || pkg.route_label || tourDetail.route_summary || "";

  return {
    id: pkg.id,
    name: pkg.name || pkg.title || "",
    summary: pkg.summary || pkg.description?.slice(0, 120) || "",
    description: pkg.description || "",
    image: media.image,
    imageAlt: media.imageAlt,
    route,
    durationLabel: formatDurationDays(pkg.duration || tourDetail.duration_days || 0),
    nightsLabel: formatNights(pkg.nights || Math.max(0, (tourDetail.duration_days || 1) - 1)),
    includes: pkg.includes || pkg.included_items || tourDetail.included_items || [],
    highlights: pkg.highlights || pkg.itinerary_highlights || tourDetail.itinerary_highlights || [],
    destinationNames: destinationNamesOf(pkg, route),
    basePrice: pkg.basePrice || pkg.base_price || pkg.from_price?.amount || 0,
    currency: packageCurrency(pkg),
    category: pkg.category || pkg.listing_type || "",
    categoryLabel: formatCategoryLabel(pkg.category || pkg.listing_type || ""),
    tripStyle: pkg.tripStyle || pkg.trip_style || tourDetail.difficulty_level || "",
    tripType: "tour",
  };
}

export function normalizePackage(pkg: PackageResponse): NormalizedPackageView {
  const card = packageToCardView(pkg);
  const media = resolvePackageMedia(pkg);

  return {
    ...card,
    gallery: media.gallery,
  };
}

export function formatCategoryLabel(category: string): string {
  return category
    .replace(/-/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function packageToTripItem(pkg: PackageResponse): any {
  const normalized = normalizePackage(pkg);
  
  return {
    id: normalized.id,
    listingId: normalized.id,
    type: normalized.tripType,
    title: normalized.name,
    location: normalized.route,
    price: normalized.basePrice,
    image: normalized.image,
    baseCurrency: normalized.currency,
    bookingUnit: "per_package",
    unitPriceMinor: Math.round(normalized.basePrice * 100),
  };
}

function formatDurationDays(days: number): string {
  if (days <= 1) return "1 day";
  return `${days} days`;
}

function formatNights(nights: number | null | undefined): string {
  if (!nights || nights <= 0) return "";
  return nights === 1 ? "1 night" : `${nights} nights`;
}


/** The currency a package is priced in: its listing's own currency, else USD (the app's previous assumption). */
export function packageCurrency(pkg: any): string {
  const code = pkg?.from_price?.currency || pkg?.base_currency || pkg?.baseCurrency || pkg?.currency;
  return String(code || "USD").toUpperCase();
}

/** Formats any package price in USD (converting LKR at the site's 320 LKR/USD display rate). */
export function packagePriceLabel(amount: number, currency: string): string {
  return formatCurrency(Number(amount || 0), currency || "LKR");
}
