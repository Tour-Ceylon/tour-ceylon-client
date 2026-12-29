import type { TripItem } from "@/context/TripContext";
import type {
  BookingUnit,
  CurrencyCode,
  ListingResponse,
  ListingType,
  ListingVariantResponse,
  MediaGalleryItem,
  StayPropertyResponse,
} from "@/lib/api/types";

export interface ListingDetailFact {
  label: string;
  value: string;
}

export interface UiListingMediaItem {
  id: string;
  url: string;
  alt: string;
  sortOrder: number;
  isCover: boolean;
  mediaType: string;
}

export interface UiListingSection {
  title: string;
  facts: ListingDetailFact[];
  bulletGroups: Array<{ label: string; items: string[] }>;
  notes: string[];
}

export interface UiListing {
  id: string;
  listingId: string;
  listingType: ListingType;
  tripType: TripItem["type"];
  typeLabel: string;
  title: string;
  location: string;
  description: string;
  image: string;
  imageAlt: string;
  mediaGallery: UiListingMediaItem[];
  price: number;
  baseCurrency: CurrencyCode;
  rating: number | null;
  reviewCount: number | null;
  policies: string[];
  highlights: string[];
  recommendation: string | null;
  includes: string[];
  excludes: string[];
  locationFacts: ListingDetailFact[];
  detailFacts: ListingDetailFact[];
  detailSections: UiListingSection[];
  groupSize: number | null;
  /**
   * Where the thing actually HAPPENS, when that is a different place from the
   * listing's destination.
   *
   * For a safari the destination is the pickup town, not the park: the Minneriya
   * safari is sold out of Sigiriya, so `location` reads "Sigiriya" while the
   * park is Minneriya National Park. Rather than redefine `location` — which
   * would change every safari card, detail page and similar-listing row at
   * once — the park is published alongside it and callers that want the park
   * can say so.
   */
  park: string | null;
  /** Human duration, pre-formatted; null when the record has no duration. */
  durationLabel: string | null;
  /**
   * Whether `image` is the listing's OWN photograph.
   *
   * False means `image` is the shared placeholder every image-less listing
   * falls back to, so a caller showing several listings side by side can draw a
   * neutral block instead of repeating one stock photo across all of them.
   */
  hasImage: boolean;
  latitude: number | null;
  longitude: number | null;
}

export type StayRatePlan = "standard" | "non_refundable";

export interface RoomDiscount {
  label?: string;
  type?: string;
  discountType?: string;
  value?: number | string;
  isActive?: boolean;
  is_active?: boolean;
  active?: boolean;
}

export interface EffectiveRoomPriceResult {
  effectivePrice: number;
  originalBasePrice: number;
  discountTotal: number;
  discountPercent: number;
  ratePlan: StayRatePlan;
  nonRefundableDiscountPercent: number;
  appliedDiscounts: Array<{
    label: string;
    type: "percentage" | "flat" | "non_refundable";
    value: number;
    reduction: number;
  }>;
}

export interface UiHotelRoomOption {
  id: string;
  roomTypeId?: string;
  name: string;
  description?: string | null;
  occupancyLabel: string | null;
  bookingLabel: string;
  price: number;
  currency: CurrencyCode;
  isRecommended: boolean;
  discounts?: RoomDiscount[];
  smoking?: boolean | null;
  bedConfiguration?: Record<string, any>;
  bathroom?: Record<string, any>;
  size?: string | null;
  sizeUnit?: string | null;
  maxGuests?: string | null;
  images?: string[];
  count?: number;
  total_units?: number;
  memberIds?: string[];
  roomAmenities?: string[];
  roomView?: string;
}

export interface UiSafariOption {
  id: string;
  name: string;
  occupancyLabel: string | null;
  bookingLabel: string;
  price: number;
  currency: CurrencyCode;
  isRecommended: boolean;
}

export interface UiTransferOption {
  id: string;
  name: string;
  occupancyLabel: string | null;
  bookingLabel: string;
  price: number;
  currency: CurrencyCode;
  isRecommended: boolean;
}

export interface UiExperienceOption {
  id: string;
  name: string;
  occupancyLabel: string | null;
  bookingLabel: string;
  booking_unit?: string;
  capacityMin?: number | null;
  capacityMax?: number | null;
  price: number;
  currency: CurrencyCode;
  isRecommended: boolean;
  description?: string;
  durationLabel?: string;
  timeSlots?: string[];
  inclusions?: string[];
  childPrice?: number | null;
}

export const BROWSE_TABS = [
  "Stays",
  "Experiences",
  "Safaris",
  "Transport",
  "Packages",
] as const;

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1527631746610-bca00a040d60?auto=format&fit=crop&w=1200&q=80";

export type BrowseTab = (typeof BROWSE_TABS)[number];

type PresentationType = "stay" | "experience" | "safari" | "transport";

export function browseTabToListingType(tab: BrowseTab): ListingType | null {
  if (tab === "Stays") return "hotel";
  if (tab === "Experiences") return "experience";
  if (tab === "Safaris") return "safari";
  if (tab === "Transport") return "transfer";
  return null;
}

export function searchParamToBrowseTab(value: string | null): BrowseTab {
  if (!value) return "Stays";
  const normalized = value.toLowerCase();

  if (normalized === "stays" || normalized === "stay" || normalized === "hotel") {
    return "Stays";
  }
  if (
    normalized === "experiences" ||
    normalized === "experience" ||
    normalized === "tour" ||
    normalized === "activity"
  ) {
    return "Experiences";
  }
  if (normalized === "safaris" || normalized === "safari") return "Safaris";
  if (
    normalized === "transport" ||
    normalized === "transfers" ||
    normalized === "transfer"
  ) {
    return "Transport";
  }
  if (normalized === "packages" || normalized === "package") return "Packages";

  return "Stays";
}

function hasValue(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function normalizeText(value: string | null | undefined): string | null {
  return hasValue(value) ? value.trim() : null;
}

function normalizeArray(values: Array<string | null | undefined> | null | undefined): string[] {
  return (values ?? [])
    .map((value) => normalizeText(value))
    .filter((value): value is string => value !== null);
}

function createFact(label: string, value: string | null | undefined): ListingDetailFact | null {
  const normalized = normalizeText(value);
  return normalized ? { label, value: normalized } : null;
}

function createNumberFact(label: string, value: number | null | undefined): ListingDetailFact | null {
  if (typeof value !== "number" || Number.isNaN(value)) return null;
  return { label, value: value.toString() };
}

export function toTitleCase(value: string): string {
  return value
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase())
    .join(" ");
}

function formatTime(value: string | null | undefined): string | null {
  const normalized = normalizeText(value);
  if (!normalized) return null;

  const [hours, minutes] = normalized.split(":");
  if (!hours || !minutes) return normalized;

  const hourNumber = Number(hours);
  if (Number.isNaN(hourNumber)) return normalized;

  const suffix = hourNumber >= 12 ? "PM" : "AM";
  const normalizedHour = hourNumber % 12 || 12;
  return `${normalizedHour}:${minutes} ${suffix}`;
}

function formatDurationDays(days: number | null | undefined): string | null {
  if (typeof days !== "number" || days <= 0) return null;
  return `${days} day${days === 1 ? "" : "s"}`;
}

export function formatDurationMinutes(minutes: number | null | undefined): string | null {
  if (typeof minutes !== "number" || minutes <= 0) return null;

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours > 0 && remainingMinutes > 0) {
    return `${hours}h ${remainingMinutes}m`;
  }
  if (hours > 0) return `${hours}h`;
  return `${remainingMinutes}m`;
}

function formatBooleanLabel(
  value: boolean | null | undefined,
  positive: string,
  negative?: string
): string | null {
  if (typeof value !== "boolean") return null;
  if (value) return positive;
  return negative ?? null;
}

