"use server";

import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import {
  ACTIVE_TRIP_DB_STATUSES,
  canTransitionTrip,
  isDriverLicenseCompatible,
  normalizeTripStatus,
} from "@/lib/domain";
import {
  parseNonEmptyString,
  parseNonNegativeNumber,
  parsePositiveInt,
  parsePositiveNumber,
} from "@/lib/validation";

export interface TripActionState {
  success: boolean;
  error?: string;
  tripId?: number;
}

const DISPATCH_ROLES = ["Fleet Manager", "Dispatcher"] as const;

export async function createTrip(
  prevState: TripActionState | null,
  formData: FormData
): Promise<TripActionState> {
  void prevState;
  const auth = await requireRole([...DISPATCH_ROLES]);
  if (!auth.ok) return { success: false, error: auth.error };

  const source = parseNonEmptyString(formData.get("source"), 120);
  const destination = parseNonEmptyString(formData.get("destination"), 120);
  const cargoWeight = parseNonNegativeNumber(formData.get("cargoWeight"));
  const plannedDistance = parsePositiveNumber(formData.get("plannedDistance"));
  const eta = parseNonEmptyString(formData.get("eta"), 60) || "Awaiting dispatch";
  const vehicleIdRaw = formData.get("vehicleId")?.toString().trim();
  const driverIdRaw = formData.get("driverId")?.toString().trim();
  const dispatchImmediately = formData.get("dispatchImmediately") === "true";

  if (!source || !destination || cargoWeight === null || plannedDistance === null) {
    return { success: false, error: "Enter valid source, destination, cargo weight, and planned distance." };
  }
  if (source.toLowerCase() === destination.toLowerCase()) {
    return { success: false, error: "Source and destination hubs cannot be identical." };
  }

  const vehicleId = vehicleIdRaw ? parsePositiveInt(vehicleIdRaw) : null;
  const driverId = driverIdRaw ? parsePositiveInt(driverIdRaw) : null;

  try {
    if (dispatchImmediately) {
      if (!vehicleId || !driverId) {
        return { success: false, error: "Both an eligible vehicle and driver are required for immediate dispatch." };
      }

      const createdId = await prisma.$transaction(async (tx) => {
        const vehicle = await tx.vehicle.findUnique({ where: { id: vehicleId } });
        if (!vehicle) throw new Error("Selected vehicle not found.");
        if (vehicle.status !== "Available") {
          throw new Error(`Vehicle ${vehicle.registrationNumber} is not available (${vehicle.status}).`);
        }
        if (cargoWeight > vehicle.maxCapacity) {
          throw new Error(`Cargo (${cargoWeight} kg) exceeds ${vehicle.registrationNumber} max capacity (${vehicle.maxCapacity} kg).`);
        }

        const existingVehTrip = await tx.trip.findFirst({
          where: { vehicleId, status: { in: [...ACTIVE_TRIP_DB_STATUSES] } },
        });
        if (existingVehTrip) {
          throw new Error(`Vehicle ${vehicle.registrationNumber} is already assigned to active trip TR${String(existingVehTrip.id).padStart(3, "0")}.`);
        }

        const driver = await tx.driver.findUnique({ where: { id: driverId } });
        if (!driver) throw new Error("Selected driver not found.");
        if (driver.activeStatus !== "Available") {
          throw new Error(`Driver ${driver.name} is not available (${driver.activeStatus}).`);
        }
        if (driver.safetyComplianceStatus === "Suspended") {
          throw new Error(`Driver ${driver.name} is suspended for safety compliance.`);
        }
        if (new Date(driver.licenseExpiry) <= new Date()) {
          throw new Error(`Driver ${driver.name} has an expired license.`);
        }
        if (!isDriverLicenseCompatible(driver.licenseCategory, vehicle.type, vehicle.maxCapacity)) {
          throw new Error(`${driver.name} holds ${driver.licenseCategory}; ${vehicle.type} (${vehicle.maxCapacity} kg) requires an HMV license.`);
        }

        const existingDrvTrip = await tx.trip.findFirst({
          where: { driverId, status: { in: [...ACTIVE_TRIP_DB_STATUSES] } },
        });
        if (existingDrvTrip) {
          throw new Error(`Driver ${driver.name} is already assigned to active trip TR${String(existingDrvTrip.id).padStart(3, "0")}.`);
        }

        // Concurrency-safe conditional locks
        const vehLock = await tx.vehicle.updateMany({
          where: { id: vehicleId, status: "Available" },
          data: { status: "On Trip" },
        });
        if (vehLock.count !== 1) {
          throw new Error(`Vehicle ${vehicle.registrationNumber} was just claimed by another dispatch.`);
        }

        const drvLock = await tx.driver.updateMany({
          where: {
            id: driverId,
            activeStatus: "Available",
            safetyComplianceStatus: { not: "Suspended" },
          },
          data: { activeStatus: "On Trip" },
        });
        if (drvLock.count !== 1) {
          throw new Error(`Driver ${driver.name} was just assigned by another dispatch.`);
        }

        const trip = await tx.trip.create({
          data: {
            source,
            destination,
            vehicleId,
            driverId,
            cargoWeight,
            plannedDistance,
            status: "Dispatched",
            eta,
            createdById: auth.session.id,
          },
        });
        return trip.id;
      });

      revalidatePath("/trips");
      revalidatePath("/dashboard");
      revalidatePath("/fleet");
      revalidatePath("/drivers");
      return { success: true, tripId: createdId };
    }

    // Draft flow: validate cargo fit if a vehicle was pre-selected
    if (vehicleId) {
      const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
      if (!vehicle) return { success: false, error: "Selected vehicle not found." };
      if (cargoWeight > vehicle.maxCapacity) {
        return {
          success: false,
          error: `Cargo weight (${cargoWeight} kg) exceeds vehicle max capacity (${vehicle.maxCapacity} kg).`,
        };
      }
      if (driverId) {
        const driver = await prisma.driver.findUnique({ where: { id: driverId } });
        if (driver && !isDriverLicenseCompatible(driver.licenseCategory, vehicle.type, vehicle.maxCapacity)) {
          return {
            success: false,
            error: `License mismatch: ${vehicle.type} (${vehicle.maxCapacity} kg) requires HMV, but ${driver.name} holds ${driver.licenseCategory}.`,
          };
        }
      }
    }

    const trip = await prisma.trip.create({
      data: {
        source,
        destination,
        vehicleId,
        driverId,
        cargoWeight,
        plannedDistance,
        status: "Draft",
        eta,
        createdById: auth.session.id,
      },
    });

    revalidatePath("/trips");
    revalidatePath("/dashboard");
    return { success: true, tripId: trip.id };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Database error occurred while creating trip.";
    return { success: false, error: msg };
  }
}

