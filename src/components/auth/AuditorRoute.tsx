import { Navigate } from "react-router-dom";
import { useApp } from "@/context/AppContext";

/**
 * Route protection for Auditor role
 * Auditors can only access the audit page
 */
export function AuditorRoute({ children }: { children: React.ReactNode }) {
  const { getCurrentUser } = useApp();
  const currentUser = getCurrentUser();

  // If user is Auditor and trying to access non-audit route, redirect to audit
  if (currentUser?.role === 'Auditor' && window.location.pathname !== '/audit') {
    return <Navigate to="/audit" replace />;
  }

  return <>{children}</>;
}

