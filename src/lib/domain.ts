// Pure domain logic, state normalization, recommendation engine, and financial math.
// Shared cleanly across Server Actions, Server Components, and Client Components.

export type CanonicalTripStatus =
  | "Draft"
  | "Dispatched"
  | "In Transit"
  | "Completed"
  | "Cancelled";

export const ACTIVE_TRIP_DB_STATUSES = ["Dispatched", "In Transit", "On Trip"] as const;

export function normalizeTripStatus(status: string): CanonicalTripStatus {
  switch (status) {
    case "On Trip":
    case "In Transit":
      return "In Transit";
    case "Dispatched":
      return "Dispatched";
    case "Completed":
      return "Completed";
    case "Cancelled":
      return "Cancelled";
    default:
      return "Draft";
  }
}

export function isActiveTripStatus(status: string): boolean {
  const s = normalizeTripStatus(status);
  return s === "Dispatched" || s === "In Transit";
}

export const TRIP_ALLOWED_TRANSITIONS: Record<CanonicalTripStatus, CanonicalTripStatus[]> = {
  Draft: ["Dispatched", "Cancelled"],
  Dispatched: ["In Transit", "Cancelled"],
  "In Transit": ["Completed", "Cancelled"],
  Completed: [],
  Cancelled: [],
};

export function canTransitionTrip(currentStatus: string, nextStatus: string): boolean {
  const from = normalizeTripStatus(currentStatus);
  const to = normalizeTripStatus(nextStatus);
  return TRIP_ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

// License category rule: Trucks (heavy commercial vehicles) require HMV.
// Vans and Mini trucks can be operated by either LMV or HMV holders.
export function requiresHmvLicense(vehicleType: string, maxCapacity?: number): boolean {
  if (vehicleType === "Truck") return true;
  if (maxCapacity !== undefined && maxCapacity >= 3500) return true;
  return false;
}

export function isDriverLicenseCompatible(
  driverLicenseCategory: string,
  vehicleType: string,
  maxCapacity?: number
): boolean {
  if (!requiresHmvLicense(vehicleType, maxCapacity)) return true;
  return driverLicenseCategory.toUpperCase() === "HMV";
}

export interface VehicleCandidate {
  id: number;
  registrationNumber: string;
  model: string;
  type: string;
  maxCapacity: number;
  odometer: number;
  status: string;
  region: string | null;
  activeTripCount?: number;
  totalFuelCost?: number;
  totalFuelLiters?: number;
  totalMaintCost?: number;
  completedDistance?: number;
}

export interface RankedVehicle {
  vehicle: VehicleCandidate;
  eligible: boolean;
  reasonsBlocked: string[];
  score: number;
  utilizationPct: number;
  reasonsRecommended: string[];
}

// Deterministic, explainable vehicle ranking (NOT machine learning).
export function rankVehiclesForCargo(
  vehicles: VehicleCandidate[],
  cargoWeight: number,
  preferredRegion?: string | null
): RankedVehicle[] {
  const safeCargo = Math.max(0, Number.isFinite(cargoWeight) ? cargoWeight : 0);

  const ranked = vehicles.map((v): RankedVehicle => {
    const blocked: string[] = [];
    if (v.status === "Retired") blocked.push("Retired from service");
    else if (v.status === "In Shop") blocked.push("Undergoing maintenance");
    else if (v.status === "On Trip") blocked.push("Currently assigned to active trip");
    else if (v.status !== "Available") blocked.push(`Unavailable (${v.status})`);

    if ((v.activeTripCount ?? 0) > 0 && v.status === "Available") {
      blocked.push("Referenced by an active dispatch");
    }

    if (safeCargo > v.maxCapacity) {
      blocked.push(`Capacity shortfall (${formatNumber(safeCargo - v.maxCapacity)} kg over ${formatNumber(v.maxCapacity)} kg)`);
    }

    const utilizationPct = v.maxCapacity > 0 ? Math.round((safeCargo / v.maxCapacity) * 100) : 0;

    if (blocked.length > 0) {
      return {
        vehicle: v,
        eligible: false,
        reasonsBlocked: blocked,
        score: -1,
        utilizationPct,
        reasonsRecommended: [],
      };
    }

    // Score eligible candidates (0–100 scale, deterministic & transparent)
    let score = 50;
    const reasons: string[] = [];

    // 1. Capacity fit (prefer 55–90% utilization so we don't waste a 15T truck on a 400kg van run)
    if (safeCargo > 0) {
      if (utilizationPct >= 55 && utilizationPct <= 90) {
        score += 28;
        reasons.push(`Right-sized capacity (${utilizationPct}% load)`);
      } else if (utilizationPct >= 30 && utilizationPct < 55) {
        score += 18;
        reasons.push(`Adequate capacity (${utilizationPct}% load)`);
      } else if (utilizationPct > 90 && utilizationPct <= 100) {
        score += 14;
        reasons.push(`Tight capacity fit (${utilizationPct}% load)`);
      } else {
        score += 6;
        reasons.push(`Oversized for load (${utilizationPct}% load)`);
      }
    } else {
      reasons.push(`Available (${formatNumber(v.maxCapacity)} kg max)`);
    }

    // 2. Region compatibility
    if (preferredRegion && v.region && v.region.toLowerCase() === preferredRegion.toLowerCase()) {
      score += 12;
      reasons.push(`Assigned to ${v.region} region`);
    }

    // 3. Historical fuel efficiency (only if matched data exists)
    const dist = v.completedDistance ?? 0;
    const liters = v.totalFuelLiters ?? 0;
    if (dist > 0 && liters > 0) {
      const eff = dist / liters;
      if (eff >= 4) {
        score += 6;
        reasons.push(`Strong recorded fuel rate (${eff.toFixed(1)} km/L)`);
      }
    }

    // 4. Lower maintenance burden
    const maint = v.totalMaintCost ?? 0;
    if (maint === 0) {
      score += 6;
      reasons.push("No recorded maintenance outlay");
    } else if (maint <= 8000) {
      score += 4;
      reasons.push("Lower historical maintenance cost");
    }

    // 5. Lower odometer tiebreaker
    if (v.odometer < 100000) {
      score += 4;
    }

    return {
      vehicle: v,
      eligible: true,
      reasonsBlocked: [],
      score: Math.min(100, score),
      utilizationPct,
      reasonsRecommended: reasons.slice(0, 3),
    };
  });

  return ranked.sort((a, b) => {
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
    if (a.eligible && b.eligible) return b.score - a.score;
    return a.vehicle.maxCapacity - b.vehicle.maxCapacity;
  });
}

// Region inference from Gujarat depot/city names (for recommendation matching)
export function inferRegionFromLocation(location: string): string | null {
  const s = location.toLowerCase();
  if (/(gandhinagar|ahmedabad|vatva|sanand|kalol|mansa|mehsana|palanpur|kadi|himmatnagar|idar)/.test(s)) {
    return "North";
  }
  if (/(surat|bharuch|ankleshwar|valsad|vapi|navsari|baroda|vadodara|anand|nadiad)/.test(s)) {
    return "South";
  }
  if (/(godhra|dahod)/.test(s)) {
    return "East";
  }
  if (/(rajkot|morbi|jamnagar|gandhidham|mundra|porbandar|veraval|junagadh|jetpur|bhavnagar|alang|pipavav)/.test(s)) {
    return "West";
  }
  return null;
}

// Consistent currency & number formatting
export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatCurrency(amount: number, currencyLabel = "INR (Rs)"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (currencyLabel.includes("USD")) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(safe);
  }
  if (currencyLabel.includes("EUR")) {
    return new Intl.NumberFormat("de-DE", {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 0,
    }).format(safe);
  }
  return formatINR(safe);
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("en-IN").format(Number.isFinite(n) ? n : 0);
}