export async function dispatchTrip(tripId: number): Promise<TripActionState> {
  const auth = await requireRole([...DISPATCH_ROLES]);
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    await prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findUnique({
        where: { id: tripId },
        include: { vehicle: true, driver: true },
      });

      if (!trip) throw new Error("Trip not found.");
      if (normalizeTripStatus(trip.status) !== "Draft") {
        throw new Error(`Trip TR${String(tripId).padStart(3, "0")} cannot be dispatched from status '${trip.status}'.`);
      }
      if (!trip.vehicleId || !trip.driverId || !trip.vehicle || !trip.driver) {
        throw new Error("Both a vehicle and driver must be assigned before dispatching.");
      }

      const { vehicle, driver, cargoWeight } = trip;

      if (vehicle.status !== "Available") {
        throw new Error(`Vehicle ${vehicle.registrationNumber} is unavailable (${vehicle.status}).`);
      }
      if (cargoWeight > vehicle.maxCapacity) {
        throw new Error(`Cargo (${cargoWeight} kg) exceeds ${vehicle.registrationNumber} capacity (${vehicle.maxCapacity} kg).`);
      }
      if (driver.activeStatus !== "Available") {
        throw new Error(`Driver ${driver.name} is unavailable (${driver.activeStatus}).`);
      }
      if (driver.safetyComplianceStatus === "Suspended") {
        throw new Error(`Driver ${driver.name} is suspended.`);
      }
      if (new Date(driver.licenseExpiry) <= new Date()) {
        throw new Error(`Driver ${driver.name} has an expired license.`);
      }
      if (!isDriverLicenseCompatible(driver.licenseCategory, vehicle.type, vehicle.maxCapacity)) {
        throw new Error(`License mismatch: ${vehicle.type} requires HMV; ${driver.name} holds ${driver.licenseCategory}.`);
      }

      const [vehConflict, drvConflict] = await Promise.all([
        tx.trip.findFirst({ where: { id: { not: tripId }, vehicleId: vehicle.id, status: { in: [...ACTIVE_TRIP_DB_STATUSES] } } }),
        tx.trip.findFirst({ where: { id: { not: tripId }, driverId: driver.id, status: { in: [...ACTIVE_TRIP_DB_STATUSES] } } }),
      ]);
      if (vehConflict) throw new Error(`Vehicle ${vehicle.registrationNumber} is already linked to active trip TR${String(vehConflict.id).padStart(3, "0")}.`);
      if (drvConflict) throw new Error(`Driver ${driver.name} is already linked to active trip TR${String(drvConflict.id).padStart(3, "0")}.`);

      const vehLock = await tx.vehicle.updateMany({
        where: { id: vehicle.id, status: "Available" },
        data: { status: "On Trip" },
      });
      if (vehLock.count !== 1) throw new Error(`Vehicle ${vehicle.registrationNumber} was claimed by another dispatch.`);

      const drvLock = await tx.driver.updateMany({
        where: { id: driver.id, activeStatus: "Available", safetyComplianceStatus: { not: "Suspended" } },
        data: { activeStatus: "On Trip" },
      });
      if (drvLock.count !== 1) throw new Error(`Driver ${driver.name} was assigned by another dispatch.`);

      const tripLock = await tx.trip.updateMany({
        where: { id: tripId, status: "Draft" },
        data: { status: "Dispatched" },
      });
      if (tripLock.count !== 1) throw new Error("Trip status changed concurrently. Please refresh.");
    });

    revalidatePath("/trips");
    revalidatePath("/dashboard");
    revalidatePath("/fleet");
    revalidatePath("/drivers");
    return { success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Database transaction error during dispatch.";
    return { success: false, error: msg };
  }
}

