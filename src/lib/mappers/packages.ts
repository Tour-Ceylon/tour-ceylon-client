import type { PackageResponse } from "@/lib/api/types";

export interface PackageCardView {
  id: string;
  name: string;
  description: string;
  image: string;
  imageAlt: string;
  route: string;
  durationLabel: string;
  includes: string[];
  basePrice: number;
  category: string;
  categoryLabel: string;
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

export function packageToCardView(pkg: PackageResponse): PackageCardView {
  const media = resolvePackageMedia(pkg);

  return {
    id: pkg.id,
    name: pkg.name,
    description: pkg.description,
    image: media.image,
    imageAlt: media.imageAlt,
    route: pkg.route,
    durationLabel: formatDurationDays(pkg.duration),
    includes: pkg.includes,
    basePrice: pkg.basePrice,
    category: pkg.category,
    categoryLabel: formatCategoryLabel(pkg.category),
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

function formatDurationDays(days: number): string {
  if (days <= 1) return "1 day";
  return `${days} days`;
}
