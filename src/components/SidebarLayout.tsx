import React from "react";
import { getVerifiedSession } from "@/lib/auth";
import { getShellContext } from "@/lib/ops-data";
import SidebarShellClient from "@/components/SidebarShellClient";

interface SidebarLayoutProps {
  children: React.ReactNode;
  activeTab: string;
}

export default async function SidebarLayout({ children, activeTab }: SidebarLayoutProps) {
  const [session, shell] = await Promise.all([getVerifiedSession(), getShellContext()]);

  const user = session
    ? { id: session.id, name: session.name, email: session.email, role: session.role }
    : { id: 0, name: "Operator", email: "", role: "Dispatcher" };

  return (
    <SidebarShellClient
      activeTab={activeTab}
      user={user}
      depotName={shell.depotName}
      alerts={shell.alerts}
      alertCount={shell.alertCount}
    >
      {children}
    </SidebarShellClient>
  );
}
