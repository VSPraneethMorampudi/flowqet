import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useApp } from "@/context/AppContext";
import {
  LayoutDashboard,
  Kanban,
  ListTodo,
  Users,
  Settings,
  ChevronLeft,
  ChevronRight,
  FileText,
  Calendar as CalendarIcon,
  X,
  Mail,
  Clock,
  Shield,
  MessageSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect } from "react";

const navItems = [
  { to: "/", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/board", icon: Kanban, label: "Board" },
  { to: "/tickets", icon: ListTodo, label: "Tickets" },
  { to: "/calendar", icon: CalendarIcon, label: "Calendar" },
  { to: "/attendance", icon: Clock, label: "Attendance" },
  { to: "/team", icon: Users, label: "Team" },
  { to: "/chat", icon: MessageSquare, label: "Chat" },
  { to: "/mpr", icon: FileText, label: "MPR" },
  { to: "/leave-letter", icon: Mail, label: "Leave Letter" },
  { to: "/settings", icon: Settings, label: "Settings" },
];

export function Sidebar() {
  const { sidebarCollapsed, dispatch, getCurrentUser } = useApp();
  const currentUser = getCurrentUser();
  const location = useLocation();
  const navigate = useNavigate();

  // Close sidebar on mobile when route changes
  useEffect(() => {
    if (window.innerWidth < 768 && !sidebarCollapsed) {
      dispatch({ type: "TOGGLE_SIDEBAR" });
    }
  }, [location.pathname]);

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768 && sidebarCollapsed) {
        // On desktop, keep collapsed state
      }
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [sidebarCollapsed, dispatch]);

  return (
    <>
      {/* Mobile overlay */}
      {!sidebarCollapsed && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => dispatch({ type: "TOGGLE_SIDEBAR" })}
        />
      )}
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 h-screen bg-card border-r border-border transition-all duration-300 flex flex-col",
          sidebarCollapsed ? "w-16" : "w-64",
          // Mobile: hide by default, show as overlay when not collapsed
          "md:translate-x-0",
          sidebarCollapsed ? "-translate-x-full md:translate-x-0" : "translate-x-0"
        )}
      >
      {/* Logo */}
      <div className="flex items-center h-16 px-4 border-b border-border">
        <div className="flex items-center gap-3 flex-1">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <span className="text-primary-foreground font-bold text-sm">F</span>
          </div>
          {!sidebarCollapsed && (
            <span className="font-semibold text-foreground">Flowqet</span>
          )}
        </div>
        {/* Mobile close button */}
        <Button
          variant="ghost"
          size="sm"
          className="md:hidden h-8 w-8 p-0"
          onClick={() => dispatch({ type: "TOGGLE_SIDEBAR" })}
        >
          <X className="w-4 h-4" />
        </Button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1">
        {/* For Auditor: Only show Audit Log */}
        {currentUser?.role === 'Auditor' ? (
          <NavLink
            to="/audit"
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
              location.pathname === "/audit"
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            )}
          >
            <Shield className="w-5 h-5 flex-shrink-0" />
            {!sidebarCollapsed && <span>Audit Log</span>}
          </NavLink>
        ) : (
          <>
            {/* For other roles: Show all nav items */}
            {navItems.map((item) => {
              const isActive = location.pathname === item.to;
              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    navigate(item.to, { replace: false });
                  }}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer w-full text-left",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  <item.icon className="w-5 h-5 flex-shrink-0" />
                  {!sidebarCollapsed && <span>{item.label}</span>}
                </button>
              );
            })}
            {/* Audit Log - Admin Only */}
            {currentUser?.role === 'Admin' && (
              <NavLink
                to="/audit"
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  location.pathname === "/audit"
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                <Shield className="w-5 h-5 flex-shrink-0" />
                {!sidebarCollapsed && <span>Audit Log</span>}
              </NavLink>
            )}
          </>
        )}
      </nav>

      {/* Collapse Toggle - Desktop only */}
      <div className="p-3 border-t border-border hidden md:block">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => dispatch({ type: "TOGGLE_SIDEBAR" })}
          className="w-full justify-center"
        >
          {sidebarCollapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <>
              <ChevronLeft className="w-4 h-4 mr-2" />
              <span>Collapse</span>
            </>
          )}
        </Button>
      </div>
    </aside>
    </>
  );
}
