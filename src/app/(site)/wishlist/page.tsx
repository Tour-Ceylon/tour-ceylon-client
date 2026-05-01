"use client";

import { useWishlist } from "@/context/WishlistContext";
import { mapListingTypeToUiGroup } from "@/lib/wishlist";

export default function WishlistPage() {
  const { packages, listings, isLoading, isReady } = useWishlist();

  const stays = listings.filter((item) => mapListingTypeToUiGroup(item.listing_type) === "stays");
  const experiences = listings.filter((item) => mapListingTypeToUiGroup(item.listing_type) === "experiences");
  const safaris = listings.filter((item) => mapListingTypeToUiGroup(item.listing_type) === "safaris");
  const transport = listings.filter((item) => mapListingTypeToUiGroup(item.listing_type) === "transport");

  if (!isReady || isLoading) {
    return <div className="p-6">Loading wishlist...</div>;
  }

  const isEmpty =
    packages.length === 0 &&
    stays.length === 0 &&
    experiences.length === 0 &&
    safaris.length === 0 &&
    transport.length === 0;

  if (isEmpty) {
    return <div className="p-6">Your wishlist is empty.</div>;
  }

  return (
    <div className="p-6 space-y-8">
      {packages.length > 0 && (
        <section>
          <h2 className="text-2xl font-semibold mb-4">Packages</h2>
          <pre>{JSON.stringify(packages, null, 2)}</pre>
        </section>
      )}

      {stays.length > 0 && (
        <section>
          <h2 className="text-2xl font-semibold mb-4">Stays</h2>
          <pre>{JSON.stringify(stays, null, 2)}</pre>
        </section>
      )}

      {experiences.length > 0 && (
        <section>
          <h2 className="text-2xl font-semibold mb-4">Experiences</h2>
          <pre>{JSON.stringify(experiences, null, 2)}</pre>
        </section>
      )}

      {safaris.length > 0 && (
        <section>
          <h2 className="text-2xl font-semibold mb-4">Safaris</h2>
          <pre>{JSON.stringify(safaris, null, 2)}</pre>
        </section>
      )}

      {transport.length > 0 && (
        <section>
          <h2 className="text-2xl font-semibold mb-4">Transport</h2>
          <pre>{JSON.stringify(transport, null, 2)}</pre>
        </section>
      )}
    </div>
  );
}