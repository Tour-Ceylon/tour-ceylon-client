import type { PackageCardView } from "@/lib/mappers/packages";
import {
  bandScore,
  BUDGET_BANDS,
  BUDGET_ORDER,
  indexOfBand,
  LENGTH_BANDS,
  LENGTH_ORDER,
  packageTextBlobOf,
  packageUsdPerPersonPerDay,
  parseDays,
  vibeScore,
  type QuizAnswers,
  type VibeAnswer,
} from "@/lib/tripQuiz/matching";

/**
 * Ranks the real package catalogue against the quiz's own answers — a pure
 * function (no fetch, no state): the caller fetches packages
 * (getClientPackages + packageToCardView, same as everywhere else on the
 * site) and hands them in.
 *
 * SCORING FIELDS — packages carry no dedicated "tags" field, so vibe
 * matching reuses matching.ts's own keyword search (the same VIBE_KEYWORDS
 * dictionary the rest of the quiz scores against) over every text field a
 * package card already has: name, summary, description, route,
 * destinationNames, highlights, includes, categoryLabel, tripStyle — see
 * packageTextBlobOf. Trip length matches durationLabel against the quiz's
 * 3-5/6-9/10+ bands, same band math (bandScore/indexOfBand/LENGTH_BANDS) the
 * rest of the quiz already uses.
 *
 * NOT SCORED: month (packages carry no season/best-time field — matching.ts
 * already treats month as display-only for this reason) and travellers
 * (tour_detail.group_size_min/group_size_max — the only group-size field a
 * package has — are null on every package today; see
 * src/lib/search/packageSearch.ts's own "WHAT ACTUALLY FILTERS, AND WHY NOT
 * MORE" note). Scoring either would be a permanent no-op against real data,
 * not a real signal.
 */

export interface RankedPackage {
  pkg: PackageCardView;
  score: number;
  /** Display only (the "Matches your picks: …" line) — same meaning as
   *  matching.ts's own ScoredPackage.matchedVibes. */
  matchedVibes: VibeAnswer[];
}

export function rankPackages(packages: PackageCardView[], answers: QuizAnswers): RankedPackage[] {
  return packages
    .map((pkg) => {
      const vibe = vibeScore(packageTextBlobOf(pkg), answers.vibes);
      let score = vibe.points * 3;

      if (answers.length) {
        const days = parseDays(pkg.durationLabel);
        if (days !== null) {
          const bandIndex = indexOfBand(LENGTH_BANDS, LENGTH_ORDER, days);
          score += bandScore(LENGTH_ORDER, answers.length, bandIndex) * 2;
        }
      }

      if (answers.budget && pkg.basePrice > 0) {
        const dayRate = packageUsdPerPersonPerDay(pkg);
        const bandIndex = indexOfBand(BUDGET_BANDS, BUDGET_ORDER, dayRate);
        score += bandScore(BUDGET_ORDER, answers.budget, bandIndex) * 1.5;
      }

      return { pkg, score, matchedVibes: vibe.matchedVibes };
    })
    .sort((a, b) => b.score - a.score);
}
