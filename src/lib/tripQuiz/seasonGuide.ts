/**
 * A general, simplified season guide for tinting the quiz's map while a
 * month is being picked — NOT weather data, and NOT part of matchTrip's
 * scoring (see matching.ts, which this file never imports from or is
 * imported by). Deliberately coarse: three broad regions, each either
 * "dry" or "wet" for a given calendar month.
 *
 * Source: the exact text handed down for this feature —
 *   SW coast + hill country (Galle, Mirissa, Bentota, Colombo, Nuwara
 *   Eliya, Ella): best Dec-Mar, wetter May-Sep.
 *   East coast (Trincomalee, Arugam Bay): best Apr-Sep.
 *   Cultural triangle and Yala: drier Feb-Sep.
 */

export interface SeasonRegion {
  key: string;
  label: string;
  towns: readonly string[];
  /** Calendar months (1 = January ... 12 = December) this region reads as
   *  the dry/gold-green season. Every other month reads as wet/blue. */
  dryMonths: readonly number[];
}

export const SEASON_GUIDE: readonly SeasonRegion[] = [
  {
    key: "southwestAndHills",
    label: "SW coast & hill country",
    towns: ["Galle", "Mirissa", "Bentota", "Colombo", "Nuwara Eliya", "Ella"],
    dryMonths: [12, 1, 2, 3],
  },
  {
    key: "eastCoast",
    label: "East coast",
    towns: ["Trincomalee", "Arugam Bay"],
    dryMonths: [4, 5, 6, 7, 8, 9],
  },
  {
    key: "culturalTriangleAndYala",
    label: "Cultural triangle & Yala",
    towns: ["Sigiriya", "Anuradhapura", "Polonnaruwa", "Yala"],
    dryMonths: [2, 3, 4, 5, 6, 7, 8, 9],
  },
] as const;

export function isDrySeason(region: SeasonRegion, monthIndex: number): boolean {
  return region.dryMonths.includes(monthIndex);
}
