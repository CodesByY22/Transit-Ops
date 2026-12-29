"use server";

import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { parseNonEmptyString } from "@/lib/validation";

export interface SettingsActionState {
  success: boolean;
  error?: string;
}

export async function updateSettings(
  prevState: SettingsActionState | null,
  formData: FormData
): Promise<SettingsActionState> {
  void prevState;
  const auth = await requireRole(["Fleet Manager"]);
  if (!auth.ok) return { success: false, error: auth.error };

  const depotName = parseNonEmptyString(formData.get("depotName"), 120);
  const currency = parseNonEmptyString(formData.get("currency"), 32);
  const distanceUnit = parseNonEmptyString(formData.get("distanceUnit"), 32);

  if (!depotName || !currency || !distanceUnit) {
    return { success: false, error: "Please complete all depot configuration fields." };
  }

  if (!["INR (Rs)", "USD ($)", "EUR (€)"].includes(currency)) {
    return { success: false, error: "Unsupported currency selection." };
  }
  if (!["Kilometers", "Miles"].includes(distanceUnit)) {
    return { success: false, error: "Unsupported distance unit selection." };
  }

  try {
    await prisma.settings.upsert({
      where: { id: 1 },
      update: { depotName, currency, distanceUnit },
      create: { id: 1, depotName, currency, distanceUnit },
    });

    revalidatePath("/settings");
    revalidatePath("/dashboard");
    revalidatePath("/expenses");
    revalidatePath("/analytics");
    return { success: true };
  } catch (error) {
    console.error("Failed to save settings:", error);
    return { success: false, error: "Database error occurred while saving settings." };
  }
}
