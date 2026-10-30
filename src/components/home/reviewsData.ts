/**
 * Traveller reviews for the homepage reviews marquee.
 *
 * CONTENT ONLY. How the rows move, how wide a card is and how fast it scrolls
 * all live in TravelerReviews.tsx — this file is the list of what is being
 * quoted, so editing a review never means opening the animation.
 *
 * `avatar` is optional and points at a file under /public/testimonials/. When
 * it is absent — which is the case for all three right now — the card draws a
 * round navy disc carrying the person's initials in gold. See that folder's
 * README for what a real photograph should be.
 *
 * Every card shows five stars, so there is no `rating` field: the marketing
 * site shows five on every review and a card that could render four would need
 * a different design to be honest about it. Add one here if that changes.
 */

export interface Review {
  id: string;
  /** The quote itself, without surrounding quotation marks — the card adds
   *  none, matching the marketing site. */
  quote: string;
  /** The small uppercase line under the quote. Already in the display form,
   *  including the middle dot: "HONEYMOON TOUR · 10 DAYS". */
  tour: string;
  name: string;
  country: string;
  /** Optional path under /public, e.g. "/testimonials/sarah-james.jpg". */
  avatar?: string;
}

export const REVIEWS: Review[] = [
  {
    id: "mitchell-honeymoon",
    quote:
      "Our honeymoon in Sri Lanka was absolutely magical. Travel Ready Tours planned every detail perfectly — from the tea plantations to pristine beaches.",
    tour: "HONEYMOON TOUR · 10 DAYS",
    name: "Sarah & James Mitchell",
    country: "United Kingdom",
  },
  {
    id: "chen-wildlife",
    quote:
      "The wildlife safari exceeded all expectations. Seeing leopards in Yala was a dream come true. Our guide was knowledgeable and the experience was seamless.",
    tour: "WILDLIFE SAFARI · 8 DAYS",
    name: "Michael Chen",
    country: "Singapore",
  },
  {
    id: "rodriguez-cultural",
    quote:
      "As a solo traveler, I felt safe and welcomed throughout. The cultural heritage tour was enlightening and every day brought something new.",
    tour: "CULTURAL HERITAGE TOUR · 12 DAYS",
    name: "Emma Rodriguez",
    country: "United States",
  },
];

/** Initials for the fallback avatar. Takes the first letter of the first and
 *  last word, so "Sarah & James Mitchell" gives SM rather than S&. */
export function initialsOf(name: string): string {
  const words = name
    .split(/\s+/)
    .filter((word) => /[a-z]/i.test(word.charAt(0)));
  if (words.length === 0) return "?";
  const first = words[0].charAt(0);
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : "";
  return (first + last).toUpperCase();
}
