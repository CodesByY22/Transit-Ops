"use server";

import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { ACTIVE_TRIP_DB_STATUSES } from "@/lib/domain";
import {
  isValidDriverStatus,
  isValidLicenseCategory,
  parseNonEmptyString,
  parseValidDate,
} from "@/lib/validation";

export interface DriverActionState {
  success: boolean;
  error?: string;
}

const DRIVER_WRITE_ROLES = ["Fleet Manager", "Dispatcher", "Safety Officer"] as const;

export async function createDriver(
  prevState: DriverActionState | null,
  formData: FormData
): Promise<DriverActionState> {
  void prevState;
  const auth = await requireRole([...DRIVER_WRITE_ROLES]);
  if (!auth.ok) return { success: false, error: auth.error };

  const name = parseNonEmptyString(formData.get("name"), 100);
  const licenseNumber = parseNonEmptyString(formData.get("licenseNumber"), 40)?.toUpperCase();
  const licenseCategory = parseNonEmptyString(formData.get("licenseCategory"), 10)?.toUpperCase();
  const licenseExpiry = parseValidDate(formData.get("licenseExpiry"));
  const contactNumber = parseNonEmptyString(formData.get("contactNumber"), 24);
  const safetyScoreRaw = Number(formData.get("safetyScore") ?? "100");
  const activeStatus = parseNonEmptyString(formData.get("activeStatus"), 24) || "Available";
  const safetyComplianceStatus =
    activeStatus === "Suspended"
      ? "Suspended"
      : parseNonEmptyString(formData.get("safetyComplianceStatus"), 24) || "Available";

  if (!name || !licenseNumber || !licenseCategory || !licenseExpiry || !contactNumber) {
    return { success: false, error: "Please complete all required driver fields." };
  }
  if (!isValidLicenseCategory(licenseCategory)) {
    return { success: false, error: "License category must be LMV or HMV." };
  }
  if (!Number.isFinite(safetyScoreRaw) || safetyScoreRaw < 0 || safetyScoreRaw > 100) {
    return { success: false, error: "Safety/completion score must be between 0 and 100." };
  }
  if (!isValidDriverStatus(activeStatus) || activeStatus === "On Trip") {
    return { success: false, error: "New drivers cannot be manually created with status 'On Trip'." };
  }

  try {
    const existing = await prisma.driver.findUnique({ where: { licenseNumber } });
    if (existing) {
      return { success: false, error: `License number ${licenseNumber} is already registered.` };
    }

    await prisma.driver.create({
      data: {
        name,
        licenseNumber,
        licenseCategory,
        licenseExpiry,
        contactNumber,
        tripCompletionRate: safetyScoreRaw,
        safetyComplianceStatus,
        activeStatus,
      },
    });

    revalidatePath("/drivers");
    revalidatePath("/dashboard");
    revalidatePath("/trips");
    return { success: true };
  } catch (error) {
    console.error("Failed to create driver:", error);
    return { success: false, error: "Database error occurred while registering driver." };
  }
}

export async function updateDriver(id: number, formData: FormData): Promise<DriverActionState> {
  const auth = await requireRole([...DRIVER_WRITE_ROLES]);
  if (!auth.ok) return { success: false, error: auth.error };

  const name = parseNonEmptyString(formData.get("name"), 100);
  const licenseNumber = parseNonEmptyString(formData.get("licenseNumber"), 40)?.toUpperCase();
  const licenseCategory = parseNonEmptyString(formData.get("licenseCategory"), 10)?.toUpperCase();
  const licenseExpiry = parseValidDate(formData.get("licenseExpiry"));
  const contactNumber = parseNonEmptyString(formData.get("contactNumber"), 24);
  const safetyScoreRaw = Number(formData.get("safetyScore") ?? "100");
  const activeStatus = parseNonEmptyString(formData.get("activeStatus"), 24) || "Available";
  const safetyComplianceStatus =
    activeStatus === "Suspended"
      ? "Suspended"
      : parseNonEmptyString(formData.get("safetyComplianceStatus"), 24) || "Available";

  if (!name || !licenseNumber || !licenseCategory || !licenseExpiry || !contactNumber) {
    return { success: false, error: "Please complete all required driver fields." };
  }
  if (!isValidLicenseCategory(licenseCategory) || !isValidDriverStatus(activeStatus)) {
    return { success: false, error: "Invalid license category or duty status." };
  }
  if (!Number.isFinite(safetyScoreRaw) || safetyScoreRaw < 0 || safetyScoreRaw > 100) {
    return { success: false, error: "Safety/completion score must be between 0 and 100." };
  }

  try {
    const existing = await prisma.driver.findFirst({
      where: { licenseNumber, id: { not: id } },
    });
    if (existing) {
      return { success: false, error: `License number ${licenseNumber} is already assigned to another driver.` };
    }

    const activeTrip = await prisma.trip.findFirst({
      where: { driverId: id, status: { in: [...ACTIVE_TRIP_DB_STATUSES] } },
    });
    if (activeTrip && (activeStatus === "Available" || activeStatus === "Off Duty" || activeStatus === "Suspended")) {
      return {
        success: false,
        error: `Cannot change duty status while driver is assigned to active trip TR${String(activeTrip.id).padStart(3, "0")}.`,
      };
    }

    await prisma.driver.update({
      where: { id },
      data: {
        name,
        licenseNumber,
        licenseCategory,
        licenseExpiry,
        contactNumber,
        tripCompletionRate: safetyScoreRaw,
        safetyComplianceStatus,
        activeStatus,
      },
    });

    revalidatePath("/drivers");
    revalidatePath("/dashboard");
    revalidatePath("/trips");
    return { success: true };
  } catch (error) {
    console.error("Failed to update driver:", error);
    return { success: false, error: "Database error occurred while updating driver." };
  }
}

export async function toggleDriverSuspension(id: number, suspend: boolean): Promise<DriverActionState> {
  const auth = await requireRole(["Fleet Manager", "Safety Officer"]);
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    if (suspend) {
      const activeTrip = await prisma.trip.findFirst({
        where: { driverId: id, status: { in: [...ACTIVE_TRIP_DB_STATUSES] } },
      });
      if (activeTrip) {
        return {
          success: false,
          error: `Cannot suspend driver assigned to active trip TR${String(activeTrip.id).padStart(3, "0")}.`,
        };
      }
    }

    await prisma.driver.update({
      where: { id },
      data: {
        safetyComplianceStatus: suspend ? "Suspended" : "Available",
        activeStatus: suspend ? "Suspended" : "Available",
      },
    });

    revalidatePath("/drivers");
    revalidatePath("/dashboard");
    revalidatePath("/trips");
    return { success: true };
  } catch (error) {
    console.error("Failed to update driver compliance status:", error);
    return { success: false, error: "Database error occurred." };
  }
}

export async function deleteDriver(id: number): Promise<DriverActionState> {
  const auth = await requireRole(["Fleet Manager"]);
  if (!auth.ok) return { success: false, error: auth.error };

  try {
    const tripCount = await prisma.trip.count({ where: { driverId: id } });
    if (tripCount > 0) {
      return {
        success: false,
        error: `Driver has ${tripCount} historical trip record${tripCount === 1 ? "" : "s"}. Suspend the driver instead to preserve audit history.`,
      };
    }

    await prisma.driver.delete({ where: { id } });

    revalidatePath("/drivers");
    revalidatePath("/dashboard");
    revalidatePath("/trips");
    return { success: true };
  } catch (error) {
    console.error("Failed to delete driver:", error);
    return { success: false, error: "Database error occurred while deleting driver." };
  }
}
