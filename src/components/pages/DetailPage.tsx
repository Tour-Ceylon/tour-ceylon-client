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
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Check,
  CircleX,
  Heart,
  MapPin,
  Users,
  Briefcase,
  Sparkles,
  Star,
  ChevronLeft,
} from "lucide-react";
import {
  getGuestReviewsByListing,
  getListingAddOnsByListing,
  getListingById,
  getReviewMetricsByListing,
  getStayPropertyByListingId,
} from "@/lib/api/services";
import type {
  GuestReviewResponse,
  ListingAddOnResponse,
  ListingResponse,
  ReviewMetricResponse,
  StayPropertyResponse,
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
import { cn } from "@/components/ui/utils";
import {
  ErrorState,
  SessionExpiredState,
  SkeletonDetailPage,
} from "@/components/states";
import {
  DetailTopBar,
  PAGE_HEADER,
  PAGE_HEADER_BADGE,
  PAGE_HEADER_BADGE_SOFT,
  PAGE_HEADER_BADGE_ROW,
  PAGE_HEADER_META,
  PAGE_HEADER_META_ICON,
  PAGE_HEADER_TITLE,
} from "@/components/detail/DetailHero";
import { PhotoGallery, type PhotoGalleryImage } from "@/components/detail/PhotoGallery";
import { StayDetailTemplate } from "./StayDetailTemplate";
import { SafariDetailTemplate } from "./SafariDetailTemplate";
export function DetailPage() {
  const params = useParams();
  const id = params?.id as string;
  const router = useRouter();
  const { addToCart, removeFromCart, cart, addToShortlist, removeFromShortlist, shortlist } = useTrip();

  const [listing, setListing] = useState<ListingResponse | null>(null);
  const [reviews, setReviews] = useState<GuestReviewResponse[]>([]);
  const [metrics, setMetrics] = useState<ReviewMetricResponse[]>([]);
  const [addOns, setAddOns] = useState<ListingAddOnResponse[]>([]);
  const [stayProperty, setStayProperty] = useState<StayPropertyResponse | null>(null);
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string | null>(null);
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
        const resolvedId = baseListing.id || id;

        const [reviewsResult, metricsResult, addOnsResult] =
          await Promise.allSettled([
            getGuestReviewsByListing(resolvedId),
            getReviewMetricsByListing(resolvedId),
            getListingAddOnsByListing(resolvedId),
          ]);

        setReviews(reviewsResult.status === "fulfilled" ? reviewsResult.value : []);
        setMetrics(metricsResult.status === "fulfilled" ? metricsResult.value : []);
        setAddOns(addOnsResult.status === "fulfilled" ? addOnsResult.value : []);

        if (baseListing.listing_type === "hotel") {
          try {
            const propertyResult = await getStayPropertyByListingId(resolvedId);
            setStayProperty(propertyResult);
          } catch (e) {
            console.error("Failed to load stay property details", e);
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load listing");
        setListing(null);
      } finally {
        setIsLoading(false);
      }
    };

    void load();
  }, [id]);

  const experienceTimeSlots = useMemo<Array<{ id: string; label: string; category?: string; durationLabel?: string }>>(() => {
    const extra = ((listing?.activity_detail as any)?.extra_details ?? {}) as Record<string, any>;
    if (Array.isArray(extra.experienceTimeSlots) && extra.experienceTimeSlots.length > 0) {
      return extra.experienceTimeSlots
        .filter((s: any) => s && s.enabled !== false && s.label)
        .map((s: any, idx: number) => ({
          id: s.id || `slot-${idx}`,
          label: String(s.label),
          category: s.category ? String(s.category) : undefined,
          durationLabel: s.durationLabel ? String(s.durationLabel) : undefined,
        }));
    }
    if (Array.isArray(extra.departureTimes) && extra.departureTimes.length > 0) {
      return extra.departureTimes
        .filter((t: any) => typeof t === "string" && t.trim())
        .map((t: string, idx: number) => ({ id: `dep-${idx}`, label: t.trim() }));
    }
    return [];
  }, [listing]);

  useEffect(() => {
    if (experienceTimeSlots.length > 0) {
      setSelectedTimeSlot((prev) =>
        prev && experienceTimeSlots.some((s) => s.label === prev) ? prev : experienceTimeSlots[0].label
      );
    } else {
      setSelectedTimeSlot(null);
    }
  }, [experienceTimeSlots]);

  const tripItem = useMemo(() => {
    if (!listing) return null;
    const base = listingToTripItem(listing, getSelectedVariant(listing, selectedVariantId));
    if (selectedTimeSlot && (listing.listing_type === "experience" || listing.listing_type === "safari")) {
      return {
        ...base,
        title: `${base.title} (${selectedTimeSlot})`,
        selectedTimeSlot,
      };
    }
    return base;
  }, [listing, selectedVariantId, selectedTimeSlot]);
  const normalizedListing = useMemo(
    () => (listing ? normalizeListing(listing) : null),
    [listing]
  );
  const hotelRoomOptions = useMemo(
    () => (listing?.listing_type === "hotel" ? getHotelRoomOptions(listing, stayProperty ?? undefined) : []),
    [listing, stayProperty]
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
  /* The gallery, in the one shape PhotoGallery takes. `alt` is the stored alt
     text and is never rendered: the viewer shows it as a caption only when it
     reads like a sentence. */
  const galleryImages = useMemo<PhotoGalleryImage[]>(
    () =>
      (normalizedListing?.mediaGallery ?? [])
        .filter((item) => Boolean(item?.url))
        .map((item) => ({ id: item.id, url: item.url, alt: item.alt })),
    [normalizedListing]
  );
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
      /* Stays own this value now. StayDetailTemplate derives it from the room
         the guest actually selects (useRoomSelection), and nothing is selected
         on arrival. Pre-selecting the default variant here is what made the
         booking sidebar open already claiming a room — and re-asserting it on
         every change also snapped the guest's choice back to the default
         whenever the variant they picked had no `pricing` of its own. */
      return;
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
    /* A shaped skeleton rather than the centred spinner this used to show, so
       the hero, tabs, content column and booking card hold their places and
       the real page does not shove everything around when it arrives. */
    return <SkeletonDetailPage />;
  }

  if (error || !listing || !tripItem || !normalizedListing) {
    /* A 401 here means the login lapsed rather than the listing being broken,
       so it gets the session panel and a route to sign in instead of a
       generic failure. */
    const sessionExpired = /session expired|unauthorized/i.test(error ?? "");

    return (
      <div className="min-h-screen bg-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
          {sessionExpired ? (
            <SessionExpiredState
              actions={
                <Button
                  onClick={() =>
                    router.push(
                      `/sign-in?redirectTo=${encodeURIComponent(window.location.pathname + window.location.search)}`
                    )
                  }
                  className="rounded-2xl h-14 px-10 font-black uppercase tracking-widest shadow-xl shadow-primary/20"
                >
                  Sign in again
                </Button>
              }
            />
          ) : (
            <ErrorState
              icon={CircleX}
              title={error || "Listing not found"}
              description="We couldn't retrieve the details for this discovery."
              actions={
                <Button
                  onClick={() => router.push("/browse")}
                  className="rounded-2xl h-14 px-10 font-black uppercase tracking-widest shadow-xl shadow-primary/20"
                >
                  Back to Browse
                </Button>
              }
            />
          )}
        </div>
      </div>
    );
  }

  if (listing.listing_type === "hotel") {
    return (
      <StayDetailTemplate
        listing={listing}
        normalizedListing={normalizedListing}
        hotelRoomOptions={hotelRoomOptions}
        stayProperty={stayProperty}
        reviews={reviews}
        metrics={metrics}
        addOns={addOns}
        selectedVariantId={selectedVariantId}
        setSelectedVariantId={setSelectedVariantId}
        selectedMediaId={selectedMediaId}
        setSelectedMediaId={setSelectedMediaId}
      />
    );
  }

  if (listing.listing_type === "safari") {
    return (
      <SafariDetailTemplate
        listing={listing}
        normalizedListing={normalizedListing}
        reviews={reviews}
        metrics={metrics}
        addOns={addOns}
        selectedVariantId={selectedVariantId}
        setSelectedVariantId={setSelectedVariantId}
        selectedMediaId={selectedMediaId}
        setSelectedMediaId={setSelectedMediaId}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      <DetailTopBar label="Back to results" onClick={() => router.back()} />

      {/* HEADER — the same category, location, title and rating the hero wrote
          on the photograph, now on the page background above the gallery. */}
      <div className={PAGE_HEADER}>
        <div className={PAGE_HEADER_BADGE_ROW}>
          <span className={PAGE_HEADER_BADGE}>{typeLabel}</span>
          <span className={PAGE_HEADER_BADGE_SOFT}>
            <MapPin className="w-3.5 h-3.5 shrink-0 text-primary" />
            <span className="min-w-0 break-words">{normalizedListing.location}</span>
          </span>
        </div>
        <h1 className={PAGE_HEADER_TITLE}>{listing.title}</h1>
        {typeof normalizedListing.rating === "number" && (
          <div className={PAGE_HEADER_META}>
            <span className="flex flex-wrap items-center gap-2 min-w-0">
              <Star className={cn(PAGE_HEADER_META_ICON, "fill-accent text-accent")} />
              <span className="font-bold text-foreground">{normalizedListing.rating.toFixed(1)}</span>
              {typeof normalizedListing.reviewCount === "number" && (
                <span>({normalizedListing.reviewCount} reviews)</span>
              )}
            </span>
          </div>
        )}
      </div>

      {/* GALLERY — the shared one, replacing the 21:9 banner and the thumbnail
          strip whose only effect was to swap the banner image. */}
      <div className="mb-8">
        <PhotoGallery images={galleryImages} title={listing.title} />
      </div>

      <div className="grid lg:grid-cols-3 gap-8 lg:gap-10">
        <div className="lg:col-span-2 min-w-0 space-y-8">
            <div className="bg-card rounded-3xl shadow-sm border border-border p-6 md:p-8">
              {normalizedListing.description && (
                <p className="text-lg text-foreground/70 font-medium leading-relaxed max-w-full lg:max-w-4xl break-words">
                  {normalizedListing.description}
                </p>
              )}

              <div className="mt-8 flex flex-wrap gap-3">
                {listingHighlights(listing).map((item) => (
                  <span
                    key={item}
                    className="px-4 py-2 max-w-full bg-background text-foreground border border-border/40 rounded-xl font-black uppercase text-[10px] tracking-widest break-words"
                  >
                    {item}
                  </span>
                ))}
              </div>

              {normalizedListing.recommendation && (
                <div className="mt-10 rounded-2xl border border-primary/10 bg-primary/[0.02] p-8 md:p-10 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 blur-3xl group-hover:bg-primary/10 transition-colors" />
                  <div className="relative">
                    <p className="flex flex-wrap items-center gap-3 text-primary font-black uppercase tracking-[0.18em] sm:tracking-[0.3em] text-[11px] mb-4 min-w-0 break-words">
                      <Sparkles className="h-5 w-5 shrink-0 animate-pulse" />
                      Our Expert Recommendation
                    </p>
                    <p className="text-xl text-foreground font-semibold leading-relaxed tracking-tight">
                      "{normalizedListing.recommendation}"
                    </p>
                  </div>
                </div>
              )}

              {listingPolicies(listing).length > 0 && (
                <div className="mt-10">
                  <PolicyChips items={listingPolicies(listing)} />
                </div>
              )}

              {(cancellationPolicy.length > 0 || groupSize !== null) && (
                <div className="mt-10 grid gap-6 md:grid-cols-2">
                  {cancellationPolicy.length > 0 && (
                    <CancellationPolicyCard policy={cancellationPolicy} />
                  )}
                  {groupSize !== null && <GroupSizeCard groupSize={groupSize} />}
                </div>
              )}

              <div className="mt-10 space-y-6">
                {locationFacts.length > 0 && (
                  <div className="bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border">
                    <p className="flex flex-wrap items-center gap-3 text-foreground font-black uppercase tracking-[0.18em] sm:tracking-[0.3em] text-[11px] mb-6 min-w-0 break-words">
                      <MapPin className="h-5 w-5 shrink-0 text-primary" />
                      Location Facts
                    </p>
                    <div className="grid gap-6 sm:grid-cols-2">
                      {locationFacts.map((fact) => (
                        <div key={fact.label} className="space-y-1">
                          <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-60 font-black">{fact.label}</span>
                          <p className="text-sm font-black text-foreground break-words">{fact.value}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {detailFacts.length > 0 && (
                  <div className="bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border">
                    <p className="text-foreground font-black uppercase tracking-[0.18em] sm:tracking-[0.3em] text-[11px] mb-6 break-words">Discovery Details</p>
                    <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3">
                      {detailFacts.map((fact) => (
                        <div key={`${fact.label}-${fact.value}`} className="space-y-1">
                          <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-60">{fact.label}</span>
                          <p className="text-sm font-black text-foreground break-words">{fact.value}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {detailSections.length > 0 && (
                  <div className="grid gap-6">
                    {detailSections.map((section) => (
                      <div
                        key={section.title}
                        className="bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border"
                      >
                        <h2 className="text-2xl font-bold text-foreground mb-6">{section.title}</h2>

                        {section.bulletGroups.map((group) => (
                          <div key={`${section.title}-${group.label}`} className="mb-6">
                            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-60 mb-3">{group.label}</p>
                            <div className="flex flex-wrap gap-2">
                              {group.items.map((item) => (
                                <span
                                  key={`${group.label}-${item}`}
                                  className="rounded-xl max-w-full bg-background border border-border/40 px-3.5 py-1.5 text-[11px] font-black uppercase tracking-widest text-foreground break-words"
                                >
                                  {item}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}

                        {section.notes.length > 0 && (
                          <div className="space-y-4">
                            {section.notes.map((note) => (
                              <p key={`${section.title}-${note}`} className="text-sm text-foreground/70 font-medium leading-relaxed">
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
            </div>

            {/* variant options */}
            <div className="bg-card rounded-3xl border border-border p-6 md:p-8 shadow-sm">
                {experienceTimeSlots.length > 0 && (
                  <div className="mb-8 pb-6 border-b border-border/60">
                    <span className="text-primary font-black uppercase tracking-[0.18em] sm:tracking-[0.3em] text-[10px] mb-2 block break-words">
                      Step 1 · Choose Time Slot
                    </span>
                    <h2 className="text-xl font-bold text-foreground mb-4">Available Time Slots</h2>
                    <div className="flex flex-wrap gap-2.5">
                      {experienceTimeSlots.map((slot) => {
                        const active = selectedTimeSlot === slot.label;
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            onClick={() => setSelectedTimeSlot(slot.label)}
                            className={cn(
                              "px-4 py-2.5 rounded-xl border-2 text-left transition-all",
                              active
                                ? "border-primary bg-primary/[0.06] text-foreground shadow-sm"
                                : "border-border/60 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                            )}
                          >
                            <span className="block text-sm font-bold">{slot.label}</span>
                            {slot.durationLabel && (
                              <span className="block text-[11px] opacity-75">{slot.durationLabel}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="mb-8">
                  <span className="text-primary font-black uppercase tracking-[0.18em] sm:tracking-[0.3em] text-[10px] mb-2 block break-words">
                    {experienceTimeSlots.length > 0 ? "Step 2 · Choose Package" : "Choose your experience"}
                  </span>
                  <h2 className="text-2xl font-bold text-foreground">Available Options</h2>
                </div>

                <div className="space-y-4">
                    {/* hotel/safari/transfer/experience options using a unified styling */}
                    {(((listing.listing_type as any) === "hotel" ? hotelRoomOptions : 
                      (listing.listing_type as any) === "safari" ? safariOptions : 
                      (listing.listing_type as any) === "transfer" ? transferOptions : experienceOptions) as any[]).map((option) => {
                        const isSelected = option.id === selectedVariantId;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => setSelectedVariantId(option.id)}
                            className={cn(
                                "w-full border-2 rounded-2xl p-6 text-left transition-all group overflow-hidden relative",
                                isSelected
                                  ? "border-primary bg-primary/[0.02] shadow-xl shadow-primary/5"
                                  : "border-border/60 hover:border-primary/40 hover:bg-background"
                            )}
                          >
                            {isSelected && <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full -mr-12 -mt-12" />}
                            
                            <div className="flex flex-col sm:flex-row items-start sm:justify-between gap-3 sm:gap-6 relative min-w-0">
                              <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-3 mb-2">
                                  <p className="text-xl font-black text-foreground tracking-tight min-w-0 break-words">{option.name}</p>
                                  {option.isRecommended && (
                                      <span className="bg-primary/10 text-primary font-black uppercase tracking-widest text-[9px] px-2 py-0.5 rounded-full">
                                        Best Choice
                                      </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground font-bold uppercase text-[10px] tracking-widest opacity-60 min-w-0 [&>*]:min-w-0 [&>*]:max-w-full [&>*]:break-words">
                                  {option.occupancyLabel && (
                                      <span className="flex items-center gap-1.5">
                                          <Users className="w-3 h-3" />
                                          {option.occupancyLabel}
                                      </span>
                                  )}
                                  {option.durationLabel && <span>{option.durationLabel}</span>}
                                  <span>{option.bookingLabel}</span>
                                </div>
                                {option.description && (
                                  <p className="mt-2 text-xs text-muted-foreground leading-relaxed break-words">
                                    {option.description}
                                  </p>
                                )}
                                {Array.isArray(option.inclusions) && option.inclusions.length > 0 && (
                                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                                    {(option.inclusions ?? []).map((inc: string) => (
                                      <span
                                        key={`inc-${inc}`}
                                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/5 text-primary border border-primary/15"
                                      >
                                        {inc}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                              <div className="text-left sm:text-right sm:shrink-0 min-w-0">
                                <p className="text-2xl font-black text-primary tracking-tight leading-none mb-1 break-words">
                                  {formatCurrency(option.price, option.currency)}
                                </p>
                                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-60">
                                  {listing.listing_type === "hotel"
                                    ? "per room"
                                    : (option as any).booking_unit === "per_group"
                                      ? "per group"
                                      : (option as any).booking_unit === "per_vehicle"
                                        ? "per vehicle"
                                        : (option as any).booking_unit === "per_day"
                                          ? "per day"
                                          : "per person"}
                                </p>
                                {option.childPrice != null && Number(option.childPrice) > 0 && (
                                  <p className="mt-1 text-[11px] font-semibold text-muted-foreground">
                                    Child: {formatCurrency(Number(option.childPrice), option.currency)}
                                  </p>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                    })}
                </div>
            </div>

            {listing.listing_type === "experience" && (() => {
              const extra = ((listing.activity_detail as any)?.extra_details ?? {}) as Record<string, any>;
              const safety = (extra.safetyRequirements ?? {}) as Record<string, any>;
              const operatingDays: string[] = Array.isArray(extra.operatingDays) ? extra.operatingDays : [];
              const departureTimes: string[] = Array.isArray(extra.departureTimes) ? extra.departureTimes : [];
              const notSuitableFor: string[] = Array.isArray(safety.notSuitableFor) ? safety.notSuitableFor : [];
              const itinerary: any[] = Array.isArray(extra.itinerary) ? extra.itinerary : [];
              const hasContent =
                operatingDays.length > 0 ||
                departureTimes.length > 0 ||
                safety.minWeightKg ||
                safety.maxWeightKg ||
                safety.swimmingRequired ||
                safety.weatherDependent ||
                notSuitableFor.length > 0 ||
                itinerary.length > 0;
              if (!hasContent) return null;

              return (
                <div className="bg-card rounded-3xl border border-border p-6 md:p-8 shadow-sm space-y-6">
                  <div>
                    <span className="text-primary font-black uppercase tracking-[0.18em] sm:tracking-[0.3em] text-[10px] mb-2 block">
                      Know before you go
                    </span>
                    <h2 className="text-2xl font-bold text-foreground">Schedule &amp; Safety Requirements</h2>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4 text-sm">
                    {operatingDays.length > 0 && (
                      <div className="rounded-2xl border border-border/60 p-4">
                        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1">
                          Operating Days
                        </p>
                        <p className="font-semibold text-foreground">{operatingDays.join(", ")}</p>
                      </div>
                    )}
                    {departureTimes.length > 0 && (
                      <div className="rounded-2xl border border-border/60 p-4">
                        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1">
                          Departure Times
                        </p>
                        <p className="font-semibold text-foreground">{departureTimes.join(" · ")}</p>
                      </div>
                    )}
                    {(safety.minWeightKg || safety.maxWeightKg) && (
                      <div className="rounded-2xl border border-border/60 p-4">
                        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1">
                          Weight Limits
                        </p>
                        <p className="font-semibold text-foreground">
                          {safety.minWeightKg ? `Min ${safety.minWeightKg} kg` : ""}
                          {safety.minWeightKg && safety.maxWeightKg ? " · " : ""}
                          {safety.maxWeightKg ? `Max ${safety.maxWeightKg} kg` : ""}
                        </p>
                      </div>
                    )}
                    {(extra.bookingCutoffHours > 0 || typeof extra.instantConfirmation === "boolean") && (
                      <div className="rounded-2xl border border-border/60 p-4">
                        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1">
                          Booking Rules
                        </p>
                        <p className="font-semibold text-foreground">
                          {extra.instantConfirmation !== false ? "Instant confirmation" : "Vendor confirmation"}
                          {Number(extra.bookingCutoffHours) > 0 ? ` · Book ${extra.bookingCutoffHours}h+ ahead` : ""}
                        </p>
                      </div>
                    )}
                  </div>

                  {(safety.swimmingRequired || safety.weatherDependent || safety.safetyGearIncluded) && (
                    <div className="flex flex-wrap gap-2">
                      {safety.safetyGearIncluded && (
                        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-primary/5 text-primary border border-primary/15">
                          Safety gear &amp; instructor included
                        </span>
                      )}
                      {safety.swimmingRequired && (
                        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-muted text-foreground border border-border">
                          Swimming ability required
                        </span>
                      )}
                      {safety.weatherDependent && (
                        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-muted text-foreground border border-border">
                          Weather-dependent (free reschedule/refund)
                        </span>
                      )}
                    </div>
                  )}

                  {notSuitableFor.length > 0 && (
                    <div>
                      <p className="text-xs font-bold text-foreground mb-2">Not suitable for:</p>
                      <div className="flex flex-wrap gap-2">
                        {notSuitableFor.map((item) => (
                          <span
                            key={item}
                            className="px-3 py-1 rounded-full text-xs font-medium bg-muted/70 text-muted-foreground border border-border/60"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {itinerary.length > 0 && (
                    <div className="pt-4 border-t border-border/60 space-y-3">
                      <h3 className="text-base font-bold text-foreground">What to Expect</h3>
                      <div className="space-y-2.5">
                        {itinerary.map((stop, idx) => (
                          <div key={stop.id || idx} className="rounded-2xl border border-border/60 p-4">
                            <div className="flex flex-wrap items-center gap-2">
                              {stop.time && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary">
                                  {stop.time}
                                </span>
                              )}
                              <p className="text-sm font-bold text-foreground">
                                {stop.title || `Step ${idx + 1}`}
                              </p>
                            </div>
                            {stop.description && (
                              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                                {stop.description}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {(generalAddOns.length > 0 || roomAddOnGroups.length > 0) && (
              <ListingAddOnsSection
                generalAddOns={generalAddOns}
                roomAddOns={roomAddOnGroups}
              />
            )}

            {/* Review Metrics & Guest Reviews */}
            <div className="grid md:grid-cols-2 gap-8">
                {metrics.length > 0 && (
                    <div className="bg-card rounded-3xl border border-border p-6 md:p-8 shadow-sm">
                      <p className="text-foreground font-black uppercase tracking-[0.18em] sm:tracking-[0.3em] text-[11px] mb-8 break-words">Trust Metrics</p>
                      <div className="space-y-6">
                        {metrics.map((metric) => (
                          <div key={metric.id} className="space-y-2">
                            <div className="flex justify-between items-center gap-2 px-1 min-w-0">
                                <span className="text-[10px] font-black uppercase tracking-widest text-foreground min-w-0 break-words">
                                  {metric.label}
                                </span>
                                <span className="text-[11px] font-black text-primary">{metric.score.toFixed(1)}</span>
                            </div>
                            <div className="h-2 bg-muted/40 rounded-full overflow-hidden p-[1px]">
                              <div
                                className="h-full bg-primary rounded-full transition-all duration-1000 shadow-sm"
                                style={{ width: `${Math.min(100, (metric.score / 5) * 100)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                )}

                {reviews.length > 0 && (
                    <div className="bg-card rounded-3xl border border-border p-6 md:p-8 shadow-sm">
                      <p className="text-foreground font-black uppercase tracking-[0.18em] sm:tracking-[0.3em] text-[11px] mb-8 break-words">Guest Stories</p>
                      <div className="space-y-4">
                        {reviews.slice(0, 3).map((review) => (
                          <div key={review.id} className="border border-border/40 rounded-2xl p-5 bg-background/50 group hover:bg-card hover:border-primary/20 transition-all">
                            <p className="text-sm font-medium leading-relaxed italic text-foreground/80 break-words">"{review.quote}"</p>
                            <div className="flex items-center gap-2 mt-4 text-muted-foreground min-w-0">
                                <div className="h-[1px] w-4 shrink-0 bg-border" />
                                <p className="text-[10px] font-black uppercase tracking-widest min-w-0 break-words">{review.author}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                )}
            </div>
          </div>

          <div className="min-w-0 space-y-8">
            <div className="lg:sticky lg:top-[calc(var(--navbar-pinned-top)_+_1.5rem)] min-w-0 space-y-6">
                {/* Price Sidebar */}
                <div className="bg-card rounded-3xl border border-border p-6 shadow-xl shadow-primary/10 space-y-8 overflow-hidden relative group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-primary/[0.03] rounded-full -mr-16 -mt-16 blur-2xl" />
                    
                    <div className="relative">
                        <span className="text-primary font-black uppercase tracking-[0.18em] sm:tracking-[0.3em] text-[10px] mb-2 block break-words">Premium Discovery</span>
                        <div className="flex flex-wrap items-baseline gap-1 min-w-0">
                            <span className="text-[clamp(1.875rem,9vw,3rem)] font-black text-foreground tracking-tighter min-w-0 break-words">
                                {formatCurrency(
                                  selectedVariant?.pricing?.amount ??
                                    listing.from_price?.amount ??
                                    normalizedListing.price,
                                  selectedVariant?.pricing?.currency ??
                                    listing.from_price?.currency ??
                                    normalizedListing.baseCurrency
                                )}
                            </span>
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-60 mt-1 block px-1 break-words">
                            All Inclusive Pricing
                        </span>
                    </div>

                    <div className="space-y-3 relative">
                        <button
                            onClick={() => {
                                if (!tripItem) return;
                                addToCart(tripItem);
                                const bookingType = listing.listing_type === "safari" ? "safari" : listing.listing_type === "experience" ? "experience" : "package";
                                router.push(`/booking/contact?type=${bookingType}`);
                            }}
                            className={cn(
                                "w-full min-h-14 h-auto py-3 rounded-2xl flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center font-black uppercase text-[11px] sm:text-xs tracking-[0.12em] sm:tracking-[0.2em] transition-all active:scale-[0.98] shadow-xl shadow-primary/20",
                                inCart
                                    ? "bg-[var(--forest-green)]/10 text-[color:var(--forest-green)] border border-[var(--forest-green)]/30 hover:bg-[var(--forest-green)]/15"
                                    : "bg-primary text-primary-foreground hover:bg-secondary"
                            )}
                        >
                            {inCart ? (
                                <>
                                    <Check className="w-5 h-5 stroke-[3px]" />
                                    In Your Trip
                                </>
                            ) : (
                                <>
                                    <Briefcase className="w-5 h-5" />
                                    Add to Trip
                                </>
                            )}
                        </button>

                        <button
                            onClick={() => {
                                if (isSaved) {
                                    removeFromShortlist(tripItem.id);
                                } else {
                                    addToShortlist(tripItem);
                                }
                            }}
                            className={cn(
                                "w-full min-h-14 h-auto py-3 rounded-2xl border-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center font-black uppercase text-[11px] sm:text-xs tracking-[0.12em] sm:tracking-[0.2em] transition-all transform active:scale-95",
                                isSaved
                                    ? "border-primary text-primary bg-primary/5"
                                    : "border-border/60 text-muted-foreground hover:bg-muted hover:border-primary/40"
                            )}
                        >
                            <Heart className={cn("w-5 h-5", isSaved && "fill-primary")} />
                            {isSaved ? "Saved to List" : "Save to List"}
                        </button>
                    </div>

                    {(normalizedListing.includes.length > 0 || listingExcludes.length > 0) && (
                      <div className="pt-8 border-t border-border/50 relative">
                        <div className="grid gap-6">
                            {normalizedListing.includes.length > 0 && (
                              <div className="space-y-4">
                                <h3 className="text-[11px] font-black uppercase tracking-[0.14em] sm:tracking-[0.2em] text-foreground break-words">What's Included</h3>
                                <div className="space-y-3">
                                  {normalizedListing.includes.slice(0, 6).map((item) => (
                                    <p key={item} className="flex items-start gap-3 text-sm font-medium text-foreground/70 min-w-0 break-words">
                                      <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                                      {item}
                                    </p>
                                  ))}
                                </div>
                              </div>
                            )}

                            {listingExcludes.length > 0 && (
                              <div className="space-y-4">
                                <h3 className="text-[11px] font-black uppercase tracking-[0.14em] sm:tracking-[0.2em] text-foreground break-words">Exclusions</h3>
                                <div className="space-y-3">
                                  {listingExcludes.slice(0, 6).map((item) => (
                                    <p key={item} className="flex items-start gap-3 text-sm font-medium text-muted-foreground min-w-0 break-words">
                                      <CircleX className="w-4 h-4 text-destructive shrink-0 mt-0.5 opacity-60" />
                                      {item}
                                    </p>
                                  ))}
                                </div>
                              </div>
                            )}
                        </div>
                      </div>
                    )}
                </div>

                {/* Map Section */}
                {typeof listing.latitude === "number" && typeof listing.longitude === "number" && (
                    <div className="rounded-3xl overflow-hidden border border-border/80 shadow-xl shadow-primary/5 bg-card p-2">
                        <div className="h-[300px] rounded-2xl overflow-hidden">
                            <MiniMap latitude={listing.latitude} longitude={listing.longitude} />
                        </div>
                        <div className="p-6 text-center">
                            <p className="text-[10px] font-black uppercase tracking-wider sm:tracking-widest text-muted-foreground opacity-60 break-words">Exact location provided after booking</p>
                        </div>
                    </div>
                )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
