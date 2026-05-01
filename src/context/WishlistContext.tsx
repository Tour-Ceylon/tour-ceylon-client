"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useUser } from "@clerk/nextjs";
import type {
  FullWishlistResponse,
  ListingResponse,
  PackageResponse,
  WishlistItemType,
} from "@/lib/api/types";
import { getWishlist, toggleWishlist } from "@/lib/api/services";
import { ApiError } from "@/lib/api/client";
import { dispatchOpenAuthModal } from "@/components/auth/AuthModalProvider";

type WishlistContextValue = {
  packages: PackageResponse[];
  listings: ListingResponse[];

  packageIds: string[];
  listingIds: string[];

  isLoading: boolean;
  isReady: boolean;

  isWishlisted: (itemId: string, itemType: WishlistItemType) => boolean;

  refreshWishlist: () => Promise<void>;
  toggleWishlistItem: (itemId: string, itemType: WishlistItemType) => Promise<void>;

  clearWishlistState: () => void;
};

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useUser();

  const [packages, setPackages] = useState<PackageResponse[]>([]);
  const [listings, setListings] = useState<ListingResponse[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isReady, setIsReady] = useState(false);

  const clearWishlistState = useCallback(() => {
    setPackages([]);
    setListings([]);
    setIsReady(true);
  }, []);

  const refreshWishlist = useCallback(async () => {
    if (!isLoaded) return;

    if (!isSignedIn) {
      clearWishlistState();
      return;
    }

    setIsLoading(true);

    try {
      const data: FullWishlistResponse = await getWishlist();
      setPackages(data.packages ?? []);
      setListings(data.listings ?? []);
    } catch (error) {
      console.error("Failed to fetch wishlist:", error);
      clearWishlistState();
    } finally {
      setIsLoading(false);
      setIsReady(true);
    }
  }, [isLoaded, isSignedIn, clearWishlistState]);

  useEffect(() => {
    void refreshWishlist();
  }, [refreshWishlist]);

  const packageIds = useMemo(() => packages.map((item) => item.id), [packages]);
  const listingIds = useMemo(() => listings.map((item) => item.id), [listings]);

  const isWishlisted = useCallback(
    (itemId: string, itemType: WishlistItemType) => {
      if (itemType === "package") {
        return packageIds.includes(itemId);
      }

      return listingIds.includes(itemId);
    },
    [packageIds, listingIds]
  );

  const toggleWishlistItem = useCallback(
    async (itemId: string, itemType: WishlistItemType) => {
      if (!isLoaded) return;

      if (!isSignedIn) {
        dispatchOpenAuthModal({ mode: "sign-in" });
        return;
      }

      try {
        await toggleWishlist(itemId, itemType);
        await refreshWishlist();
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          dispatchOpenAuthModal({ mode: "sign-in" });
          return;
        }

        console.error("Failed to toggle wishlist item:", error);
      }
    },
    [isLoaded, isSignedIn, refreshWishlist]
  );

  const value = useMemo<WishlistContextValue>(
    () => ({
      packages,
      listings,
      packageIds,
      listingIds,
      isLoading,
      isReady,
      isWishlisted,
      refreshWishlist,
      toggleWishlistItem,
      clearWishlistState,
    }),
    [
      packages,
      listings,
      packageIds,
      listingIds,
      isLoading,
      isReady,
      isWishlisted,
      refreshWishlist,
      toggleWishlistItem,
      clearWishlistState,
    ]
  );

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const context = useContext(WishlistContext);

  if (!context) {
    throw new Error("useWishlist must be used inside WishlistProvider");
  }

  return context;
}