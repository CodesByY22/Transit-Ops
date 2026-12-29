import { prisma } from "@/lib/db";
import { isActiveTripStatus, normalizeTripStatus, formatINR } from "@/lib/domain";

export type AlertSeverity = "critical" | "warning" | "info";

export interface OperationalAlert {
  id: string;
  severity: AlertSeverity;
  category: "compliance" | "maintenance" | "dispatch" | "integrity";
  title: string;
  detail: string;
  href: string;
}

export interface ActivityEvent {
  id: string;
  type: "trip_active" | "trip_done" | "trip_cancelled" | "trip_draft" | "maintenance" | "fuel" | "expense";
  title: string;
  subtitle: string;
  meta: string;
  timestamp: string; // ISO or sortable fallback label
  sortKey: number;
  href: string;
}

export async function getOperationalAlerts(): Promise<OperationalAlert[]> {
  try {
    const [drivers, vehicles, maintenanceLogs, trips] = await Promise.all([
      prisma.driver.findMany(),
      prisma.vehicle.findMany(),
      prisma.maintenanceLog.findMany({ where: { status: "Active" }, include: { vehicle: true } }),
      prisma.trip.findMany({ include: { vehicle: true, driver: true } }),
    ]);

    const alerts: OperationalAlert[] = [];
    const now = new Date();

    // 1. Expired & expiring driver licences
    for (const d of drivers) {
      const expiry = new Date(d.licenseExpiry);
      const daysLeft = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 3600 * 24));
      if (daysLeft < 0) {
        alerts.push({
          id: `lic-exp-${d.id}`,
          severity: "critical",
          category: "compliance",
          title: `Expired licence: ${d.name}`,
          detail: `${d.licenseNumber} (${d.licenseCategory}) expired ${Math.abs(daysLeft)}d ago. Dispatch blocked.`,
          href: "/drivers",
        });
      } else if (daysLeft <= 45) {
        alerts.push({
          id: `lic-soon-${d.id}`,
          severity: "warning",
          category: "compliance",
          title: `Licence expiring soon: ${d.name}`,
          detail: `${d.licenseNumber} expires in ${daysLeft} days (${expiry.toLocaleDateString("en-IN")}).`,
          href: "/drivers",
        });
      }
      if (d.safetyComplianceStatus === "Suspended") {
        alerts.push({
          id: `drv-susp-${d.id}`,
          severity: "warning",
          category: "compliance",
          title: `Driver suspended: ${d.name}`,
          detail: `Safety compliance hold active — unavailable for dispatch.`,
          href: "/drivers",
        });
      }
    }

    // 2. Active maintenance logs & resource conflicts
    const activeTrips = trips.filter((t) => isActiveTripStatus(t.status));
    const activeVehicleIds = new Set(activeTrips.map((t) => t.vehicleId).filter(Boolean) as number[]);

    for (const log of maintenanceLogs) {
      const ageDays = Math.floor((now.getTime() - new Date(log.startDate).getTime()) / (1000 * 3600 * 24));
      const conflictTrip = activeVehicleIds.has(log.vehicleId);
      if (conflictTrip) {
        alerts.push({
          id: `maint-conflict-${log.id}`,
          severity: "critical",
          category: "integrity",
          title: `Conflict: ${log.vehicle.registrationNumber}`,
          detail: `Has active maintenance ("${log.description}") while also linked to an active trip.`,
          href: "/maintenance",
        });
      } else {
        alerts.push({
          id: `maint-act-${log.id}`,
          severity: ageDays > 14 ? "warning" : "info",
          category: "maintenance",
          title: `In workshop: ${log.vehicle.registrationNumber}`,
          detail: `${log.description} — est. ${formatINR(log.cost)}. Unavailable for dispatch.`,
          href: "/maintenance",
        });
      }
    }

    // 3. State sync warnings (e.g. Dispatched trip referencing an "Available" vehicle)
    for (const t of activeTrips) {
      if (t.vehicle && t.vehicle.status === "Available") {
        alerts.push({
          id: `sync-veh-${t.id}`,
          severity: "warning",
          category: "integrity",
          title: `Status sync needed: TR${String(t.id).padStart(3, "0")}`,
          detail: `${t.vehicle.registrationNumber} is marked Available while assigned to ${normalizeTripStatus(t.status)} trip.`,
          href: "/trips",
        });
      }
    }

    // 4. Draft trips awaiting assignment
    const drafts = trips.filter((t) => normalizeTripStatus(t.status) === "Draft");
    if (drafts.length > 0) {
      alerts.push({
        id: "drafts-pending",
        severity: "info",
        category: "dispatch",
        title: `${drafts.length} draft trip${drafts.length === 1 ? "" : "s"} awaiting dispatch`,
        detail: drafts.map((d) => `TR${String(d.id).padStart(3, "0")}`).slice(0, 4).join(", "),
        href: "/trips",
      });
    }

    // 5. Vehicles in shop without an active log
    const maintVehicleIds = new Set(maintenanceLogs.map((m) => m.vehicleId));
    for (const v of vehicles) {
      if (v.status === "In Shop" && !maintVehicleIds.has(v.id)) {
        alerts.push({
          id: `shop-nolog-${v.id}`,
          severity: "warning",
          category: "maintenance",
          title: `In Shop without active log: ${v.registrationNumber}`,
          detail: `${v.model} is marked In Shop but has no active service ticket.`,
          href: "/maintenance",
        });
      }
    }

    // Sort: critical first, then warning, then info
    const order: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2 };
    return alerts.sort((a, b) => order[a.severity] - order[b.severity]);
  } catch (err) {
    console.error("Failed to compute operational alerts:", err);
    return [];
  }
}