function formatRangeLabel(min: number | null | undefined, max: number | null | undefined) {
  if (typeof min === "number" && typeof max === "number") {
    return `${min}-${max} guests`;
  }
  if (typeof max === "number") return `Up to ${max} guests`;
  if (typeof min === "number") return `From ${min} guests`;
  return null;
}

function formatBookingUnitLabel(bookingUnit: BookingUnit): string {
  if (bookingUnit === "per_room") return "Per room";
  if (bookingUnit === "per_person") return "Per person";
  if (bookingUnit === "per_group") return "Per group";
  if (bookingUnit === "per_vehicle") return "Per vehicle";
  if (bookingUnit === "per_day") return "Per day";
  if (bookingUnit === "per_seat") return "Per seat";
  return "Per package";
}

function formatJoin(values: string[], separator = ", "): string | null {
  return values.length > 0 ? values.join(separator) : null;
}

function formatCoordinate(value: number | null | undefined): string | null {
  if (typeof value !== "number" || Number.isNaN(value)) return null;
  return value.toFixed(4);
}

function compareMediaOrder(left: MediaGalleryItem, right: MediaGalleryItem) {
  const leftSortOrder = left.sort_order ?? Number.MAX_SAFE_INTEGER;
  const rightSortOrder = right.sort_order ?? Number.MAX_SAFE_INTEGER;

  return leftSortOrder - rightSortOrder;
}

function normalizeListingMedia(listing: ListingResponse): UiListingMediaItem[] {
  return [...(listing.gallery ?? [])]
    .filter((item) => hasValue(item.url))
    .sort(compareMediaOrder)
    .map((item) => ({
      id: item.id,
      url: item.url,
      alt: hasValue(item.alt_text) ? item.alt_text.trim() : listing.title,
      sortOrder: item.sort_order ?? Number.MAX_SAFE_INTEGER,
      isCover: item.is_primary,
      mediaType: "image",
    }));
}

function getPrimaryListingImage(listing: ListingResponse) {
  const gallery = normalizeListingMedia(listing);
  const coverFromSummary =
    listing.cover_image && hasValue(listing.cover_image.url)
      ? {
          id: listing.cover_image.id,
          url: listing.cover_image.url,
          alt: hasValue(listing.cover_image.alt_text)
            ? listing.cover_image.alt_text.trim()
            : listing.title,
          sortOrder: -1,
          isCover: true,
          mediaType: "image",
        }
      : null;
  const coverImage = coverFromSummary ?? gallery.find((item) => item.isCover) ?? gallery[0] ?? null;

  if (coverImage) {
    return {
      image: coverImage.url,
      imageAlt: coverImage.alt,
      mediaGallery:
        gallery.length > 0
          ? gallery
          : coverFromSummary
            ? [coverFromSummary]
            : [],
    };
  }

  return {
    image: DEFAULT_IMAGE,
    imageAlt: listing.title,
    mediaGallery: [],
  };
}

function isSafariLikeListing(listing: ListingResponse): boolean {
  if (listing.listing_type !== "safari" || !listing.safari_detail) {
    return false;
  }

  const detail = listing.safari_detail;
  const title = `${listing.title} ${listing.description ?? ""}`.toLowerCase();

  return Boolean(
    normalizeText(detail.national_park) ||
      normalizeText(detail.safari_type) ||
      normalizeArray(detail.wildlife_highlights).length > 0 ||
      title.includes("safari") ||
      title.includes("wildlife") ||
      title.includes("park")
  );
}

function resolvePresentationType(listing: ListingResponse): PresentationType {
  if (listing.listing_type === "hotel") return "stay";
  if (listing.listing_type === "transfer") return "transport";
  if (listing.listing_type === "experience") return "experience";
  if (listing.listing_type === "tour") return "experience";
  return isSafariLikeListing(listing) ? "safari" : "experience";
}

export function shouldIncludeListingInBrowseTab(
  listing: ListingResponse,
  tab: BrowseTab
): boolean {
  const presentationType = resolvePresentationType(listing);

  if (tab === "Stays") return presentationType === "stay";
  if (tab === "Experiences") return presentationType === "experience";
  if (tab === "Safaris") return presentationType === "safari";
  if (tab === "Transport") return presentationType === "transport";
  return false;
}

function createLocationFacts(listing: ListingResponse): ListingDetailFact[] {
  const hotelDetail = listing.hotel_detail;

  return [
    createFact("Destination", listing.destination.name),
    createFact("Destination type", toTitleCase(listing.destination.destination_type)),
    createFact("City", hotelDetail?.city ?? null),
    createFact("District", hotelDetail?.district ?? null),
    createFact("Latitude", formatCoordinate(listing.latitude)),
    createFact("Longitude", formatCoordinate(listing.longitude)),
  ].filter((fact): fact is ListingDetailFact => fact !== null);
}

function createStaySections(listing: ListingResponse): UiListingSection[] {
  if (!listing.hotel_detail) return [];
  const detail = listing.hotel_detail;
  const amenities = normalizeArray(detail.amenities);
  const mealPlans = normalizeArray(detail.meal_plans);
  const languages = normalizeArray(detail.languages_spoken);
  const contacts = [
    createFact("Phone", detail.contact_phone),
    createFact("Email", detail.contact_email),
    createFact("Website", detail.website),
    createFact("Map link", detail.google_map_url),
  ].filter((fact): fact is ListingDetailFact => fact !== null);

  return [
    {
      title: "Property overview",
      facts: [
        createFact(
          "Property type",
          detail.property_type ? toTitleCase(detail.property_type) : null
        ),
        createFact(
          "Star rating",
          typeof detail.star_rating === "number" ? `${detail.star_rating}-star` : null
        ),
        createFact("Property name", detail.property_name),
        createFact("Short location", detail.short_location),
        createNumberFact("Rooms", detail.room_count),
        createNumberFact("Max guest capacity", detail.max_guest_capacity),
      ].filter((fact): fact is ListingDetailFact => fact !== null),
      bulletGroups: [
        { label: "Amenities", items: amenities.map((item) => toTitleCase(item)) },
        { label: "Meal plans", items: mealPlans.map((item) => toTitleCase(item)) },
        { label: "Languages", items: languages.map((item) => toTitleCase(item)) },
      ].filter((group) => group.items.length > 0),
      notes: [],
    },
    {
      title: "Stay policies",
      facts: [
        createFact("Check-in", formatTime(detail.check_in_time)),
        createFact("Check-out", formatTime(detail.check_out_time)),
        createFact(
          "Parking",
          formatBooleanLabel(detail.parking_available, "Available", "Not available")
        ),
        createFact(
          "Wi-Fi",
          formatBooleanLabel(detail.wifi_available, "Available", "Not available")
        ),
        createFact(
          "Pets",
          formatBooleanLabel(detail.pets_allowed, "Allowed", "Not allowed")
        ),
      ].filter((fact): fact is ListingDetailFact => fact !== null),
      bulletGroups: [],
      notes: [
        detail.child_policy,
        detail.smoking_policy,
        detail.cancellation_policy,
        detail.extra_bed_policy,
        detail.check_in_notes,
        detail.check_out_notes,
      ]
        .map((value) => normalizeText(value))
        .filter((value): value is string => value !== null),
    },
    {
      title: "Contact & location",
      facts: [
        createFact("Address line 1", detail.address_line_1),
        createFact("Address line 2", detail.address_line_2),
        createFact("City", detail.city),
        createFact("District", detail.district),
        createFact("Postal code", detail.postal_code),
        ...contacts,
      ].filter((fact): fact is ListingDetailFact => fact !== null),
      bulletGroups: [],
      notes: [],
    },
  ].filter(
    (section) =>
      section.facts.length > 0 ||
      section.bulletGroups.length > 0 ||
      section.notes.length > 0
  );
}

