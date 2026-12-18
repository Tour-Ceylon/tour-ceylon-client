import { searchListings, getClientPackages } from "@/lib/api/services";
import {
  normalizeListing,
  LKR_TO_USD_RATE,
  type UiListing,
} from "@/lib/mappers/listings";
import {
  packageToCardView,
  type PackageCardView,
} from "@/lib/mappers/packages";

/**
 * "Plan my trip" quiz — client-side matching over the SAME listing data every
 * other page already fetches (searchListings / getClientPackages). No new
 * backend endpoint.
 *
 * "When" (month) scores nothing here: no listing carries a best-season
 * field. TripQuiz.tsx shows the chosen month back to the user as a stated
 * preference only — it is never turned into a travelDate, fabricated or
 * otherwise. See the report for what addToCart does when no date is given.
 */

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;
export type MonthAnswer = (typeof MONTHS)[number] | "Flexible";

export const LENGTHS = ["3-5", "6-9", "10+"] as const;
export type LengthAnswer = (typeof LENGTHS)[number];

export const VIBES = [
  "Beaches",
  "Culture & history",
  "Tea country & trains",
  "Wildlife",
  "Adventure",
  "Relaxation",
] as const;
export type VibeAnswer = (typeof VIBES)[number];
export const MAX_VIBES = 3;

export const BUDGETS = ["$", "$$", "$$$"] as const;
export type BudgetAnswer = (typeof BUDGETS)[number];

/** Shown directly on the budget tiles, per the brief's own example
 *  ("$ under 60/day") — real numbers, not a vague "Budget-friendly" label. */
export const BUDGET_THRESHOLD_LABELS: Record<BudgetAnswer, string> = {
  $: "Under $60/day",
  $$: "$60-150/day",
  $$$: "$150+/day",
};

export const MIN_ADULTS = 1;
export const MAX_ADULTS = 10;
export const MIN_CHILDREN = 0;
export const MAX_CHILDREN = 6;

export interface QuizAnswers {
  month: MonthAnswer | null;
  length: LengthAnswer | null;
  adults: number;
  children: number;
  vibes: VibeAnswer[];
  budget: BudgetAnswer | null;
}

export const EMPTY_ANSWERS: QuizAnswers = {
  month: null,
  length: null,
  adults: 2,
  children: 0,
  vibes: [],
  budget: null,
};

/* ── Vibe keywords ─────────────────────────────────────────────────────────
   Matched against a lowercased blob of every text field a listing/package
   actually has (title, description, location, park, highlights, route,
   category) — see textBlobOf / packageTextBlobOf. Place names are included
   deliberately: "score by ... location against the vibe" in the brief, and a
   listing's own copy will often name the town rather than the word "beach". */
const VIBE_KEYWORDS: Record<VibeAnswer, string[]> = {
  Beaches: [
    "beach", "coast", "coastal", "bay", "lagoon", "surf", "ocean", "sea",
    "shore", "reef", "tangalle", "mirissa", "bentota", "galle", "unawatuna",
    "hikkaduwa", "weligama", "trincomalee", "arugam bay",
  ],
  "Culture & history": [
    "culture", "cultural", "heritage", "temple", "fort", "ancient", "historic",
    "unesco", "ruins", "sigiriya", "kandy", "anuradhapura", "polonnaruwa",
    "dambulla", "palace", "monastery", "museum", "colonial", "stupa",
  ],
  "Tea country & trains": [
    "tea", "train", "hill country", "ella", "nuwara eliya", "plantation",
    "railway", "scenic rail", "nanu oya", "haputale", "estate",
  ],
  Wildlife: [
    "wildlife", "safari", "national park", "leopard", "elephant", "bird",
    "yala", "udawalawe", "wilpattu", "minneriya", "sinharaja", "whale",
    "turtle", "sanctuary",
  ],
  Adventure: [
    "adventure", "hike", "hiking", "trek", "climb", "surf", "raft",
    "zipline", "diving", "scuba", "camping", "adrenaline", "kayak",
    "canyon", "cycling", "white water", "abseil",
  ],
  Relaxation: [
    "relax", "spa", "wellness", "ayurveda", "leisure", "resort", "pool",
    "tranquil", "peaceful", "retreat", "massage", "unwind",
  ],
};

