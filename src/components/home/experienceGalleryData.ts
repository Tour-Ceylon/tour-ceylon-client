/**
 * The content behind the homepage Experience Gallery: twelve photographs and
 * ten glossy markers.
 *
 * CONTENT, plus each item's hand-assigned LANE AND SLOT.
 *
 * The lane and slot are here rather than in the component because they are a
 * judgement about the composition, not about the animation: which column an
 * item rides, where it falls in that column's queue, how big it is and whether
 * it is portrait. Everything derived from them — the pixel geometry, the
 * speeds, the scroll offsets — is computed in experienceGalleryLayout.ts, and
 * the per-frame rendering is in ExperienceGallery.tsx.
 *
 * TWO ITEMS MUST NEVER SHARE A LANE AND SLOT, and a lane's slots must run
 * 0..n-1 with no gaps. That is what the whole no-overlap guarantee rests on;
 * the verification script checks it.
 *
 * See public/experience-gallery/README.md for what each image file should be.
 *
 * The image files are placeholders that do not exist yet, and that is a
 * supported state: a card whose photo is missing renders a bright colour
 * gradient carrying its caption, and a marker whose PNG is missing renders its
 * emoji on a glossy disc. Nothing falls back to an external stock image and
 * nothing shows a broken-image icon.
 */

/**
 * A hand-assigned slot in the lane scheduler.
 *
 * `lane` is which vertical lane the item rides and `slot` is its place in that
 * lane's queue — the scheduler turns the slot into a scroll offset by spreading
 * the lane's items evenly across its legal span (see laneOffsets). Slots within
 * one lane must be 0..n-1 with no gaps and no repeats.
 *
 * `null` for the mobile cut means the item is dropped there.
 */
export interface GallerySlot {
  lane: number;
  slot: number;
}

export interface GalleryLayout {
  /** 4 lanes. */
  desktop: GallerySlot;
  /** 3 lanes. null drops the item from this cut. */
  tablet: GallerySlot | null;
  /** 2 lanes. null drops the item from this cut. */
  mobile: GallerySlot | null;
  /** Fraction of the lane's width: small 78%, medium 90%, large 97%. */
  size: "small" | "medium" | "large";
  /**
   * 4:5 when true, 3:2 when false. Every `large` is portrait and most `small`
   * and `medium` cards are landscape, so the heights vary as much as the widths
   * and the tall cards are the ones with room for them.
   */
  portrait: boolean;
}

export interface ExperienceGalleryItem {
  id: string;
  /** Path under /public. Change the extension here if you use WebP or AVIF. */
  src: string;
  /** Real alt text — these are content images, not decoration. */
  alt: string;
  /** The caption painted at the card's bottom-left. Keep it to "Thing · Place". */
  label: string;
  /**
   * Unused for now; the gallery is display-only. WHEN SET, the card becomes a
   * link to the related experience page — wire it up in ExperienceGallery's
   * card renderer, and remember that the scene's layers are pointer-events:
   * none, so the card itself will need that re-enabled.
   */
  href?: string;
  /**
   * Where and how big. Assigned by hand rather than generated, so the sequence
   * can be read and tuned — and so that two items are never given the same
   * lane and slot, which is what the no-overlap guarantee rests on.
   *
   * Cards take the EVEN slots in a lane and markers the odd ones, so every
   * adjacent pair in a lane is a card beside a marker rather than two cards —
   * which is what allows the 4vh minimum gap without crowding.
   *
   * Sizes alternate down every lane (no two consecutive cards in a lane share a
   * class). Where two cards rising at the same moment do share a class they are
   * placed in NON-ADJACENT lanes, since four lanes and three size classes make
   * some simultaneous repeat unavoidable.
   */
  layout: GalleryLayout;
}

