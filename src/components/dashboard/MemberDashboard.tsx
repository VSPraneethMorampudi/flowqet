import { useApp } from "@/context/AppContext";
import { StatCard } from "./StatCard";
import { TicketCard } from "@/components/tickets/TicketCard";
import { TicketDetailDrawer } from "@/components/tickets/TicketDetailDrawer";
import { TicketModal } from "@/components/tickets/TicketModal";
import { AttendanceWidget } from "@/components/attendance/AttendanceWidget";
import { Button } from "@/components/ui/button";
import { Ticket } from "@/types";
import { useState } from "react";
import { Plus, Kanban, AlertTriangle, Clock, CheckCircle, Circle, Timer } from "lucide-react";
import { isPast, isFuture, addDays } from "date-fns";
import { Link, useNavigate } from "react-router-dom";

export function MemberDashboard() {
  const { tickets, currentUserId, permissions } = useApp();
  const navigate = useNavigate();
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const myTickets = tickets.filter((t) => t.assigneeId === currentUserId);

  // Stats
  const byStatus = {
    Backlog: myTickets.filter((t) => t.status === "Backlog").length,
    "In Progress": myTickets.filter((t) => t.status === "In Progress").length,
    "In Review": myTickets.filter((t) => t.status === "In Review").length,
    Blocked: myTickets.filter((t) => t.status === "Blocked").length,
    Done: myTickets.filter((t) => t.status === "Done").length,
  };

  const highPriority = myTickets.filter(
    (t) => (t.priority === "High" || t.priority === "Critical") && t.status !== "Done"
  ).length;

  // Active tickets (not done)
  const activeTickets = myTickets
    .filter((t) => t.status !== "Done")
    .slice(0, 6);

  // Overdue and upcoming
  const now = new Date();
  const overdue = myTickets.filter(
    (t) => t.dueDate && isPast(new Date(t.dueDate)) && t.status !== "Done"
  );
  const upcoming = myTickets.filter(
    (t) =>
      t.dueDate &&
      isFuture(new Date(t.dueDate)) &&
      new Date(t.dueDate) <= addDays(now, 7) &&
      t.status !== "Done"
  );

  const handleTicketClick = (ticket: Ticket) => {
    setSelectedTicket(ticket);
    setDrawerOpen(true);
  };

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 md:gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-semibold text-foreground">My Work</h2>
          <p className="text-xs sm:text-sm md:text-base text-muted-foreground mt-1">Your tickets and tasks overview</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <Button variant="outline" asChild className="h-10 text-sm w-full sm:w-auto">
            <Link to="/board">
              <Kanban className="w-4 h-4 mr-2" />
              View Board
            </Link>
          </Button>
          {permissions.canCreateTicket && (
            <Button onClick={() => setModalOpen(true)} className="h-10 text-sm w-full sm:w-auto">
              <Plus className="w-4 h-4 mr-2" />
              Create Ticket
            </Button>
          )}
        </div>
      </div>

      {/* Attendance Widget */}
      <AttendanceWidget />

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 md:gap-4">
        <StatCard 
          label="Backlog" 
          value={byStatus.Backlog} 
          icon={Circle}
          onClick={() => navigate("/tickets?status=Backlog")}
        />
        <StatCard 
          label="In Progress" 
          value={byStatus["In Progress"]} 
          icon={Timer}
          onClick={() => navigate("/tickets?status=In Progress")}
        />
        <StatCard 
          label="In Review" 
          value={byStatus["In Review"]} 
          icon={Clock}
          onClick={() => navigate("/tickets?status=In Review")}
        />
        <StatCard 
          label="Blocked" 
          value={byStatus.Blocked} 
          icon={AlertTriangle} 
          iconClassName="bg-destructive/10"
          onClick={() => navigate("/tickets?status=Blocked")}
        />
        <StatCard 
          label="Done" 
          value={byStatus.Done} 
          icon={CheckCircle} 
          iconClassName="bg-green-100"
          onClick={() => navigate("/tickets?status=Done")}
        />
        <StatCard 
          label="High Priority" 
          value={highPriority} 
          icon={AlertTriangle} 
          iconClassName="bg-orange-100"
          onClick={() => navigate("/tickets?priority=High")}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
        {/* Active Tickets */}
        <div className="lg:col-span-2">
          <div className="bg-card border border-border rounded-xl p-3 md:p-5">
            <h3 className="font-semibold text-sm md:text-base text-foreground mb-3 md:mb-4">Active Tickets</h3>
            {activeTickets.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:gap-3">
                {activeTickets.map((ticket) => (
                  <TicketCard
                    key={ticket.id}
                    ticket={ticket}
                    onClick={() => handleTicketClick(ticket)}
                  />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No active tickets</p>
            )}
          </div>
        </div>

        {/* Upcoming & Overdue */}
        <div className="space-y-4 md:space-y-6">
          {/* Overdue */}
          <div className="bg-card border border-border rounded-xl p-3 md:p-5">
            <div className="flex items-center gap-2 mb-3 md:mb-4">
              <AlertTriangle className="w-4 h-4 text-destructive flex-shrink-0" />
              <h3 className="font-semibold text-sm md:text-base text-foreground">Overdue</h3>
              <span className="text-xs bg-destructive/10 text-destructive px-2 py-0.5 rounded-full">
                {overdue.length}
              </span>
            </div>
            {overdue.length > 0 ? (
              <div className="space-y-2">
                {overdue.slice(0, 4).map((ticket) => (
                  <div
                    key={ticket.id}
                    onClick={() => handleTicketClick(ticket)}
                    className="flex items-center justify-between p-2 rounded-lg hover:bg-accent cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">{ticket.key}</p>
                      <p className="text-sm font-medium text-foreground truncate">{ticket.title}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No overdue tickets</p>
            )}
          </div>

          {/* Upcoming */}
          <div className="bg-card border border-border rounded-xl p-3 md:p-5">
            <div className="flex items-center gap-2 mb-3 md:mb-4">
              <Clock className="w-4 h-4 text-primary flex-shrink-0" />
              <h3 className="font-semibold text-sm md:text-base text-foreground">Due Soon</h3>
              <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                {upcoming.length}
              </span>
            </div>
            {upcoming.length > 0 ? (
              <div className="space-y-2">
                {upcoming.slice(0, 4).map((ticket) => (
                  <div
                    key={ticket.id}
                    onClick={() => handleTicketClick(ticket)}
                    className="flex items-center justify-between p-2 rounded-lg hover:bg-accent cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">{ticket.key}</p>
                      <p className="text-sm font-medium text-foreground truncate">{ticket.title}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No upcoming deadlines</p>
            )}
          </div>
        </div>
      </div>

      <TicketDetailDrawer
        ticket={selectedTicket}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
      />

      <TicketModal open={modalOpen} onOpenChange={setModalOpen} />
    </div>
  );
}
