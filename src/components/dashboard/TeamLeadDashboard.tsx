import { useApp } from "@/context/AppContext";
import { StatCard } from "./StatCard";
import { TicketCard } from "@/components/tickets/TicketCard";
import { TicketDetailDrawer } from "@/components/tickets/TicketDetailDrawer";
import { AttendanceWidget } from "@/components/attendance/AttendanceWidget";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Ticket } from "@/types";
import { useState } from "react";
import { AlertTriangle, Users, Kanban, Filter, Clock } from "lucide-react";
import { isPast } from "date-fns";
import { Link, useNavigate } from "react-router-dom";

export function TeamLeadDashboard() {
  const { tickets, currentUserId, getTeamByUserId, getUserById, users, permissions } = useApp();
  const navigate = useNavigate();
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const team = getTeamByUserId(currentUserId);
  const teamMembers = team ? users.filter((u) => team.memberIds.includes(u.id)) : [];
  const teamTickets = team
    ? tickets.filter((t) => t.assigneeId && team.memberIds.includes(t.assigneeId))
    : [];

  // Stats by status
  const byStatus = {
    Backlog: teamTickets.filter((t) => t.status === "Backlog").length,
    "In Progress": teamTickets.filter((t) => t.status === "In Progress").length,
    "In Review": teamTickets.filter((t) => t.status === "In Review").length,
    Blocked: teamTickets.filter((t) => t.status === "Blocked").length,
    Done: teamTickets.filter((t) => t.status === "Done").length,
  };

  const highPriority = teamTickets.filter(
    (t) => (t.priority === "High" || t.priority === "Critical") && t.status !== "Done"
  );

  const blockedTickets = teamTickets.filter((t) => t.status === "Blocked");
  const overdueHighPriority = teamTickets.filter(
    (t) =>
      t.dueDate &&
      isPast(new Date(t.dueDate)) &&
      (t.priority === "High" || t.priority === "Critical") &&
      t.status !== "Done"
  );

  const atRiskTickets = [...blockedTickets, ...overdueHighPriority].filter(
    (t, i, arr) => arr.findIndex((x) => x.id === t.id) === i
  );

  // Workload per member
  const memberWorkload = teamMembers.map((member) => {
    const memberTickets = teamTickets.filter((t) => t.assigneeId === member.id);
    return {
      member,
      total: memberTickets.length,
      inProgress: memberTickets.filter((t) => t.status === "In Progress").length,
      blocked: memberTickets.filter((t) => t.status === "Blocked").length,
      done: memberTickets.filter((t) => t.status === "Done").length,
    };
  });

  const handleTicketClick = (ticket: Ticket) => {
    setSelectedTicket(ticket);
    setDrawerOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-foreground">
            {team?.name || "My Team"}
          </h2>
          <p className="text-muted-foreground">Team workload and sprint overview</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" asChild>
            <Link to="/board">
              <Kanban className="w-4 h-4 mr-2" />
              Team Board
            </Link>
          </Button>
        </div>
      </div>

      {/* Attendance Widget */}
      <AttendanceWidget />

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <StatCard 
          label="Backlog" 
          value={byStatus.Backlog}
          onClick={() => navigate("/board?status=Backlog")}
        />
        <StatCard 
          label="In Progress" 
          value={byStatus["In Progress"]}
          onClick={() => navigate("/board?status=In Progress")}
        />
        <StatCard 
          label="In Review" 
          value={byStatus["In Review"]}
          onClick={() => navigate("/board?status=In Review")}
        />
        <StatCard 
          label="Blocked" 
          value={byStatus.Blocked} 
          icon={AlertTriangle} 
          iconClassName="bg-destructive/10"
          onClick={() => navigate("/board?status=Blocked")}
        />
        <StatCard 
          label="Done" 
          value={byStatus.Done}
          onClick={() => navigate("/board?status=Done")}
        />
      </div>

      {/* Quick Filters */}
      <div className="flex gap-2 flex-wrap">
        <Button variant="outline" size="sm" asChild>
          <Link to="/board">
            <Filter className="w-3 h-3 mr-2" />
            My Team
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link to="/board">
            <AlertTriangle className="w-3 h-3 mr-2" />
            Blocked ({byStatus.Blocked})
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link to="/board">
            <Clock className="w-3 h-3 mr-2" />
            High Priority ({highPriority.length})
          </Link>
        </Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Team Workload */}
        <div className="lg:col-span-2">
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Users className="w-4 h-4 text-muted-foreground" />
              <h3 className="font-semibold text-foreground">Team Workload</h3>
            </div>
            <div className="space-y-4">
              {memberWorkload.map(({ member, total, inProgress, blocked, done }) => (
                <div
                  key={member.id}
                  className="flex items-center gap-4 p-3 rounded-lg border border-border"
                >
                  <Avatar className="w-10 h-10">
                    <AvatarImage src={member.avatarUrl} />
                    <AvatarFallback className="bg-primary text-primary-foreground">
                      {member.name.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-foreground">{member.name}</p>
                    <p className="text-xs text-muted-foreground">{member.role}</p>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <div className="text-center">
                      <p className="font-semibold text-foreground">{total}</p>
                      <p className="text-xs text-muted-foreground">Total</p>
                    </div>
                    <div className="text-center">
                      <p className="font-semibold text-primary">{inProgress}</p>
                      <p className="text-xs text-muted-foreground">Active</p>
                    </div>
                    <div className="text-center">
                      <p className="font-semibold text-destructive">{blocked}</p>
                      <p className="text-xs text-muted-foreground">Blocked</p>
                    </div>
                    <div className="text-center">
                      <p className="font-semibold text-green-600">{done}</p>
                      <p className="text-xs text-muted-foreground">Done</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* At Risk / Blocked */}
        <div className="space-y-6">
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="w-4 h-4 text-destructive" />
              <h3 className="font-semibold text-foreground">At Risk</h3>
              <Badge variant="critical">{atRiskTickets.length}</Badge>
            </div>
            {atRiskTickets.length > 0 ? (
              <div className="space-y-3">
                {atRiskTickets.slice(0, 5).map((ticket) => (
                  <TicketCard
                    key={ticket.id}
                    ticket={ticket}
                    onClick={() => handleTicketClick(ticket)}
                  />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No tickets at risk</p>
            )}
          </div>

          {/* Priority Breakdown */}
          <div className="bg-card border border-border rounded-xl p-5">
            <h3 className="font-semibold text-foreground mb-4">Priority Breakdown</h3>
            <div className="space-y-3">
              {(["Critical", "High", "Medium", "Low"] as const).map((priority) => {
                const count = teamTickets.filter(
                  (t) => t.priority === priority && t.status !== "Done"
                ).length;
                const total = teamTickets.filter((t) => t.status !== "Done").length;
                const percentage = total > 0 ? (count / total) * 100 : 0;
                return (
                  <div 
                    key={priority} 
                    className="space-y-1 cursor-pointer hover:bg-accent/50 p-2 rounded-lg -m-2 transition-colors"
                    onClick={() => navigate(`/board?priority=${priority}`)}
                  >
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{priority}</span>
                      <span className="font-medium text-foreground">{count}</span>
                    </div>
                    <div className="h-2 bg-secondary rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          priority === "Critical"
                            ? "bg-destructive"
                            : priority === "High"
                            ? "bg-orange-500"
                            : priority === "Medium"
                            ? "bg-amber-500"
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
        </div>
      </div>

      <TicketDetailDrawer
        ticket={selectedTicket}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
      />
    </div>
  );
}
