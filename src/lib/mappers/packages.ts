import type { PackageResponse } from "@/lib/api/types";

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

function normalizePackageGallery(pkg: PackageResponse) {
  return [...(pkg.gallery ?? [])]
    .filter((item) => hasValue(item.url))
    .sort((left, right) => (left.sort_order ?? Number.MAX_SAFE_INTEGER) - (right.sort_order ?? Number.MAX_SAFE_INTEGER))
    .map((item) => ({
      id: item.id,
      url: item.url,
      alt: hasValue(item.alt_text) ? item.alt_text.trim() : pkg.name,
      sortOrder: item.sort_order ?? Number.MAX_SAFE_INTEGER,
      isPrimary: item.is_primary,
    }));
}

function resolvePackageMedia(pkg: PackageResponse) {
  const gallery = normalizePackageGallery(pkg);
  const coverFromSummary =
    pkg.cover_image && hasValue(pkg.cover_image.url)
      ? {
          id: pkg.cover_image.id,
          url: pkg.cover_image.url,
          alt: hasValue(pkg.cover_image.alt_text) ? pkg.cover_image.alt_text.trim() : pkg.name,
          sortOrder: -1,
          isPrimary: true,
        }
      : null;

  const hero = coverFromSummary ?? gallery.find((item) => item.isPrimary) ?? gallery[0] ?? null;

  return {
    image: hero?.url ?? DEFAULT_PACKAGE_IMAGE,
    imageAlt: hero?.alt ?? pkg.name,
    gallery: gallery.length > 0 ? gallery : coverFromSummary ? [coverFromSummary] : [],
  };
}

export function packageToCardView(pkg: any): PackageCardView {
  const media = resolvePackageMedia(pkg);

  return {
    id: pkg.id,
    name: pkg.name,
    summary: pkg.summary || pkg.description?.slice(0, 120) || "",
    description: pkg.description || "",
    image: media.image,
    imageAlt: media.imageAlt,
    route: pkg.route || pkg.route_label || "",
    durationLabel: formatDurationDays(pkg.duration || 0),
    nightsLabel: formatNights(pkg.nights),
    includes: pkg.includes || pkg.included_items || [],
    highlights: pkg.highlights || pkg.itinerary_highlights || [],
    destinationNames: (pkg.destinations || []).map((d: any) => d.name || d.destination_name || ""),
    basePrice: pkg.basePrice || pkg.base_price || 0,
    category: pkg.category || "",
    categoryLabel: formatCategoryLabel(pkg.category || ""),
    tripStyle: pkg.tripStyle || pkg.trip_style || "",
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
    baseCurrency: "USD", // Packages are usually in USD in this app based on previous views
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
