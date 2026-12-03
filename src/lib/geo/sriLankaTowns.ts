import { projectMercator } from "./sriLankaOutline";

/**
 * ASSUMPTION: approximate public-knowledge coordinates for commonly
 * visited Sri Lankan towns, hand-entered (not traced from any dataset
 * the way the island outline was) — good enough to place a pin or a soft
 * regional glow, not survey-grade. Six of these (Galle/Mirissa, Bentota,
 * Nuwara Eliya, Ella, Sigiriya, Yala) reuse the exact lat/lon already given
 * for the quiz's vibe anchors so the two stay consistent.
 *
 * Used for: (a) the "general guide" season tint on the month dial, and
 * (b) the results route line, which looks up each matched package's
 * destinationNames here and silently skips any name not in this table.
 */
export const TOWN_COORDS: Record<string, [lon: number, lat: number]> = {
  Galle: [80.45, 5.95],
  Mirissa: [80.45, 5.95],
  Weligama: [80.43, 5.97],
  Unawatuna: [80.25, 6.01],
  Hikkaduwa: [80.1, 6.14],
  Tangalle: [80.8, 6.02],
  Bentota: [79.99, 6.42],
  Colombo: [79.85, 6.93],
  Negombo: [79.84, 7.21],
  "Nuwara Eliya": [80.77, 6.97],
  Ella: [81.05, 6.87],
  Haputale: [80.97, 6.77],
  Kandy: [80.64, 7.29],
  Sigiriya: [80.76, 7.96],
  Dambulla: [80.65, 7.87],
  Anuradhapura: [80.4, 8.31],
  Polonnaruwa: [81.0, 7.93],
  Habarana: [80.75, 8.03],
  Jaffna: [80.02, 9.66],
  Trincomalee: [81.23, 8.57],
  "Arugam Bay": [81.84, 6.84],
  Yala: [81.5, 6.37],
  Udawalawe: [80.89, 6.44],
  Wilpattu: [80.05, 8.45],
};

/** Projects a known town into the same 1000x1000 space as the island
 *  outline/vibe glows. Returns null for any name not in the table above —
 *  callers are expected to filter those out ("skip unknown towns"). */
export function townMapPoint(town: string): [number, number] | null {
  const coords = TOWN_COORDS[town];
  if (!coords) return null;
  return projectMercator(coords[0], coords[1]);
}

/** The simple average of a region's known town positions — a rough visual
 *  centroid for a soft glow, not a real geographic centroid. */
export function regionCentroid(towns: readonly string[]): [number, number] | null {
  const points = towns
    .map((town) => townMapPoint(town))
    .filter((point): point is [number, number] => point !== null);
  if (points.length === 0) return null;
  const sumX = points.reduce((acc, [x]) => acc + x, 0);
  const sumY = points.reduce((acc, [, y]) => acc + y, 0);
  return [Number((sumX / points.length).toFixed(2)), Number((sumY / points.length).toFixed(2))];
}