export async function getActivityTimeline(limit = 8): Promise<ActivityEvent[]> {
  try {
    const [trips, maintenanceLogs, fuelLogs, expenses] = await Promise.all([
      prisma.trip.findMany({ include: { vehicle: true, driver: true }, orderBy: { id: "desc" }, take: 8 }),
      prisma.maintenanceLog.findMany({ include: { vehicle: true }, orderBy: { startDate: "desc" }, take: 6 }),
      prisma.fuelLog.findMany({ include: { vehicle: true }, orderBy: { date: "desc" }, take: 6 }),
      prisma.expense.findMany({ include: { trip: true }, orderBy: { date: "desc" }, take: 5 }),
    ]);

    const events: ActivityEvent[] = [];

    for (const m of maintenanceLogs) {
      const ts = m.endDate || m.startDate;
      events.push({
        id: `maint-${m.id}`,
        type: "maintenance",
        title: m.status === "Completed" ? `Service closed · ${m.vehicle.registrationNumber}` : `In shop · ${m.vehicle.registrationNumber}`,
        subtitle: m.description,
        meta: formatINR(m.cost),
        timestamp: new Date(ts).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
        sortKey: new Date(ts).getTime(),
        href: "/maintenance",
      });
    }

    for (const f of fuelLogs) {
      events.push({
        id: `fuel-${f.id}`,
        type: "fuel",
        title: `Fuel logged · ${f.vehicle.registrationNumber}`,
        subtitle: `${f.liters} L recorded`,
        meta: formatINR(f.cost),
        timestamp: new Date(f.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
        sortKey: new Date(f.date).getTime(),
        href: "/expenses",
      });
    }

    for (const e of expenses) {
      if (e.toll + e.other <= 0) continue;
      events.push({
        id: `exp-${e.id}`,
        type: "expense",
        title: `Trip expense · TR${String(e.tripId).padStart(3, "0")}`,
        subtitle: `${e.trip.source} → ${e.trip.destination}`,
        meta: formatINR(e.toll + e.other),
        timestamp: new Date(e.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
        sortKey: new Date(e.date).getTime(),
        href: "/expenses",
      });
    }

    // Add recent trip records (trips don't have createdAt in schema, so anchor near top with ID order)
    const maxSort = events.reduce((acc, ev) => Math.max(acc, ev.sortKey), Date.now());
    trips.slice(0, 4).forEach((t, idx) => {
      const st = normalizeTripStatus(t.status);
      events.push({
        id: `trip-${t.id}`,
        type:
          st === "Completed"
            ? "trip_done"
            : st === "Cancelled"
            ? "trip_cancelled"
            : st === "Draft"
            ? "trip_draft"
            : "trip_active",
        title: `${st} · TR${String(t.id).padStart(3, "0")}`,
        subtitle: `${t.source} → ${t.destination}`,
        meta: t.vehicle ? t.vehicle.registrationNumber : "Unassigned",
        timestamp: st === "In Transit" ? "Active" : st,
        sortKey: maxSort + (10 - idx) * 1000,
        href: "/trips",
      });
    });

    return events.sort((a, b) => b.sortKey - a.sortKey).slice(0, limit);
  } catch (err) {
    console.error("Failed to build activity timeline:", err);
    return [];
  }
}

export async function getShellContext() {
  const [alerts, settings] = await Promise.all([
    getOperationalAlerts(),
    prisma.settings.findFirst().catch(() => null),
  ]);
  return {
    alerts: alerts.slice(0, 8),
    alertCount: alerts.filter((a) => a.severity !== "info").length,
    depotName: settings?.depotName || "Gandhinagar Depot",
    currency: settings?.currency || "INR (Rs)",
    distanceUnit: settings?.distanceUnit || "Kilometers",
  };
}