/** $60/$150 — the brief's own example thresholds. */
export const BUDGET_BANDS: Record<BudgetAnswer, [number, number]> = {
  $: [0, 60],
  $$: [60, 150],
  $$$: [150, Infinity],
};
export const BUDGET_ORDER: BudgetAnswer[] = ["$", "$$", "$$$"];

export const LENGTH_BANDS: Record<LengthAnswer, [number, number]> = {
  "3-5": [3, 5],
  "6-9": [6, 9],
  "10+": [10, Infinity],
};
export const LENGTH_ORDER: LengthAnswer[] = ["3-5", "6-9", "10+"];

/** Budget scoring assumes up to 2 travellers share a room — the brief's own
 *  assumption — so a stay's nightly rate is divided by min(2, adults) before
 *  comparing it to a per-person band: a solo adult (1) pays the full rate
 *  themselves, two or more split it, same as a real room share would.
 *  Packages and safaris/experiences need no such divisor: a package's
 *  basePrice is already advertised per person, and a safari/experience's
 *  price is already per person for that one outing. */
const MAX_ASSUMED_SHARERS_PER_ROOM = 2;

/** 2 points for landing in the selected band, 1 for an adjacent one (a $$
 *  traveller is not far from a $ or $$$ option), 0 otherwise. Exported for
 *  src/lib/quiz/rankPackages.ts, which reuses this (and the few helpers
 *  below) rather than re-implementing the same band math a second time. */
export function bandScore<T extends string>(
  order: T[],
  selected: T,
  actualIndex: number
): number {
  const selectedIndex = order.indexOf(selected);
  if (actualIndex === -1) return 0;
  const distance = Math.abs(actualIndex - selectedIndex);
  if (distance === 0) return 2;
  if (distance === 1) return 1;
  return 0;
}

export function indexOfBand<T extends string>(
  bands: Record<T, [number, number]>,
  order: T[],
  value: number
): number {
  return order.findIndex((key) => {
    const [min, max] = bands[key];
    return value >= min && value <= max;
  });
}

/** LKR_TO_USD_RATE is the same static rate the rest of the client uses for
 *  display (formatCurrencyUSD), reused here rather than inventing a second
 *  one. Rough by nature: there is no live FX rate and this is a scoring
 *  heuristic, not a quoted price. */
function toUsd(amount: number, currency: string): number {
  return currency === "LKR" ? amount / LKR_TO_USD_RATE : amount;
}

/** Approximate USD per person per NIGHT — nightly rate divided by however
 *  many of the party would actually share one room, capped at 2: a solo
 *  adult (min(2, 1) = 1) pays the room's full rate themselves; two or more
 *  split it exactly as before. */
function stayUsdPerPersonPerDay(listing: UiListing, adults: number): number {
  const sharers = Math.min(MAX_ASSUMED_SHARERS_PER_ROOM, Math.max(1, adults));
  return toUsd(listing.price, listing.baseCurrency) / sharers;
}

/** Approximate USD per person for one safari/experience outing — already
 *  per person, so no divisor beyond the currency conversion. */
function activityUsdPerPersonPerDay(listing: UiListing): number {
  return toUsd(listing.price, listing.baseCurrency);
}

/** Approximate USD per person per day — basePrice (already per person)
 *  divided by the package's own duration. */
export function packageUsdPerPersonPerDay(pkg: PackageCardView): number {
  const days = parseDays(pkg.durationLabel) ?? 1;
  return toUsd(pkg.basePrice, pkg.currency) / days;
}

export function parseDays(durationLabel: string | null): number | null {
  if (!durationLabel) return null;
  const match = durationLabel.match(/(\d+)\s*day/i);
  return match ? Number(match[1]) : null;
}

