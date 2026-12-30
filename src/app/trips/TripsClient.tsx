"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  advanceTripStatus,
  createTrip,
  dispatchDraftTrip,
  dispatchTrip,
} from "@/features/trips/actions";
import {
  calculateTripEstimatedRevenue,
  formatINR,
  inferRegionFromLocation,
  isActiveTripStatus,
  isDriverLicenseCompatible,
  normalizeTripStatus,
  rankVehiclesForCargo,
  requiresHmvLicense,
  type VehicleCandidate,
} from "@/lib/domain";
import { useToast } from "@/components/Toast";
import { StatusBadge } from "@/components/StatusBadge";
import { CargoBayVisualizer, VehicleSilhouette } from "@/components/VehicleSilhouette";
import { LocationPicker, type SelectedLocation } from "@/components/LocationPicker";
import { estimateGujaratRouteDistance, formatEtaFromDistance, haversineRoadDistanceKm } from "@/lib/gujarat-locations";
import { findIndiaLocation } from "@/lib/india-locations";
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  Compass,
  Loader2,
  MapPin,
  Plus,
  Route,
  Search,
  Send,
  Sparkles,
  Truck,
  User,
  Weight,
  X,
  XCircle,
} from "lucide-react";

interface DriverItem {
  id: number;
  name: string;
  licenseNumber: string;
  licenseCategory: string;
  licenseExpiry: string;
  activeStatus: string;
  safetyComplianceStatus: string;
  tripCompletionRate: number;
  activeTripCount: number;
}

interface TripItem {
  id: number;
  source: string;
  destination: string;
  vehicleId: number | null;
  driverId: number | null;
  cargoWeight: number;
  plannedDistance: number;
  finalOdometer: number | null;
  fuelConsumed: number | null;
  status: string;
  eta: string | null;
  vehicle: {
    id: number;
    registrationNumber: string;
    model: string;
    type: string;
    maxCapacity: number;
    odometer: number;
    status: string;
  } | null;
  driver: {
    id: number;
    name: string;
    licenseNumber: string;
    licenseCategory: string;
    licenseExpiry: string;
    activeStatus: string;
    safetyComplianceStatus: string;
  } | null;
}

type FilterTab = "Active" | "Draft" | "All" | "Completed" | "Cancelled";

const STAGES = ["Draft", "Dispatched", "In Transit", "Completed"] as const;

