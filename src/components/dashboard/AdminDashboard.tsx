import { useState } from "react";
import { useApp } from "@/context/AppContext";
import { StatCard } from "./StatCard";
import { AttendanceWidget } from "@/components/attendance/AttendanceWidget";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Users, FolderOpen, Settings, Shield, Workflow, UserPlus, Edit2, UserCheck, Network } from "lucide-react";
import { UserModal } from "@/components/users/UserModal";
import { ManageUsersModal } from "@/components/admin/ManageUsersModal";
import { ManageProjectsModal } from "@/components/admin/ManageProjectsModal";
import { WorkflowSettingsModal } from "@/components/admin/WorkflowSettingsModal";
import { PermissionsModal } from "@/components/admin/PermissionsModal";
import { PendingUsersModal } from "@/components/admin/PendingUsersModal";
import { UserHierarchyModal } from "@/components/admin/UserHierarchyModal";
import { User } from "@/types";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";

const roleVariantMap = {
  Admin: "admin" as const,
  Manager: "manager" as const,
  TeamLead: "teamlead" as const,
  Member: "member" as const,
};

export function AdminDashboard() {
  const { users, projects, tickets, permissions } = useApp();
  const navigate = useNavigate();
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [manageUsersModalOpen, setManageUsersModalOpen] = useState(false);
  const [manageProjectsModalOpen, setManageProjectsModalOpen] = useState(false);
  const [workflowSettingsModalOpen, setWorkflowSettingsModalOpen] = useState(false);
  const [permissionsModalOpen, setPermissionsModalOpen] = useState(false);
  const [pendingUsersModalOpen, setPendingUsersModalOpen] = useState(false);
  const [hierarchyModalOpen, setHierarchyModalOpen] = useState(false);

  const pendingUsersCount = users.filter((u) => u.status === "pending").length;

  // User stats by role
  const usersByRole = {
    Admin: users.filter((u) => u.role === "Admin").length,
    Manager: users.filter((u) => u.role === "Manager").length,
    TeamLead: users.filter((u) => u.role === "TeamLead").length,
    Member: users.filter((u) => u.role === "Member").length,
  };

  // Project stats
  const projectStats = projects.map((project) => {
    const projectTickets = tickets.filter((t) => t.projectId === project.id);
    return {
      project,
      ticketCount: projectTickets.length,
    };
  });

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl md:text-3xl font-semibold text-foreground">Admin Dashboard</h2>
        <p className="text-xs sm:text-sm md:text-base text-muted-foreground mt-1">System overview and configuration</p>
      </div>

      {/* Attendance Widget */}
      <AttendanceWidget />

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 md:gap-4">
        <StatCard 
          label="Total Users" 
          value={users.length} 
          icon={Users}
          onClick={() => navigate("/team")}
        />
        <StatCard 
          label="Projects" 
          value={projects.length} 
          icon={FolderOpen}
          onClick={() => navigate("/tickets")}
        />
        <StatCard 
          label="Total Tickets" 
          value={tickets.length}
          onClick={() => navigate("/tickets")}
        />
        <StatCard 
          label="Admins" 
          value={usersByRole.Admin} 
          icon={Shield}
          onClick={() => navigate("/team?role=Admin")}
        />
      </div>

      {/* Pending Approvals Alert */}
      {pendingUsersCount > 0 && (
        <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg md:rounded-xl p-3 md:p-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 md:gap-3">
            <div className="flex items-start gap-2 md:gap-3 min-w-0">
              <UserCheck className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-medium text-foreground text-sm md:text-base">
                  {pendingUsersCount} user{pendingUsersCount > 1 ? "s" : ""} pending approval
                </p>
                <p className="text-xs md:text-sm text-muted-foreground">
                  Review and approve new user signups
                </p>
              </div>
            </div>
            <Button onClick={() => setPendingUsersModalOpen(true)} className="h-9 text-xs md:text-sm w-full sm:w-auto">
              <UserCheck className="w-4 h-4 mr-2" />
              Review
            </Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
        {/* User Management */}
        <div className="lg:col-span-2">
          <div className="bg-card border border-border rounded-lg md:rounded-xl p-3 md:p-5">
            <div className="flex items-center justify-between mb-3 md:mb-4 gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Users className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <h3 className="font-semibold text-sm md:text-base text-foreground truncate">User Management</h3>
              </div>
              {permissions.canCreateUser && (
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => {
                    setEditingUser(null);
                    setUserModalOpen(true);
                  }}
                  className="h-8 text-xs flex-shrink-0"
                >
                  <UserPlus className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" />
                  <span className="hidden sm:inline">Add User</span>
                  <span className="sm:hidden">Add</span>
                </Button>
              )}
            </div>

            {/* Role breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 md:gap-3 mb-4 md:mb-6">
              {(["Admin", "Manager", "TeamLead", "Member"] as const).map((role) => (
                <div
                  key={role}
                  className="text-center p-2 md:p-3 rounded-lg bg-accent cursor-pointer hover:bg-accent/80 transition-colors min-h-[70px] md:min-h-[80px] flex flex-col justify-center"
                  onClick={() => navigate(`/team?role=${role}`)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      navigate(`/team?role=${role}`);
                    }
                  }}
                >
                  <p className="text-2xl font-semibold text-foreground">
                    {usersByRole[role]}
                  </p>
                  <Badge variant={roleVariantMap[role]} className="mt-1">
                    {role}
                  </Badge>
                </div>
              ))}
            </div>

            {/* User list */}
            <div className="space-y-2">
              {users.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-accent transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <Avatar className="w-9 h-9">
                      <AvatarImage src={user.avatarUrl} />
                      <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                        {user.name.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium text-foreground">{user.name}</p>
                      <p className="text-xs text-muted-foreground">{user.email}</p>
                      {user.designation && (
                        <p className="text-xs text-muted-foreground mt-0.5">{user.designation}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={roleVariantMap[user.role]}>{user.role}</Badge>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => {
                        setEditingUser(user);
                        setUserModalOpen(true);
                      }}
                    >
                      <Edit2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Projects Management */}
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <FolderOpen className="w-4 h-4 text-muted-foreground" />
              <h3 className="font-semibold text-foreground">Projects</h3>
            </div>
            <div className="space-y-3">
              {projectStats.map(({ project, ticketCount }) => (
                <div
                  key={project.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-border cursor-pointer hover:bg-accent hover:border-primary/30 transition-colors"
                  onClick={() => navigate(`/tickets?project=${project.id}`)}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: project.color }}
                    />
                    <div>
                      <p className="font-medium text-foreground text-sm">
                        {project.name}
                      </p>
                      <p className="text-xs text-muted-foreground">{project.key}</p>
                    </div>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {ticketCount} tickets
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Configuration Shortcuts */}
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Settings className="w-4 h-4 text-muted-foreground" />
              <h3 className="font-semibold text-foreground">Configuration</h3>
            </div>
            <div className="space-y-2">
              <Button 
                variant="outline" 
                className="w-full justify-start"
                onClick={() => setManageUsersModalOpen(true)}
              >
                <Users className="w-4 h-4 mr-2" />
                Manage Users
              </Button>
              <Button 
                variant="outline" 
                className="w-full justify-start"
                onClick={() => setManageProjectsModalOpen(true)}
              >
                <FolderOpen className="w-4 h-4 mr-2" />
                Manage Projects
              </Button>
              <Button 
                variant="outline" 
                className="w-full justify-start"
                onClick={() => setWorkflowSettingsModalOpen(true)}
              >
                <Workflow className="w-4 h-4 mr-2" />
                Workflow Settings
              </Button>
              <Button 
                variant="outline" 
                className="w-full justify-start"
                onClick={() => setPermissionsModalOpen(true)}
              >
                <Shield className="w-4 h-4 mr-2" />
                Permissions
              </Button>
              <Button 
                variant="outline" 
                className="w-full justify-start"
                onClick={() => setHierarchyModalOpen(true)}
              >
                <Network className="w-4 h-4 mr-2" />
                User Hierarchy
              </Button>
            </div>
          </div>
        </div>
      </div>

      <UserModal
        open={userModalOpen}
        onOpenChange={setUserModalOpen}
        user={editingUser}
      />

      <ManageUsersModal
        open={manageUsersModalOpen}
        onOpenChange={setManageUsersModalOpen}
      />

      <ManageProjectsModal
        open={manageProjectsModalOpen}
        onOpenChange={setManageProjectsModalOpen}
      />

      <WorkflowSettingsModal
        open={workflowSettingsModalOpen}
        onOpenChange={setWorkflowSettingsModalOpen}
      />

      <PermissionsModal
        open={permissionsModalOpen}
        onOpenChange={setPermissionsModalOpen}
      />

      <PendingUsersModal
        open={pendingUsersModalOpen}
        onOpenChange={setPendingUsersModalOpen}
      />

      <UserHierarchyModal
        open={hierarchyModalOpen}
        onOpenChange={setHierarchyModalOpen}
      />
    </div>
  );
}
