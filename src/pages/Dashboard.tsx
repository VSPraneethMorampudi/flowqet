import { useApp } from "@/context/AppContext";
import { MemberDashboard } from "@/components/dashboard/MemberDashboard";
import { TeamLeadDashboard } from "@/components/dashboard/TeamLeadDashboard";
import { ManagerDashboard } from "@/components/dashboard/ManagerDashboard";
import { AdminDashboard } from "@/components/dashboard/AdminDashboard";

import { Navigate } from "react-router-dom";

export default function Dashboard() {
  const { currentRole } = useApp();

  // Auditor should only access audit logs
  if (currentRole === "Auditor") {
    return <Navigate to="/audit" replace />;
  }

  switch (currentRole) {
    case "Admin":
      return <AdminDashboard />;
    case "Manager":
      return <ManagerDashboard />;
    case "TeamLead":
      return <TeamLeadDashboard />;
    case "Member":
    default:
      return <MemberDashboard />;
  }
}
