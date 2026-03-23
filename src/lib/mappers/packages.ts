import type { PackageResponse } from "@/lib/api/types";

export interface PackageCardView {
  id: string;
  name: string;
  description: string;
  image: string;
  route: string;
  durationLabel: string;
  includes: string[];
  basePrice: number;
  category: string;
  categoryLabel: string;
}

export function packageToCardView(pkg: PackageResponse): PackageCardView {
  return {
    id: pkg.id,
    name: pkg.name,
    description: pkg.description,
    image: pkg.image,
    route: pkg.route,
    durationLabel: formatDurationDays(pkg.duration),
    includes: pkg.includes,
    basePrice: pkg.basePrice,
    category: pkg.category,
    categoryLabel: formatCategoryLabel(pkg.category),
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
