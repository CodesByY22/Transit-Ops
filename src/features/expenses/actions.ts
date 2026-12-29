"use server";

import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import {
  isFutureDate,
  parseNonNegativeNumber,
  parsePositiveInt,
  parsePositiveNumber,
  parseValidDate,
} from "@/lib/validation";

export interface ExpenseActionState {
  success: boolean;
  error?: string;
}

const FINANCE_ROLES = ["Fleet Manager", "Financial Analyst"] as const;

export async function createFuelLog(
  prevState: ExpenseActionState | null,
  formData: FormData
): Promise<ExpenseActionState> {
  void prevState;
  const auth = await requireRole([...FINANCE_ROLES]);
  if (!auth.ok) return { success: false, error: auth.error };

  const vehicleId = parsePositiveInt(formData.get("vehicleId"));
  const liters = parsePositiveNumber(formData.get("liters"));
  const cost = parsePositiveNumber(formData.get("cost"));
  const date = parseValidDate(formData.get("date")) || new Date();

  if (vehicleId === null || liters === null || cost === null) {
    return { success: false, error: "Select a valid vehicle and enter positive liters and cost values." };
  }
  if (isFutureDate(date)) {
    return { success: false, error: "Fuel receipt date cannot be in the future." };
  }

  try {
    const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
    if (!vehicle) return { success: false, error: "Selected vehicle not found." };

    await prisma.fuelLog.create({
      data: { vehicleId, liters, cost, date },
    });

    revalidatePath("/expenses");
    revalidatePath("/dashboard");
    revalidatePath("/analytics");
    revalidatePath("/fleet");
    return { success: true };
  } catch (error) {
    console.error("Failed to create fuel log:", error);
    return { success: false, error: "Database error occurred while recording fuel receipt." };
  }
}

export async function createExpenseLog(
  prevState: ExpenseActionState | null,
  formData: FormData
): Promise<ExpenseActionState> {
  void prevState;
  const auth = await requireRole([...FINANCE_ROLES]);
  if (!auth.ok) return { success: false, error: auth.error };

  const tripId = parsePositiveInt(formData.get("tripId"));
  const toll = parseNonNegativeNumber(formData.get("toll"));
  const other = parseNonNegativeNumber(formData.get("other"));
  const date = parseValidDate(formData.get("date")) || new Date();

  if (tripId === null || toll === null || other === null) {
    return { success: false, error: "Choose a valid trip and enter non-negative amounts." };
  }
  if (toll + other <= 0) {
    return { success: false, error: "Total expense must be greater than zero." };
  }
  if (isFutureDate(date)) {
    return { success: false, error: "Expense date cannot be in the future." };
  }

  try {
    const trip = await prisma.trip.findUnique({ where: { id: tripId } });
    if (!trip) return { success: false, error: "Selected trip not found." };

    await prisma.expense.create({
      data: {
        tripId,
        toll,
        other,
        maintenanceLinked: 0,
        total: toll + other,
        date,
      },
    });

    revalidatePath("/expenses");
    revalidatePath("/dashboard");
    revalidatePath("/analytics");
    return { success: true };
  } catch (error) {
    console.error("Failed to create expense log:", error);
    return { success: false, error: "Database error occurred while recording expense." };
  }
}
