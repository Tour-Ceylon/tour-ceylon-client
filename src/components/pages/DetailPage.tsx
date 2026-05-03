"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { CancellationPolicyCard } from "@/components/CancellationPolicyCard";
import { GroupSizeCard } from "@/components/GroupSizeCard";
import { ListingAddOnsSection } from "@/components/ListingAddOnsSection";
import { useTrip } from "@/context/TripContext";
import { PolicyChips } from "@/components/PolicyChips";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import MiniMap from "@/components/maps/mini-map";
import {
  ArrowLeft,
  Check,
  CircleX,
  Heart,
  MapPin,
  ShoppingCart,
  Sparkles,
  Star,
} from "lucide-react";
import {
  getGuestReviewsByListing,
  getListingAddOnsByListing,
  getListingById,
  getReviewMetricsByListing,
} from "@/lib/api/services";
import type {
  GuestReviewResponse,
  ListingAddOnResponse,
  ListingResponse,
  ReviewMetricResponse,
} from "@/lib/api/types";
import {
  formatCurrency,
  formatListingTypeLabel,
  getHotelRoomOptions,
  getSafariOptions,
  getTransferOptions,
  getExperienceOptions,
  getSelectedVariant,
  listingDetailFacts,
  listingHighlights,
  listingLocationFacts,
  listingPolicies,
  listingToTripItem,
  normalizeListing,
} from "@/lib/mappers/listings";

