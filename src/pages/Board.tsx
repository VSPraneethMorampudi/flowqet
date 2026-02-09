import { useState, useMemo } from "react";
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";
import { useApp } from "@/context/AppContext";
import { Ticket, TicketStatus, TicketPriority } from "@/types";
import { TicketCard } from "@/components/tickets/TicketCard";
import { TicketDetailDrawer } from "@/components/tickets/TicketDetailDrawer";
import { TicketModal } from "@/components/tickets/TicketModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

const columns: { id: TicketStatus; label: string; color: string }[] = [
  { id: "Backlog", label: "Backlog", color: "bg-muted" },
  { id: "In Progress", label: "In Progress", color: "bg-primary/10" },
  { id: "In Review", label: "In Review", color: "bg-purple-100" },
  { id: "Blocked", label: "Blocked", color: "bg-destructive/10" },
  { id: "Done", label: "Done", color: "bg-green-100" },
];

export default function Board() {
  const { tickets, projects, users, dispatch, permissions, currentUserId } = useApp();
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTicket, setEditingTicket] = useState<Ticket | null>(null);

  // Get URL params for initial filters
  const urlParams = new URLSearchParams(window.location.search);
  const initialStatus = urlParams.get("status") || "";
  const initialPriority = urlParams.get("priority") || "";

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>(initialPriority || "all");
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus || "all");

  // Filter tickets based on permissions
  const filteredTickets = useMemo(() => {
    let visibleTickets = tickets;
    
    // Members can only see tickets assigned to them
    if (!permissions.canViewAllTickets) {
      visibleTickets = tickets.filter(t => t.assigneeId === currentUserId);
    }
    
    return visibleTickets.filter((ticket) => {
      // Search
      if (
        searchQuery &&
        !ticket.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !ticket.key.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      // Project
      if (projectFilter !== "all" && ticket.projectId !== projectFilter) {
        return false;
      }
      // Assignee
      if (assigneeFilter !== "all" && ticket.assigneeId !== assigneeFilter) {
        return false;
      }
      // Priority
      if (priorityFilter !== "all" && ticket.priority !== priorityFilter) {
        return false;
      }
      // Status (for URL-based filtering)
      if (statusFilter !== "all" && ticket.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [tickets, searchQuery, projectFilter, assigneeFilter, priorityFilter, statusFilter, permissions, currentUserId]);

  // Group by status
  const ticketsByStatus = useMemo(() => {
    const grouped: Record<TicketStatus, Ticket[]> = {
      Backlog: [],
      "In Progress": [],
      "In Review": [],
      Blocked: [],
      Done: [],
    };
    filteredTickets.forEach((ticket) => {
      grouped[ticket.status].push(ticket);
    });
    return grouped;
  }, [filteredTickets]);

  const handleDragEnd = (result: DropResult) => {
    const { destination, draggableId } = result;

    if (!destination) return;

    const ticket = tickets.find(t => t.id === draggableId);
    if (!ticket) return;

    // Check if user can edit this ticket
    if (!permissions.canEditTicket(ticket.assigneeId, currentUserId)) {
      return; // Silently fail if user doesn't have permission
    }

    const newStatus = destination.droppableId as TicketStatus;
    dispatch({
      type: "UPDATE_TICKET_STATUS",
      payload: { ticketId: draggableId, status: newStatus },
    });
  };

  const handleTicketClick = (ticket: Ticket) => {
    setSelectedTicket(ticket);
    setDrawerOpen(true);
  };

  const handleEditTicket = (ticket: Ticket) => {
    setEditingTicket(ticket);
    setDrawerOpen(false);
    setModalOpen(true);
  };

  const clearFilters = () => {
    setSearchQuery("");
    setProjectFilter("all");
    setAssigneeFilter("all");
    setPriorityFilter("all");
  };

  const hasFilters =
    searchQuery || projectFilter !== "all" || assigneeFilter !== "all" || priorityFilter !== "all";

  return (
    <div className="space-y-3 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 md:gap-4 px-0">
        <div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-semibold text-foreground">Board</h2>
          <p className="text-xs sm:text-sm md:text-base text-muted-foreground mt-1">Drag and drop to update status</p>
        </div>
        {permissions.canCreateTicket && (
          <Button onClick={() => { setEditingTicket(null); setModalOpen(true); }} className="h-10 text-sm w-full sm:w-auto">
            <Plus className="w-4 h-4 mr-2" />
            Create Ticket
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2 md:gap-3 p-2 md:p-4 bg-card border border-border rounded-xl">
        {/* Search Row */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search tickets..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-background h-9 text-sm"
          />
        </div>

        {/* Filters Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {/* Project */}
          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger className="bg-background h-9 text-sm">
              <SelectValue placeholder="Project" />
            </SelectTrigger>
            <SelectContent className="bg-popover">
              <SelectItem value="all">All Projects</SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Assignee */}
          <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
            <SelectTrigger className="bg-background h-9 text-sm">
              <SelectValue placeholder="Assignee" />
            </SelectTrigger>
            <SelectContent className="bg-popover">
              <SelectItem value="all">All Assignees</SelectItem>
              {users.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Priority */}
          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="bg-background h-9 text-sm">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent className="bg-popover">
              <SelectItem value="all">All Priorities</SelectItem>
              {(["Critical", "High", "Medium", "Low"] as TicketPriority[]).map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="h-9 text-xs">
              <X className="w-4 h-4" />
              <span className="hidden sm:inline ml-1">Clear</span>
            </Button>
          )}
        </div>
      </div>

      {/* Kanban Board - Responsive Layout */}
      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="overflow-x-auto -mx-3 md:mx-0 px-3 md:px-0">
          <div className="flex gap-2 md:gap-3 pb-4 min-w-min">
            {columns.map((column) => (
              <div
                key={column.id}
                className="flex-shrink-0 w-72 sm:w-80"
              >
                {/* Column Header */}
                <div className={cn("px-3 py-2 rounded-t-lg", column.color)}>
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-xs md:text-sm text-foreground truncate">{column.label}</h3>
                    <span className="text-xs text-muted-foreground bg-background px-2 py-0.5 rounded-full flex-shrink-0">
                      {ticketsByStatus[column.id].length}
                    </span>
                  </div>
                </div>

                {/* Droppable Column */}
                <Droppable droppableId={column.id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={cn(
                        "min-h-[300px] md:min-h-[400px] p-2 bg-secondary/50 rounded-b-lg border border-t-0 border-border transition-colors",
                        snapshot.isDraggingOver && "bg-primary/5"
                      )}
                    >
                      <div className="space-y-2">
                        {ticketsByStatus[column.id].map((ticket, index) => (
                          <Draggable
                            key={ticket.id}
                            draggableId={ticket.id}
                            index={index}
                          >
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                className="touch-none"
                              >
                                <TicketCard
                                  ticket={ticket}
                                  onClick={() => handleTicketClick(ticket)}
                                  isDragging={snapshot.isDragging}
                                />
                              </div>
                            )}
                          </Draggable>
                        ))}
                      </div>
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            ))}
          </div>
        </div>
      </DragDropContext>

      <TicketDetailDrawer
        ticket={selectedTicket}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onEdit={handleEditTicket}
      />

      <TicketModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        ticket={editingTicket}
      />
    </div>
  );
}
