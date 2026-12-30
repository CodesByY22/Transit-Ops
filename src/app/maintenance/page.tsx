import React from "react";
import { prisma } from "@/lib/db";
import { getVerifiedSession } from "@/lib/auth";
import SidebarLayout from "@/components/SidebarLayout";
import MaintenanceClient from "./MaintenanceClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function MaintenancePage() {
  const [session, logs, vehicles] = await Promise.all([
    getVerifiedSession(),
    prisma.maintenanceLog.findMany({
      include: { vehicle: true },
      orderBy: { startDate: "desc" },
    }),
    prisma.vehicle.findMany({
      orderBy: { registrationNumber: "asc" },
    }),
  ]);

  const serializedLogs = logs.map((l) => ({
    ...l,
    startDate: l.startDate.toISOString(),
    endDate: l.endDate ? l.endDate.toISOString() : null,
  }));

  const canWrite = session
    ? ["Fleet Manager", "Dispatcher", "Safety Officer"].includes(session.role)
    : false;

  return (
    <SidebarLayout activeTab="maintenance">
      <MaintenanceClient
        initialLogs={serializedLogs}
        vehicles={vehicles}
        canWrite={canWrite}
      />
    </SidebarLayout>
  );
}
