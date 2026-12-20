import { TAX_RATE, roundMoney } from "./bookingTotals";

export interface TourPaxTier {
  id: string;
  minPax: number;
  maxPax: number | null;
  pricePerPerson: number;
  includesSingleRoom: boolean;
  label: string;
}

export interface TourHotelTier {
  id: string;
  stars: number;
  name: string;
  description: string;
  singleSupplement: number;
  tripleReduction: number;
  paxTiers: TourPaxTier[];
}

export interface TourPricingConfig {
  currency: string;
  baseOccupancy: number;
  hasAccommodation: boolean;
  singleSupplement: number;
  tripleReduction: number;
  allowSingle: boolean;
  allowDouble: boolean;
  allowTriple: boolean;
  maxOnlinePax: number | null;
  hotelTiers: TourHotelTier[];
  paxTiers: TourPaxTier[];
}

export interface TourRoomAllocation {
  single: number;
  double: number;
  triple: number;
}

export interface TourPriceBreakdown {
  currency: string;
  pax: number;
  hotelTierId: string | null;
  hotelTierName: string | null;
  hotelTierStars: number | null;
  tierRatePerPerson: number;
  tierLabel: string;
  tierIncludesSingleRoom: boolean;
  hasAccommodation: boolean;
  rooms: TourRoomAllocation;
  assignedBeds: number;
  roomsValid: boolean;
  baseSubtotal: number;
  singleSupplementUnit: number;
  singleSupplementTotal: number;
  tripleReductionUnit: number;
  tripleReductionTotal: number;
  subtotal: number;
  taxes: number;
  grandTotal: number;
  perPersonBeforeTax: number;
  perPersonWithTax: number;
}

function normalizePaxTierList(rawTiers: unknown, prefix = "tier"): TourPaxTier[] {
  if (!Array.isArray(rawTiers)) return [];
  return rawTiers
    .map((t: any, idx: number): TourPaxTier | null => {
      if (!t || typeof t !== "object") return null;
      const minPax = Math.floor(Number(t.minPax ?? t.min_pax));
      const rawMax = t.maxPax ?? t.max_pax;
      const maxPax =
        rawMax === null || rawMax === undefined || rawMax === ""
          ? null
          : Math.floor(Number(rawMax));
      const pricePerPerson = Number(t.pricePerPerson ?? t.price_per_person);
      if (!Number.isFinite(minPax) || minPax < 1 || !Number.isFinite(pricePerPerson) || pricePerPerson <= 0) {
        return null;
      }
      if (maxPax !== null && (!Number.isFinite(maxPax) || maxPax < minPax)) {
        return null;
      }
      const incSingle = t.includesSingleRoom ?? t.includes_single_room;
      return {
        id: String(t.id || `${prefix}-${idx + 1}`),
        minPax,
        maxPax,
        pricePerPerson: roundMoney(pricePerPerson),
        includesSingleRoom: typeof incSingle === "boolean" ? incSingle : minPax === 1 && maxPax === 1,
        label: String(t.label ?? t.vehicleLabel ?? t.vehicle_label ?? "").trim(),
      };
    })
    .filter((t: TourPaxTier | null): t is TourPaxTier => t !== null)
    .sort((a: TourPaxTier, b: TourPaxTier) => a.minPax - b.minPax || (a.maxPax ?? 1e9) - (b.maxPax ?? 1e9));
}