export function maskPhoneNumber(phone: string): string {
  const clean = phone.replace(/\s+/g, "");
  if (clean.length <= 4) return "••••";
  return `${"•".repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

// Estimated revenue formula (preserved from existing app, clearly labeled as formula-based)
export const REVENUE_RATE_PER_KG = 1.5;
export const REVENUE_RATE_PER_KM = 12.0;

export function calculateTripEstimatedRevenue(cargoWeight: number, plannedDistance: number): number {
  return Math.max(0, cargoWeight) * REVENUE_RATE_PER_KG + Math.max(0, plannedDistance) * REVENUE_RATE_PER_KM;
}

// Safe fuel efficiency calculation: prefers trip-matched fuelConsumed over unrelated vehicle-wide receipts
export interface FuelEfficiencyResult {
  kmPerLiter: number | null;
  source: "trip-matched" | "insufficient-data";
  distanceUsed: number;
  litersUsed: number;
}

export function computeTripMatchedFuelEfficiency(
  completedTrips: { plannedDistance: number; fuelConsumed: number | null }[]
): FuelEfficiencyResult {
  let distanceUsed = 0;
  let litersUsed = 0;
  for (const t of completedTrips) {
    if (t.plannedDistance > 0 && t.fuelConsumed !== null && t.fuelConsumed > 0) {
      distanceUsed += t.plannedDistance;
      litersUsed += t.fuelConsumed;
    }
  }
  if (distanceUsed === 0 || litersUsed === 0) {
    return { kmPerLiter: null, source: "insufficient-data", distanceUsed: 0, litersUsed: 0 };
  }
  return {
    kmPerLiter: parseFloat((distanceUsed / litersUsed).toFixed(2)),
    source: "trip-matched",
    distanceUsed,
    litersUsed,
  };
}

// CSV formula-injection neutralization
export function csvEscape(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
