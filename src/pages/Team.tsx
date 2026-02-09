import { useState, useEffect } from "react";
import { useApp } from "@/context/AppContext";
import { User, Ticket } from "@/types";
import { useSearchParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { TicketCard } from "@/components/tickets/TicketCard";
import { TicketDetailDrawer } from "@/components/tickets/TicketDetailDrawer";
import { StatusBadge } from "@/components/tickets/StatusBadge";
import { cn } from "@/lib/utils";

const roleVariantMap = {
  Admin: "admin" as const,
  Manager: "manager" as const,
  TeamLead: "teamlead" as const,
  Member: "member" as const,
};

export default function Team() {
  const { users, tickets, getTicketsByAssignee, permissions, currentUserId } = useApp();
  const [searchParams] = useSearchParams();
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Filter users based on permissions and URL params
  let visibleUsers = permissions.canViewAllTeams 
    ? users 
    : users.filter(u => u.id === currentUserId); // Members can only see themselves

  // Filter by role if specified in URL
  const roleFilter = searchParams.get("role");
  if (roleFilter) {
    visibleUsers = visibleUsers.filter(u => u.role === roleFilter);
  }

  const userStats = visibleUsers.map((user) => {
    const userTickets = getTicketsByAssignee(user.id);
    return {
      user,
      total: userTickets.length,
      inProgress: userTickets.filter((t) => t.status === "In Progress").length,
      blocked: userTickets.filter((t) => t.status === "Blocked").length,
      done: userTickets.filter((t) => t.status === "Done").length,
      tickets: userTickets,
    };
  });

  const handleUserClick = (user: User) => {
    setSelectedUser(selectedUser?.id === user.id ? null : user);
  };

  const handleTicketClick = (ticket: Ticket) => {
    setSelectedTicket(ticket);
    setDrawerOpen(true);
  };

  const selectedUserData = selectedUser
    ? userStats.find((u) => u.user.id === selectedUser.id)
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-semibold text-foreground">Team</h2>
        <p className="text-muted-foreground">Team members and their workload</p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Team List */}
        <div className="lg:col-span-2">
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="grid gap-px bg-border">
              {userStats.map(({ user, total, inProgress, blocked, done }) => (
                <div
                  key={user.id}
                  onClick={() => handleUserClick(user)}
                  className={cn(
                    "flex items-center justify-between p-4 bg-card cursor-pointer hover:bg-accent transition-colors",
                    selectedUser?.id === user.id && "bg-accent"
                  )}
                >
                  <div className="flex items-center gap-4">
                    <Avatar className="w-12 h-12">
                      <AvatarImage src={user.avatarUrl} />
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        {user.name.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium text-foreground">{user.name}</p>
                      <p className="text-sm text-muted-foreground">{user.email}</p>
                      {user.designation && (
                        <p className="text-xs text-muted-foreground mt-0.5">{user.designation}</p>
                      )}
                      {user.phoneNumber && (
                        <p className="text-xs text-muted-foreground">{user.phoneNumber}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    <Badge variant={roleVariantMap[user.role]}>{user.role}</Badge>
                    <div className="flex items-center gap-4 text-sm">
                      <div className="text-center min-w-[40px]">
                        <p className="font-semibold text-foreground">{total}</p>
                        <p className="text-xs text-muted-foreground">Total</p>
                      </div>
                      <div className="text-center min-w-[40px]">
                        <p className="font-semibold text-primary">{inProgress}</p>
                        <p className="text-xs text-muted-foreground">Active</p>
                      </div>
                      <div className="text-center min-w-[40px]">
                        <p className="font-semibold text-destructive">{blocked}</p>
                        <p className="text-xs text-muted-foreground">Blocked</p>
                      </div>
                      <div className="text-center min-w-[40px]">
                        <p className="font-semibold text-green-600">{done}</p>
                        <p className="text-xs text-muted-foreground">Done</p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Selected User Tickets */}
        <div>
          {selectedUserData ? (
            <div className="bg-card border border-border rounded-xl p-5">
              <div className="flex items-center gap-3 mb-4 pb-4 border-b border-border">
                <Avatar className="w-10 h-10">
                  <AvatarImage src={selectedUserData.user.avatarUrl} />
                  <AvatarFallback className="bg-primary text-primary-foreground">
                    {selectedUserData.user.name.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-medium text-foreground">
                    {selectedUserData.user.name}'s Tickets
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {selectedUserData.tickets.filter((t) => t.status !== "Done").length} active
                  </p>
                </div>
              </div>

              {selectedUserData.tickets.length > 0 ? (
                <div className="space-y-3 max-h-[600px] overflow-y-auto scrollbar-thin">
                  {selectedUserData.tickets
                    .filter((t) => t.status !== "Done")
                    .map((ticket) => (
                      <TicketCard
                        key={ticket.id}
                        ticket={ticket}
                        onClick={() => handleTicketClick(ticket)}
                      />
                    ))}
                  
                  {selectedUserData.tickets.filter((t) => t.status === "Done").length > 0 && (
                    <>
                      <div className="flex items-center gap-2 pt-4">
                        <div className="h-px flex-1 bg-border" />
                        <span className="text-xs text-muted-foreground">Completed</span>
                        <div className="h-px flex-1 bg-border" />
                      </div>
                      {selectedUserData.tickets
                        .filter((t) => t.status === "Done")
                        .slice(0, 3)
                        .map((ticket) => (
                          <TicketCard
                            key={ticket.id}
                            ticket={ticket}
                            onClick={() => handleTicketClick(ticket)}
                          />
                        ))}
                    </>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No tickets assigned</p>
              )}
            </div>
          ) : (
            <div className="bg-card border border-border rounded-xl p-5 text-center">
              <p className="text-sm text-muted-foreground">
                Select a team member to view their tickets
              </p>
            </div>
          )}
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
