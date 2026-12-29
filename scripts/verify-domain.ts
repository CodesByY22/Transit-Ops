import assert from "node:assert/strict";
import {
  canTransitionTrip,
  computeTripMatchedFuelEfficiency,
  csvEscape,
  isDriverLicenseCompatible,
  normalizeTripStatus,
  rankVehiclesForCargo,
  type VehicleCandidate,
} from "../src/lib/domain";
import {
  parseNonNegativeNumber,
  parsePositiveNumber,
} from "../src/lib/validation";

// 1. Trip Status Normalization & Transition Matrix
assert.equal(normalizeTripStatus("On Trip"), "In Transit");
assert.equal(normalizeTripStatus("In Transit"), "In Transit");
assert.equal(normalizeTripStatus("Draft"), "Draft");
assert.equal(normalizeTripStatus("Completed"), "Completed");
assert.equal(normalizeTripStatus("Cancelled"), "Cancelled");

assert.equal(canTransitionTrip("Draft", "Dispatched"), true);
assert.equal(canTransitionTrip("Draft", "Completed"), false);
assert.equal(canTransitionTrip("Dispatched", "In Transit"), true);
assert.equal(canTransitionTrip("On Trip", "Completed"), true);
assert.equal(canTransitionTrip("Completed", "In Transit"), false);
assert.equal(canTransitionTrip("Cancelled", "Dispatched"), false);

// 2. License Category Compatibility
assert.equal(isDriverLicenseCompatible("LMV", "Truck", 5000), false);
assert.equal(isDriverLicenseCompatible("HMV", "Truck", 5000), true);
assert.equal(isDriverLicenseCompatible("LMV", "Van", 700), true);
assert.equal(isDriverLicenseCompatible("LMV", "Mini", 1500), true);
assert.equal(isDriverLicenseCompatible("LMV", "Mini", 4000), false);

// 3. Deterministic Vehicle Recommendation Engine
const candidates: VehicleCandidate[] = [
  { id: 1, registrationNumber: "GJ01AA0001", model: "TRUCK-15", type: "Truck", maxCapacity: 15000, odometer: 250000, status: "Available", region: "West", totalMaintCost: 18000 },
  { id: 2, registrationNumber: "GJ01AA0002", model: "MINI-02", type: "Mini", maxCapacity: 1500, odometer: 40000, status: "Available", region: "North", totalMaintCost: 0 },
  { id: 3, registrationNumber: "GJ01AA0003", model: "VAN-01", type: "Van", maxCapacity: 500, odometer: 30000, status: "Available", region: "North", totalMaintCost: 0 },
  { id: 4, registrationNumber: "GJ01AA0004", model: "TRUCK-09", type: "Truck", maxCapacity: 5000, odometer: 90000, status: "In Shop", region: "North", totalMaintCost: 5000 },
];

const ranked = rankVehiclesForCargo(candidates, 1200, "North");
assert.equal(ranked[0].vehicle.id, 2, "Should recommend right-sized North-region Mini truck");
assert.equal(ranked[0].eligible, true);
assert.equal(ranked[0].utilizationPct, 80);
assert.equal(ranked.find((r) => r.vehicle.id === 3)?.eligible, false, "Van 500kg should be blocked for 1200kg");
assert.equal(ranked.find((r) => r.vehicle.id === 4)?.eligible, false, "In Shop truck should be blocked");

// 4. Honest Fuel Efficiency Calculation
const effMissing = computeTripMatchedFuelEfficiency([{ plannedDistance: 100, fuelConsumed: null }]);
assert.equal(effMissing.kmPerLiter, null);
assert.equal(effMissing.source, "insufficient-data");

const effMatched = computeTripMatchedFuelEfficiency([
  { plannedDistance: 120, fuelConsumed: 20 },
  { plannedDistance: 60, fuelConsumed: 10 },
]);
assert.equal(effMatched.kmPerLiter, 6);
assert.equal(effMatched.source, "trip-matched");

// 5. CSV Formula Injection Protection
assert.equal(csvEscape("=SUM(A1:A2)"), "'=SUM(A1:A2)");
assert.equal(csvEscape("Ahmedabad, Hub"), '"Ahmedabad, Hub"');

// 6. Numeric Validation
assert.equal(parsePositiveNumber("-5"), null);
assert.equal(parsePositiveNumber("0"), null);
assert.equal(parsePositiveNumber("12.5"), 12.5);
assert.equal(parseNonNegativeNumber("0"), 0);
assert.equal(parseNonNegativeNumber("-1"), null);

console.log("ALL_DOMAIN_CHECKS_PASSED");