export const EXPERIENCE_GALLERY_ITEMS: ExperienceGalleryItem[] = [
  {
    id: "tea-country",
    src: "/experience-gallery/01.jpg",
    alt: "Rows of tea bushes on a terraced hillside in the central highlands",
    label: "Tea Country · Nuwara Eliya",
    layout: {
      desktop: { lane: 0, slot: 0 },
      tablet: { lane: 0, slot: 0 },
      mobile: { lane: 0, slot: 0 },
      size: "large",
      portrait: true,
    },
  },
  {
    id: "elephant-safari",
    src: "/experience-gallery/02.jpg",
    alt: "A herd of wild elephants crossing open grassland at dusk",
    label: "Elephant Safari · Minneriya",
    layout: {
      desktop: { lane: 1, slot: 0 },
      tablet: { lane: 1, slot: 0 },
      mobile: null,
      size: "medium",
      portrait: false,
    },
  },
  {
    id: "hill-train",
    src: "/experience-gallery/03.jpg",
    alt: "A blue train curving along a track cut into forested hills",
    label: "Hill Train · Ella",
    layout: {
      desktop: { lane: 2, slot: 0 },
      tablet: { lane: 2, slot: 0 },
      mobile: { lane: 1, slot: 0 },
      size: "small",
      portrait: false,
    },
  },
  {
    id: "southern-beaches",
    src: "/experience-gallery/04.jpg",
    alt: "A crescent of pale sand backed by coconut palms on the south coast",
    label: "Southern Beaches · Mirissa",
    layout: {
      desktop: { lane: 3, slot: 0 },
      tablet: null,
      mobile: null,
      size: "medium",
      portrait: false,
    },
  },
  {
    id: "ancient-temples",
    src: "/experience-gallery/05.jpg",
    alt: "A weathered stone stupa among trees at an ancient monastery site",
    label: "Ancient Temples · Anuradhapura",
    layout: {
      desktop: { lane: 0, slot: 2 },
      tablet: { lane: 0, slot: 2 },
      mobile: null,
      size: "small",
      portrait: false,
    },
  },
  {
    id: "rock-fortress",
    src: "/experience-gallery/06.jpg",
    alt: "The sheer red rock face of Sigiriya rising above the surrounding plain",
    label: "Rock Fortress · Sigiriya",
    layout: {
      desktop: { lane: 1, slot: 2 },
      tablet: { lane: 1, slot: 2 },
      mobile: { lane: 0, slot: 2 },
      size: "large",
      portrait: true,
    },
  },
  {
    id: "whale-watching",
    src: "/experience-gallery/07.jpg",
    alt: "The tail of a blue whale above the water off the southern coast",
    label: "Whale Watching · Mirissa",
    layout: {
      desktop: { lane: 2, slot: 2 },
      tablet: { lane: 2, slot: 2 },
      mobile: { lane: 1, slot: 2 },
      size: "medium",
      portrait: true,
    },
  },
  {
    id: "surf-break",
    src: "/experience-gallery/08.jpg",
    alt: "A surfer riding a clean right-hand point break at golden hour",
    label: "Surf Break · Arugam Bay",
    layout: {
      desktop: { lane: 3, slot: 2 },
      tablet: null,
      mobile: null,
      size: "large",
      portrait: true,
    },
  },
  {
    id: "village-cooking",
    src: "/experience-gallery/09.jpg",
    alt: "Hands grinding spices on a stone beside clay pots in a village kitchen",
    label: "Village Cooking · Dambulla",
    layout: {
      desktop: { lane: 0, slot: 4 },
      tablet: { lane: 0, slot: 4 },
      mobile: null,
      size: "medium",
      portrait: false,
    },
  },
  {
    id: "cultural-dance",
    src: "/experience-gallery/10.jpg",
    alt: "A Kandyan dancer in a silver headdress mid-performance by torchlight",
    label: "Cultural Dance · Kandy",
    layout: {
      desktop: { lane: 1, slot: 4 },
      tablet: { lane: 1, slot: 4 },
      mobile: { lane: 0, slot: 4 },
      size: "small",
      portrait: false,
    },
  },
  {
    id: "waterfall-hike",
    src: "/experience-gallery/11.jpg",
    alt: "A tall waterfall falling into a pool surrounded by rainforest",
    label: "Waterfall Hike · Ella",
    layout: {
      desktop: { lane: 2, slot: 4 },
      tablet: { lane: 2, slot: 4 },
      mobile: { lane: 1, slot: 4 },
      size: "large",
      portrait: true,
    },
  },
  {
    id: "stilt-fishing",
    src: "/experience-gallery/12.jpg",
    alt: "A fisherman perched on a wooden stilt above calm water at sunset",
    label: "Stilt Fishing · Koggala",
    layout: {
      desktop: { lane: 3, slot: 4 },
      tablet: null,
      mobile: null,
      size: "small",
      portrait: false,
    },
  },
];

/** Exactly twelve, which the layout table in ExperienceGallery.tsx relies on. */
export const EXPERIENCE_GALLERY_COUNT = EXPERIENCE_GALLERY_ITEMS.length;