function textBlobOf(listing: UiListing): string {
  return [
    listing.title,
    listing.description,
    listing.location,
    listing.park ?? "",
    listing.highlights.join(" "),
    listing.typeLabel,
  ]
    .join(" ")
    .toLowerCase();
}

export function packageTextBlobOf(pkg: PackageCardView): string {
  return [
    pkg.name,
    pkg.summary,
    pkg.description,
    pkg.route,
    pkg.destinationNames.join(" "),
    pkg.highlights.join(" "),
    pkg.includes.join(" "),
    pkg.categoryLabel,
    pkg.tripStyle,
  ]
    .join(" ")
    .toLowerCase();
}

/** How many of the (up to 3) selected vibes have at least one keyword hit in
 *  `blob`. Presence, not count — one strong theme match per vibe is the
 *  signal; repeating "beach" five times in a description should not out-rank
 *  a listing that genuinely covers two different vibes once each.
 *  `matched` is what decides "Your trip" vs "Closest matches" — see
 *  matchTrip's `quality`. `matchedVibes` is display-only (the "Matches:
 *  Beaches, Wildlife" chip) — it does not feed back into `points` or any
 *  other scoring, so it changes which vibes a result shows as matched, never
 *  which result wins. */
export function vibeScore(
  blob: string,
  vibes: VibeAnswer[]
): { points: number; matched: boolean; matchedVibes: VibeAnswer[] } {
  const matchedVibes = vibes.filter((vibe) =>
    VIBE_KEYWORDS[vibe].some((keyword) => blob.includes(keyword))
  );
  return { points: matchedVibes.length, matched: matchedVibes.length > 0, matchedVibes };
}

export interface ScoredListing {
  listing: UiListing;
  score: number;
  vibeMatched: boolean;
  /** Display only — see vibeScore's doc comment. */
  matchedVibes: VibeAnswer[];
}

export interface ScoredPackage {
  pkg: PackageCardView;
  score: number;
  vibeMatched: boolean;
  /** Display only — see vibeScore's doc comment. */
  matchedVibes: VibeAnswer[];
}

function scoreStay(listing: UiListing, answers: QuizAnswers): ScoredListing {
  const vibe = vibeScore(textBlobOf(listing), answers.vibes);
  let score = vibe.points * 3;

  if (answers.budget) {
    const dayRate = stayUsdPerPersonPerDay(listing, answers.adults);
    const bandIndex = indexOfBand(BUDGET_BANDS, BUDGET_ORDER, dayRate);
    score += bandScore(BUDGET_ORDER, answers.budget, bandIndex) * 2;
  }

  return { listing, score, vibeMatched: vibe.matched, matchedVibes: vibe.matchedVibes };
}

function scoreActivity(listing: UiListing, answers: QuizAnswers): ScoredListing {
  const vibe = vibeScore(textBlobOf(listing), answers.vibes);
  let score = vibe.points * 3;

  if (answers.budget) {
    const dayRate = activityUsdPerPersonPerDay(listing);
    const bandIndex = indexOfBand(BUDGET_BANDS, BUDGET_ORDER, dayRate);
    score += bandScore(BUDGET_ORDER, answers.budget, bandIndex) * 2;
  }

  return { listing, score, vibeMatched: vibe.matched, matchedVibes: vibe.matchedVibes };
}

function scorePackage(pkg: PackageCardView, answers: QuizAnswers): ScoredPackage {
  const vibe = vibeScore(packageTextBlobOf(pkg), answers.vibes);
  let score = vibe.points * 3;

  if (answers.length) {
    const days = parseDays(pkg.durationLabel);
    if (days !== null) {
      const bandIndex = indexOfBand(LENGTH_BANDS, LENGTH_ORDER, days);
      score += bandScore(LENGTH_ORDER, answers.length, bandIndex) * 2;
    }
  }

  if (answers.budget) {
    const dayRate = packageUsdPerPersonPerDay(pkg);
    const bandIndex = indexOfBand(BUDGET_BANDS, BUDGET_ORDER, dayRate);
    score += bandScore(BUDGET_ORDER, answers.budget, bandIndex) * 2;
  }

  return { pkg, score, vibeMatched: vibe.matched, matchedVibes: vibe.matchedVibes };
}

