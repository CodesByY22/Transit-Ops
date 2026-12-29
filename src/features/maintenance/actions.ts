"use server";

import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { ACTIVE_TRIP_DB_STATUSES } from "@/lib/domain";
import {
  isFutureDate,
  parseNonEmptyString,
  parseNonNegativeNumber,
  parsePositiveInt,
  parseValidDate,
} from "@/lib/validation";

export interface MaintenanceActionState {
  success: boolean;
  error?: string;
}

const MAINT_ROLES = ["Fleet Manager", "Dispatcher", "Safety Officer"] as const;

export async function createMaintenanceLog(
  prevState: MaintenanceActionState | null,
  formData: FormData
): Promise<MaintenanceActionState> {
  void prevState;
  const auth = await requireRole([...MAINT_ROLES]);
  if (!auth.ok) return { success: false, error: auth.error };

  const vehicleId = parsePositiveInt(formData.get("vehicleId"));
  const description = parseNonEmptyString(formData.get("description"), 180);
  const cost = parseNonNegativeNumber(formData.get("cost"));
  const startDate = parseValidDate(formData.get("startDate")) || new Date();

  if (vehicleId === null || !description || cost === null) {
    return { success: false, error: "Please select a vehicle, enter a repair description, and a non-negative cost." };
  }
  if (isFutureDate(startDate)) {
    return { success: false, error: "Start date cannot be in the future." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const vehicle = await tx.vehicle.findUnique({ where: { id: vehicleId } });
      if (!vehicle) throw new Error("Vehicle not found.");
      if (vehicle.status === "Retired") {
        throw new Error("Retired vehicles cannot enter active maintenance.");
      }

      const activeTrip = await tx.trip.findFirst({
        where: { vehicleId, status: { in: [...ACTIVE_TRIP_DB_STATUSES] } },
      });
      if (activeTrip || vehicle.status === "On Trip") {
        throw new Error(
          `Cannot send ${vehicle.registrationNumber} to maintenance while on an active trip${activeTrip ? ` (TR${String(activeTrip.id).padStart(3, "0")})` : ""}.`
        );
      }

      await tx.maintenanceLog.create({
        data: {
          vehicleId,
          description,
          cost,
          startDate,
          status: "Active",
        },
      });

      await tx.vehicle.update({
        where: { id: vehicleId },
        data: { status: "In Shop" },
      });
    });

    revalidatePath("/maintenance");
    revalidatePath("/fleet");
    revalidatePath("/dashboard");
    revalidatePath("/expenses");
    revalidatePath("/analytics");
    return { success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Database error occurred.";
    return { success: false, error: msg };
  }
}

export async function completeMaintenanceLog(logId: number): Promise<MaintenanceActionState> {
  const auth = await requireRole([...MAINT_ROLES]);
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    await prisma.$transaction(async (tx) => {
      const log = await tx.maintenanceLog.findUnique({
        where: { id: logId },
        include: { vehicle: true },
      });
      if (!log) throw new Error("Maintenance ticket not found.");
      if (log.status === "Completed") throw new Error("Maintenance ticket is already completed.");

      await tx.maintenanceLog.update({
        where: { id: logId },
        data: {
          status: "Completed",
          endDate: new Date(),
        },
      });

      // Only release vehicle to Available when NO other active maintenance tickets remain
      const remainingActive = await tx.maintenanceLog.count({
        where: { vehicleId: log.vehicleId, status: "Active", id: { not: logId } },
      });

      const nextStatus =
        log.vehicle.status === "Retired"
          ? "Retired"
          : remainingActive > 0
          ? "In Shop"
          : "Available";

      await tx.vehicle.update({
        where: { id: log.vehicleId },
        data: { status: nextStatus },
      });

      // Note: Previously this inserted a duplicate Expense with hardcoded tripId: 1.
      // Maintenance totals are read directly from MaintenanceLog to prevent double-counting.
    });

    revalidatePath("/maintenance");
    revalidatePath("/fleet");
    revalidatePath("/dashboard");
    revalidatePath("/expenses");
    revalidatePath("/analytics");
    return { success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Database error occurred.";
    return { success: false, error: msg };
  }
}

export async function updateMaintenanceStatus(
  logId: number,
  nextStatus: string
): Promise<MaintenanceActionState> {
  const auth = await requireRole([...MAINT_ROLES]);
  if (!auth.ok) return { success: false, error: auth.error };

  if (nextStatus === "Completed") {
    return completeMaintenanceLog(logId);
  }

  try {
    const log = await prisma.maintenanceLog.findUnique({ where: { id: logId } });
    if (!log) return { success: false, error: "Maintenance ticket not found." };
    if (log.status === "Completed") {
      return { success: false, error: "Completed maintenance tickets cannot be reopened directly." };
    }

    // Move "Scheduled" -> "In Progress" inside the DB's Active state cleanly
    const normalizedDescription =
      nextStatus === "In Progress"
        ? log.description.replace(/scheduled/gi, "Active Repair").replace(/inspect/gi, "Service")
        : log.description;

    await prisma.maintenanceLog.update({
      where: { id: logId },
      data: {
        status: "Active",
        description: normalizedDescription,
      },
    });

    revalidatePath("/maintenance");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Failed to update maintenance status:", error);
    return { success: false, error: "Database error occurred." };
  }
}