export function normalizeTourPricingConfig(raw: any): TourPricingConfig | null {
  if (!raw || typeof raw !== "object") return null;
  const hasAccom = raw.hasAccommodation ?? raw.has_accommodation;
  const hasAccommodation = hasAccom === undefined ? true : Boolean(hasAccom);

  const rawHotelTiers = Array.isArray(raw.hotelTiers)
    ? raw.hotelTiers
    : Array.isArray(raw.hotel_tiers)
      ? raw.hotel_tiers
      : [];

  const hotelTiers: TourHotelTier[] = hasAccommodation
    ? rawHotelTiers
        .filter((ht: any) => ht && typeof ht === "object" && ht.enabled !== false)
        .map((ht: any, idx: number): TourHotelTier | null => {
          const id = String(ht.id || `star-${idx + 1}`).trim();
          const stars = Math.max(1, Math.min(5, Math.floor(Number(ht.stars ?? 3) || 3)));
          const paxTiers = normalizePaxTierList(ht.paxTiers ?? ht.pax_tiers, id);
          if (paxTiers.length === 0) return null;
          return {
            id,
            stars,
            name: String(ht.name || `${stars}★ Hotel`).trim(),
            description: String(ht.description || "").trim(),
            singleSupplement: Math.max(0, roundMoney(Number(ht.singleSupplement ?? ht.single_supplement ?? 0) || 0)),
            tripleReduction: Math.max(0, roundMoney(Number(ht.tripleReduction ?? ht.triple_reduction ?? 0) || 0)),
            paxTiers,
          };
        })
        .filter((ht: TourHotelTier | null): ht is TourHotelTier => ht !== null)
        .sort((a: TourHotelTier, b: TourHotelTier) => a.stars - b.stars || a.id.localeCompare(b.id))
    : [];

  let paxTiers = normalizePaxTierList(raw.paxTiers ?? raw.pax_tiers, "tier");
  let singleSupplement = Math.max(0, roundMoney(Number(raw.singleSupplement ?? raw.single_supplement ?? 0) || 0));
  let tripleReduction = Math.max(0, roundMoney(Number(raw.tripleReduction ?? raw.triple_reduction ?? 0) || 0));

  if (hotelTiers.length > 0 && paxTiers.length === 0) {
    paxTiers = hotelTiers[0].paxTiers;
    singleSupplement = hotelTiers[0].singleSupplement;
    tripleReduction = hotelTiers[0].tripleReduction;
  }

  if (paxTiers.length === 0 && hotelTiers.length === 0) return null;

  const maxOnlineRaw = raw.maxOnlinePax ?? raw.max_online_pax;
  const maxOnlinePax =
    maxOnlineRaw !== null && maxOnlineRaw !== undefined && maxOnlineRaw !== "" && Number(maxOnlineRaw) >= 1
      ? Math.floor(Number(maxOnlineRaw))
      : null;

  return {
    currency: String(raw.currency || "LKR").toUpperCase(),
    baseOccupancy: Number(raw.baseOccupancy ?? raw.base_occupancy ?? 2) || 2,
    hasAccommodation,
    singleSupplement,
    tripleReduction,
    allowSingle: (raw.allowSingle ?? raw.allow_single) === undefined ? true : Boolean(raw.allowSingle ?? raw.allow_single),
    allowDouble: (raw.allowDouble ?? raw.allow_double) === undefined ? true : Boolean(raw.allowDouble ?? raw.allow_double),
    allowTriple: (raw.allowTriple ?? raw.allow_triple) === undefined ? true : Boolean(raw.allowTriple ?? raw.allow_triple),
    maxOnlinePax,
    hotelTiers,
    paxTiers,
  };
}

export function resolveActiveHotelTier(config: TourPricingConfig, hotelTierId?: string | null): TourHotelTier | null {
  if (!config.hasAccommodation || config.hotelTiers.length === 0) return null;
  if (hotelTierId) {
    const matched = config.hotelTiers.find((ht) => ht.id === hotelTierId);
    if (matched) return matched;
  }
  return config.hotelTiers[0];
}

export function getActivePaxTiers(config: TourPricingConfig, hotelTierId?: string | null): TourPaxTier[] {
  const activeHotel = resolveActiveHotelTier(config, hotelTierId);
  return activeHotel ? activeHotel.paxTiers : config.paxTiers;
}

export function findMatchingTourTier(
  config: TourPricingConfig,
  pax: number,
  hotelTierId?: string | null,
): TourPaxTier | null {
  if (pax < 1) return null;
  if (config.maxOnlinePax !== null && pax > config.maxOnlinePax) return null;
  const tiers = getActivePaxTiers(config, hotelTierId);
  return tiers.find((t) => pax >= t.minPax && (t.maxPax === null || pax <= t.maxPax)) ?? null;
}

