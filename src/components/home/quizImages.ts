/**
 * The quiz island's one photo per vibe. res.cloudinary.com is already an
 * allowed next/image remote pattern (next.config.ts) — not that it matters
 * here, since QuizStage renders these through a plain SVG <image> (it has
 * to live inside an SVG clipPath group, where next/image's own <img>
 * wrapper doesn't fit), not next/image.
 *
 * Each URL carries Cloudinary's own f_auto,q_auto,w_1200 transform. An
 * empty string (or a URL that fails to load) falls back to a flat
 * #12284a fill in QuizStage — never a gradient scene.
 */
export const QUIZ_IMAGES = {
  beaches: "https://res.cloudinary.com/dzpcned7u/image/upload/f_auto,q_auto,w_1200/v1784007335/PARROT_ROCK_jg2rut.jpg",
  culture: "https://res.cloudinary.com/dzpcned7u/image/upload/f_auto,q_auto,w_1200/v1784006699/CULTURAL_DANCE_SHOW_oqclvs.jpg",
  tea: "https://res.cloudinary.com/dzpcned7u/image/upload/f_auto,q_auto,w_1200/v1784010138/DAMBETENNA_TEA_2_wvtuno.jpg",
  wildlife: "https://res.cloudinary.com/dzpcned7u/image/upload/f_auto,q_auto,w_1200/v1784006591/MINNERIYA_2_enkgly.jpg",
  adventure: "https://res.cloudinary.com/dzpcned7u/image/upload/f_auto,q_auto,w_1200/v1784007286/HIKKA_SURF_txlcve.jpg",
  relaxation: "https://res.cloudinary.com/dzpcned7u/image/upload/f_auto,q_auto,w_1200/v1784007226/TURTLE_HATCHERY_2_rfmzxs.jpg",
} as const;