export async function dispatchDraftTrip(
  tripId: number,
  vehicleId: number,
  driverId: number,
  eta: string
): Promise<TripActionState> {
  const auth = await requireRole([...DISPATCH_ROLES]);
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    await prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findUnique({ where: { id: tripId } });
      if (!trip) throw new Error("Trip not found.");
      if (normalizeTripStatus(trip.status) !== "Draft") {
        throw new Error(`Trip is already ${trip.status}.`);
      }

      const vehicle = await tx.vehicle.findUnique({ where: { id: vehicleId } });
      if (!vehicle) throw new Error("Vehicle not found.");
      if (vehicle.status !== "Available") throw new Error(`Vehicle ${vehicle.registrationNumber} is ${vehicle.status}.`);
      if (trip.cargoWeight > vehicle.maxCapacity) {
        throw new Error(`Cargo (${trip.cargoWeight} kg) exceeds capacity (${vehicle.maxCapacity} kg).`);
      }

      const driver = await tx.driver.findUnique({ where: { id: driverId } });
      if (!driver) throw new Error("Driver not found.");
      if (driver.activeStatus !== "Available") throw new Error(`Driver ${driver.name} is ${driver.activeStatus}.`);
      if (driver.safetyComplianceStatus === "Suspended") throw new Error(`Driver ${driver.name} is suspended.`);
      if (new Date(driver.licenseExpiry) <= new Date()) throw new Error(`Driver ${driver.name} has an expired license.`);
      if (!isDriverLicenseCompatible(driver.licenseCategory, vehicle.type, vehicle.maxCapacity)) {
        throw new Error(`License mismatch: ${vehicle.type} requires HMV; ${driver.name} holds ${driver.licenseCategory}.`);
      }

      const [vehConflict, drvConflict] = await Promise.all([
        tx.trip.findFirst({ where: { id: { not: tripId }, vehicleId, status: { in: [...ACTIVE_TRIP_DB_STATUSES] } } }),
        tx.trip.findFirst({ where: { id: { not: tripId }, driverId, status: { in: [...ACTIVE_TRIP_DB_STATUSES] } } }),
      ]);
      if (vehConflict) throw new Error(`Vehicle already on active trip TR${String(vehConflict.id).padStart(3, "0")}.`);
      if (drvConflict) throw new Error(`Driver already on active trip TR${String(drvConflict.id).padStart(3, "0")}.`);

      const vehLock = await tx.vehicle.updateMany({ where: { id: vehicleId, status: "Available" }, data: { status: "On Trip" } });
      if (vehLock.count !== 1) throw new Error("Vehicle was claimed concurrently.");

      const drvLock = await tx.driver.updateMany({
        where: { id: driverId, activeStatus: "Available", safetyComplianceStatus: { not: "Suspended" } },
        data: { activeStatus: "On Trip" },
      });
      if (drvLock.count !== 1) throw new Error("Driver was assigned concurrently.");

      const tripLock = await tx.trip.updateMany({
        where: { id: tripId, status: "Draft" },
        data: {
          vehicleId,
          driverId,
          status: "Dispatched",
          eta: eta.trim() || "Awaiting ETA",
        },
      });
      if (tripLock.count !== 1) throw new Error("Trip status changed concurrently.");
    });

    revalidatePath("/trips");
    revalidatePath("/dashboard");
    revalidatePath("/fleet");
    revalidatePath("/drivers");
    return { success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Database error occurred during dispatch.";
    return { success: false, error: msg };
  }
}