export function DetailPage() {
  const params = useParams();
  const id = params?.id as string;
  const router = useRouter();
  const { addToCart, cart, addToShortlist, shortlist } = useTrip();

  const [listing, setListing] = useState<ListingResponse | null>(null);
  const [reviews, setReviews] = useState<GuestReviewResponse[]>([]);
  const [metrics, setMetrics] = useState<ReviewMetricResponse[]>([]);
  const [addOns, setAddOns] = useState<ListingAddOnResponse[]>([]);
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    const load = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const baseListing = await getListingById(id);
        setListing(baseListing);

        const [reviewsResult, metricsResult, addOnsResult] =
          await Promise.allSettled([
            getGuestReviewsByListing(id),
            getReviewMetricsByListing(id),
            getListingAddOnsByListing(id),
          ]);

        setReviews(reviewsResult.status === "fulfilled" ? reviewsResult.value : []);
        setMetrics(metricsResult.status === "fulfilled" ? metricsResult.value : []);
        setAddOns(addOnsResult.status === "fulfilled" ? addOnsResult.value : []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load listing");
        setListing(null);
      } finally {
        setIsLoading(false);
      }
    };

    void load();
  }, [id]);

  const tripItem = useMemo(
    () =>
      listing ? listingToTripItem(listing, getSelectedVariant(listing, selectedVariantId)) : null,
    [listing, selectedVariantId]
  );
  const normalizedListing = useMemo(
    () => (listing ? normalizeListing(listing) : null),
    [listing]
  );
  const hotelRoomOptions = useMemo(
    () => (listing?.listing_type === "hotel" ? getHotelRoomOptions(listing) : []),
    [listing]
  );
  const safariOptions = useMemo(
    () => (listing?.listing_type === "safari" ? getSafariOptions(listing) : []),
    [listing]
  );
  const transferOptions = useMemo(
    () => (listing?.listing_type === "transfer" ? getTransferOptions(listing) : []),
    [listing]
  );
  const experienceOptions = useMemo(
    () => (listing?.listing_type === "experience" ? getExperienceOptions(listing) : []),
    [listing]
  );
  const selectedVariant = useMemo(
    () => (listing ? getSelectedVariant(listing, selectedVariantId) : null),
    [listing, selectedVariantId]
  );
  const detailFacts = useMemo(
    () => (listing ? listingDetailFacts(listing) : []),
    [listing]
  );
  const locationFacts = useMemo(
    () => (listing ? listingLocationFacts(listing) : []),
    [listing]
  );
  const typeLabel = useMemo(
    () => (listing ? formatListingTypeLabel(listing) : ""),
    [listing]
  );
  const activeMedia = useMemo(() => {
    if (!normalizedListing) return null;
    if (normalizedListing.mediaGallery.length === 0) return null;

    return (
      normalizedListing.mediaGallery.find((item) => item.id === selectedMediaId) ??
      normalizedListing.mediaGallery[0]
    );
  }, [normalizedListing, selectedMediaId]);
  const listingExcludes = useMemo(() => normalizedListing?.excludes ?? [], [normalizedListing]);
  const detailSections = useMemo(
    () => normalizedListing?.detailSections ?? [],
    [normalizedListing]
  );
  const cancellationPolicy = useMemo(
    () => normalizedListing?.policies[0]?.trim() ?? "",
    [normalizedListing]
  );
  const groupSize = useMemo(
    () =>
      typeof normalizedListing?.groupSize === "number" && normalizedListing.groupSize > 0
        ? normalizedListing.groupSize
        : null,
    [normalizedListing]
  );
  const activeAddOns = useMemo(
    () => addOns.filter((addOn) => addOn.is_active !== false),
    [addOns]
  );
  const generalAddOns = useMemo(
    () => activeAddOns.filter((addOn) => !addOn.room_id),
    [activeAddOns]
  );
  const roomAddOnGroups = useMemo(() => {
    const roomLookup = new Map(
      hotelRoomOptions.map((roomOption) => [roomOption.id, roomOption.name])
    );

    return activeAddOns
      .filter((addOn) => addOn.room_id)
      .reduce<Array<{ roomId: string; roomName: string; addOns: ListingAddOnResponse[] }>>(
        (groups, addOn) => {
          const roomId = addOn.room_id;
          if (!roomId) return groups;

          const roomName = roomLookup.get(roomId) ?? "Room add-ons";
          const existingGroup = groups.find((group) => group.roomId === roomId);

          if (existingGroup) {
            existingGroup.addOns.push(addOn);
            return groups;
          }

          return [...groups, { roomId, roomName, addOns: [addOn] }];
        },
        []
      );
  }, [activeAddOns, hotelRoomOptions]);

  const inCart = tripItem ? cart.some((item) => item.id === tripItem.id) : false;
  const isSaved = tripItem
    ? shortlist.some((item) => item.id === tripItem.id)
    : false;

  useEffect(() => {
    if (!normalizedListing) {
      setSelectedMediaId(null);
      return;
    }

    setSelectedMediaId(normalizedListing.mediaGallery[0]?.id ?? null);
  }, [normalizedListing]);

  useEffect(() => {
    if (!listing) {
      setSelectedVariantId(null);
      return;
    }

    if (listing.listing_type === "hotel") {
      const preferredVariant =
        getSelectedVariant(listing, selectedVariantId) ?? getSelectedVariant(listing);
      setSelectedVariantId(preferredVariant?.id ?? null);
    } else if (listing.listing_type === "safari") {
      const safariVariants = getSafariOptions(listing);
      if (safariVariants.length > 0) {
        const preferredVariant =
          safariVariants.find((safari) => safari.id === selectedVariantId) ?? safariVariants[0];
        setSelectedVariantId(preferredVariant.id);
      } else {
        setSelectedVariantId(null);
      }
    } else if (listing.listing_type === "transfer") {
      const transferVariants = getTransferOptions(listing);
      if (transferVariants.length > 0) {
        const preferredVariant =
          transferVariants.find((transfer) => transfer.id === selectedVariantId) ?? transferVariants[0];
        setSelectedVariantId(preferredVariant.id);
      } else {
        setSelectedVariantId(null);
      }
    } else if (listing.listing_type === "experience") {
      const experienceVariants = getExperienceOptions(listing);
      if (experienceVariants.length > 0) {
        const preferredVariant =
          experienceVariants.find((experience) => experience.id === selectedVariantId) ?? experienceVariants[0];
        setSelectedVariantId(preferredVariant.id);
      } else {
        setSelectedVariantId(null);
      }
    } else {
      setSelectedVariantId(null);
    }
  }, [listing, selectedVariantId]);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 text-muted-foreground">
        Loading listing details...
      </div>
    );
  }

  if (error || !listing || !tripItem || !normalizedListing) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <p className="text-destructive">{error || "Listing not found"}</p>
        <button
          onClick={() => router.push("/browse")}
          className="mt-4 px-4 py-2 rounded-lg border border-border hover:bg-muted"
        >
          Back to browse
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      <button
        onClick={() => router.back()}
        className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6"
        style={{ fontSize: "0.875rem" }}
      >
        <ArrowLeft className="w-4 h-4" /> Back to results
      </button>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="aspect-[16/9] rounded-2xl overflow-hidden bg-muted">
            <ImageWithFallback
              src={activeMedia?.url ?? normalizedListing.image}
              alt={activeMedia?.alt ?? normalizedListing.imageAlt}
              className="w-full h-full object-cover"
            />
          </div>

          {normalizedListing.mediaGallery.length > 1 && (
            <div className="grid grid-cols-4 gap-3 sm:grid-cols-5">
              {normalizedListing.mediaGallery.map((mediaItem) => {
                const isSelected = mediaItem.id === activeMedia?.id;

                return (
                  <button
                    key={mediaItem.id}
                    type="button"
                    onClick={() => setSelectedMediaId(mediaItem.id)}
                    className={`aspect-[4/3] overflow-hidden rounded-xl border transition-all ${
                      isSelected
                        ? "border-primary ring-2 ring-primary/20"
                        : "border-border hover:border-primary/40"
                    }`}
                    aria-label={`View image ${mediaItem.alt}`}
                    aria-pressed={isSelected}
                  >
                    <ImageWithFallback
                      src={mediaItem.url}
                      alt={mediaItem.alt}
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}

          <div className="bg-white rounded-2xl border border-border p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span
                  className="inline-flex items-center rounded-full bg-muted px-3 py-1 text-muted-foreground"
                  style={{ fontSize: "0.75rem", fontWeight: 500 }}
                >
                  {typeLabel}
                </span>
                <h1 style={{ fontSize: "1.5rem", fontWeight: 600 }}>{listing.title}</h1>
                <p
                  className="flex items-center gap-1.5 text-muted-foreground mt-1"
                  style={{ fontSize: "0.875rem" }}
                >
                  <MapPin className="w-4 h-4" />
                  {normalizedListing.location}
                </p>
              </div>
              {typeof normalizedListing.rating === "number" && (
                <div className="flex items-center gap-2">
                  <div className="bg-primary text-primary-foreground px-3 py-1.5 rounded-xl flex items-center gap-1">
                    <Star className="w-4 h-4" />
                    <span style={{ fontWeight: 500 }}>
                      {normalizedListing.rating.toFixed(1)}
                    </span>
                  </div>
                  {typeof normalizedListing.reviewCount === "number" && (
                    <span className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>
                      {normalizedListing.reviewCount} reviews
                    </span>
                  )}
                </div>
              )}
            </div>

            

            {normalizedListing.description && (
              <p
                className="mt-4 text-foreground/80"
                style={{ fontSize: "0.9375rem", lineHeight: 1.7 }}
              >
                {normalizedListing.description}
              </p>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {listingHighlights(listing).map((item) => (
                <span
                  key={item}
                  className="px-2 py-0.5 bg-muted text-muted-foreground rounded-full"
                  style={{ fontSize: "0.75rem" }}
                >
                  {item}
                </span>
              ))}
            </div>

            {normalizedListing.recommendation && (
              <div className="mt-4 rounded-xl border border-primary/15 bg-primary/5 p-4">
                <p
                  className="flex items-center gap-2 text-primary"
                  style={{ fontSize: "0.8125rem", fontWeight: 600 }}
                >
                  <Sparkles className="h-4 w-4" />
                  Why we recommend it
                </p>
                <p
                  className="mt-2 text-foreground/80"
                  style={{ fontSize: "0.875rem", lineHeight: 1.6 }}
                >
                  {normalizedListing.recommendation}
                </p>
              </div>
            )}

            {listingPolicies(listing).length > 0 && (
              <div className="mt-4">
                <PolicyChips items={listingPolicies(listing)} />
              </div>
            )}

            {(cancellationPolicy.length > 0 || groupSize !== null) && (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {cancellationPolicy.length > 0 && (
                  <CancellationPolicyCard policy={cancellationPolicy} />
                )}
                {groupSize !== null && <GroupSizeCard groupSize={groupSize} />}
              </div>
            )}

            {(locationFacts.length > 0 || detailFacts.length > 0 || detailSections.length > 0) && (
              <div className="mt-5 space-y-4">
                {locationFacts.length > 0 && (
                  <div className="rounded-xl bg-muted/40 p-4">
                    <p
                      className="flex items-center gap-2 text-foreground"
                      style={{ fontSize: "0.875rem", fontWeight: 500 }}
                    >
                      <MapPin className="h-4 w-4 text-primary" />
                      Location details
                    </p>
                    <div className="mt-3 space-y-2">
                      {locationFacts.map((fact) => (
                        <div
                          key={fact.label}
                          className="flex items-start justify-between gap-3"
                          style={{ fontSize: "0.8125rem" }}
                        >
                          <span className="text-muted-foreground">{fact.label}</span>
                          <span className="text-right text-foreground">{fact.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {detailFacts.length > 0 && (
                  <div className="rounded-xl bg-muted/40 p-4">
                    <p
                      className="text-foreground"
                      style={{ fontSize: "0.875rem", fontWeight: 500 }}
                    >
                      Quick facts
                    </p>
                    <div className="mt-3 space-y-2">
                      {detailFacts.map((fact) => (
                        <div
                          key={`${fact.label}-${fact.value}`}
                          className="flex items-start justify-between gap-3"
                          style={{ fontSize: "0.8125rem" }}
                        >
                          <span className="text-muted-foreground">{fact.label}</span>
                          <span className="text-right text-foreground">{fact.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {detailSections.length > 0 && (
                  <div className="grid gap-4 md:grid-cols-2">
                    {detailSections.map((section) => (
                      <div
                        key={section.title}
                        className="rounded-xl border border-border bg-white p-4"
                      >
                        <h2 style={{ fontSize: "0.9375rem", fontWeight: 600 }}>
                          {section.title}
                        </h2>

                        {section.facts.length > 0 && (
                          <div className="mt-3 space-y-2">
                            {section.facts.map((fact) => (
                              <div
                                key={`${section.title}-${fact.label}-${fact.value}`}
                                className="flex items-start justify-between gap-3"
                                style={{ fontSize: "0.8125rem" }}
                              >
                                <span className="text-muted-foreground">{fact.label}</span>
                                <span className="text-right text-foreground">{fact.value}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {section.bulletGroups.map((group) => (
                          <div key={`${section.title}-${group.label}`} className="mt-4">
                            <p
                              className="text-muted-foreground"
                              style={{ fontSize: "0.75rem", fontWeight: 600 }}
                            >
                              {group.label}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {group.items.map((item) => (
                                <span
                                  key={`${group.label}-${item}`}
                                  className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground"
                                  style={{ fontSize: "0.75rem" }}
                                >
                                  {item}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}

                        {section.notes.length > 0 && (
                          <div className="mt-4 space-y-2">
                            {section.notes.map((note) => (
                              <p
                                key={`${section.title}-${note}`}
                                className="text-foreground/80"
                                style={{ fontSize: "0.8125rem", lineHeight: 1.6 }}
                              >
                                {note}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* hotel variant options */}
          {listing.listing_type === "hotel" && hotelRoomOptions.length > 0 && (
            <div className="bg-white rounded-2xl border border-border p-6">
              <h2 className="mb-4" style={{ fontSize: "1.125rem", fontWeight: 500 }}>
                Room options
              </h2>
              <div className="space-y-3">
                {hotelRoomOptions.map((room) => {
                  const isSelected = room.id === selectedVariantId;

                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => setSelectedVariantId(room.id)}
                      className={`w-full border rounded-xl p-4 text-left transition-colors ${
                        isSelected
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p style={{ fontSize: "0.9375rem", fontWeight: 500 }}>{room.name}</p>
                            {room.isRecommended && <Badge variant="secondary">Recommended</Badge>}
                            {isSelected && <Badge variant="outline">Selected</Badge>}
                          </div>
                          <div
                            className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground"
                            style={{ fontSize: "0.8125rem" }}
                          >
                            {room.occupancyLabel && <span>{room.occupancyLabel}</span>}
                            <span>{room.bookingLabel}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <p
                            className="text-primary"
                            style={{ fontSize: "0.9375rem", fontWeight: 600 }}
                          >
                            {formatCurrency(room.price, room.currency)}
                          </p>
                          <p className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>
                            per room
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* safari variant options */}
          {listing.listing_type === "safari" && safariOptions.length > 0 && (
            <div className="bg-white rounded-2xl border border-border p-6">
              <h2 className="mb-4" style={{ fontSize: "1.125rem", fontWeight: 500 }}>
                Safari options
              </h2>
              <div className="space-y-3">
                {safariOptions.map((safari) => {
                  const isSelected = safari.id === selectedVariantId;

                  return (
                    <button
                      key={safari.id}
                      type="button"
                      onClick={() => setSelectedVariantId(safari.id)}
                      className={`w-full border rounded-xl p-4 text-left transition-colors ${
                        isSelected
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p style={{ fontSize: "0.9375rem", fontWeight: 500 }}>{safari.name}</p>
                            {safari.isRecommended && <Badge variant="secondary">Recommended</Badge>}
                            {isSelected && <Badge variant="outline">Selected</Badge>}
                          </div>
                          <div
                            className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground"
                            style={{ fontSize: "0.8125rem" }}
                          >
                            {safari.occupancyLabel && <span>{safari.occupancyLabel}</span>}
                            <span>{safari.bookingLabel}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <p
                            className="text-primary"
                            style={{ fontSize: "0.9375rem", fontWeight: 600 }}
                          >
                            {formatCurrency(safari.price, safari.currency)}
                          </p>
                          <p className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>
                            per person
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* transfer variant options */}
          {listing.listing_type === "transfer" && transferOptions.length > 0 && (
            <div className="bg-white rounded-2xl border border-border p-6">
              <h2 className="mb-4" style={{ fontSize: "1.125rem", fontWeight: 500 }}>
                Transfer options
              </h2>
              <div className="space-y-3">
                {transferOptions.map((transfer) => {
                  const isSelected = transfer.id === selectedVariantId;

                  return (
                    <button
                      key={transfer.id}
                      type="button"
                      onClick={() => setSelectedVariantId(transfer.id)}
                      className={`w-full border rounded-xl p-4 text-left transition-colors ${
                        isSelected
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p style={{ fontSize: "0.9375rem", fontWeight: 500 }}>{transfer.name}</p>
                            {transfer.isRecommended && <Badge variant="secondary">Recommended</Badge>}
                            {isSelected && <Badge variant="outline">Selected</Badge>}
                          </div>
                          <div
                            className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground"
                            style={{ fontSize: "0.8125rem" }}
                          >
                            {transfer.occupancyLabel && <span>{transfer.occupancyLabel}</span>}
                            <span>{transfer.bookingLabel}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <p
                            className="text-primary"
                            style={{ fontSize: "0.9375rem", fontWeight: 600 }}
                          >
                            {formatCurrency(transfer.price, transfer.currency)}
                          </p>
                          <p className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>
                            per person
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* experience variant options */}
          {listing.listing_type === "experience" && experienceOptions.length > 0 && (
            <div className="bg-white rounded-2xl border border-border p-6">
              <h2 className="mb-4" style={{ fontSize: "1.125rem", fontWeight: 500 }}>
                Experience options
              </h2>
              <div className="space-y-3">
                {experienceOptions.map((experience) => {
                  const isSelected = experience.id === selectedVariantId;

                  return (
                    <button
                      key={experience.id}
                      type="button"
                      onClick={() => setSelectedVariantId(experience.id)}
                      className={`w-full border rounded-xl p-4 text-left transition-colors ${
                        isSelected
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p style={{ fontSize: "0.9375rem", fontWeight: 500 }}>{experience.name}</p>
                            {experience.isRecommended && <Badge variant="secondary">Recommended</Badge>}
                            {isSelected && <Badge variant="outline">Selected</Badge>}
                          </div>
                          <div
                            className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground"
                            style={{ fontSize: "0.8125rem" }}
                          >
                            {experience.occupancyLabel && <span>{experience.occupancyLabel}</span>}
                            <span>{experience.bookingLabel}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <p
                            className="text-primary"
                            style={{ fontSize: "0.9375rem", fontWeight: 600 }}
                          >
                            {formatCurrency(experience.price, experience.currency)}
                          </p>
                          <p className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>
                            {experience.bookingLabel.toLowerCase()}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {(generalAddOns.length > 0 || roomAddOnGroups.length > 0) && (
            <ListingAddOnsSection
              generalAddOns={generalAddOns}
              roomAddOns={roomAddOnGroups}
            />
          )}

          {metrics.length > 0 && (
            <div className="bg-white rounded-2xl border border-border p-6">
              <h2 className="mb-4" style={{ fontSize: "1.125rem", fontWeight: 500 }}>
                Review metrics
              </h2>
              <div className="space-y-3">
                {metrics.map((metric) => (
                  <div key={metric.id} className="flex items-center gap-3">
                    <span className="w-28 text-muted-foreground" style={{ fontSize: "0.8125rem" }}>
                      {metric.label}
                    </span>
                    <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${Math.min(100, (metric.score / 5) * 100)}%` }}
                      />
                    </div>
                    <span style={{ fontSize: "0.8125rem" }}>{metric.score.toFixed(1)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {reviews.length > 0 && (
            <div className="bg-white rounded-2xl border border-border p-6">
              <h2 className="mb-4" style={{ fontSize: "1.125rem", fontWeight: 500 }}>
                Guest reviews
              </h2>
              <div className="space-y-3">
                {reviews.map((review) => (
                  <div key={review.id} className="border border-border rounded-xl p-4">
                    <p style={{ fontSize: "0.875rem" }}>{review.quote}</p>
                    <p className="text-muted-foreground mt-2" style={{ fontSize: "0.75rem" }}>
                      {review.author}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div>
          {typeof listing.latitude === "number" && typeof listing.longitude === "number" && (
            <MiniMap latitude={listing.latitude} longitude={listing.longitude} />
          )}
          <div className="sticky top-24 bg-white rounded-2xl border border-border p-6 space-y-4">
            <div>
              {/* variant price */}
              <span className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>
                {listing.listing_type === "hotel" ? "From" : "Price"}
              </span>
              <p className="text-primary" style={{ fontSize: "1.5rem", fontWeight: 600 }}>
                {formatCurrency(
                  selectedVariant?.pricing?.amount ??
                    listing.from_price?.amount ??
                    normalizedListing.price,
                  selectedVariant?.pricing?.currency ??
                    listing.from_price?.currency ??
                    normalizedListing.baseCurrency
                )}
              </p>
              {/* variant details */}
              {listing.listing_type === "hotel" && (
                <div className="mt-1 space-y-1">
                  {selectedVariant && (
                    <p className="text-foreground" style={{ fontSize: "0.8125rem", fontWeight: 500 }}>
                      {selectedVariant.name}
                    </p>
                  )}
                  <p className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>
                    per room
                  </p>
                </div>
              )}
              {listing.listing_type === "safari" && (
                <div className="mt-1 space-y-1">
                  {selectedVariant && (
                    <p className="text-foreground" style={{ fontSize: "0.8125rem", fontWeight: 500 }}>
                      {selectedVariant.name}
                    </p>
                  )}
                  <p className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>
                    per person
                  </p>
                </div>
              )}
              {listing.listing_type === "transfer" && (
                <div className="mt-1 space-y-1">
                  {selectedVariant && (
                    <p className="text-foreground" style={{ fontSize: "0.8125rem", fontWeight: 500 }}>
                      {selectedVariant.name}
                    </p>
                  )}
                  <p className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>
                    per person
                  </p>
                </div>
              )}
              {listing.listing_type === "experience" && (
                <div className="mt-1 space-y-1">
                  {selectedVariant && (
                    <p className="text-foreground" style={{ fontSize: "0.8125rem", fontWeight: 500 }}>
                      {selectedVariant.name}
                    </p>
                  )}
                  <p className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>
                    {selectedVariant?.booking_unit === "per_group" ? "per group" : 
                     selectedVariant?.booking_unit === "per_person" ? "per person" : "per package"}
                  </p>
                </div>
              )}
            </div>

            

            <button
              onClick={() => addToCart(tripItem)}
              disabled={inCart}
              className={`w-full py-3 rounded-xl flex items-center justify-center gap-2 ${
                inCart
                  ? "bg-muted text-muted-foreground"
                  : "bg-primary text-primary-foreground"
              }`}
            >
              <ShoppingCart className="w-4 h-4" />
              {inCart ? "Already in cart" : "Add to trip"}
            </button>

            <button
              onClick={() => addToShortlist(tripItem)}
              disabled={isSaved}
              className={`w-full py-3 rounded-xl border flex items-center justify-center gap-2 ${
                isSaved
                  ? "border-primary text-primary"
                  : "border-border hover:bg-muted"
              }`}
            >
              <Heart className="w-4 h-4" />
              {isSaved ? "Saved" : "Save to shortlist"}
            </button>
            
            {(normalizedListing.includes.length > 0 || listingExcludes.length > 0) && (
              <div
                className={`pt-3 border-t border-border grid gap-4 ${
                  listingExcludes.length > 0 ? "sm:grid-cols-2" : ""
                }`}
              >
                {normalizedListing.includes.length > 0 && (
                  <div>
                    <h3 style={{ fontSize: "0.875rem", fontWeight: 500 }}>
                      Includes
                    </h3>
                    <div className="mt-2 space-y-1">
                      {normalizedListing.includes.slice(0, 6).map((item) => (
                        <p
                          key={item}
                          className="flex items-center gap-2"
                          style={{ fontSize: "0.8125rem" }}
                        >
                          <Check className="w-4 h-4 text-primary shrink-0" />
                          {item}
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                {listingExcludes.length > 0 && (
                  <div>
                    <h3 style={{ fontSize: "0.875rem", fontWeight: 500 }}>
                      Excludes
                    </h3>
                    <div className="mt-2 space-y-1">
                      {listingExcludes.slice(0, 6).map((item) => (
                        <p
                          key={item}
                          className="flex items-center gap-2 text-muted-foreground"
                          style={{ fontSize: "0.8125rem" }}
                        >
                          <CircleX className="w-4 h-4 text-destructive shrink-0" />
                          {item}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