function createExperienceSections(listing: ListingResponse): UiListingSection[] {
  // Handle new experience type with activity_detail
  if (listing.listing_type === "experience" && listing.activity_detail) {
    const detail = listing.activity_detail;
    const includes = normalizeArray(detail.included_items);
    const excludes = normalizeArray(detail.excluded_items);
    const languages = normalizeArray(detail.languages);
    const whatToBring = normalizeArray(detail.what_to_bring);
    const highlights = normalizeArray(detail.highlights);

    return [
      {
        title: "Activity overview",
        facts: [
          createFact(
            "Activity type",
            detail.activity_type ? toTitleCase(detail.activity_type) : null
          ),
          createFact("Duration", formatDurationMinutes(detail.duration_minutes)),
          createFact("Meeting point", detail.meeting_point),
          createFact(
            "Difficulty",
            detail.difficulty_level ? toTitleCase(detail.difficulty_level) : null
          ),
        ].filter((fact): fact is ListingDetailFact => fact !== null),
        bulletGroups: [
          { label: "Highlights", items: highlights },
          { label: "Languages", items: languages.map((item) => toTitleCase(item)) },
        ].filter((group) => group.items.length > 0),
        notes: [detail.availability_notes]
          .map((value) => normalizeText(value))
          .filter((value): value is string => value !== null),
      },
      {
        title: "Timing & logistics",
        facts: [
          createFact("Start time", formatTime(detail.start_time)),
          createFact("End time", formatTime(detail.end_time)),
          createFact("Group size", formatRangeLabel(detail.group_size_min, detail.group_size_max)),
          createFact(
            "Private option",
            formatBooleanLabel(detail.private_available, "Available")
          ),
          createFact(
            "Pickup",
            formatBooleanLabel(detail.pickup_supported, "Supported", "Not supported")
          ),
        ].filter((fact): fact is ListingDetailFact => fact !== null),
        bulletGroups: [],
        notes: [detail.pickup_notes]
          .map((value) => normalizeText(value))
          .filter((value): value is string => value !== null),
      },
      {
        title: "Traveler guidance",
        facts: [
          createFact("Age restriction", detail.age_restriction),
          createFact("Accessibility", detail.accessibility_info),
        ].filter((fact): fact is ListingDetailFact => fact !== null),
        bulletGroups: [
          { label: "Includes", items: includes },
          { label: "Not included", items: excludes },
          { label: "What to bring", items: whatToBring },
        ].filter((group) => group.items.length > 0),
        notes: [detail.cancellation_policy]
          .map((value) => normalizeText(value))
          .filter((value): value is string => value !== null),
      },
    ].filter(
      (section) =>
        section.facts.length > 0 ||
        section.bulletGroups.length > 0 ||
        section.notes.length > 0
    );
  }

  // Handle legacy tour and safari types
  const detail =
    listing.listing_type === "tour"
      ? listing.tour_detail
      : listing.listing_type === "safari"
        ? listing.safari_detail
        : null;
  if (!detail) return [];

  const includes =
    listing.listing_type === "tour"
      ? normalizeArray(listing.tour_detail?.included_items)
      : normalizeArray(listing.safari_detail?.included_items);
  const excludes =
    listing.listing_type === "tour"
      ? normalizeArray(listing.tour_detail?.excluded_items)
      : normalizeArray(listing.safari_detail?.excluded_items);
  const languages =
    listing.listing_type === "tour"
      ? normalizeArray(listing.tour_detail?.languages)
      : normalizeArray(listing.safari_detail?.languages);
  const whatToBring =
    listing.listing_type === "tour"
      ? normalizeArray(listing.tour_detail?.what_to_bring)
      : normalizeArray(listing.safari_detail?.what_to_bring);

  return [
    {
      title: "Experience overview",
      facts: [
        createFact(
          "Duration",
          listing.listing_type === "tour"
            ? formatDurationDays(listing.tour_detail?.duration_days)
            : formatDurationMinutes(listing.safari_detail?.duration_minutes)
        ),
        createFact(
          "Route",
          listing.listing_type === "tour" ? listing.tour_detail?.route_summary : null
        ),
        createFact(
          "Meeting point",
          listing.listing_type === "tour" ? listing.tour_detail?.meeting_point : null
        ),
        createFact(
          "Difficulty",
          detail.difficulty_level ? toTitleCase(detail.difficulty_level) : null
        ),
      ].filter((fact): fact is ListingDetailFact => fact !== null),
      bulletGroups: [
        {
          label: "Highlights",
          items:
            listing.listing_type === "tour"
              ? normalizeArray(listing.tour_detail?.itinerary_highlights)
              : normalizeArray(listing.safari_detail?.wildlife_highlights),
        },
        { label: "Languages", items: languages.map((item) => toTitleCase(item)) },
      ].filter((group) => group.items.length > 0),
      notes: [],
    },
    {
      title: "Timing & logistics",
      facts: [
        createFact(
          "Start time",
          listing.listing_type === "tour"
            ? formatTime(listing.tour_detail?.start_time)
            : formatTime(listing.safari_detail?.start_time)
        ),
        createFact(
          "End time",
          listing.listing_type === "tour"
            ? formatTime(listing.tour_detail?.end_time)
            : formatTime(listing.safari_detail?.end_time)
        ),
        createFact(
          "Group size",
          listing.listing_type === "tour"
            ? formatRangeLabel(
                listing.tour_detail?.group_size_min,
                listing.tour_detail?.group_size_max
              )
            : formatRangeLabel(
                listing.safari_detail?.group_size_min,
                listing.safari_detail?.group_size_max
              )
        ),
        createFact(
          "Private option",
          listing.listing_type === "tour"
            ? formatBooleanLabel(listing.tour_detail?.private_available, "Available")
            : formatBooleanLabel(listing.safari_detail?.private_available, "Available")
        ),
        createFact(
          "Pickup",
          listing.listing_type === "tour"
            ? formatBooleanLabel(
                listing.tour_detail?.pickup_available,
                "Available",
                "Not available"
              )
            : formatBooleanLabel(
                listing.safari_detail?.pickup_supported,
                "Supported",
                "Not supported"
              )
        ),
        createFact(
          "Drop-off",
          listing.listing_type === "tour"
            ? formatBooleanLabel(
                listing.tour_detail?.dropoff_available,
                "Available",
                "Not available"
              )
            : null
        ),
      ].filter((fact): fact is ListingDetailFact => fact !== null),
      bulletGroups: [],
      notes: [
        listing.listing_type === "tour" ? listing.tour_detail?.pickup_notes : null,
        listing.listing_type === "tour" ? listing.tour_detail?.dropoff_notes : null,
        listing.listing_type === "safari" ? listing.safari_detail?.pickup_notes : null,
      ]
        .map((value) => normalizeText(value))
        .filter((value): value is string => value !== null),
    },
    {
      title: "Traveler guidance",
      facts: [
        createFact(
          "Child policy",
          listing.listing_type === "tour" ? listing.tour_detail?.child_policy : null
        ),
        createFact(
          "Accessibility",
          listing.listing_type === "tour"
            ? listing.tour_detail?.accessibility_info
            : listing.safari_detail?.accessibility_info
        ),
        createFact(
          "Age restriction",
          listing.listing_type === "safari" ? listing.safari_detail?.age_restriction : null
        ),
        createFact(
          "Best season",
          listing.listing_type === "safari" ? listing.safari_detail?.best_season : null
        ),
      ].filter((fact): fact is ListingDetailFact => fact !== null),
      bulletGroups: [
        { label: "Includes", items: includes },
        { label: "Not included", items: excludes },
        { label: "What to bring", items: whatToBring },
      ].filter((group) => group.items.length > 0),
      notes: [
        listing.listing_type === "tour"
          ? listing.tour_detail?.cancellation_policy
          : listing.safari_detail?.cancellation_policy,
      ]
        .map((value) => normalizeText(value))
        .filter((value): value is string => value !== null),
    },
  ].filter(
    (section) =>
      section.facts.length > 0 ||
      section.bulletGroups.length > 0 ||
      section.notes.length > 0
  );
}

