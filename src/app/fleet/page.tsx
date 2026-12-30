import React from "react";
import { prisma } from "@/lib/db";
import { getVerifiedSession } from "@/lib/auth";
import SidebarLayout from "@/components/SidebarLayout";
import FleetClient from "./FleetClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function FleetPage() {
  const [session, vehicles] = await Promise.all([
    getVerifiedSession(),
    prisma.vehicle.findMany({
      include: {
        fuelLogs: { orderBy: { date: "desc" } },
        maintenanceLogs: { orderBy: { startDate: "desc" } },
        trips: { orderBy: { id: "desc" } },
      },
      orderBy: { registrationNumber: "asc" },
    }),
  ]);

  const serialized = vehicles.map((v) => ({
    ...v,
    fuelLogs: v.fuelLogs.map((f) => ({ ...f, date: f.date.toISOString() })),
    maintenanceLogs: v.maintenanceLogs.map((m) => ({
      ...m,
      startDate: m.startDate.toISOString(),
      endDate: m.endDate ? m.endDate.toISOString() : null,
    })),
  }));

  const canEdit = session
    ? ["Fleet Manager", "Dispatcher", "Safety Officer"].includes(session.role)
    : false;
  const canDelete = session?.role === "Fleet Manager";

  return (
    <SidebarLayout activeTab="fleet">
      <FleetClient initialVehicles={serialized} canEdit={canEdit} canDelete={canDelete} />
    </SidebarLayout>
  );
}
