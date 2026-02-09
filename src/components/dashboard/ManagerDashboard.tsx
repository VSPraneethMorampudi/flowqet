import { useApp } from "@/context/AppContext";
import { StatCard } from "./StatCard";
import { AttendanceWidget } from "@/components/attendance/AttendanceWidget";
import { Badge } from "@/components/ui/badge";
import { TicketDetailDrawer } from "@/components/tickets/TicketDetailDrawer";
import { Ticket, User, TicketStatus } from "@/types";
import { useState } from "react";
import { FolderOpen, AlertTriangle, Users, BarChart3, UserPlus, Edit2 } from "lucide-react";
import { isPast } from "date-fns";
import { UserModal } from "@/components/users/UserModal";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";

export function ManagerDashboard() {
  const { tickets, projects, users, teams, permissions } = useApp();
  const navigate = useNavigate();
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  // Overall stats
  const totalTickets = tickets.length;
  const doneTickets = tickets.filter((t) => t.status === "Done").length;
  const inProgressTickets = tickets.filter((t) => t.status === "In Progress").length;

  // At risk tickets
  const criticalTickets = tickets.filter(
    (t) => t.priority === "Critical" && t.status !== "Done"
  );
  const overdueTickets = tickets.filter(
    (t) => t.dueDate && isPast(new Date(t.dueDate)) && t.status !== "Done"
  );

  // Project breakdown
  const projectStats = projects.map((project) => {
    const projectTickets = tickets.filter((t) => t.projectId === project.id);
    const total = projectTickets.length;
    const done = projectTickets.filter((t) => t.status === "Done").length;
    const inProgress = projectTickets.filter((t) => t.status === "In Progress").length;
    return {
      project,
      total,
      done,
      inProgress,
      percentDone: total > 0 ? Math.round((done / total) * 100) : 0,
      percentInProgress: total > 0 ? Math.round((inProgress / total) * 100) : 0,
    };
  });

  // User workload
  const userWorkload = users
    .filter((u) => u.role === "Member" || u.role === "TeamLead")
    .map((user) => {
      const userTickets = tickets.filter((t) => t.assigneeId === user.id);
      return {
        user,
        total: userTickets.length,
        active: userTickets.filter((t) => t.status !== "Done").length,
      };
    })
    .sort((a, b) => b.total - a.total);

  // Status distribution for chart
  const statusCounts = {
    Backlog: tickets.filter((t) => t.status === "Backlog").length,
    "In Progress": tickets.filter((t) => t.status === "In Progress").length,
    "In Review": tickets.filter((t) => t.status === "In Review").length,
    Blocked: tickets.filter((t) => t.status === "Blocked").length,
    Done: tickets.filter((t) => t.status === "Done").length,
  };

  const handleTicketClick = (ticket: Ticket) => {
    setSelectedTicket(ticket);
    setDrawerOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-foreground">Manager Overview</h2>
          <p className="text-muted-foreground">Cross-team performance and project status</p>
        </div>
      </div>

      {/* Attendance Widget */}
      <AttendanceWidget />

      {/* Stats */}
      <div className="flex items-center justify-between">
        {permissions.canCreateUser && (
          <Button
            onClick={() => {
              setEditingUser(null);
              setUserModalOpen(true);
            }}
          >
            <UserPlus className="w-4 h-4 mr-2" />
            Add Member
          </Button>
        )}
      </div>

      {/* Top Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label="Total Tickets"
          value={totalTickets}
          icon={FolderOpen}
          onClick={() => navigate("/tickets")}
        />
        <StatCard
          label="In Progress"
          value={inProgressTickets}
          icon={BarChart3}
          onClick={() => navigate("/tickets?status=In Progress")}
        />
        <StatCard
          label="Completed"
          value={doneTickets}
          trend={{ value: 12, positive: true }}
          onClick={() => navigate("/tickets?status=Done")}
        />
        <StatCard
          label="At Risk"
          value={criticalTickets.length + overdueTickets.length}
          icon={AlertTriangle}
          iconClassName="bg-destructive/10"
          onClick={() => {
            // Navigate to tickets with priority filter for critical/overdue
            const atRiskTicketIds = [...criticalTickets, ...overdueTickets]
              .filter((t, i, arr) => arr.findIndex((x) => x.id === t.id) === i)
              .map(t => t.id);
            navigate(`/tickets?priority=Critical`);
          }}
        />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Projects Overview */}
        <div className="lg:col-span-2">
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <FolderOpen className="w-4 h-4 text-muted-foreground" />
              <h3 className="font-semibold text-foreground">Projects Overview</h3>
            </div>
            <div className="space-y-4">
              {projectStats.map(({ project, total, done, inProgress, percentDone, percentInProgress }) => (
                <div
                  key={project.id}
                  className="p-4 rounded-lg border border-border cursor-pointer hover:bg-accent hover:border-primary/30 transition-colors"
                  onClick={() => navigate(`/tickets?project=${project.id}`)}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: project.color }}
                      />
                      <div>
                        <p className="font-medium text-foreground">{project.name}</p>
                        <p className="text-xs text-muted-foreground">{project.key}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <div className="text-center">
                        <p className="font-semibold text-foreground">{total}</p>
                        <p className="text-xs text-muted-foreground">Total</p>
                      </div>
                      <div className="text-center">
                        <p className="font-semibold text-green-600">{percentDone}%</p>
                        <p className="text-xs text-muted-foreground">Done</p>
                      </div>
                      <div className="text-center">
                        <p className="font-semibold text-primary">{percentInProgress}%</p>
                        <p className="text-xs text-muted-foreground">Active</p>
                      </div>
                    </div>
                  </div>
                  {/* Progress bar */}
                  <div className="h-2 bg-secondary rounded-full overflow-hidden flex">
                    <div
                      className="h-full bg-green-500"
                      style={{ width: `${percentDone}%` }}
                    />
                    <div
                      className="h-full bg-primary"
                      style={{ width: `${percentInProgress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Status Distribution */}
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="font-semibold text-foreground mb-4">Status Overview</h3>
            <div className="space-y-3">
              {Object.entries(statusCounts).map(([status, count]) => {
                const percentage = totalTickets > 0 ? (count / totalTickets) * 100 : 0;
                return (
                  <div 
                    key={status} 
                    className="space-y-1 cursor-pointer hover:bg-accent/50 p-2 rounded-lg -m-2 transition-colors"
                    onClick={() => navigate(`/board?status=${encodeURIComponent(status)}`)}
                  >
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{status}</span>
                      <span className="font-medium text-foreground">{count}</span>
                    </div>
                    <div className="h-2 bg-secondary rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          status === "Done"
                            ? "bg-green-500"
                            : status === "Blocked"
                            ? "bg-destructive"
                            : status === "In Progress"
                            ? "bg-primary"
                            : status === "In Review"
                            ? "bg-purple-500"
                            : "bg-muted-foreground"
                        }`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* At Risk Tickets */}
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="w-4 h-4 text-destructive" />
              <h3 className="font-semibold text-foreground">At Risk</h3>
            </div>
            {overdueTickets.length > 0 || criticalTickets.length > 0 ? (
              <div className="space-y-2">
                {[...overdueTickets, ...criticalTickets]
                  .filter((t, i, arr) => arr.findIndex((x) => x.id === t.id) === i)
                  .slice(0, 5)
                  .map((ticket) => (
                    <div
                      key={ticket.id}
                      onClick={() => handleTicketClick(ticket)}
                      className="flex items-center justify-between p-2 rounded-lg hover:bg-accent cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{ticket.key}</p>
                        <p className="text-sm font-medium text-foreground truncate">
                          {ticket.title}
                        </p>
                      </div>
                      <Badge variant="critical">{ticket.priority}</Badge>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No at-risk tickets</p>
            )}
          </div>

          {/* Workload by User */}
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Users className="w-4 h-4 text-muted-foreground" />
              <h3 className="font-semibold text-foreground">Workload by User</h3>
            </div>
            <div className="space-y-2">
              {userWorkload.slice(0, 6).map(({ user, total, active }) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between py-2 group"
                >
                  <span className="text-sm text-foreground">{user.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">{active} active</span>
                    <span className="text-xs text-muted-foreground">/ {total}</span>
                    {(user.role === "Member" || user.role === "TeamLead") && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6 p-0"
                        onClick={() => {
                          setEditingUser(user);
                          setUserModalOpen(true);
                        }}
                      >
                        <Edit2 className="w-3 h-3" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Team Members Management */}
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-muted-foreground" />
                <h3 className="font-semibold text-foreground">Team Members</h3>
              </div>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {users
                .filter(u => u.role === "Member" || u.role === "TeamLead")
                .map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center justify-between p-2 rounded-lg border border-border hover:bg-accent transition-colors group"
                  >
                    <div className="flex items-center gap-2">
                      <Avatar className="w-7 h-7">
                        <AvatarImage src={user.avatarUrl} />
                        <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                          {user.name.charAt(0)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium text-foreground">{user.name}</p>
                        <p className="text-xs text-muted-foreground">{user.email}</p>
                        {user.designation && (
                          <p className="text-xs text-muted-foreground mt-0.5">{user.designation}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={user.role === "TeamLead" ? "teamlead" : "member"}>
                        {user.role}
                      </Badge>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6 p-0"
                        onClick={() => {
                          setEditingUser(user);
                          setUserModalOpen(true);
                        }}
                      >
                        <Edit2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>

      <TicketDetailDrawer
        ticket={selectedTicket}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
      />

      <UserModal
        open={userModalOpen}
        onOpenChange={setUserModalOpen}
        user={editingUser}
      />
    </div>
  );
}