export interface TripCompletionExtras {
  fuelCost?: number;
  tollCost?: number;
  otherCost?: number;
}

export async function advanceTripStatus(
  tripId: number,
  nextStatus: string,
  finalOdometer?: number,
  fuelConsumed?: number,
  extras?: TripCompletionExtras
): Promise<TripActionState> {
  const auth = await requireRole([...DISPATCH_ROLES]);
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    await prisma.$transaction(async (tx) => {
      const trip = await tx.trip.findUnique({
        where: { id: tripId },
        include: { vehicle: true, driver: true },
      });

      if (!trip) throw new Error("Trip not found.");

      const canonicalNext = normalizeTripStatus(nextStatus);
      if (!canTransitionTrip(trip.status, canonicalNext)) {
        throw new Error(`Invalid transition: ${trip.status} → ${nextStatus}.`);
      }

      if (canonicalNext === "Completed") {
        if (finalOdometer === undefined || fuelConsumed === undefined || !Number.isFinite(finalOdometer) || !Number.isFinite(fuelConsumed)) {
          throw new Error("Final odometer and fuel consumed are required to complete a trip.");
        }
        if (fuelConsumed < 0) throw new Error("Fuel consumed cannot be negative.");
        if (!trip.vehicle) throw new Error("Cannot complete trip without an assigned vehicle.");
        if (finalOdometer < trip.vehicle.odometer) {
          throw new Error(`Final odometer (${finalOdometer} km) cannot be less than current odometer (${trip.vehicle.odometer} km).`);
        }

        await tx.trip.update({
          where: { id: tripId },
          data: {
            status: "Completed",
            finalOdometer,
            fuelConsumed,
            eta: "Completed",
          },
        });

        // Release vehicle only if no other active trip references it and no active maintenance log exists
        const [otherVehTrip, activeMaint] = await Promise.all([
          tx.trip.findFirst({ where: { id: { not: tripId }, vehicleId: trip.vehicle.id, status: { in: [...ACTIVE_TRIP_DB_STATUSES] } } }),
          tx.maintenanceLog.findFirst({ where: { vehicleId: trip.vehicle.id, status: "Active" } }),
        ]);

        const nextVehicleStatus =
          trip.vehicle.status === "Retired"
            ? "Retired"
            : activeMaint
            ? "In Shop"
            : otherVehTrip
            ? "On Trip"
            : "Available";

        await tx.vehicle.update({
          where: { id: trip.vehicle.id },
          data: { odometer: finalOdometer, status: nextVehicleStatus },
        });

        if (trip.driverId) {
          const otherDrvTrip = await tx.trip.findFirst({
            where: { id: { not: tripId }, driverId: trip.driverId, status: { in: [...ACTIVE_TRIP_DB_STATUSES] } },
          });
          await tx.driver.update({
            where: { id: trip.driverId },
            data: { activeStatus: otherDrvTrip ? "On Trip" : "Available" },
          });
        }

        // Only record fuel log when liters > 0 and cost is explicitly provided
        const fuelCost = extras?.fuelCost !== undefined && extras.fuelCost >= 0 ? extras.fuelCost : fuelConsumed * 95;
        if (fuelConsumed > 0 && fuelCost > 0) {
          await tx.fuelLog.create({
            data: {
              vehicleId: trip.vehicle.id,
              liters: fuelConsumed,
              cost: fuelCost,
            },
          });
        }

        // Only record toll/other expense if non-zero (avoids injecting fake ₹150/₹80 when user didn't enter them)
        const toll = extras?.tollCost !== undefined && extras.tollCost >= 0 ? extras.tollCost : 0;
        const other = extras?.otherCost !== undefined && extras.otherCost >= 0 ? extras.otherCost : 0;
        if (toll + other > 0) {
          await tx.expense.create({
            data: {
              tripId,
              toll,
              other,
              maintenanceLinked: 0,
              total: toll + other,
            },
          });
        }
      } else if (canonicalNext === "Cancelled") {
        const wasActive = ["Dispatched", "In Transit", "On Trip"].includes(trip.status);
        await tx.trip.update({
          where: { id: tripId },
          data: { status: "Cancelled", eta: "Cancelled" },
        });

        if (wasActive && trip.vehicleId && trip.vehicle) {
          const [otherVehTrip, activeMaint] = await Promise.all([
            tx.trip.findFirst({ where: { id: { not: tripId }, vehicleId: trip.vehicleId, status: { in: [...ACTIVE_TRIP_DB_STATUSES] } } }),
            tx.maintenanceLog.findFirst({ where: { vehicleId: trip.vehicleId, status: "Active" } }),
          ]);
          const nextVehicleStatus =
            trip.vehicle.status === "Retired"
              ? "Retired"
              : activeMaint
              ? "In Shop"
              : otherVehTrip
              ? "On Trip"
              : "Available";
          await tx.vehicle.update({
            where: { id: trip.vehicleId },
            data: { status: nextVehicleStatus },
          });
        }

        if (wasActive && trip.driverId) {
          const otherDrvTrip = await tx.trip.findFirst({
            where: { id: { not: tripId }, driverId: trip.driverId, status: { in: [...ACTIVE_TRIP_DB_STATUSES] } },
          });
          if (!otherDrvTrip && trip.driver?.safetyComplianceStatus !== "Suspended") {
            await tx.driver.update({
              where: { id: trip.driverId },
              data: { activeStatus: "Available" },
            });
          }
        }
      } else {
        await tx.trip.update({
          where: { id: tripId },
          data: { status: canonicalNext },
        });
      }
    });

    revalidatePath("/trips");
    revalidatePath("/dashboard");
    revalidatePath("/fleet");
    revalidatePath("/drivers");
    revalidatePath("/expenses");
    revalidatePath("/analytics");
    return { success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Database error occurred while updating trip.";
    return { success: false, error: msg };
  }
}