function createSafariSections(listing: ListingResponse): UiListingSection[] {
  if (!listing.safari_detail) return [];
  const detail = listing.safari_detail;

  return [
    {
      title: "Safari overview",
      facts: [
        createFact("National park", detail.national_park),
        createFact(
          "Safari type",
          detail.safari_type ? toTitleCase(detail.safari_type) : null
        ),
        createFact("Duration", formatDurationMinutes(detail.duration_minutes)),
        createFact(
          "Difficulty",
          detail.difficulty_level ? toTitleCase(detail.difficulty_level) : null
        ),
      ].filter((fact): fact is ListingDetailFact => fact !== null),
      bulletGroups: [
        {
          label: "Wildlife highlights",
          items: normalizeArray(detail.wildlife_highlights),
        },
        {
          label: "Languages",
          items: normalizeArray(detail.languages).map((item) => toTitleCase(item)),
        },
      ].filter((group) => group.items.length > 0),
      notes: [],
    },
    {
      title: "Timing & group details",
      facts: [
        createFact("Start time", formatTime(detail.start_time)),
        createFact("End time", formatTime(detail.end_time)),
        createFact("Group size", formatRangeLabel(detail.group_size_min, detail.group_size_max)),
        createFact(
          "Private option",
          formatBooleanLabel(detail.private_available, "Available")
        ),
        createFact(
          "Guide",
          formatBooleanLabel(detail.guide_included, "Included", "Not included")
        ),
        createFact(
          "Pickup",
          formatBooleanLabel(detail.pickup_supported, "Supported", "Not supported")
        ),
      ].filter((fact): fact is ListingDetailFact => fact !== null),
      bulletGroups: [],
      notes: [detail.pickup_notes, detail.best_season]
        .map((value) => normalizeText(value))
        .filter((value): value is string => value !== null),
    },
    {
      title: "Traveler guidance",
      facts: [
        createFact("Age restriction", detail.age_restriction),
        createFact("Accessibility", detail.accessibility_info),
        createFact("Cancellation", detail.cancellation_policy),
      ].filter((fact): fact is ListingDetailFact => fact !== null),
      bulletGroups: [
        { label: "Includes", items: normalizeArray(detail.included_items) },
        { label: "Not included", items: normalizeArray(detail.excluded_items) },
        { label: "What to bring", items: normalizeArray(detail.what_to_bring) },
      ].filter((group) => group.items.length > 0),
      notes: [],
    },
  ].filter(
    (section) =>
      section.facts.length > 0 ||
      section.bulletGroups.length > 0 ||
      section.notes.length > 0
  );
}

function createTransferSections(listing: ListingResponse): UiListingSection[] {
  if (!listing.transfer_detail) return [];
  const detail = listing.transfer_detail;

  return [
    {
      title: "Route overview",
      facts: [
        createFact(
          "Origin type",
          detail.origin_type ? toTitleCase(detail.origin_type) : null
        ),
        createFact(
          "Destination type",
          detail.destination_type ? toTitleCase(detail.destination_type) : null
        ),
        createFact(
          "Estimated duration",
          formatDurationMinutes(detail.estimated_duration_minutes)
        ),
        createFact("Vehicle policy", detail.vehicle_policy),
      ].filter((fact): fact is ListingDetailFact => fact !== null),
      bulletGroups: [
        {
          label: "Vehicle types",
          items: normalizeArray(detail.vehicle_types).map((item) => toTitleCase(item)),
        },
      ].filter((group) => group.items.length > 0),
      notes: [detail.route_notes].filter((value): value is string => hasValue(value)),
    },
    {
      title: "Service details",
      facts: [
        createNumberFact("Max passengers", detail.max_passengers),
        createNumberFact("Max luggage", detail.max_luggage),
        createFact(
          "Air conditioned",
          formatBooleanLabel(detail.air_conditioned, "Yes", "No")
        ),
        createFact(
          "Meet and greet",
          formatBooleanLabel(detail.meet_and_greet_included, "Included", "Not included")
        ),
        createFact(
          "Child seats",
          formatBooleanLabel(detail.child_seats_available, "Available", "Not available")
        ),
        createFact("Operating start", formatTime(detail.operating_start_time)),
        createFact("Operating end", formatTime(detail.operating_end_time)),
      ].filter((fact): fact is ListingDetailFact => fact !== null),
      bulletGroups: [],
      notes: [
        detail.pickup_instructions,
        detail.dropoff_instructions,
        detail.waiting_time_policy,
        detail.cancellation_policy,
      ]
        .map((value) => normalizeText(value))
        .filter((value): value is string => value !== null),
    },
    {
      title: "Included services",
      facts: [],
      bulletGroups: [
        { label: "Includes", items: normalizeArray(detail.included_items) },
        { label: "Not included", items: normalizeArray(detail.excluded_items) },
      ].filter((group) => group.items.length > 0),
      notes: [],
    },
  ].filter(
    (section) =>
      section.facts.length > 0 ||
      section.bulletGroups.length > 0 ||
      section.notes.length > 0
  );
}

function createDetailSections(
  listing: ListingResponse,
  presentationType: PresentationType
): UiListingSection[] {
  if (presentationType === "stay") return createStaySections(listing);
  if (presentationType === "safari") return createSafariSections(listing);
  if (presentationType === "transport") return createTransferSections(listing);
  return createExperienceSections(listing);
}

function createHighlights(
  listing: ListingResponse,
  presentationType: PresentationType
): string[] {
  if (presentationType === "stay" && listing.hotel_detail) {
    return [
      listing.hotel_detail.property_type
        ? toTitleCase(listing.hotel_detail.property_type)
        : null,
      typeof listing.hotel_detail.star_rating === "number"
        ? `${listing.hotel_detail.star_rating}-star stay`
        : null,
      formatJoin(normalizeArray(listing.hotel_detail.amenities).slice(0, 2).map(toTitleCase)),
      formatTime(listing.hotel_detail.check_in_time)
        ? `Check-in ${formatTime(listing.hotel_detail.check_in_time)}`
        : null,
    ].filter((item): item is string => item !== null);
  }

  if (presentationType === "experience") {
    // Handle new experience type with activity_detail
    if (listing.listing_type === "experience" && listing.activity_detail) {
      const detail = listing.activity_detail;
      return [
        detail.activity_type ? toTitleCase(detail.activity_type) : null,
        formatDurationMinutes(detail.duration_minutes),
        detail.meeting_point,
        formatRangeLabel(detail.group_size_min, detail.group_size_max),
        normalizeArray(detail.highlights)[0] ?? null,
      ].filter((item): item is string => item !== null && item.trim().length > 0);
    }
    
    // Handle legacy tour listings
    if (listing.tour_detail) {
      return [
        formatDurationDays(listing.tour_detail.duration_days),
        listing.tour_detail.route_summary,
        listing.tour_detail.meeting_point,
        formatRangeLabel(listing.tour_detail.group_size_min, listing.tour_detail.group_size_max),
      ].filter((item): item is string => hasValue(item));
    }
  }

  if (presentationType === "safari" && listing.safari_detail) {
    return [
      listing.safari_detail.national_park,
      listing.safari_detail.safari_type
        ? toTitleCase(listing.safari_detail.safari_type)
        : null,
      formatDurationMinutes(listing.safari_detail.duration_minutes),
      normalizeArray(listing.safari_detail.wildlife_highlights)[0] ?? null,
    ].filter((item): item is string => item !== null && item.trim().length > 0);
  }

  if (presentationType === "transport" && listing.transfer_detail) {
    return [
      listing.transfer_detail.origin_type
        ? `${toTitleCase(listing.transfer_detail.origin_type)} pickup`
        : null,
      listing.transfer_detail.destination_type
        ? `${toTitleCase(listing.transfer_detail.destination_type)} drop-off`
        : null,
      formatDurationMinutes(listing.transfer_detail.estimated_duration_minutes),
      normalizeArray(listing.transfer_detail.vehicle_types)
        .map((item) => toTitleCase(item))
        .slice(0, 2)
        .join(", ") || null,
    ].filter((item): item is string => item !== null && item.trim().length > 0);
  }

  return [listing.destination.name];
}

