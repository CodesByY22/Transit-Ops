import React from "react";
import { prisma } from "@/lib/db";
import { getVerifiedSession } from "@/lib/auth";
import SidebarLayout from "@/components/SidebarLayout";
import DriverClient from "./DriverClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function DriversPage() {
  const [session, drivers] = await Promise.all([
    getVerifiedSession(),
    prisma.driver.findMany({
      include: {
        trips: { orderBy: { id: "desc" }, take: 8 },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  const serialized = drivers.map((d) => ({
    ...d,
    licenseExpiry: d.licenseExpiry.toISOString(),
  }));

  const canEdit = session
    ? ["Fleet Manager", "Dispatcher", "Safety Officer"].includes(session.role)
    : false;
  const canSuspend = session
    ? ["Fleet Manager", "Safety Officer"].includes(session.role)
    : false;
  const canDelete = session?.role === "Fleet Manager";

  return (
    <SidebarLayout activeTab="drivers">
      <DriverClient
        initialDrivers={serialized}
        canEdit={canEdit}
        canSuspend={canSuspend}
        canDelete={canDelete}
      />
    </SidebarLayout>
  );
}
