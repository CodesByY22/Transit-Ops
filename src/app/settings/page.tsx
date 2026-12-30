import React from "react";
import { prisma } from "@/lib/db";
import SidebarLayout from "@/components/SidebarLayout";
import SettingsClient from "./SettingsClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function SettingsPage() {
  const [settings, users] = await Promise.all([
    prisma.settings.findFirst(),
    prisma.user.findMany({ include: { role: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <SidebarLayout activeTab="settings">
      <SettingsClient
        initialSettings={{
          depotName: settings?.depotName || "Gandhinagar Depot",
          currency: settings?.currency || "INR (Rs)",
          distanceUnit: settings?.distanceUnit || "Kilometers",
        }}
        users={users.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          roleName: u.role.name,
        }))}
      />
    </SidebarLayout>
  );
}