export interface TripQuizResult {
  pkg: ScoredPackage | null;
  stays: ScoredListing[];
  activity: (ScoredListing & { kind: "safari" | "experience" }) | null;
  /** "good" only when at least one selected vibe actually matched the top
   *  package, the top stay, or the chosen activity — see vibeScore.matched.
   *  Budget/duration alone, with zero vibe overlap, is "closest" rather than
   *  a confident "Your trip". */
  quality: "good" | "closest";
}

/**
 * Fetches the same listing pools BrowsePage/PackagesSection already use
 * (hotel, safari, experience, and getClientPackages' "tour" packages), scores
 * every candidate client-side, and returns the best package, up to 3 stays
 * and one safari-or-experience.
 *
 * SINGLE PAGE PER TYPE. per_page: 100 is one request, not a paginated loop —
 * sensible here because getClientPackages() already fetches its own pool the
 * same way (per_page: 100, no pagination), so this matches that existing
 * convention rather than inventing a stricter one. If any catalogue ever
 * exceeds 100 active listings this would need real pagination (loop pages
 * until `total` is exhausted) rather than a higher flat number.
 */
export async function matchTrip(answers: QuizAnswers): Promise<TripQuizResult> {
  const [hotelsRes, safarisRes, experiencesRes, packages] = await Promise.all([
    searchListings({ listing_type: "hotel", is_active: true, per_page: 100 }),
    searchListings({ listing_type: "safari", is_active: true, per_page: 100 }),
    searchListings({ listing_type: "experience", is_active: true, per_page: 100 }),
    getClientPackages(),
  ]);

  const stayListings = hotelsRes.listings.map(normalizeListing);
  const safariListings = safarisRes.listings.map(normalizeListing);
  const experienceListings = experiencesRes.listings.map(normalizeListing);
  const packageCards = packages.map((pkg) => packageToCardView(pkg));

  const scoredPackages: ScoredPackage[] = packageCards
    .map((pkg) => scorePackage(pkg, answers))
    .sort((a, b) => b.score - a.score);
  const bestPackage = scoredPackages[0] ?? null;

  /* Stays get a small location bonus when they sit in one of the matched
     package's own destinations, so the three results read as one coherent
     trip rather than three unrelated picks — using only data both already
     carry (UiListing.location, PackageCardView.destinationNames). This bonus
     does NOT count toward vibeMatched/quality, only toward sort order. */
  const packageDestinations = (bestPackage?.pkg.destinationNames ?? []).map((d) =>
    d.toLowerCase()
  );

  const scoredStays: ScoredListing[] = stayListings
    .map((listing) => {
      const scored = scoreStay(listing, answers);
      if (
        packageDestinations.length > 0 &&
        packageDestinations.some((d) => listing.location.toLowerCase().includes(d))
      ) {
        return { ...scored, score: scored.score + 1 };
      }
      return scored;
    })
    .sort((a, b) => b.score - a.score);

  const topStays = scoredStays.slice(0, 3);

  const scoredActivities = [
    ...safariListings.map((listing) => ({
      ...scoreActivity(listing, answers),
      kind: "safari" as const,
    })),
    ...experienceListings.map((listing) => ({
      ...scoreActivity(listing, answers),
      kind: "experience" as const,
    })),
  ].sort((a, b) => b.score - a.score);

  const bestActivity = scoredActivities[0] ?? null;

  const quality: "good" | "closest" =
    bestPackage?.vibeMatched || topStays[0]?.vibeMatched || bestActivity?.vibeMatched
      ? "good"
      : "closest";

  return {
    pkg: bestPackage,
    stays: topStays,
    activity: bestActivity,
    quality,
  };
}