function createPolicies(
  listing: ListingResponse,
  presentationType: PresentationType
): string[] {
  if (presentationType === "stay" && listing.hotel_detail) {
    return [
      listing.hotel_detail.cancellation_policy,
      listing.hotel_detail.child_policy,
      formatBooleanLabel(listing.hotel_detail.wifi_available, "Wi-Fi available"),
      formatBooleanLabel(listing.hotel_detail.parking_available, "Parking available"),
    ]
      .map((value) => normalizeText(value))
      .filter((value): value is string => value !== null);
  }

  if (presentationType === "experience") {
    // Handle new experience type with activity_detail
    if (listing.listing_type === "experience" && listing.activity_detail) {
      const detail = listing.activity_detail;
      return [
        detail.cancellation_policy,
        formatBooleanLabel(detail.private_available, "Private option available"),
        formatBooleanLabel(detail.pickup_supported, "Pickup supported"),
        detail.age_restriction,
      ]
        .map((value) => normalizeText(value))
        .filter((value): value is string => value !== null);
    }

    // Handle legacy tour listings
    if (listing.tour_detail) {
      return [
        listing.tour_detail.cancellation_policy,
        formatBooleanLabel(listing.tour_detail.private_available, "Private option available"),
        formatBooleanLabel(listing.tour_detail.pickup_available, "Pickup available"),
        formatBooleanLabel(listing.tour_detail.dropoff_available, "Drop-off available"),
      ]
        .map((value) => normalizeText(value))
        .filter((value): value is string => value !== null);
    }
  }

  if (presentationType === "safari" && listing.safari_detail) {
    return [
      listing.safari_detail.cancellation_policy,
      formatBooleanLabel(listing.safari_detail.guide_included, "Guide included"),
      formatBooleanLabel(listing.safari_detail.pickup_supported, "Pickup supported"),
      formatBooleanLabel(listing.safari_detail.private_available, "Private option available"),
    ]
      .map((value) => normalizeText(value))
      .filter((value): value is string => value !== null);
  }

  if (presentationType === "transport" && listing.transfer_detail) {
    return [
      listing.transfer_detail.cancellation_policy,
      listing.transfer_detail.waiting_time_policy,
      formatBooleanLabel(
        listing.transfer_detail.meet_and_greet_included,
        "Meet and greet included"
      ),
      formatBooleanLabel(
        listing.transfer_detail.child_seats_available,
        "Child seats available"
      ),
    ]
      .map((value) => normalizeText(value))
      .filter((value): value is string => value !== null);
  }

  return [];
}

function createIncludes(
  listing: ListingResponse,
  presentationType: PresentationType
): string[] {
  if (presentationType === "stay" && listing.hotel_detail) {
    return [
      ...normalizeArray(listing.hotel_detail.amenities).map((item) => toTitleCase(item)),
      ...normalizeArray(listing.hotel_detail.meal_plans).map((item) => toTitleCase(item)),
    ];
  }

  if (presentationType === "experience") {
    // Handle new experience type with activity_detail
    if (listing.listing_type === "experience" && listing.activity_detail) {
      return normalizeArray(listing.activity_detail.included_items);
    }
    
    // Handle legacy tour listings
    if (listing.tour_detail) {
      return normalizeArray(listing.tour_detail.included_items);
    }
  }

  if (presentationType === "safari" && listing.safari_detail) {
    return normalizeArray(listing.safari_detail.included_items);
  }

  if (presentationType === "transport" && listing.transfer_detail) {
    return normalizeArray(listing.transfer_detail.included_items);
  }

  return [];
}

function createExcludes(
  listing: ListingResponse,
  presentationType: PresentationType
): string[] {
  if (presentationType === "experience") {
    // Handle new experience type with activity_detail
    if (listing.listing_type === "experience" && listing.activity_detail) {
      return normalizeArray(listing.activity_detail.excluded_items);
    }
    
    // Handle legacy tour listings
    if (listing.tour_detail) {
      return normalizeArray(listing.tour_detail.excluded_items);
    }
  }

  if (presentationType === "safari" && listing.safari_detail) {
    return normalizeArray(listing.safari_detail.excluded_items);
  }

  if (presentationType === "transport" && listing.transfer_detail) {
    return normalizeArray(listing.transfer_detail.excluded_items);
  }

  return [];
}

function resolveLocation(listing: ListingResponse, presentationType: PresentationType): string {
  if (presentationType === "stay" && listing.hotel_detail) {
    return (
      normalizeText(listing.hotel_detail.short_location) ??
      formatJoin(
        [listing.hotel_detail.city, listing.hotel_detail.district]
          .map((value) => normalizeText(value))
          .filter((value): value is string => value !== null)
      ) ??
      listing.destination.name
    );
  }

  return listing.destination.name;
}

/** The park or reserve a safari runs in, when the record names one. Other
 *  listing types have no equivalent, so they report null. */
function resolvePark(listing: ListingResponse): string | null {
  if (listing.listing_type !== "safari") return null;
  return normalizeText(listing.safari_detail?.national_park);
}

/** Pre-formatted duration, from whichever detail block the listing type keeps
 *  it in. */
function resolveDurationLabel(
  listing: ListingResponse,
  presentationType: PresentationType
): string | null {
  if (presentationType === "safari") {
    return formatDurationMinutes(listing.safari_detail?.duration_minutes);
  }
  if (presentationType === "transport") {
    return formatDurationMinutes(
      listing.transfer_detail?.estimated_duration_minutes
    );
  }
  if (listing.listing_type === "experience") {
    return formatDurationMinutes(listing.activity_detail?.duration_minutes);
  }
  if (listing.listing_type === "tour") {
    const days = listing.tour_detail?.duration_days;
    if (typeof days !== "number" || days <= 0) return null;
    return days === 1 ? "1 day" : `${days} days`;
  }
  return null;
}

function resolveGroupSize(
  listing: ListingResponse,
  presentationType: PresentationType
): number | null {
  if (presentationType === "stay") {
    return listing.hotel_detail?.max_guest_capacity ?? null;
  }
  if (presentationType === "experience") {
    // Handle new experience type with activity_detail
    if (listing.listing_type === "experience" && listing.activity_detail) {
      return listing.activity_detail.group_size_max ?? null;
    }
    // Handle legacy tour listings
    return listing.tour_detail?.group_size_max ?? null;
  }
  if (presentationType === "safari") {
    return listing.safari_detail?.group_size_max ?? null;
  }
  if (presentationType === "transport") {
    return listing.transfer_detail?.max_passengers ?? null;
  }
  return null;
}

export const LKR_TO_USD_RATE = 320; // Fixed LKR -> USD display conversion rate

export function toUsdAmount(value: number, currency: CurrencyCode | string = "USD"): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return String(currency || "USD").toUpperCase() === "LKR" ? num / LKR_TO_USD_RATE : num;
}

export function formatCurrencyLKR(amount: number) {
  return new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCurrencyUSD(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount / LKR_TO_USD_RATE);
}

