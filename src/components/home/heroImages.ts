/**
 * The hero carousel's photographs, in rotation order.
 *
 * Extracted out of ScrollHero so the root layout can <link rel="preload"> the
 * FIRST one without duplicating the URL. HERO_IMAGES[0] is the single most
 * important image on the site: it is what the user sees the instant the splash
 * screen dissolves, and the splash waits for it (see SplashContext). Reordering
 * this list therefore changes what gets preloaded and what readiness waits on.
 */
export const HERO_IMAGES = [
  "https://res.cloudinary.com/dzpcned7u/image/upload/v1784113538/wilpattu_sj3dj5.jpg",
  "https://res.cloudinary.com/dzpcned7u/image/upload/v1784135081/Tangalle_m2trtv.jpg",
  "https://res.cloudinary.com/dzpcned7u/image/upload/v1784139061/Hill_Country_ladg1f.jpg",
  "https://res.cloudinary.com/dzpcned7u/image/upload/v1784007943/WELIGAMA_BAY_frf70p.jpg",
] as const;

/** The one image the first paint of the homepage actually depends on. */
export const HERO_PRIMARY_IMAGE = HERO_IMAGES[0];