export default function TripsClient({
  initialTrips,
  vehicles,
  drivers,
  canDispatch,
}: {
  initialTrips: TripItem[];
  vehicles: VehicleCandidate[];
  drivers: DriverItem[];
  canDispatch: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [tab, setTab] = useState<FilterTab>("Active");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTripId, setSelectedTripId] = useState<number | null>(() => {
    const firstActive = initialTrips.find((t) => isActiveTripStatus(t.status));
    return firstActive?.id ?? initialTrips[0]?.id ?? null;
  });

  // Guided Dispatch Planner Drawer State
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [source, setSource] = useState("");
  const [destination, setDestination] = useState("");
  const [sourceCoords, setSourceCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [destinationCoords, setDestinationCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [cargoWeight, setCargoWeight] = useState<number>(1200);
  const [plannedDistance, setPlannedDistance] = useState<number>(0);
  const [eta, setEta] = useState("Awaiting route");
  const [distanceStatus, setDistanceStatus] = useState<"idle" | "loading" | "auto" | "manual" | "error">("idle");
  const [distanceLabel, setDistanceLabel] = useState<string>("");
  const [distanceManuallyEdited, setDistanceManuallyEdited] = useState(false);
  const [vehicleId, setVehicleId] = useState<number | null>(null);
  const [driverId, setDriverId] = useState<number | null>(null);
  const [plannerError, setPlannerError] = useState<string | null>(null);

  // Assign Draft Drawer
  const [assigningTrip, setAssigningTrip] = useState<TripItem | null>(null);
  const [draftVehicleId, setDraftVehicleId] = useState<number | null>(null);
  const [draftDriverId, setDraftDriverId] = useState<number | null>(null);
  const [draftEta, setDraftEta] = useState("2h 00m");
  const [assignError, setAssignError] = useState<string | null>(null);

  // Complete Trip Modal
  const [completingTrip, setCompletingTrip] = useState<TripItem | null>(null);
  const [finalOdometer, setFinalOdometer] = useState<number>(0);
  const [fuelConsumed, setFuelConsumed] = useState<number>(0);
  const [fuelCost, setFuelCost] = useState<number>(0);
  const [tollCost, setTollCost] = useState<number>(0);
  const [otherCost, setOtherCost] = useState<number>(0);
  const [completeError, setCompleteError] = useState<string | null>(null);

  // Cancel Confirm Modal
  const [cancelTripTarget, setCancelTripTarget] = useState<TripItem | null>(null);

  // Auto-open planner if ?plan=1
  useEffect(() => {
    if (searchParams.get("plan") === "1" && canDispatch) {
      setPlannerOpen(true);
    }
  }, [searchParams, canDispatch]);

  const counts = useMemo(() => {
    return {
      Active: initialTrips.filter((t) => isActiveTripStatus(t.status)).length,
      Draft: initialTrips.filter((t) => normalizeTripStatus(t.status) === "Draft").length,
      Completed: initialTrips.filter((t) => normalizeTripStatus(t.status) === "Completed").length,
      Cancelled: initialTrips.filter((t) => normalizeTripStatus(t.status) === "Cancelled").length,
      All: initialTrips.length,
    };
  }, [initialTrips]);

  const filteredTrips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialTrips.filter((t) => {
      const canonical = normalizeTripStatus(t.status);
      const matchesTab =
        tab === "All"
          ? true
          : tab === "Active"
          ? canonical === "Dispatched" || canonical === "In Transit"
          : canonical === tab;
      const idStr = `tr${String(t.id).padStart(3, "0")}`;
      const matchesQ =
        !q ||
        idStr.includes(q) ||
        t.source.toLowerCase().includes(q) ||
        t.destination.toLowerCase().includes(q) ||
        (t.vehicle?.registrationNumber.toLowerCase().includes(q) ?? false) ||
        (t.driver?.name.toLowerCase().includes(q) ?? false);
      return matchesTab && matchesQ;
    });
  }, [initialTrips, tab, searchQuery]);

  const selectedTrip = useMemo(() => {
    return (
      filteredTrips.find((t) => t.id === selectedTripId) ||
      filteredTrips[0] ||
      null
    );
  }, [filteredTrips, selectedTripId]);

  // Deterministic Vehicle Recommendation for Planner
  const preferredRegion = useMemo(
    () => inferRegionFromLocation(source) || inferRegionFromLocation(destination),
    [source, destination]
  );

  const rankedVehicles = useMemo(
    () => rankVehiclesForCargo(vehicles, cargoWeight, preferredRegion),
    [vehicles, cargoWeight, preferredRegion]
  );

  const chosenVehicle = useMemo(
    () => vehicles.find((v) => v.id === vehicleId) || null,
    [vehicles, vehicleId]
  );

  const chosenDriver = useMemo(
    () => drivers.find((d) => d.id === driverId) || null,
    [drivers, driverId]
  );

  // Driver Eligibility Evaluation helper
  const evaluateDriver = (driver: DriverItem, targetVehicle: VehicleCandidate | null) => {
    const reasons: string[] = [];
    const expired = new Date(driver.licenseExpiry) <= new Date();
    if (expired) reasons.push(`Expired licence (${new Date(driver.licenseExpiry).toLocaleDateString("en-IN")})`);
    if (driver.safetyComplianceStatus === "Suspended") reasons.push("Suspended (safety hold)");
    if (driver.activeStatus !== "Available") reasons.push(`Status: ${driver.activeStatus}`);
    if (driver.activeTripCount > 0 && driver.activeStatus === "Available") {
      reasons.push("Linked to an active trip");
    }
    if (targetVehicle && !isDriverLicenseCompatible(driver.licenseCategory, targetVehicle.type, targetVehicle.maxCapacity)) {
      reasons.push(`Needs HMV licence (holds ${driver.licenseCategory})`);
    }
    return { eligible: reasons.length === 0, reasons };
  };

  // Pre-Dispatch Validation Checklist
  const validationChecks = useMemo(() => {
    const routeOk = source.trim().length > 0 && destination.trim().length > 0 && source.trim().toLowerCase() !== destination.trim().toLowerCase();
    const cargoOk = cargoWeight >= 0 && plannedDistance > 0;
    const vehOk = chosenVehicle !== null && chosenVehicle.status === "Available" && chosenVehicle.activeTripCount === 0;
    const capOk = chosenVehicle !== null && cargoWeight <= chosenVehicle.maxCapacity;
    const drvEval = chosenDriver ? evaluateDriver(chosenDriver, chosenVehicle) : { eligible: false, reasons: ["No driver selected"] };
    const licenseOk =
      chosenDriver !== null &&
      new Date(chosenDriver.licenseExpiry) > new Date() &&
      (!chosenVehicle || isDriverLicenseCompatible(chosenDriver.licenseCategory, chosenVehicle.type, chosenVehicle.maxCapacity));

    return [
      { id: "route", label: "Valid origin & destination corridor", passed: routeOk, detail: routeOk ? `${source} → ${destination}` : "Enter distinct hubs" },
      { id: "cargo", label: "Cargo weight & distance valid", passed: cargoOk, detail: `${cargoWeight.toLocaleString("en-IN")} kg · ${plannedDistance} km` },
      { id: "veh", label: "Vehicle available & not in workshop", passed: vehOk, detail: chosenVehicle ? `${chosenVehicle.registrationNumber} (${chosenVehicle.status})` : "Select a vehicle" },
      { id: "cap", label: "Cargo within maximum vehicle capacity", passed: capOk, detail: chosenVehicle ? `${cargoWeight} / ${chosenVehicle.maxCapacity} kg` : "Select a vehicle" },
      { id: "drv", label: "Driver available & not suspended", passed: chosenDriver !== null && chosenDriver.activeStatus === "Available" && chosenDriver.safetyComplianceStatus !== "Suspended" && chosenDriver.activeTripCount === 0, detail: chosenDriver ? `${chosenDriver.name} (${chosenDriver.activeStatus})` : "Select a driver" },
      { id: "lic", label: "Driver licence valid & class compatible", passed: licenseOk, detail: chosenVehicle && requiresHmvLicense(chosenVehicle.type, chosenVehicle.maxCapacity) ? `Requires HMV` : drvEval.eligible ? "Compliant" : drvEval.reasons[0] || "Check licence" },
    ];
  }, [source, destination, cargoWeight, plannedDistance, chosenVehicle, chosenDriver]);

  const canImmediateDispatch = validationChecks.every((c) => c.passed);

  const resetPlanner = () => {
    setStep(1);
    setSource("");
    setDestination("");
    setSourceCoords(null);
    setDestinationCoords(null);
    setCargoWeight(1200);
    setPlannedDistance(0);
    setEta("Awaiting route");
    setDistanceStatus("idle");
    setDistanceLabel("");
    setDistanceManuallyEdited(false);
    setVehicleId(null);
    setDriverId(null);
    setPlannerError(null);
  };

  // Automatic distance & ETA lookup:
  // 1) Instant offline estimate across all 33 Gujarat districts & hubs
  // 2) Live OSRM road route upgrade for exact driving distance (also supports ANY Indian city!)
  const fetchLiveDistance = React.useCallback(
    async (
      src: string,
      dst: string,
      srcC?: { lat: number; lng: number } | null,
      dstC?: { lat: number; lng: number } | null
    ) => {
      const cleanSrc = src.trim();
      const cleanDst = dst.trim();
      if (!cleanSrc || !cleanDst || cleanSrc.toLowerCase() === cleanDst.toLowerCase()) {
        setPlannedDistance(0);
        setEta("Awaiting route");
        setDistanceStatus("idle");
        setDistanceLabel("");
        return;
      }

      const resolvedSrc = srcC || findIndiaLocation(cleanSrc);
      const resolvedDst = dstC || findIndiaLocation(cleanDst);
      const instantKm =
        resolvedSrc && resolvedDst ? haversineRoadDistanceKm(resolvedSrc, resolvedDst) : null;
      const gujInstant = estimateGujaratRouteDistance(cleanSrc, cleanDst);

      if (instantKm) {
        setPlannedDistance(instantKm);
        setEta(formatEtaFromDistance(instantKm));
        setDistanceStatus("loading");
        setDistanceLabel("Refining real road route (OSRM)…");
      } else if (gujInstant) {
        setPlannedDistance(gujInstant.distanceKm);
        setEta(gujInstant.eta);
        setDistanceStatus("loading");
        setDistanceLabel("Refining real road route (OSRM)…");
      } else {
        setDistanceStatus("loading");
        setDistanceLabel("Looking up real India driving distance…");
      }

      try {
        const params = new URLSearchParams({ source: cleanSrc, destination: cleanDst });
        if (resolvedSrc) {
          params.set("fromLat", String(resolvedSrc.lat));
          params.set("fromLng", String(resolvedSrc.lng));
        }
        if (resolvedDst) {
          params.set("toLat", String(resolvedDst.lat));
          params.set("toLng", String(resolvedDst.lng));
        }
        const res = await fetch(`/api/distance?${params.toString()}`);
        if (!res.ok) {
          if (instantKm) {
            setDistanceStatus("auto");
            setDistanceLabel("Highway estimate (Indian coords)");
          } else {
            setDistanceStatus("error");
            setDistanceLabel("Location not found — pick a suggestion or enter km manually");
          }
          return;
        }
        const data = (await res.json()) as {
          distanceKm?: number;
          eta?: string;
          label?: string;
        };
        if (data.distanceKm && data.distanceKm > 0) {
          setPlannedDistance(data.distanceKm);
          setEta(data.eta || "Awaiting ETA");
          setDistanceStatus("auto");
          setDistanceLabel(data.label || "Real road route (OSRM)");
        }
      } catch {
        if (instantKm) {
          setDistanceStatus("auto");
          setDistanceLabel("Highway estimate (offline)");
        } else {
          setDistanceStatus("error");
          setDistanceLabel("Could not reach routing API — enter km manually");
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!plannerOpen || distanceManuallyEdited) return;
    const cleanSrc = source.trim();
    const cleanDst = destination.trim();
    if (cleanSrc.length < 3 || cleanDst.length < 3 || cleanSrc.toLowerCase() === cleanDst.toLowerCase()) {
      return;
    }
    const rSrc = sourceCoords || findIndiaLocation(cleanSrc);
    const rDst = destinationCoords || findIndiaLocation(cleanDst);
    if (rSrc && rDst) {
      const km = haversineRoadDistanceKm(rSrc, rDst);
      setPlannedDistance(km);
      setEta(formatEtaFromDistance(km));
    }
    const timer = setTimeout(() => {
      void fetchLiveDistance(cleanSrc, cleanDst, sourceCoords, destinationCoords);
    }, 380);
    return () => clearTimeout(timer);
  }, [source, destination, sourceCoords, destinationCoords, plannerOpen, distanceManuallyEdited, fetchLiveDistance]);

  const handlePlannerSubmit = (dispatchNow: boolean) => {
    setPlannerError(null);
    const fd = new FormData();
    fd.set("source", source);
    fd.set("destination", destination);
    fd.set("cargoWeight", String(cargoWeight));
    fd.set("plannedDistance", String(plannedDistance));
    fd.set("eta", eta);
    if (vehicleId) fd.set("vehicleId", String(vehicleId));
    if (driverId) fd.set("driverId", String(driverId));
    fd.set("dispatchImmediately", dispatchNow ? "true" : "false");

    startTransition(async () => {
      const res = await createTrip(null, fd);
      if (res.success) {
        showToast(
          "success",
          dispatchNow ? "Trip Dispatched" : "Draft Saved",
          dispatchNow
            ? `TR${String(res.tripId).padStart(3, "0")} locked vehicle & driver atomically.`
            : `TR${String(res.tripId).padStart(3, "0")} added to draft queue.`
        );
        setPlannerOpen(false);
        resetPlanner();
        router.refresh();
      } else {
        setPlannerError(res.error || "Failed to save trip.");
      }
    });
  };

  const handleDispatchExisting = (tripId: number) => {
    startTransition(async () => {
      const res = await dispatchTrip(tripId);
      if (res.success) {
        showToast("success", "Trip Dispatched", `TR${String(tripId).padStart(3, "0")} is now dispatched.`);
        router.refresh();
      } else {
        showToast("error", "Dispatch Blocked", res.error || "Validation failed.");
      }
    });
  };

  const handleStartTransit = (tripId: number) => {
    startTransition(async () => {
      const res = await advanceTripStatus(tripId, "In Transit");
      if (res.success) {
        showToast("info", "Transit Started", `TR${String(tripId).padStart(3, "0")} is now In Transit.`);
        router.refresh();
      } else {
        showToast("error", "Transition Blocked", res.error || "Could not start transit.");
      }
    });
  };

  const handleConfirmCancel = () => {
    if (!cancelTripTarget) return;
    startTransition(async () => {
      const res = await advanceTripStatus(cancelTripTarget.id, "Cancelled");
      if (res.success) {
        showToast("info", "Trip Cancelled", `Resources released if no other active trip exists.`);
        setCancelTripTarget(null);
        router.refresh();
      } else {
        showToast("error", "Cancel Failed", res.error || "Could not cancel trip.");
      }
    });
  };

  const openComplete = (trip: TripItem) => {
    const estFuel = Math.max(1, Math.round(trip.plannedDistance / 6));
    setCompletingTrip(trip);
    setFinalOdometer((trip.vehicle?.odometer || 0) + trip.plannedDistance);
    setFuelConsumed(estFuel);
    setFuelCost(estFuel * 95);
    setTollCost(0);
    setOtherCost(0);
    setCompleteError(null);
  };

  const handleCompleteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingTrip) return;
    setCompleteError(null);
    startTransition(async () => {
      const res = await advanceTripStatus(
        completingTrip.id,
        "Completed",
        finalOdometer,
        fuelConsumed,
        { fuelCost, tollCost, otherCost }
      );
      if (res.success) {
        showToast("success", "Trip Completed", "Odometer updated, vehicle & driver released.");
        setCompletingTrip(null);
        router.refresh();
      } else {
        setCompleteError(res.error || "Could not complete trip.");
      }
    });
  };

  const handleAssignDraftSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningTrip || !draftVehicleId || !draftDriverId) {
      setAssignError("Select both an eligible vehicle and driver.");
      return;
    }
    setAssignError(null);
    startTransition(async () => {
      const res = await dispatchDraftTrip(assigningTrip.id, draftVehicleId, draftDriverId, draftEta);
      if (res.success) {
        showToast("success", "Draft Dispatched", `TR${String(assigningTrip.id).padStart(3, "0")} is now active.`);
        setAssigningTrip(null);
        router.refresh();
      } else {
        setAssignError(res.error || "Dispatch validation failed.");
      }
    });
  };

  const getStageIndex = (status: string) => {
    const s = normalizeTripStatus(status);
    if (s === "Cancelled") return -1;
    return STAGES.indexOf(s as (typeof STAGES)[number]);
  };

  const draftRankedVehicles = useMemo(
    () =>
      assigningTrip
        ? rankVehiclesForCargo(
            vehicles,
            assigningTrip.cargoWeight,
            inferRegionFromLocation(assigningTrip.source)
          )
        : [],
    [assigningTrip, vehicles]
  );

  return (
    <div className="p-4 md:p-6 max-w-[1440px] mx-auto space-y-4">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--to-cyan)]">
            Guided Dispatch &amp; Deterministic Assignment
          </p>
          <p className="text-xs text-[var(--to-text-muted)] mt-0.5">
            Transactional lock checks prevent double-booking, cargo overloads &amp; expired licences.
          </p>
        </div>

        {canDispatch && (
          <button
            type="button"
            onClick={() => {
              resetPlanner();
              setPlannerOpen(true);
            }}
            className="btn-lime h-9.5 px-4 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer self-start"
          >
            <Plus className="h-4 w-4" /> New Dispatch Plan
          </button>
        )}
      </div>

      {/* Filter Tabs + Search */}
      <div className="panel rounded-[6px] p-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1">
          {(["Active", "Draft", "All", "Completed", "Cancelled"] as FilterTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`h-8 px-3 rounded-[4px] font-mono-tech text-[11px] uppercase tracking-[0.06em] transition-colors cursor-pointer flex items-center gap-1.5 ${
                tab === t
                  ? "bg-[var(--to-accent-fill)] text-[var(--to-accent-ink)] font-bold"
                  : "text-[var(--to-text-muted)] hover:bg-[var(--to-surface-hover)] hover:text-[var(--to-text)]"
              }`}
            >
              {t}
              <span className="opacity-75">({counts[t]})</span>
            </button>
          ))}
        </div>

        <div className="relative md:w-72">
          <Search className="h-3.5 w-3.5 text-[var(--to-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ID, hub, vehicle or driver…"
            className="w-full h-8.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] pl-8.5 pr-3 text-xs text-[var(--to-text)] placeholder-[var(--to-text-subtle)] focus:outline-none focus:border-[var(--to-accent-text)]"
          />
        </div>
      </div>

      {/* Main Split Workspace: Compact Queue + Selected Trip Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Compact Trip Queue */}
        <div className="lg:col-span-5 panel rounded-[8px] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[var(--to-border)] bg-[var(--to-surface-elevated)]/60 flex items-center justify-between">
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[var(--to-text-muted)]">
              Dispatch Queue
            </span>
            <span className="font-mono-tech text-[10px] text-[var(--to-text-subtle)]">
              {filteredTrips.length} records
            </span>
          </div>

          <div className="divide-y divide-[var(--to-border)] max-h-[600px] overflow-y-auto">
            {filteredTrips.map((trip) => {
              const isSelected = selectedTrip?.id === trip.id;
              return (
                <button
                  key={trip.id}
                  type="button"
                  onClick={() => setSelectedTripId(trip.id)}
                  className={`w-full text-left px-4 py-3 transition-colors cursor-pointer relative ${
                    isSelected
                      ? "bg-[var(--to-accent-soft)]"
                      : "hover:bg-[var(--to-surface-hover)]"
                  }`}
                >
                  {isSelected && (
                    <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-[var(--to-accent-fill)]" />
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-xs font-bold text-[var(--to-text)]">
                      TR{String(trip.id).padStart(3, "0")}
                    </span>
                    <StatusBadge status={trip.status} normalizeTrip />
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--to-text)] truncate">
                    <span className="truncate">{trip.source}</span>
                    <ArrowRight className="h-3 w-3 text-[var(--to-cyan)] shrink-0" />
                    <span className="truncate">{trip.destination}</span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10.5px] font-mono-tech text-[var(--to-text-muted)]">
                    <span className="truncate">
                      {trip.vehicle ? trip.vehicle.registrationNumber : "No vehicle"} ·{" "}
                      {trip.driver ? trip.driver.name : "No driver"}
                    </span>
                    <span className="shrink-0 ml-2">{trip.cargoWeight.toLocaleString("en-IN")} kg</span>
                  </div>
                </button>
              );
            })}

            {filteredTrips.length === 0 && (
              <div className="py-12 px-4 text-center text-xs text-[var(--to-text-muted)]">
                No trips in &ldquo;{tab}&rdquo; matching your search.
              </div>
            )}
          </div>
        </div>

        {/* Trip Inspector Panel */}
        <div className="lg:col-span-7">
          {selectedTrip ? (
            <div className="panel rounded-[8px] overflow-hidden">
              {/* Inspector Header */}
              <div className="p-5 border-b border-[var(--to-border)] bg-[var(--to-surface-elevated)]/60 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-tech text-lg font-bold text-[var(--to-accent-text)]">
                      TR{String(selectedTrip.id).padStart(3, "0")}
                    </span>
                    <StatusBadge status={selectedTrip.status} size="md" normalizeTrip />
                    {selectedTrip.status === "On Trip" && (
                      <span className="font-mono-tech text-[9.5px] px-1.5 py-0.5 rounded-[3px] border border-[var(--to-amber)]/40 text-[var(--to-amber)]">
                        LEGACY &ldquo;ON TRIP&rdquo; → IN TRANSIT
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-sm font-display font-semibold text-[var(--to-text)] mt-2">
                    <MapPin className="h-4 w-4 text-[var(--to-accent-text)] shrink-0" />
                    <span>{selectedTrip.source}</span>
                    <ArrowRight className="h-4 w-4 text-[var(--to-cyan)] shrink-0" />
                    <span>{selectedTrip.destination}</span>
                  </div>
                </div>

                <div className="text-right font-mono-tech">
                  <p className="text-[10px] uppercase text-[var(--to-text-muted)]">ETA / Stage</p>
                  <p className="text-sm font-bold text-[var(--to-text)] mt-0.5">
                    {selectedTrip.eta || "—"}
                  </p>
                </div>
              </div>

              <div className="p-5 space-y-5">
                {/* 4-Stage Transportation Lifecycle Timeline */}
                {(() => {
                  const stageIdx = getStageIndex(selectedTrip.status);
                  if (stageIdx === -1) {
                    return (
                      <div className="p-3 rounded-[5px] bg-[var(--to-red-soft)] border border-[var(--to-red)]/30 text-xs text-[var(--to-red)] flex items-center gap-2 font-mono-tech">
                        <Ban className="h-4 w-4" /> Trip cancelled — terminal state.
                      </div>
                    );
                  }
                  return (
                    <div className="space-y-2">
                      <p className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[var(--to-text-muted)]">
                        Dispatch Lifecycle Progress
                      </p>
                      <div className="relative grid grid-cols-4 gap-2 pt-1">
                        <div className="absolute top-[13px] left-[12%] right-[12%] h-[2px] bg-[var(--to-border)]" />
                        <div
                          className="absolute top-[13px] left-[12%] h-[2px] bg-[var(--to-accent-fill)] transition-all duration-500"
                          style={{ width: `${(stageIdx / 3) * 76}%` }}
                        />
                        {STAGES.map((label, idx) => {
                          const reached = idx <= stageIdx;
                          const current = idx === stageIdx;
                          return (
                            <div key={label} className="relative flex flex-col items-center gap-1.5 z-10">
                              <div
                                className={`h-5 w-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                                  reached
                                    ? "bg-[var(--to-accent-fill)] border-[var(--to-accent-fill)] text-[var(--to-accent-ink)]"
                                    : "bg-[var(--to-surface)] border-[var(--to-border-strong)] text-transparent"
                                }`}
                              >
                                {reached && <Check className="h-3 w-3 stroke-[3]" />}
                              </div>
                              <span
                                className={`font-mono-tech text-[10px] uppercase tracking-[0.06em] ${
                                  current
                                    ? "text-[var(--to-accent-text)] font-bold"
                                    : reached
                                    ? "text-[var(--to-text)]"
                                    : "text-[var(--to-text-subtle)]"
                                }`}
                              >
                                {label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Resource & Telemetry Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="panel-elevated rounded-[6px] p-3.5 space-y-2">
                    <div className="flex items-center gap-2 text-[var(--to-text-muted)] font-mono-tech text-[10px] uppercase">
                      <Truck className="h-3.5 w-3.5 text-[var(--to-cyan)]" /> Assigned Vehicle
                    </div>
                    {selectedTrip.vehicle ? (
                      <>
                        <VehicleSilhouette
                          type={selectedTrip.vehicle.type}
                          status={selectedTrip.vehicle.status}
                          className="w-full h-12"
                        />
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[var(--to-text)]">
                            {selectedTrip.vehicle.model}
                          </span>
                          <span className="font-mono-tech text-[var(--to-text-muted)]">
                            {selectedTrip.vehicle.registrationNumber}
                          </span>
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-[var(--to-text-subtle)] py-4 font-mono-tech">
                        No vehicle allocated yet
                      </p>
                    )}
                  </div>

                  <div className="panel-elevated rounded-[6px] p-3.5 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-[var(--to-text-muted)] font-mono-tech text-[10px] uppercase">
                        <User className="h-3.5 w-3.5 text-[var(--to-accent-text)]" /> Assigned Driver
                      </div>
                      {selectedTrip.driver ? (
                        <div>
                          <p className="text-sm font-semibold text-[var(--to-text)]">
                            {selectedTrip.driver.name}
                          </p>
                          <p className="font-mono-tech text-[11px] text-[var(--to-text-muted)] mt-0.5">
                            {selectedTrip.driver.licenseCategory} · {selectedTrip.driver.licenseNumber}
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs text-[var(--to-text-subtle)] font-mono-tech">
                          No driver allocated yet
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--to-border)] text-[11px] font-mono-tech">
                      <div>
                        <span className="text-[var(--to-text-subtle)] block text-[9.5px] uppercase">Distance</span>
                        <span className="text-[var(--to-text)] font-bold">{selectedTrip.plannedDistance} km</span>
                      </div>
                      <div>
                        <span className="text-[var(--to-text-subtle)] block text-[9.5px] uppercase">Est. Revenue*</span>
                        <span className="text-[var(--to-accent-text)] font-bold">
                          {formatINR(calculateTripEstimatedRevenue(selectedTrip.cargoWeight, selectedTrip.plannedDistance))}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Cargo Load Visualizer if vehicle assigned */}
                {selectedTrip.vehicle && (
                  <CargoBayVisualizer
                    cargoWeight={selectedTrip.cargoWeight}
                    maxCapacity={selectedTrip.vehicle.maxCapacity}
                    vehicleLabel={`${selectedTrip.vehicle.model} (${selectedTrip.vehicle.type})`}
                  />
                )}

                {/* Completion Telemetry if done */}
                {normalizeTripStatus(selectedTrip.status) === "Completed" && (
                  <div className="panel-elevated rounded-[6px] p-3.5 grid grid-cols-3 gap-3 font-mono-tech">
                    <div>
                      <p className="text-[9.5px] uppercase text-[var(--to-text-muted)]">Final Odometer</p>
                      <p className="text-sm font-bold text-[var(--to-text)] mt-0.5">
                        {selectedTrip.finalOdometer?.toLocaleString("en-IN") || "—"} km
                      </p>
                    </div>
                    <div>
                      <p className="text-[9.5px] uppercase text-[var(--to-text-muted)]">Fuel Used</p>
                      <p className="text-sm font-bold text-[var(--to-cyan)] mt-0.5">
                        {selectedTrip.fuelConsumed ?? "—"} L
                      </p>
                    </div>
                    <div>
                      <p className="text-[9.5px] uppercase text-[var(--to-text-muted)]">Trip Rate</p>
                      <p className="text-sm font-bold text-[var(--to-accent-text)] mt-0.5">
                        {selectedTrip.fuelConsumed && selectedTrip.fuelConsumed > 0
                          ? `${(selectedTrip.plannedDistance / selectedTrip.fuelConsumed).toFixed(2)} km/L`
                          : "N/A"}
                      </p>
                    </div>
                  </div>
                )}

                {/* Action Bar */}
                {canDispatch &&
                  normalizeTripStatus(selectedTrip.status) !== "Completed" &&
                  normalizeTripStatus(selectedTrip.status) !== "Cancelled" && (
                    <div className="pt-4 border-t border-[var(--to-border)] flex flex-wrap items-center justify-end gap-2.5">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => setCancelTripTarget(selectedTrip)}
                        className="h-9 px-3.5 rounded-[5px] border border-[var(--to-red)]/35 text-[var(--to-red)] hover:bg-[var(--to-red-soft)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Ban className="h-3.5 w-3.5" /> Cancel Trip
                      </button>

                      {normalizeTripStatus(selectedTrip.status) === "Draft" &&
                        (selectedTrip.vehicleId && selectedTrip.driverId ? (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleDispatchExisting(selectedTrip.id)}
                            className="btn-lime h-9 px-4 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Send className="h-3.5 w-3.5" /> Dispatch Trip
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => {
                              setAssigningTrip(selectedTrip);
                              setDraftVehicleId(null);
                              setDraftDriverId(null);
                              setDraftEta("2h 00m");
                              setAssignError(null);
                            }}
                            className="btn-lime h-9 px-4 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Send className="h-3.5 w-3.5" /> Assign &amp; Dispatch
                          </button>
                        ))}

                      {normalizeTripStatus(selectedTrip.status) === "Dispatched" && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleStartTransit(selectedTrip.id)}
                          className="h-9 px-4 rounded-[5px] bg-[var(--to-cyan)] text-[#080D11] text-xs font-display font-bold inline-flex items-center gap-1.5 hover:brightness-110 cursor-pointer disabled:opacity-50"
                        >
                          <Compass className="h-3.5 w-3.5" /> Start Transit
                        </button>
                      )}

                      {normalizeTripStatus(selectedTrip.status) === "In Transit" && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => openComplete(selectedTrip)}
                          className="btn-lime h-9 px-4 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Complete Trip
                        </button>
                      )}
                    </div>
                  )}

                <p className="text-[10px] font-mono-tech text-[var(--to-text-subtle)]">
                  *Estimated revenue formula: (cargo kg × ₹1.5) + (planned km × ₹12).
                </p>
              </div>
            </div>
          ) : (
            <div className="panel rounded-[8px] p-12 text-center text-sm text-[var(--to-text-muted)]">
              <Route className="h-8 w-8 mx-auto text-[var(--to-text-subtle)] mb-2" />
              Select a trip from the queue to inspect route details &amp; actions.
            </div>
          )}
        </div>
      </div>

      {/* =========================================================
          GUIDED DISPATCH PLANNER SLIDE-OVER DRAWER
          ========================================================= */}
      {plannerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#080D11]/70 backdrop-blur-xs animate-fade-in">
          <div className="relative w-full max-w-2xl bg-[var(--to-surface)] border-l border-[var(--to-border-strong)] h-full flex flex-col shadow-2xl animate-drawer-in">
            {/* Header */}
            <div className="px-5 py-4 border-b border-[var(--to-border)] flex items-center justify-between bg-[var(--to-surface-elevated)]">
              <div>
                <p className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[var(--to-accent-text)]">
                  Guided Mission Planner
                </p>
                <h2 className="font-display text-base font-bold text-[var(--to-text)]">
                  Plan &amp; Validate New Dispatch
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPlannerOpen(false)}
                className="p-1.5 text-[var(--to-text-muted)] hover:text-[var(--to-text)] rounded cursor-pointer"
                aria-label="Close planner"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Route-style Stepper */}
            <div className="px-5 py-3 border-b border-[var(--to-border)] grid grid-cols-4 gap-2 bg-[var(--to-bg-subtle)]">
              {[
                { n: 1 as const, label: "Route & Cargo" },
                { n: 2 as const, label: "Vehicle" },
                { n: 3 as const, label: "Driver" },
                { n: 4 as const, label: "Verify & Go" },
              ].map((s) => (
                <button
                  key={s.n}
                  type="button"
                  onClick={() => setStep(s.n)}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-[4px] border text-left transition-colors cursor-pointer ${
                    step === s.n
                      ? "bg-[var(--to-accent-soft)] border-[var(--to-accent-border)] text-[var(--to-text)]"
                      : step > s.n
                      ? "border-[var(--to-border)] text-[var(--to-accent-text)] bg-[var(--to-surface)]"
                      : "border-transparent text-[var(--to-text-muted)] hover:bg-[var(--to-surface)]"
                  }`}
                >
                  <span
                    className={`h-5 w-5 rounded-full font-mono-tech text-[10px] font-bold flex items-center justify-center shrink-0 ${
                      step === s.n
                        ? "bg-[var(--to-accent-fill)] text-[var(--to-accent-ink)]"
                        : step > s.n
                        ? "bg-[var(--to-accent-soft)] text-[var(--to-accent-text)]"
                        : "bg-[var(--to-surface-elevated)] text-[var(--to-text-muted)]"
                    }`}
                  >
                    {step > s.n ? <Check className="h-3 w-3" /> : s.n}
                  </span>
                  <span className="font-mono-tech text-[10px] uppercase truncate">{s.label}</span>
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {plannerError && (
                <div className="p-3 rounded-[5px] bg-[var(--to-red-soft)] border border-[var(--to-red)]/35 text-xs text-[var(--to-red)] flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{plannerError}</span>
                </div>
              )}

              {/* STEP 1: Route & Cargo */}
              {step === 1 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <LocationPicker
                      label="Source City / District"
                      value={source}
                      onChange={(val) => {
                        setDistanceManuallyEdited(false);
                        setSourceCoords(null);
                        setSource(val);
                      }}
                      onSelect={(loc: SelectedLocation) => {
                        setDistanceManuallyEdited(false);
                        setSourceCoords({ lat: loc.lat, lng: loc.lng });
                      }}
                      placeholder="e.g. Surat, Mumbai, Jaipur…"
                    />
                    <LocationPicker
                      label="Destination City / District"
                      value={destination}
                      onChange={(val) => {
                        setDistanceManuallyEdited(false);
                        setDestinationCoords(null);
                        setDestination(val);
                      }}
                      onSelect={(loc: SelectedLocation) => {
                        setDistanceManuallyEdited(false);
                        setDestinationCoords({ lat: loc.lat, lng: loc.lng });
                      }}
                      placeholder="e.g. Ahmedabad, Delhi, Bengaluru…"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div className="space-y-1">
                      <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)] flex items-center gap-1">
                        <Weight className="h-3 w-3" /> Cargo (kg)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={cargoWeight}
                        onChange={(e) => setCargoWeight(Math.max(0, parseFloat(e.target.value) || 0))}
                        className="w-full h-10 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-sm font-mono-tech font-bold text-[var(--to-text)] focus:outline-none focus:border-[var(--to-accent-text)]"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">
                          Distance (km)
                        </label>
                        {distanceManuallyEdited && (
                          <button
                            type="button"
                            onClick={() => {
                              setDistanceManuallyEdited(false);
                              void fetchLiveDistance(source, destination);
                            }}
                            className="font-mono-tech text-[9.5px] uppercase text-[var(--to-cyan)] hover:underline cursor-pointer"
                          >
                            Auto
                          </button>
                        )}
                      </div>
                      <input
                        type="number"
                        min="1"
                        value={plannedDistance || ""}
                        placeholder="Auto"
                        onChange={(e) => {
                          setDistanceManuallyEdited(true);
                          setDistanceStatus("manual");
                          setDistanceLabel("Manual override");
                          setPlannedDistance(Math.max(0, parseFloat(e.target.value) || 0));
                        }}
                        className="w-full h-10 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-sm font-mono-tech font-bold text-[var(--to-text)] focus:outline-none focus:border-[var(--to-accent-text)]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">
                        ETA Estimate
                      </label>
                      <input
                        type="text"
                        value={eta}
                        onChange={(e) => setEta(e.target.value)}
                        placeholder="Auto"
                        className="w-full h-10 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-sm text-[var(--to-text)] focus:outline-none focus:border-[var(--to-accent-text)]"
                      />
                    </div>
                  </div>

                  {/* Auto-Distance Status Strip */}
                  {distanceStatus !== "idle" && (
                    <div
                      className={`px-3 py-2 rounded-[5px] border text-[11px] font-mono-tech flex items-center justify-between gap-2 ${
                        distanceStatus === "error"
                          ? "bg-[var(--to-amber-soft)] border-[var(--to-amber)]/35 text-[var(--to-amber)]"
                          : distanceStatus === "loading"
                          ? "bg-[var(--to-cyan-soft)] border-[var(--to-cyan)]/30 text-[var(--to-cyan)]"
                          : "bg-[var(--to-accent-soft)] border-[var(--to-accent-border)] text-[var(--to-accent-text)]"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0 truncate">
                        {distanceStatus === "loading" && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />}
                        {distanceStatus === "auto" && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                        <span className="truncate">{distanceLabel}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setDistanceManuallyEdited(false);
                          void fetchLiveDistance(source, destination);
                        }}
                        className="underline shrink-0 cursor-pointer"
                      >
                        Refresh
                      </button>
                    </div>
                  )}

                  {preferredRegion && (
                    <div className="p-3 rounded-[5px] bg-[var(--to-cyan-soft)] border border-[var(--to-cyan)]/30 text-xs text-[var(--to-cyan)] font-mono-tech">
                      Corridor region inferred: <strong>{preferredRegion}</strong> — vehicle ranking will favor matching regional assets.
                    </div>
                  )}

                  <div className="panel-elevated rounded-[6px] p-4 flex items-center justify-between">
                    <div>
                      <p className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">
                        Estimated Trip Revenue (Formula)
                      </p>
                      <p className="text-[11px] text-[var(--to-text-subtle)]">
                        ₹1.5/kg × {cargoWeight} kg + ₹12/km × {plannedDistance} km
                      </p>
                    </div>
                    <span className="font-display text-xl font-bold text-[var(--to-accent-text)] tabular-nums">
                      {formatINR(calculateTripEstimatedRevenue(cargoWeight, plannedDistance))}
                    </span>
                  </div>
                </div>
              )}

              {/* STEP 2: Smart Deterministic Vehicle Selection */}
              {step === 2 && (
                <div className="space-y-4">
                  {chosenVehicle && (
                    <CargoBayVisualizer
                      cargoWeight={cargoWeight}
                      maxCapacity={chosenVehicle.maxCapacity}
                      vehicleLabel={`${chosenVehicle.model} · ${chosenVehicle.registrationNumber}`}
                    />
                  )}

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--to-text)]">
                      <Sparkles className="h-4 w-4 text-[var(--to-accent-text)]" />
                      Deterministic Vehicle Recommendations
                    </div>
                    <span className="font-mono-tech text-[9.5px] text-[var(--to-text-muted)] uppercase">
                      Rule-ranked (not ML)
                    </span>
                  </div>

                  <div className="space-y-2">
                    {rankedVehicles.map((entry, idx) => {
                      const v = entry.vehicle;
                      const isPicked = vehicleId === v.id;
                      const isTopPick = idx === 0 && entry.eligible;

                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            if (entry.eligible) setVehicleId(v.id);
                          }}
                          disabled={!entry.eligible}
                          className={`w-full text-left p-3.5 rounded-[6px] border transition-all ${
                            isPicked
                              ? "bg-[var(--to-accent-soft)] border-[var(--to-accent-text)]"
                              : entry.eligible
                              ? "bg-[var(--to-surface-elevated)] border-[var(--to-border)] hover:border-[var(--to-border-strong)] cursor-pointer"
                              : "bg-[var(--to-bg-subtle)] border-[var(--to-border)] opacity-60 cursor-not-allowed"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono-tech text-xs font-bold text-[var(--to-text)]">
                                  {v.registrationNumber}
                                </span>
                                <span className="text-xs font-medium text-[var(--to-text-muted)]">
                                  {v.model} ({v.type})
                                </span>
                                {isTopPick && (
                                  <span className="font-mono-tech text-[9px] uppercase px-1.5 py-0.5 rounded-[3px] bg-[var(--to-accent-fill)] text-[var(--to-accent-ink)] font-bold">
                                    Recommended
                                  </span>
                                )}
                              </div>

                              {entry.eligible ? (
                                <p className="text-[11px] text-[var(--to-accent-text)] mt-1">
                                  {entry.reasonsRecommended.join(" · ")}
                                </p>
                              ) : (
                                <p className="text-[11px] text-[var(--to-red)] mt-1 font-mono-tech">
                                  Blocked: {entry.reasonsBlocked.join(" · ")}
                                </p>
                              )}
                            </div>

                            <div className="text-right shrink-0 font-mono-tech">
                              <div className="text-xs font-bold text-[var(--to-text)]">
                                {v.maxCapacity.toLocaleString("en-IN")} kg
                              </div>
                              <div className="text-[10px] text-[var(--to-text-muted)]">
                                {entry.eligible ? `${entry.utilizationPct}% load` : v.status}
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 3: Driver Selection with Explicit Eligibility Reasons */}
              {step === 3 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[var(--to-text)]">
                      Select Compliant Operator
                    </p>
                    {chosenVehicle && (
                      <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded-[3px] border border-[var(--to-border)] text-[var(--to-text-muted)]">
                        Requires: {requiresHmvLicense(chosenVehicle.type, chosenVehicle.maxCapacity) ? "HMV" : "LMV / HMV"}
                      </span>
                    )}
                  </div>

                  <div className="space-y-2">
                    {drivers.map((d) => {
                      const evalRes = evaluateDriver(d, chosenVehicle);
                      const isPicked = driverId === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          disabled={!evalRes.eligible}
                          onClick={() => setDriverId(d.id)}
                          className={`w-full text-left p-3.5 rounded-[6px] border transition-all ${
                            isPicked
                              ? "bg-[var(--to-accent-soft)] border-[var(--to-accent-text)]"
                              : evalRes.eligible
                              ? "bg-[var(--to-surface-elevated)] border-[var(--to-border)] hover:border-[var(--to-border-strong)] cursor-pointer"
                              : "bg-[var(--to-bg-subtle)] border-[var(--to-border)] opacity-60 cursor-not-allowed"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-[var(--to-text)]">{d.name}</span>
                                <span className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded-[3px] border border-[var(--to-border-strong)] text-[var(--to-text-muted)]">
                                  {d.licenseCategory}
                                </span>
                              </div>
                              {evalRes.eligible ? (
                                <p className="text-[11px] text-[var(--to-accent-text)] mt-1 font-mono-tech">
                                  Eligible · Exp {new Date(d.licenseExpiry).toLocaleDateString("en-IN")} · Score {d.tripCompletionRate}
                                </p>
                              ) : (
                                <p className="text-[11px] text-[var(--to-red)] mt-1 font-mono-tech">
                                  {evalRes.reasons.join(" · ")}
                                </p>
                              )}
                            </div>
                            <StatusBadge status={evalRes.eligible ? "Eligible" : "Blocked"} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 4: Review Validation Checklist & Dispatch */}
              {step === 4 && (
                <div className="space-y-4">
                  <div className="panel-elevated rounded-[6px] p-4 space-y-2">
                    <p className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">
                      Mission Summary
                    </p>
                    <div className="flex items-center gap-2 text-sm font-display font-bold text-[var(--to-text)]">
                      <span>{source || "—"}</span>
                      <ArrowRight className="h-4 w-4 text-[var(--to-cyan)]" />
                      <span>{destination || "—"}</span>
                    </div>
                    <p className="font-mono-tech text-xs text-[var(--to-text-muted)]">
                      Cargo: {cargoWeight.toLocaleString("en-IN")} kg · Distance: {plannedDistance} km · ETA: {eta}
                    </p>
                  </div>

                  {chosenVehicle && (
                    <CargoBayVisualizer
                      cargoWeight={cargoWeight}
                      maxCapacity={chosenVehicle.maxCapacity}
                      vehicleLabel={`${chosenVehicle.model} · ${chosenVehicle.registrationNumber}`}
                    />
                  )}

                  <div className="space-y-2">
                    <p className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[var(--to-text-muted)]">
                      Pre-Dispatch Validation Matrix
                    </p>
                    <div className="divide-y divide-[var(--to-border)] border border-[var(--to-border)] rounded-[6px] overflow-hidden">
                      {validationChecks.map((check) => (
                        <div
                          key={check.id}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-[var(--to-surface-elevated)]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {check.passed ? (
                              <CheckCircle2 className="h-4 w-4 text-[var(--to-accent-text)] shrink-0" />
                            ) : (
                              <XCircle className="h-4 w-4 text-[var(--to-red)] shrink-0" />
                            )}
                            <span className="text-xs font-medium text-[var(--to-text)] truncate">
                              {check.label}
                            </span>
                          </div>
                          <span className="font-mono-tech text-[10.5px] text-[var(--to-text-muted)] shrink-0">
                            {check.detail}
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className="text-[10.5px] text-[var(--to-text-subtle)]">
                      Backend server action re-runs all checks atomically inside a PostgreSQL transaction.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Navigation */}
            <div className="px-5 py-3.5 border-t border-[var(--to-border)] bg-[var(--to-surface-elevated)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {step > 1 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
                    className="h-9 px-3.5 rounded-[5px] border border-[var(--to-border-strong)] text-xs font-medium text-[var(--to-text)] hover:bg-[var(--to-surface-hover)] cursor-pointer"
                  >
                    Back
                  </button>
                )}
                <button
                  type="button"
                  disabled={isPending || !source.trim() || !destination.trim()}
                  onClick={() => handlePlannerSubmit(false)}
                  className="h-9 px-3.5 rounded-[5px] border border-[var(--to-border-strong)] text-xs font-medium text-[var(--to-text-muted)] hover:text-[var(--to-text)] cursor-pointer disabled:opacity-40"
                >
                  Save as Draft
                </button>
              </div>

              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
                  className="btn-lime h-9 px-4 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  Continue <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isPending || !canImmediateDispatch}
                  onClick={() => handlePlannerSubmit(true)}
                  className="btn-lime h-9 px-4 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  Confirm &amp; Dispatch
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ASSIGN & DISPATCH EXISTING DRAFT DRAWER */}
      {assigningTrip && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#080D11]/70 backdrop-blur-xs">
          <form
            onSubmit={handleAssignDraftSubmit}
            className="w-full max-w-lg bg-[var(--to-surface)] border-l border-[var(--to-border-strong)] h-full flex flex-col animate-drawer-in"
          >
            <div className="px-5 py-4 border-b border-[var(--to-border)] flex items-center justify-between bg-[var(--to-surface-elevated)]">
              <div>
                <p className="font-mono-tech text-[10px] uppercase text-[var(--to-accent-text)]">
                  Assign Draft TR{String(assigningTrip.id).padStart(3, "0")}
                </p>
                <h3 className="font-display text-sm font-bold text-[var(--to-text)]">
                  {assigningTrip.source} → {assigningTrip.destination}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAssigningTrip(null)}
                className="p-1 text-[var(--to-text-muted)] hover:text-[var(--to-text)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {assignError && (
                <div className="p-3 rounded-[5px] bg-[var(--to-red-soft)] border border-[var(--to-red)]/35 text-xs text-[var(--to-red)]">
                  {assignError}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">
                  Eligible Vehicle (Ranked for {assigningTrip.cargoWeight} kg)
                </label>
                <select
                  required
                  value={draftVehicleId ?? ""}
                  onChange={(e) => setDraftVehicleId(Number(e.target.value) || null)}
                  className="w-full h-10 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs font-medium text-[var(--to-text)]"
                >
                  <option value="">-- Select vehicle --</option>
                  {draftRankedVehicles.map((r, i) => (
                    <option key={r.vehicle.id} value={r.vehicle.id} disabled={!r.eligible}>
                      {i === 0 && r.eligible ? "★ " : ""}
                      {r.vehicle.registrationNumber} · {r.vehicle.model} ({r.vehicle.maxCapacity} kg){" "}
                      {r.eligible ? `— ${r.utilizationPct}% load` : `— [${r.reasonsBlocked[0]}]`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">
                  Eligible Driver
                </label>
                <select
                  required
                  value={draftDriverId ?? ""}
                  onChange={(e) => setDraftDriverId(Number(e.target.value) || null)}
                  className="w-full h-10 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs font-medium text-[var(--to-text)]"
                >
                  <option value="">-- Select driver --</option>
                  {drivers.map((d) => {
                    const targetV = vehicles.find((v) => v.id === draftVehicleId) || null;
                    const res = evaluateDriver(d, targetV);
                    return (
                      <option key={d.id} value={d.id} disabled={!res.eligible}>
                        {d.name} ({d.licenseCategory}){res.eligible ? "" : ` — [${res.reasons[0]}]`}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">
                  ETA Estimate
                </label>
                <input
                  type="text"
                  value={draftEta}
                  onChange={(e) => setDraftEta(e.target.value)}
                  className="w-full h-10 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs text-[var(--to-text)]"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[var(--to-border)] bg-[var(--to-surface-elevated)] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssigningTrip(null)}
                className="h-9 px-3.5 rounded-[5px] border border-[var(--to-border-strong)] text-xs font-medium text-[var(--to-text-muted)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="btn-lime h-9 px-4 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Dispatch Now
              </button>
            </div>
          </form>
        </div>
      )}

      {/* COMPLETE TRIP MODAL */}
      {completingTrip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#080D11]/70 backdrop-blur-xs">
          <form
            onSubmit={handleCompleteSubmit}
            className="w-full max-w-md bg-[var(--to-surface)] border border-[var(--to-border-strong)] rounded-[8px] shadow-2xl overflow-hidden animate-slide-in"
          >
            <div className="px-5 py-3.5 border-b border-[var(--to-border)] bg-[var(--to-surface-elevated)] flex items-center justify-between">
              <div>
                <p className="font-mono-tech text-[10px] uppercase text-[var(--to-accent-text)]">
                  Close Trip · TR{String(completingTrip.id).padStart(3, "0")}
                </p>
                <h3 className="font-display text-sm font-bold text-[var(--to-text)]">
                  {completingTrip.source} → {completingTrip.destination}
                </h3>
              </div>
              <button type="button" onClick={() => setCompletingTrip(null)} className="text-[var(--to-text-muted)] cursor-pointer">
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {completeError && (
                <div className="p-3 rounded-[5px] bg-[var(--to-red-soft)] border border-[var(--to-red)]/35 text-xs text-[var(--to-red)]">
                  {completeError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">
                    Final Odometer (km)
                  </label>
                  <input
                    type="number"
                    required
                    min={completingTrip.vehicle?.odometer || 0}
                    value={finalOdometer}
                    onChange={(e) => setFinalOdometer(parseFloat(e.target.value) || 0)}
                    className="w-full h-9.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs font-mono-tech font-bold text-[var(--to-text)]"
                  />
                  <span className="text-[10px] font-mono-tech text-[var(--to-text-subtle)]">
                    Prev: {completingTrip.vehicle?.odometer.toLocaleString("en-IN")} km
                  </span>
                </div>
                <div className="space-y-1">
                  <label className="font-mono-tech text-[10px] uppercase text-[var(--to-text-muted)]">
                    Fuel Consumed (L)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.1"
                    value={fuelConsumed}
                    onChange={(e) => setFuelConsumed(parseFloat(e.target.value) || 0)}
                    className="w-full h-9.5 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-3 text-xs font-mono-tech font-bold text-[var(--to-text)]"
                  />
                  <span className="text-[10px] font-mono-tech text-[var(--to-cyan)]">
                    {fuelConsumed > 0
                      ? `${(completingTrip.plannedDistance / fuelConsumed).toFixed(2)} km/L est.`
                      : "Enter litres"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-[var(--to-border)]">
                <div className="space-y-1">
                  <label className="font-mono-tech text-[9.5px] uppercase text-[var(--to-text-muted)]">Fuel Cost (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={fuelCost}
                    onChange={(e) => setFuelCost(parseFloat(e.target.value) || 0)}
                    className="w-full h-9 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-2.5 text-xs font-mono-tech text-[var(--to-text)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-mono-tech text-[9.5px] uppercase text-[var(--to-text-muted)]">Toll (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={tollCost}
                    onChange={(e) => setTollCost(parseFloat(e.target.value) || 0)}
                    className="w-full h-9 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-2.5 text-xs font-mono-tech text-[var(--to-text)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-mono-tech text-[9.5px] uppercase text-[var(--to-text-muted)]">Other (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={otherCost}
                    onChange={(e) => setOtherCost(parseFloat(e.target.value) || 0)}
                    className="w-full h-9 bg-[var(--to-bg)] border border-[var(--to-border)] rounded-[5px] px-2.5 text-xs font-mono-tech text-[var(--to-text)]"
                  />
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[var(--to-border)] bg-[var(--to-surface-elevated)] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCompletingTrip(null)}
                className="h-9 px-3.5 rounded-[5px] border border-[var(--to-border-strong)] text-xs font-medium text-[var(--to-text-muted)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="btn-lime h-9 px-4 rounded-[5px] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                Complete &amp; Release
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CANCEL CONFIRM MODAL */}
      {cancelTripTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#080D11]/70 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-[var(--to-surface)] border border-[var(--to-border-strong)] rounded-[8px] p-5 space-y-4 shadow-2xl animate-slide-in">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-[var(--to-red)] shrink-0 mt-0.5" />
              <div>
                <h4 className="font-display text-sm font-bold text-[var(--to-text)]">
                  Cancel TR{String(cancelTripTarget.id).padStart(3, "0")}?
                </h4>
                <p className="text-xs text-[var(--to-text-muted)] mt-1 leading-relaxed">
                  Marks the route as Cancelled and releases its vehicle &amp; driver only if they have no other active trips or workshop holds.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTripTarget(null)}
                className="h-8.5 px-3 rounded-[5px] border border-[var(--to-border-strong)] text-xs text-[var(--to-text-muted)] cursor-pointer"
              >
                Keep Trip
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmCancel}
                className="h-8.5 px-3.5 rounded-[5px] bg-[var(--to-red)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {isPending ? "Cancelling…" : "Confirm Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