/**
 * The ten glossy markers that rise between the card waves.
 *
 * `emoji` is NOT a stand-in for `src` — it is the designed fallback. When the
 * PNG is missing or fails to load the marker renders the emoji large on a
 * glossy translucent disc, which is a finished look rather than a degraded one.
 * Keep the two in step: the artwork should be the same subject as the emoji.
 *
 * Codepoint escapes rather than literal emoji, so the file survives being
 * opened by an editor that is not sure about its encoding.
 *
 * Purely decorative — every marker is aria-hidden and pointer-events none,
 * which is why there is no alt text. `label` is for the static reduced-motion
 * layout's title attribute, and for your own reference while tuning.
 */
export interface GalleryIconLayout {
  desktop: GallerySlot;
  tablet: GallerySlot | null;
  mobile: GallerySlot | null;
  /** Diameter class: small 72px, medium 104px, large 148px, scaled 0.8 on
   *  tablet and 0.65 on a phone. */
  size: "small" | "medium" | "large";
}

export interface ExperienceGalleryIcon {
  id: string;
  src: string;
  emoji: string;
  label: string;
  /**
   * Same scheduler as the cards — markers share the lanes with them, which is
   * how a marker is kept from landing on top of a photograph. Four small, four
   * medium and two large, ordered so neighbours in time differ, and always on a
   * lane's ODD slots so they interleave with the cards.
   */
  layout: GalleryIconLayout;
}

export const EXPERIENCE_GALLERY_ICONS: ExperienceGalleryIcon[] = [
  { id: "elephant",   src: "/experience-gallery/icons/01.png", emoji: "\u{1F418}", label: "Elephant",
    layout: {
      desktop: { lane: 0, slot: 1 },
      tablet: { lane: 0, slot: 1 },
      mobile: { lane: 0, slot: 1 },
      size: "medium",
    },
  },
  { id: "leaf",       src: "/experience-gallery/icons/02.png", emoji: "\u{1F343}", label: "Tea leaf",
    layout: {
      desktop: { lane: 1, slot: 1 },
      tablet: { lane: 1, slot: 1 },
      mobile: null,
      size: "small",
    },
  },
  { id: "locomotive", src: "/experience-gallery/icons/03.png", emoji: "\u{1F682}", label: "Hill train",
    layout: {
      desktop: { lane: 2, slot: 1 },
      tablet: { lane: 2, slot: 1 },
      mobile: { lane: 1, slot: 1 },
      size: "large",
    },
  },
  { id: "palm",       src: "/experience-gallery/icons/04.png", emoji: "\u{1F334}", label: "Palm tree",
    layout: {
      desktop: { lane: 3, slot: 1 },
      tablet: null,
      mobile: null,
      size: "small",
    },
  },
  { id: "island",     src: "/experience-gallery/icons/05.png", emoji: "\u{1F3DD}\u{FE0F}", label: "Island",
    layout: {
      desktop: { lane: 0, slot: 3 },
      tablet: { lane: 0, slot: 3 },
      mobile: { lane: 0, slot: 3 },
      size: "medium",
    },
  },
  { id: "camera",     src: "/experience-gallery/icons/06.png", emoji: "\u{1F4F8}", label: "Camera",
    layout: {
      desktop: { lane: 1, slot: 3 },
      tablet: { lane: 1, slot: 3 },
      mobile: null,
      size: "small",
    },
  },
  { id: "compass",    src: "/experience-gallery/icons/07.png", emoji: "\u{1F9ED}", label: "Compass",
    layout: {
      desktop: { lane: 3, slot: 3 },
      tablet: null,
      mobile: null,
      size: "medium",
    },
  },
  { id: "temple",     src: "/experience-gallery/icons/08.png", emoji: "\u{1F6D5}", label: "Temple",
    layout: {
      desktop: { lane: 2, slot: 3 },
      tablet: { lane: 2, slot: 3 },
      mobile: { lane: 1, slot: 3 },
      size: "large",
    },
  },
  { id: "rickshaw",   src: "/experience-gallery/icons/09.png", emoji: "\u{1F6FA}", label: "Auto rickshaw",
    layout: {
      desktop: { lane: 1, slot: 5 },
      tablet: null,
      mobile: null,
      size: "small",
    },
  },
  { id: "wave",       src: "/experience-gallery/icons/10.png", emoji: "\u{1F30A}", label: "Wave",
    layout: {
      desktop: { lane: 3, slot: 5 },
      tablet: null,
      mobile: null,
      size: "medium",
    },
  },
];

/** Exactly ten, which the icon layout table in ExperienceGallery.tsx relies on. */
export const EXPERIENCE_GALLERY_ICON_COUNT = EXPERIENCE_GALLERY_ICONS.length;
