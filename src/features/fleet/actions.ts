"use server";

import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { ACTIVE_TRIP_DB_STATUSES } from "@/lib/domain";
import {
  isValidRegion,
  isValidVehicleStatus,
  isValidVehicleType,
  parseNonEmptyString,
  parseNonNegativeNumber,
  parsePositiveNumber,
} from "@/lib/validation";

export interface FleetActionState {
  success: boolean;
  error?: string;
}

const FLEET_WRITE_ROLES = ["Fleet Manager", "Dispatcher", "Safety Officer"] as const;

export async function createVehicle(
  prevState: FleetActionState | null,
  formData: FormData
): Promise<FleetActionState> {
  void prevState;
  const auth = await requireRole([...FLEET_WRITE_ROLES]);
  if (!auth.ok) return { success: false, error: auth.error };

  const registrationNumber = parseNonEmptyString(formData.get("registrationNumber"), 24)?.toUpperCase();
  const model = parseNonEmptyString(formData.get("model"), 80);
  const type = parseNonEmptyString(formData.get("type"), 32);
  const maxCapacity = parsePositiveNumber(formData.get("maxCapacity"));
  const odometer = parseNonNegativeNumber(formData.get("odometer"));
  const acquisitionCost = parsePositiveNumber(formData.get("acquisitionCost"));
  const status = parseNonEmptyString(formData.get("status"), 24) || "Available";
  const region = parseNonEmptyString(formData.get("region"), 24) || "West";

  if (!registrationNumber || !model || !type || maxCapacity === null || odometer === null || acquisitionCost === null) {
    return { success: false, error: "Please complete all fields with valid positive values." };
  }
  if (!isValidVehicleType(type)) {
    return { success: false, error: "Vehicle type must be Van, Truck, or Mini." };
  }
  if (!isValidVehicleStatus(status) || status === "On Trip") {
    return { success: false, error: "New vehicles cannot be manually created as 'On Trip'." };
  }
  if (!isValidRegion(region)) {
    return { success: false, error: "Region must be North, South, East, or West." };
  }

  try {
    const existing = await prisma.vehicle.findUnique({ where: { registrationNumber } });
    if (existing) {
      return { success: false, error: `Vehicle ${registrationNumber} is already registered.` };
    }

    await prisma.vehicle.create({
      data: {
        registrationNumber,
        model,
        type,
        maxCapacity,
        odometer,
        acquisitionCost,
        status,
        region,
      },
    });

    revalidatePath("/fleet");
    revalidatePath("/dashboard");
    revalidatePath("/trips");
    return { success: true };
  } catch (error) {
    console.error("Failed to create vehicle:", error);
    return { success: false, error: "Database error occurred while registering vehicle." };
  }
}