export function suggestDefaultTourRooms(pax: number, config: TourPricingConfig): TourRoomAllocation {
  if (pax < 1 || !config.hasAccommodation) return { single: 0, double: 0, triple: 0 };

  if (pax === 1) {
    return config.allowSingle ? { single: 1, double: 0, triple: 0 } : { single: 0, double: 0, triple: 0 };
  }

  if (config.allowDouble) {
    if (pax % 2 === 0) return { single: 0, double: pax / 2, triple: 0 };
    if (config.allowTriple && pax >= 3) return { single: 0, double: (pax - 3) / 2, triple: 1 };
    if (config.allowSingle) return { single: 1, double: (pax - 1) / 2, triple: 0 };
  }

  if (config.allowTriple) {
    for (let t = Math.floor(pax / 3); t >= 0; t--) {
      const rem = pax - t * 3;
      if (rem === 0) return { single: 0, double: 0, triple: t };
      if (config.allowDouble && rem % 2 === 0) return { single: 0, double: rem / 2, triple: t };
      if (config.allowSingle) return { single: rem, double: 0, triple: t };
    }
  }

  if (config.allowSingle) return { single: pax, double: 0, triple: 0 };
  return { single: 0, double: 0, triple: 0 };
}

export function calculateTourPackagePrice(
  config: TourPricingConfig,
  pax: number,
  rooms: TourRoomAllocation,
  hotelTierId?: string | null,
): TourPriceBreakdown | null {
  const activeHotel = resolveActiveHotelTier(config, hotelTierId);
  const tier = findMatchingTourTier(config, pax, activeHotel?.id ?? hotelTierId);
  if (!tier) return null;

  const alloc: TourRoomAllocation = config.hasAccommodation
    ? {
        single: Math.max(0, Math.floor(rooms.single || 0)),
        double: Math.max(0, Math.floor(rooms.double || 0)),
        triple: Math.max(0, Math.floor(rooms.triple || 0)),
      }
    : { single: 0, double: 0, triple: 0 };

  const assignedBeds = alloc.single + alloc.double * 2 + alloc.triple * 3;
  const roomsValid = !config.hasAccommodation || assignedBeds === pax;
  const baseSubtotal = roundMoney(tier.pricePerPerson * pax);

  const singleSuppUnit = activeHotel ? activeHotel.singleSupplement : config.singleSupplement;
  const tripleRedUnit = activeHotel ? activeHotel.tripleReduction : config.tripleReduction;

  let singleSupplementTotal = 0;
  let tripleReductionTotal = 0;
  if (config.hasAccommodation && !(pax === 1 && tier.includesSingleRoom)) {
    singleSupplementTotal = roundMoney(singleSuppUnit * alloc.single);
    tripleReductionTotal = roundMoney(tripleRedUnit * alloc.triple * 3);
  }

  const subtotal = Math.max(0, roundMoney(baseSubtotal + singleSupplementTotal - tripleReductionTotal));
  const taxes = roundMoney(subtotal * TAX_RATE);
  const grandTotal = roundMoney(subtotal + taxes);
  const perPersonWithTax = roundMoney(grandTotal / pax);

  return {
    currency: config.currency,
    pax,
    hotelTierId: activeHotel?.id ?? null,
    hotelTierName: activeHotel?.name ?? null,
    hotelTierStars: activeHotel?.stars ?? null,
    tierRatePerPerson: tier.pricePerPerson,
    tierLabel: tier.label,
    tierIncludesSingleRoom: tier.includesSingleRoom,
    hasAccommodation: config.hasAccommodation,
    rooms: alloc,
    assignedBeds,
    roomsValid,
    baseSubtotal,
    singleSupplementUnit: singleSuppUnit,
    singleSupplementTotal,
    tripleReductionUnit: tripleRedUnit,
    tripleReductionTotal,
    subtotal,
    taxes,
    grandTotal,
    perPersonBeforeTax: roundMoney(subtotal / pax),
    perPersonWithTax,
  };
}

export function formatRoomAllocationLabel(rooms: TourRoomAllocation): string {
  const parts: string[] = [];
  if (rooms.double > 0) parts.push(`${rooms.double} Double`);
  if (rooms.triple > 0) parts.push(`${rooms.triple} Triple`);
  if (rooms.single > 0) parts.push(`${rooms.single} Single`);
  return parts.join(" + ");
}

export function lowestStartingTourRate(config: TourPricingConfig, hotelTierId?: string | null): number {
  const tiers = getActivePaxTiers(config, hotelTierId);
  const twoPax = tiers.find((t) => 2 >= t.minPax && (t.maxPax === null || 2 <= t.maxPax));
  if (twoPax) return twoPax.pricePerPerson;
  return tiers.length > 0 ? Math.min(...tiers.map((t) => t.pricePerPerson)) : 0;
}
