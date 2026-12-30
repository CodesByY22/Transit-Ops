import React from "react";
import { prisma } from "@/lib/db";
import { getVerifiedSession } from "@/lib/auth";
import SidebarLayout from "@/components/SidebarLayout";
import TripsClient from "./TripsClient";
import { isActiveTripStatus } from "@/lib/domain";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function TripsPage() {
  const [session, trips, vehicles, drivers] = await Promise.all([
    getVerifiedSession(),
    prisma.trip.findMany({
      include: { vehicle: true, driver: true },
      orderBy: { id: "desc" },
    }),
    prisma.vehicle.findMany({
      include: { maintenanceLogs: true, fuelLogs: true, trips: true },
      orderBy: { registrationNumber: "asc" },
    }),
    prisma.driver.findMany({
      orderBy: { name: "asc" },
    }),
  ]);

  // Compute real per-vehicle telemetry for deterministic recommendations
  const enrichedVehicles = vehicles.map((v) => {
    const activeTripCount = v.trips.filter((t) => isActiveTripStatus(t.status)).length;
    const totalMaintCost = v.maintenanceLogs.reduce((s, m) => s + m.cost, 0);
    const totalFuelCost = v.fuelLogs.reduce((s, f) => s + f.cost, 0);
    const completedTrips = v.trips.filter((t) => t.status === "Completed");
    const completedDistance = completedTrips.reduce((s, t) => s + t.plannedDistance, 0);
    const matchedLiters = completedTrips.reduce((s, t) => s + (t.fuelConsumed || 0), 0);

    return {
      id: v.id,
      registrationNumber: v.registrationNumber,
      model: v.model,
      type: v.type,
      maxCapacity: v.maxCapacity,
      odometer: v.odometer,
      status: v.status,
      region: v.region,
      activeTripCount,
      totalFuelCost,
      totalFuelLiters: matchedLiters,
      totalMaintCost,
      completedDistance,
    };
  });

  // Compute active trip counts per driver so conflicts are immediately visible
  const activeDriverCounts = new Map<number, number>();
  trips.forEach((t) => {
    if (t.driverId && isActiveTripStatus(t.status)) {
      activeDriverCounts.set(t.driverId, (activeDriverCounts.get(t.driverId) || 0) + 1);
    }
  });

  const enrichedDrivers = drivers.map((d) => ({
    ...d,
    licenseExpiry: d.licenseExpiry.toISOString(),
    activeTripCount: activeDriverCounts.get(d.id) || 0,
  }));

  const serializedTrips = trips.map((t) => ({
    id: t.id,
    source: t.source,
    destination: t.destination,
    vehicleId: t.vehicleId,
    driverId: t.driverId,
    cargoWeight: t.cargoWeight,
    plannedDistance: t.plannedDistance,
    finalOdometer: t.finalOdometer,
    fuelConsumed: t.fuelConsumed,
    status: t.status,
    eta: t.eta,
    vehicle: t.vehicle
      ? {
          id: t.vehicle.id,
          registrationNumber: t.vehicle.registrationNumber,
          model: t.vehicle.model,
          type: t.vehicle.type,
          maxCapacity: t.vehicle.maxCapacity,
          odometer: t.vehicle.odometer,
          status: t.vehicle.status,
        }
      : null,
    driver: t.driver
      ? {
          id: t.driver.id,
          name: t.driver.name,
          licenseNumber: t.driver.licenseNumber,
          licenseCategory: t.driver.licenseCategory,
          licenseExpiry: t.driver.licenseExpiry.toISOString(),
          activeStatus: t.driver.activeStatus,
          safetyComplianceStatus: t.driver.safetyComplianceStatus,
        }
      : null,
  }));

  const canDispatch = session ? ["Fleet Manager", "Dispatcher"].includes(session.role) : false;

  return (
    <SidebarLayout activeTab="trips">
      <TripsClient
        initialTrips={serializedTrips}
        vehicles={enrichedVehicles}
        drivers={enrichedDrivers}
        canDispatch={canDispatch}
      />
    </SidebarLayout>
  );
}
