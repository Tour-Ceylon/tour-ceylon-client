"use client";

import { Heart } from "lucide-react";
import { useWishlist } from "@/context/WishlistContext";
import type { WishlistItemType } from "@/lib/api/types";

type Props = {
  itemId: string;
  itemType: WishlistItemType;
  className?: string;
};

export function WishlistButton({ itemId, itemType, className = "" }: Props) {
  const { isWishlisted, toggleWishlistItem } = useWishlist();
  const isSaved = isWishlisted(itemId, itemType);

  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        void toggleWishlistItem(itemId, itemType);
      }}
      className={className}
      aria-label={isSaved ? "Remove from wishlist" : "Add to wishlist"}
    >
      <Heart className="w-4 h-4" fill={isSaved ? "currentColor" : "none"} />
    </button>
  );
}