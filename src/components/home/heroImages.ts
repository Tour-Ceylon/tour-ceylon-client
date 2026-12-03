/**
 * The hero carousel's photographs, in rotation order.
 *
 * NO LONGER THE PRIMARY BACKGROUND — see HERO_POSTER_SRC below — but kept as
 * the last-resort fallback for when the video (or, on a phone / under
 * reduced motion, the poster) fails to load. Extracted out of ScrollHero so
 * the root layout can reference these without duplicating a URL.
 */
export const HERO_IMAGES = [
  "https://res.cloudinary.com/dzpcned7u/image/upload/v1784113538/wilpattu_sj3dj5.jpg",
  "https://res.cloudinary.com/dzpcned7u/image/upload/v1784135081/Tangalle_m2trtv.jpg",
  "https://res.cloudinary.com/dzpcned7u/image/upload/v1784139061/Hill_Country_ladg1f.jpg",
  "https://res.cloudinary.com/dzpcned7u/image/upload/v1784007943/WELIGAMA_BAY_frf70p.jpg",
] as const;

/**
 * The hero's scrub video and its poster frame.
 *
 * HERO_POSTER_SRC is the single most important image on the site now: it is
 * the `poster` for the `<video>`, the whole background under
 * prefers-reduced-motion or whenever the video hasn't loaded yet, and — like
 * HERO_IMAGES[0] before it — what the user sees the instant the splash
 * screen dissolves, which is why the root layout preloads THIS rather than
 * the carousel's first frame.
 *
 * hero-scrub.mp4 is built specifically for scrubbing (muted, no audio,
 * all-intra) — see ScrollHero's rAF loop, which seeks it directly off scroll
 * progress rather than playing it.
 */
export const HERO_VIDEO_SRC = "/videos/hero-scrub.mp4";
export const HERO_POSTER_SRC = "/images/hero-poster.webp";