export function formatCurrency(
  value: number,
  currency: CurrencyCode | string = "USD",
  exact = false
): string {
  const code = String(currency || "USD").toUpperCase();
  if (code === "LKR" || code === "USD") {
    const usd = toUsdAmount(value, code);
    const showCents = exact || (Math.abs(usd) > 0 && Math.abs(usd) < 10);
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: showCents ? 2 : 0,
      maximumFractionDigits: showCents ? 2 : 0,
    }).format(usd);
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return `${code} 0${exact ? ".00" : ""}`;
  if (exact) {
    return `${code} ${num.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  const normalized = Number.isInteger(num) ? num.toLocaleString("en-US") : num.toFixed(2);
  return `${code} ${normalized}`;
}

export function formatExactCurrency(
  value: number,
  currency: CurrencyCode | string = "USD"
): string {
  return formatCurrency(value, currency, true);
}

export function listingToTripType(listing: ListingResponse): TripItem["type"] {
  const presentationType = resolvePresentationType(listing);
  if (presentationType === "stay") return "stay";
  if (presentationType === "transport") return "transport";
  if (presentationType === "safari") return "safari";
  return "experience";
}

function getDefaultVariant(listing: ListingResponse): ListingVariantResponse | null {
  const variants = Array.isArray(listing.variants) ? listing.variants : [];
  return (
    variants.find((variant) => variant.is_default && variant.pricing) ??
    variants.find((variant) => variant.pricing) ??
    variants.find((variant) => variant.is_default) ??
    variants[0] ??
    null
  );
}

function resolveListingPriceInfo(listing: ListingResponse): {
  price: number;
  currency: CurrencyCode;
} {
  const lowestVariant = getLowestVariantPrice(listing.variants || []);
  if (lowestVariant !== null && lowestVariant > 0) {
    return {
      price: lowestVariant,
      currency: listing.from_price?.currency ?? listing.base_currency,
    };
  }

  if (listing.from_price && listing.from_price.amount > 0) {
    return {
      price: listing.from_price.amount,
      currency: listing.from_price.currency ?? listing.base_currency,
    };
  }

  const defaultVariant = getDefaultVariant(listing);
  if (defaultVariant?.pricing) {
    return {
      price: defaultVariant.pricing.amount,
      currency: defaultVariant.pricing.currency ?? listing.base_currency,
    };
  }

  return {
    price: 0,
    currency: listing.base_currency,
  };
}

export function getLowestVariantPrice(variants: ListingVariantResponse[]): number | null {
  if (!Array.isArray(variants) || variants.length === 0) return null;
  const pricedVariants = variants.filter((v) => v.pricing && v.pricing.amount > 0);
  if (pricedVariants.length === 0) return null;
  return Math.min(...pricedVariants.map((v) => v.pricing!.amount));
}

export function formatBookingUnitHuman(unit: BookingUnit | string | null | undefined): string {
  if (!unit) return "";
  const normalized = unit.toLowerCase().replace("per_", "per ");
  if (normalized === "per package") return "per package";
  if (normalized === "per groupsize") return "per group";
  return normalized;
}

export function getListingCardCTA(type: ListingType): string {
  switch (type) {
    case "hotel":
      return "Add Stay";
    case "safari":
      return "Add Safari";
    case "transfer":
      return "Add Transfer";
    case "experience":
    case "tour":
    default:
      return "Add Experience";
  }
}

export function getListingPlaceholderImage(type: ListingType): string {
  switch (type) {
    case "hotel":
      return "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80"; // Hotel
    case "safari":
      return "https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=800&q=80"; // Safari
    case "transfer":
      return "https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?auto=format&fit=crop&w=800&q=80"; // Transport
    case "experience":
    case "tour":
    default:
      return "https://images.unsplash.com/photo-1527631746610-bca00a040d60?auto=format&fit=crop&w=800&q=80"; // Experience
  }
}

function roomImageUrls(roomType: StayPropertyResponse["roomTypes"][number] | undefined): string[] {
  return (roomType?.images ?? [])
    .filter((image) => hasValue(image?.url))
    .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0))
    .map((image) => image.url);
}

const MIN_ROOM_PRICE = 1;
const MAX_NON_REFUNDABLE_DISCOUNT = 50;
const NR_DISCOUNT_REGEX = /(\d+(?:\.\d+)?)\s*%\s*(?:early-bird\s*)?discount/i;

function roundHalfUpCents(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || typeof value === "boolean") return null;
  const trimmed = typeof value === "string" ? value.trim() : value;
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Extract the non-refundable discount percentage (0..50) from StayProperty.policies,
 * matching server `app/services/stay_pricing.py:parse_non_refundable_discount_percent`.
 */
export function parseNonRefundableDiscountPercent(
  policies?: Record<string, any> | null
): number {
  if (!policies || typeof policies !== "object") return 0;

  const ratePlans = policies.ratePlans ?? policies.rate_plans;
  const sources: Record<string, any>[] =
    ratePlans && typeof ratePlans === "object" ? [ratePlans, policies] : [policies];

  for (const src of sources) {
    for (const key of ["nonRefundableDiscountPercent", "non_refundable_discount_percent"]) {
      const parsed = toFiniteNumber(src[key]);
      if (parsed !== null) {
        return Math.min(Math.max(parsed, 0), MAX_NON_REFUNDABLE_DISCOUNT);
      }
    }
  }

  for (const src of sources) {
    for (const key of [
      "nonRefundablePolicy",
      "non_refundable_policy",
      "nonRefundablePriceNote",
      "non_refundable_price_note",
    ]) {
      const text = src[key];
      if (typeof text === "string" && text.trim()) {
        const match = NR_DISCOUNT_REGEX.exec(text);
        if (match) {
          const parsed = toFiniteNumber(match[1]);
          if (parsed !== null) {
            return Math.min(Math.max(parsed, 0), MAX_NON_REFUNDABLE_DISCOUNT);
          }
        }
      }
    }
  }

  return 0;
}

export function isNonRefundableRatePlanAvailable(
  policies?: Record<string, any> | null
): boolean {
  if (!policies || typeof policies !== "object") return false;
  const ratePlans = (policies.ratePlans ?? policies.rate_plans) as Record<string, any> | undefined;
  if (
    ratePlans?.nonRefundableEnabled === false ||
    ratePlans?.non_refundable_enabled === false ||
    policies.nonRefundableEnabled === false ||
    policies.non_refundable_enabled === false
  ) {
    return false;
  }
  if (parseNonRefundableDiscountPercent(policies) > 0) return true;
  if (
    ratePlans?.nonRefundableEnabled === true ||
    ratePlans?.non_refundable_enabled === true ||
    policies.nonRefundableEnabled === true ||
    policies.non_refundable_enabled === true
  ) {
    return true;
  }
  return false;
}

/**
 * Pure helper computing effective nightly room price after active room discounts
 * and optional non-refundable rate plan, matching server `stay_pricing.py`.
 */
export function computeEffectiveRoomPrice(
  basePrice: unknown,
  discounts?: RoomDiscount[] | null,
  ratePlan: StayRatePlan | string | null = "standard",
  policies?: Record<string, any> | null
): EffectiveRoomPriceResult {
  const rawBase = toFiniteNumber(basePrice);
  const originalBase = rawBase !== null && rawBase > 0 ? roundHalfUpCents(rawBase) : 0;
  const normalizedPlan: StayRatePlan =
    String(ratePlan || "standard").trim().toLowerCase() === "non_refundable"
      ? "non_refundable"
      : "standard";

  if (originalBase <= 0) {
    return {
      effectivePrice: 0,
      originalBasePrice: 0,
      discountTotal: 0,
      discountPercent: 0,
      ratePlan: normalizedPlan,
      nonRefundableDiscountPercent: 0,
      appliedDiscounts: [],
    };
  }

  let current = originalBase;
  const appliedDiscounts: EffectiveRoomPriceResult["appliedDiscounts"] = [];

  for (const disc of discounts ?? []) {
    if (!disc || typeof disc !== "object") continue;
    if (disc.isActive === false || disc.is_active === false || disc.active === false) continue;

    const val = toFiniteNumber(disc.value);
    if (val === null || val <= 0) continue;

    const dType = String(disc.type || disc.discountType || "percentage").trim().toLowerCase();
    const label = String(disc.label || "").trim();

    if (dType === "percentage" || dType === "percent" || dType === "pct") {
      const pct = Math.min(Math.max(val, 0), 100);
      const reduction = current * (pct / 100);
      const nextPrice = Math.max(MIN_ROOM_PRICE, current - reduction);
      const actualReduction = current - nextPrice;
      current = nextPrice;
      appliedDiscounts.push({
        label: label || `${pct}% off`,
        type: "percentage",
        value: pct,
        reduction: roundHalfUpCents(actualReduction),
      });
    } else if (dType === "flat" || dType === "fixed" || dType === "amount") {
      const nextPrice = Math.max(MIN_ROOM_PRICE, current - val);
      const actualReduction = current - nextPrice;
      current = nextPrice;
      appliedDiscounts.push({
        label: label || "Flat discount",
        type: "flat",
        value: val,
        reduction: roundHalfUpCents(actualReduction),
      });
    }
  }

  let nrPct = 0;
  if (normalizedPlan === "non_refundable") {
    nrPct = parseNonRefundableDiscountPercent(policies);
    if (nrPct > 0) {
      const nrReduction = current * (nrPct / 100);
      const nextPrice = Math.max(MIN_ROOM_PRICE, current - nrReduction);
      const actualReduction = current - nextPrice;
      current = nextPrice;
      appliedDiscounts.push({
        label: `Non-refundable (${nrPct}%)`,
        type: "non_refundable",
        value: nrPct,
        reduction: roundHalfUpCents(actualReduction),
      });
    }
  }

  const effectivePrice = roundHalfUpCents(current);
  const discountTotal = roundHalfUpCents(Math.max(0, originalBase - effectivePrice));
  const discountPercent =
    originalBase > 0 ? Math.round((discountTotal / originalBase) * 100) : 0;

  return {
    effectivePrice,
    originalBasePrice: originalBase,
    discountTotal,
    discountPercent,
    ratePlan: normalizedPlan,
    nonRefundableDiscountPercent: nrPct,
    appliedDiscounts,
  };
}

export function cleanRoomTypeName(name: string): string {
  if (!name || name === "BedRoom" || name === "Bedroom") return "Standard Room";
  return name.trim();
}

function resolveRoomSmoking(roomType: StayPropertyResponse["roomTypes"][number] | undefined): boolean | null {
  if (!roomType) return null;
  if (typeof roomType.smoking === "boolean") return roomType.smoking;
  const metaSmoking = (roomType as any)?.metadata?.smoking;
  if (typeof metaSmoking === "boolean") return metaSmoking;
  return null;
}

export function getHotelRoomOptions(
  listing: ListingResponse,
  stayProperty?: StayPropertyResponse
): UiHotelRoomOption[] {
  const rawOptions: UiHotelRoomOption[] = [];
  const variants = Array.isArray(listing.variants) ? listing.variants : [];
  const roomTypesList = Array.isArray(stayProperty?.roomTypes) ? stayProperty.roomTypes : [];

  if (variants.length > 0) {
    const sortedVariants = variants
      .filter((variant) => variant.pricing)
      .sort((left, right) => {
        if (left.is_default !== right.is_default) return left.is_default ? -1 : 1;
        return (left.pricing?.amount ?? Number.MAX_SAFE_INTEGER) - (right.pricing?.amount ?? Number.MAX_SAFE_INTEGER);
      });

    sortedVariants.forEach((variant) => {
      const normalizedVariantName = variant.name.trim().toLowerCase();
      const cleanedVariantName = cleanRoomTypeName(variant.name).toLowerCase();
      const roomType =
        roomTypesList.find((rt) => (rt as any)?.metadata?.sourceVariantId === variant.id) ??
        roomTypesList.find((rt) => rt.name === variant.name) ??
        roomTypesList.find((rt) => rt.name.trim().toLowerCase() === normalizedVariantName) ??
        roomTypesList.find((rt) => cleanRoomTypeName(rt.name).toLowerCase() === cleanedVariantName);
      const displayName = cleanRoomTypeName(variant.name);
      const unitCount = (roomType as any)?.count ?? (roomType as any)?.total_units ?? (roomType as any)?.roomUnits?.length ?? 1;
      const roomBasePrice =
        roomType?.basePrice !== null && roomType?.basePrice !== undefined && Number(roomType.basePrice) > 0
          ? Number(roomType.basePrice)
          : (variant.pricing?.amount ?? 0);

      rawOptions.push({
        id: variant.id,
        roomTypeId: roomType?.id,
        name: displayName,
        description: normalizeText(roomType?.description),
        occupancyLabel: formatRangeLabel(variant.capacity_min, variant.capacity_max),
        bookingLabel: formatBookingUnitLabel(variant.booking_unit),
        price: roomBasePrice,
        currency: ((roomType?.currency as CurrencyCode | undefined) ?? variant.pricing?.currency ?? listing.base_currency),
        isRecommended: variant.is_default,
        discounts: Array.isArray(roomType?.discounts) ? roomType.discounts : [],
        smoking: resolveRoomSmoking(roomType),
        bedConfiguration: roomType?.bedConfiguration,
        bathroom: roomType?.bathroom,
        size: roomType?.size,
        sizeUnit: roomType?.sizeUnit,
        maxGuests: String(roomType?.maxGuests ?? variant.capacity_max ?? 2),
        images: roomImageUrls(roomType),
        count: unitCount,
        memberIds: [variant.id],
        roomAmenities: Array.isArray((roomType as any)?.metadata?.roomAmenities)
          ? (roomType as any).metadata.roomAmenities
          : [],
        roomView: typeof (roomType as any)?.metadata?.roomView === "string"
          ? (roomType as any).metadata.roomView
          : undefined,
      });
    });
  } else {
    roomTypesList.forEach((rt, index) => {
      const displayName = cleanRoomTypeName(rt.name);
      const unitCount = (rt as any).count ?? (rt as any).total_units ?? (rt as any).roomUnits?.length ?? 1;

      rawOptions.push({
        id: rt.id || `rt_${index}`,
        roomTypeId: rt.id,
        name: displayName,
        description: normalizeText(rt.description),
        occupancyLabel: rt.maxGuests ? `Up to ${rt.maxGuests} Guests` : "Per room",
        bookingLabel: "Per Night",
        price: typeof rt.basePrice === "number" ? rt.basePrice : Number(rt.basePrice) || 0,
        currency: (rt.currency || listing.base_currency || "USD") as CurrencyCode,
        isRecommended: index === 0,
        discounts: Array.isArray(rt.discounts) ? rt.discounts : [],
        smoking: resolveRoomSmoking(rt),
        bedConfiguration: rt.bedConfiguration,
        bathroom: rt.bathroom,
        size: rt.size,
        sizeUnit: rt.sizeUnit,
        maxGuests: rt.maxGuests,
        images: roomImageUrls(rt),
        count: unitCount,
        memberIds: [rt.id || `rt_${index}`],
        roomAmenities: Array.isArray((rt as any)?.metadata?.roomAmenities)
          ? (rt as any).metadata.roomAmenities
          : [],
        roomView: typeof (rt as any)?.metadata?.roomView === "string"
          ? (rt as any).metadata.roomView
          : undefined,
      });
    });
  }

  // Group duplicate room types by clean room name & price
  const groupedMap = new Map<string, UiHotelRoomOption>();

  rawOptions.forEach((opt) => {
    const groupKey = `${opt.name.toLowerCase()}_${opt.price}`;
    if (groupedMap.has(groupKey)) {
      const existing = groupedMap.get(groupKey)!;
      if (opt.id && !existing.memberIds?.includes(opt.id)) {
        existing.memberIds?.push(opt.id);
      }
      const maxUnits = Math.max(existing.count || 1, opt.count || 1, existing.memberIds?.length || 1);
      existing.count = maxUnits;
      existing.total_units = maxUnits;
      if (opt.isRecommended) existing.isRecommended = true;
    } else {
      groupedMap.set(groupKey, {
        ...opt,
        count: opt.count || 1,
        total_units: opt.count || 1,
        memberIds: [...(opt.memberIds || [opt.id])],
      });
    }
  });

  return Array.from(groupedMap.values());
}

export function getSafariOptions(listing: ListingResponse): UiSafariOption[] {
  const variants = Array.isArray(listing.variants) ? listing.variants : [];

  return variants
    .filter((variant) => variant.pricing)
    .sort((left, right) => {
      if (left.is_default !== right.is_default) return left.is_default ? -1 : 1;
      return (left.pricing?.amount ?? Number.MAX_SAFE_INTEGER) - (right.pricing?.amount ?? Number.MAX_SAFE_INTEGER);
    })
    .map((variant) => ({
      id: variant.id,
      name: variant.name,
      occupancyLabel: formatRangeLabel(variant.capacity_min, variant.capacity_max),
      bookingLabel: formatBookingUnitLabel(variant.booking_unit),
      price: variant.pricing?.amount ?? 0,
      currency: variant.pricing?.currency ?? listing.base_currency,
      isRecommended: variant.is_default,
    }));
}

export function getTransferOptions(listing: ListingResponse): UiTransferOption[] {
  const variants = Array.isArray(listing.variants) ? listing.variants : [];

  return variants
    .filter((variant) => variant.pricing)
    .sort((left, right) => {
      if (left.is_default !== right.is_default) return left.is_default ? -1 : 1;
      return (left.pricing?.amount ?? Number.MAX_SAFE_INTEGER) - (right.pricing?.amount ?? Number.MAX_SAFE_INTEGER);
    })
    .map((variant) => ({
      id: variant.id,
      name: variant.name,
      occupancyLabel: formatRangeLabel(variant.capacity_min, variant.capacity_max),
      bookingLabel: formatBookingUnitLabel(variant.booking_unit),
      price: variant.pricing?.amount ?? 0,
      currency: variant.pricing?.currency ?? listing.base_currency,
      isRecommended: variant.is_default,
    }));
}

export function getExperienceOptions(listing: ListingResponse): UiExperienceOption[] {
  const variants = Array.isArray(listing.variants) ? listing.variants : [];
  const extraPackages: any[] = Array.isArray((listing.activity_detail as any)?.extra_details?.packages)
    ? (listing.activity_detail as any).extra_details.packages
    : [];

  return variants
    .filter((variant) => variant.pricing)
    .sort((left, right) => {
      if (left.is_default !== right.is_default) return left.is_default ? -1 : 1;
      return (left.pricing?.amount ?? Number.MAX_SAFE_INTEGER) - (right.pricing?.amount ?? Number.MAX_SAFE_INTEGER);
    })
    .map((variant, idx) => {
      const matched =
        extraPackages.find((p) => p?.name && p.name === variant.name) ||
        extraPackages[idx];
      return {
        id: variant.id,
        name: variant.name,
        occupancyLabel: formatRangeLabel(variant.capacity_min, variant.capacity_max),
        bookingLabel: formatBookingUnitLabel(variant.booking_unit),
        booking_unit: variant.booking_unit,
        capacityMin: variant.capacity_min,
        capacityMax: variant.capacity_max,
        price: variant.pricing?.amount ?? 0,
        currency: variant.pricing?.currency ?? listing.base_currency,
        isRecommended: variant.is_default,
        description: matched?.description || undefined,
        durationLabel: matched?.durationLabel || undefined,
        timeSlots: Array.isArray(matched?.timeSlots) ? matched.timeSlots : undefined,
        inclusions: Array.isArray(matched?.inclusions) ? matched.inclusions : undefined,
        childPrice: matched?.childPrice != null ? Number(matched.childPrice) : null,
      };
    });
}

export function getSelectedVariant(
  listing: ListingResponse,
  variantId?: string | null
): ListingVariantResponse | null {
  const variants = Array.isArray(listing.variants) ? listing.variants : [];
  if (variantId) {
    const selected = variants.find((variant) => variant.id === variantId);
    if (selected?.pricing) return selected;
  }
  return getDefaultVariant(listing);
}

export function normalizeListing(listing: ListingResponse): UiListing {
  const tripType = listingToTripType(listing);
  const presentationType = resolvePresentationType(listing);
  const media = getPrimaryListingImage(listing);
  const typeLabel =
    presentationType === "stay"
      ? "Stay"
      : presentationType === "transport"
        ? "Transport"
        : presentationType === "safari"
          ? "Safari"
          : "Experience";
  const detailSections = createDetailSections(listing, presentationType);
  const locationFacts = createLocationFacts(listing);
  const detailFacts = detailSections.flatMap((section) => section.facts).slice(0, 6);
  const priceInfo = resolveListingPriceInfo(listing);

  return {
    id: listing.id,
    listingId: listing.id,
    listingType: listing.listing_type,
    tripType,
    typeLabel,
    title: listing.title,
    location: resolveLocation(listing, presentationType),
    description: normalizeText(listing.description) ?? "",
    image: media.image,
    imageAlt: media.imageAlt,
    mediaGallery: media.mediaGallery,
    price: priceInfo.price,
    baseCurrency: priceInfo.currency,
    rating: typeof listing.average_rating === "number" ? listing.average_rating : null,
    reviewCount: typeof listing.review_count === "number" && listing.review_count > 0 ? listing.review_count : null,
    policies: createPolicies(listing, presentationType),
    highlights: createHighlights(listing, presentationType).slice(0, 4),
    recommendation: null,
    includes: createIncludes(listing, presentationType),
    excludes: createExcludes(listing, presentationType),
    locationFacts,
    detailFacts,
    detailSections,
    groupSize: resolveGroupSize(listing, presentationType),
    park: resolvePark(listing),
    durationLabel: resolveDurationLabel(listing, presentationType),
    hasImage: media.image !== DEFAULT_IMAGE,
    latitude: listing.latitude,
    longitude: listing.longitude,
  };
}

export function listingToTripItem(
  listing: ListingResponse,
  variant?: ListingVariantResponse | null
): TripItem {
  const normalized = normalizeListing(listing);
  const selectedVariant = variant ?? getSelectedVariant(listing);
  const selectedPrice =
    selectedVariant?.pricing?.amount ??
    listing.from_price?.amount ??
    normalized.price;
  const selectedCurrency =
    selectedVariant?.pricing?.currency ??
    listing.from_price?.currency ??
    normalized.baseCurrency;

  return {
    id: normalized.id,
    listingId: normalized.listingId,
    type: normalized.tripType,
    title: normalized.title,
    location: normalized.location,
    price: selectedPrice,
    image: normalized.image,
    cancellation: normalized.policies[0],
    baseCurrency: selectedCurrency,
    variantId: selectedVariant?.id,
    variantName: selectedVariant?.name,
    bookingUnit: selectedVariant?.booking_unit,
    unitPriceMinor: toMinor(selectedPrice),
  };
}

export function getListingPrice(listing: ListingResponse): number {
  return normalizeListing(listing).price;
}

export function toMinor(value: number): number {
  return Math.round(value * 100);
}

export function listingHighlights(listing: ListingResponse): string[] {
  return normalizeListing(listing).highlights;
}

export function listingPolicies(listing: ListingResponse): string[] {
  return normalizeListing(listing).policies;
}

export function formatListingTypeLabel(listing: ListingResponse): string {
  return normalizeListing(listing).typeLabel;
}

export function listingLocationFacts(listing: ListingResponse): ListingDetailFact[] {
  return normalizeListing(listing).locationFacts;
}

export function listingDetailFacts(listing: ListingResponse): ListingDetailFact[] {
  return normalizeListing(listing).detailFacts;
}
