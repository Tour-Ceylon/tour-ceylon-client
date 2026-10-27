/**
 * The content behind the homepage Experience Gallery: twelve photographs and
 * ten glossy markers.
 *
 * CONTENT ONLY. Where a card enters, which lane it rises in, how fast and in
 * which wave all live in ExperienceGallery.tsx next to the other tuning
 * constants — this file is the list of things being shown, so that swapping a
 * photo or rewriting a caption never means opening the animation.
 *
 * The order matters: item `i` is placed by the i-th row of that component's
 * CARD_LAYOUT table, which also decides whether the slot is drawn portrait or
 * landscape. See public/experience-gallery/README.md for what each file should
 * be.
 *
 * The image files are placeholders that do not exist yet, and that is a
 * supported state: a card whose photo is missing renders a bright colour
 * gradient carrying its caption, and a marker whose PNG is missing renders its
 * emoji on a glossy disc. Nothing falls back to an external stock image and
 * nothing shows a broken-image icon.
 */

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
}

export const EXPERIENCE_GALLERY_ITEMS: ExperienceGalleryItem[] = [
  {
    id: "tea-country",
    src: "/experience-gallery/01.jpg",
    alt: "Rows of tea bushes on a terraced hillside in the central highlands",
    label: "Tea Country · Nuwara Eliya",
  },
  {
    id: "elephant-safari",
    src: "/experience-gallery/02.jpg",
    alt: "A herd of wild elephants crossing open grassland at dusk",
    label: "Elephant Safari · Minneriya",
  },
  {
    id: "hill-train",
    src: "/experience-gallery/03.jpg",
    alt: "A blue train curving along a track cut into forested hills",
    label: "Hill Train · Ella",
  },
  {
    id: "southern-beaches",
    src: "/experience-gallery/04.jpg",
    alt: "A crescent of pale sand backed by coconut palms on the south coast",
    label: "Southern Beaches · Mirissa",
  },
  {
    id: "ancient-temples",
    src: "/experience-gallery/05.jpg",
    alt: "A weathered stone stupa among trees at an ancient monastery site",
    label: "Ancient Temples · Anuradhapura",
  },
  {
    id: "rock-fortress",
    src: "/experience-gallery/06.jpg",
    alt: "The sheer red rock face of Sigiriya rising above the surrounding plain",
    label: "Rock Fortress · Sigiriya",
  },
  {
    id: "whale-watching",
    src: "/experience-gallery/07.jpg",
    alt: "The tail of a blue whale above the water off the southern coast",
    label: "Whale Watching · Mirissa",
  },
  {
    id: "surf-break",
    src: "/experience-gallery/08.jpg",
    alt: "A surfer riding a clean right-hand point break at golden hour",
    label: "Surf Break · Arugam Bay",
  },
  {
    id: "village-cooking",
    src: "/experience-gallery/09.jpg",
    alt: "Hands grinding spices on a stone beside clay pots in a village kitchen",
    label: "Village Cooking · Dambulla",
  },
  {
    id: "cultural-dance",
    src: "/experience-gallery/10.jpg",
    alt: "A Kandyan dancer in a silver headdress mid-performance by torchlight",
    label: "Cultural Dance · Kandy",
  },
  {
    id: "waterfall-hike",
    src: "/experience-gallery/11.jpg",
    alt: "A tall waterfall falling into a pool surrounded by rainforest",
    label: "Waterfall Hike · Ella",
  },
  {
    id: "stilt-fishing",
    src: "/experience-gallery/12.jpg",
    alt: "A fisherman perched on a wooden stilt above calm water at sunset",
    label: "Stilt Fishing · Koggala",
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
export interface ExperienceGalleryIcon {
  id: string;
  src: string;
  emoji: string;
  label: string;
}

export const EXPERIENCE_GALLERY_ICONS: ExperienceGalleryIcon[] = [
  { id: "elephant",   src: "/experience-gallery/icons/01.png", emoji: "\u{1F418}", label: "Elephant" },
  { id: "leaf",       src: "/experience-gallery/icons/02.png", emoji: "\u{1F343}", label: "Tea leaf" },
  { id: "locomotive", src: "/experience-gallery/icons/03.png", emoji: "\u{1F682}", label: "Hill train" },
  { id: "palm",       src: "/experience-gallery/icons/04.png", emoji: "\u{1F334}", label: "Palm tree" },
  { id: "island",     src: "/experience-gallery/icons/05.png", emoji: "\u{1F3DD}\u{FE0F}", label: "Island" },
  { id: "camera",     src: "/experience-gallery/icons/06.png", emoji: "\u{1F4F8}", label: "Camera" },
  { id: "compass",    src: "/experience-gallery/icons/07.png", emoji: "\u{1F9ED}", label: "Compass" },
  { id: "temple",     src: "/experience-gallery/icons/08.png", emoji: "\u{1F6D5}", label: "Temple" },
  { id: "rickshaw",   src: "/experience-gallery/icons/09.png", emoji: "\u{1F6FA}", label: "Auto rickshaw" },
  { id: "wave",       src: "/experience-gallery/icons/10.png", emoji: "\u{1F30A}", label: "Wave" },
];

/** Exactly ten, which the icon layout table in ExperienceGallery.tsx relies on. */
export const EXPERIENCE_GALLERY_ICON_COUNT = EXPERIENCE_GALLERY_ICONS.length;
