import React from "react";
import { prisma } from "@/lib/db";
import { getVerifiedSession } from "@/lib/auth";
import SidebarLayout from "@/components/SidebarLayout";
import ExpensesClient from "./ExpensesClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ExpensesPage() {
  const [session, fuelLogs, expenses, maintenanceLogs, vehicles, trips, settings] =
    await Promise.all([
      getVerifiedSession(),
      prisma.fuelLog.findMany({
        include: { vehicle: true },
        orderBy: { date: "desc" },
      }),
      prisma.expense.findMany({
        include: { trip: { include: { vehicle: true } } },
        orderBy: { date: "desc" },
      }),
      prisma.maintenanceLog.findMany({
        include: { vehicle: true },
        orderBy: { startDate: "desc" },
      }),
      prisma.vehicle.findMany({ orderBy: { registrationNumber: "asc" } }),
      prisma.trip.findMany({ orderBy: { id: "desc" } }),
      prisma.settings.findFirst(),
    ]);

  // Accurate, NON-double-counted fleet totals:
  // Maintenance comes exclusively from MaintenanceLog (never adding Expense.maintenanceLinked on top!).
  const fuelTotal = fuelLogs.reduce((s, l) => s + l.cost, 0);
  const fuelLitersTotal = fuelLogs.reduce((s, l) => s + l.liters, 0);
  const maintenanceTotal = maintenanceLogs.reduce((s, l) => s + l.cost, 0);
  const tollAndMiscTotal = expenses.reduce((s, e) => s + e.toll + e.other, 0);

  const canWrite = session
    ? ["Fleet Manager", "Financial Analyst"].includes(session.role)
    : false;

  return (
    <SidebarLayout activeTab="expenses">
      <ExpensesClient
        fuelLogs={fuelLogs.map((f) => ({ ...f, date: f.date.toISOString() }))}
        expenses={expenses.map((e) => ({ ...e, date: e.date.toISOString() }))}
        maintenanceLogs={maintenanceLogs.map((m) => ({
          id: m.id,
          description: m.description,
          cost: m.cost,
          date: m.startDate.toISOString(),
          vehicle: m.vehicle,
          status: m.status,
        }))}
        vehicles={vehicles}
        trips={trips}
        totals={{
          fuel: fuelTotal,
          liters: fuelLitersTotal,
          maintenance: maintenanceTotal,
          other: tollAndMiscTotal,
          total: fuelTotal + maintenanceTotal + tollAndMiscTotal,
        }}
        currency={settings?.currency || "INR (Rs)"}
        canWrite={canWrite}
      />
    </SidebarLayout>
  );
}