export async function updateVehicle(id: number, formData: FormData): Promise<FleetActionState> {
  const auth = await requireRole([...FLEET_WRITE_ROLES]);
  if (!auth.ok) return { success: false, error: auth.error };

  const registrationNumber = parseNonEmptyString(formData.get("registrationNumber"), 24)?.toUpperCase();
  const model = parseNonEmptyString(formData.get("model"), 80);
  const type = parseNonEmptyString(formData.get("type"), 32);
  const maxCapacity = parsePositiveNumber(formData.get("maxCapacity"));
  const odometer = parseNonNegativeNumber(formData.get("odometer"));
  const acquisitionCost = parsePositiveNumber(formData.get("acquisitionCost"));
  const status = parseNonEmptyString(formData.get("status"), 24) || "Available";
  const region = parseNonEmptyString(formData.get("region"), 24) || "West";

  if (!registrationNumber || !model || !type || maxCapacity === null || odometer === null || acquisitionCost === null) {
    return { success: false, error: "Please complete all fields with valid positive values." };
  }
  if (!isValidVehicleType(type) || !isValidVehicleStatus(status) || !isValidRegion(region)) {
    return { success: false, error: "Invalid vehicle type, status, or region." };
  }

  try {
    const current = await prisma.vehicle.findUnique({ where: { id } });
    if (!current) return { success: false, error: "Vehicle not found." };

    const duplicate = await prisma.vehicle.findFirst({
      where: { registrationNumber, id: { not: id } },
    });
    if (duplicate) {
      return { success: false, error: `Registration ${registrationNumber} is already in use.` };
    }

    // Prevent manual status overrides that conflict with live trip or maintenance records
    if (status !== current.status) {
      const activeTrip = await prisma.trip.findFirst({
        where: { vehicleId: id, status: { in: [...ACTIVE_TRIP_DB_STATUSES] } },
      });
      if (activeTrip && (status === "Available" || status === "In Shop" || status === "Retired")) {
        return {
          success: false,
          error: `Cannot mark vehicle as ${status} while assigned to active trip TR${String(activeTrip.id).padStart(3, "0")}.`,
        };
      }
      const activeMaint = await prisma.maintenanceLog.findFirst({
        where: { vehicleId: id, status: "Active" },
      });
      if (activeMaint && status === "Available") {
        return {
          success: false,
          error: "Cannot mark vehicle Available while an active maintenance ticket is open.",
        };
      }
      if (status === "On Trip" && !activeTrip) {
        return {
          success: false,
          error: "Vehicle status 'On Trip' is managed automatically by Trip Dispatch.",
        };
      }
    }

    await prisma.vehicle.update({
      where: { id },
      data: {
        registrationNumber,
        model,
        type,
        maxCapacity,
        odometer,
        acquisitionCost,
        status,
        region,
      },
    });

    revalidatePath("/fleet");
    revalidatePath("/dashboard");
    revalidatePath("/trips");
    return { success: true };
  } catch (error) {
    console.error("Failed to update vehicle:", error);
    return { success: false, error: "Database error occurred while updating vehicle." };
  }
}

export async function retireVehicle(id: number): Promise<FleetActionState> {
  const auth = await requireRole([...FLEET_WRITE_ROLES]);
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    const activeTrip = await prisma.trip.findFirst({
      where: { vehicleId: id, status: { in: [...ACTIVE_TRIP_DB_STATUSES] } },
    });
    if (activeTrip) {
      return {
        success: false,
        error: `Cannot retire vehicle while assigned to active trip TR${String(activeTrip.id).padStart(3, "0")}.`,
      };
    }

    await prisma.vehicle.update({
      where: { id },
      data: { status: "Retired" },
    });

    revalidatePath("/fleet");
    revalidatePath("/dashboard");
    revalidatePath("/trips");
    return { success: true };
  } catch (error) {
    console.error("Failed to retire vehicle:", error);
    return { success: false, error: "Database error occurred while retiring vehicle." };
  }
}

export async function deleteVehicle(id: number): Promise<FleetActionState> {
  const auth = await requireRole(["Fleet Manager"]);
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    const [tripCount, maintCount, fuelCount] = await Promise.all([
      prisma.trip.count({ where: { vehicleId: id } }),
      prisma.maintenanceLog.count({ where: { vehicleId: id } }),
      prisma.fuelLog.count({ where: { vehicleId: id } }),
    ]);

    if (tripCount > 0 || maintCount > 0 || fuelCount > 0) {
      return {
        success: false,
        error: `Historical records exist (${tripCount} trips, ${maintCount} service logs, ${fuelCount} fuel logs). Use 'Retire Vehicle' instead to preserve audit history.`,
      };
    }

    await prisma.vehicle.delete({ where: { id } });

    revalidatePath("/fleet");
    revalidatePath("/dashboard");
    revalidatePath("/trips");
    return { success: true };
  } catch (error) {
    console.error("Failed to delete vehicle:", error);
    return { success: false, error: "Database error occurred while deleting vehicle." };
  }
}
