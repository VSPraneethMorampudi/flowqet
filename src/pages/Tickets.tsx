import { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useApp } from "@/context/AppContext";
import { Ticket, TicketStatus, TicketPriority, TicketType } from "@/types";
import { TicketDetailDrawer } from "@/components/tickets/TicketDetailDrawer";
import { TicketModal } from "@/components/tickets/TicketModal";
import { StatusBadge } from "@/components/tickets/StatusBadge";
import { PriorityBadge } from "@/components/tickets/PriorityBadge";
import { TypeBadge } from "@/components/tickets/TypeBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Search, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { format } from "date-fns";

const ITEMS_PER_PAGE = 10;

type SortField = "key" | "title" | "status" | "priority" | "createdAt" | "dueDate";
type SortDirection = "asc" | "desc";

export default function Tickets() {
  const { tickets, projects, users, getUserById, getProjectById, permissions, currentUserId, workflowSettings } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTicket, setEditingTicket] = useState<Ticket | null>(null);

  // Filters - initialize from URL params
  const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
  const [projectFilter, setProjectFilter] = useState<string>(searchParams.get("project") || "all");
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get("status") || "all");
  const [priorityFilter, setPriorityFilter] = useState<string>(searchParams.get("priority") || "all");

  // Update filters when URL params change
  useEffect(() => {
    const urlSearch = searchParams.get("search");
    const urlProject = searchParams.get("project");
    const urlStatus = searchParams.get("status");
    const urlPriority = searchParams.get("priority");
    
    if (urlSearch !== null && urlSearch !== searchQuery) {
      setSearchQuery(urlSearch);
    }
    if (urlProject !== null) {
      setProjectFilter(urlProject);
    }
    if (urlStatus !== null) {
      setStatusFilter(urlStatus);
    }
    if (urlPriority !== null) {
      setPriorityFilter(urlPriority);
    }
  }, [searchParams, searchQuery]);
  
  // Additional filters
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  // Sorting
  const [sortField, setSortField] = useState<SortField>("createdAt");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);

  // Filter and sort tickets
  const processedTickets = useMemo(() => {
    // Apply permission-based filtering first
    let visibleTickets = tickets;
    if (!permissions.canViewAllTickets) {
      visibleTickets = tickets.filter(t => t.assigneeId === currentUserId);
    }
    
    let result = visibleTickets.filter((ticket) => {
      if (
        searchQuery &&
        !ticket.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !ticket.key.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      if (projectFilter !== "all" && ticket.projectId !== projectFilter) return false;
      if (assigneeFilter !== "all" && ticket.assigneeId !== assigneeFilter) return false;
      if (statusFilter !== "all" && ticket.status !== statusFilter) return false;
      if (priorityFilter !== "all" && ticket.priority !== priorityFilter) return false;
      if (typeFilter !== "all" && ticket.type !== typeFilter) return false;
      return true;
    });

    // Sort
    result.sort((a, b) => {
      let aVal: string | number | undefined;
      let bVal: string | number | undefined;

      switch (sortField) {
        case "key":
          aVal = a.key;
          bVal = b.key;
          break;
        case "title":
          aVal = a.title;
          bVal = b.title;
          break;
        case "status":
          aVal = a.status;
          bVal = b.status;
          break;
        case "priority":
          const priorityOrder = { Critical: 0, High: 1, Medium: 2, Low: 3 };
          aVal = priorityOrder[a.priority];
          bVal = priorityOrder[b.priority];
          break;
        case "createdAt":
          aVal = new Date(a.createdAt).getTime();
          bVal = new Date(b.createdAt).getTime();
          break;
        case "dueDate":
          aVal = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
          bVal = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
          break;
      }

      if (aVal === undefined || bVal === undefined) return 0;
      if (aVal < bVal) return sortDirection === "asc" ? -1 : 1;
      if (aVal > bVal) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });

    return result;
  }, [tickets, searchQuery, projectFilter, assigneeFilter, statusFilter, priorityFilter, typeFilter, sortField, sortDirection]);

  // Pagination
  const totalPages = Math.ceil(processedTickets.length / ITEMS_PER_PAGE);
  const paginatedTickets = processedTickets.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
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

  return (
    <div className="space-y-3 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 md:gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-semibold text-foreground">Tickets</h2>
          <p className="text-xs sm:text-sm md:text-base text-muted-foreground mt-1">Browse and manage all tickets</p>
        </div>
        {permissions.canCreateTicket && (
          <Button onClick={() => { setEditingTicket(null); setModalOpen(true); }} className="h-10 text-sm w-full sm:w-auto">
            <Plus className="w-4 h-4 mr-2" />
            New Ticket
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2 md:gap-3 p-2 md:p-4 bg-card border border-border rounded-xl">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            className="pl-10 bg-background h-9 text-sm"
          />
        </div>

        {/* Filters Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
        <Select value={projectFilter} onValueChange={(v) => { setProjectFilter(v); setCurrentPage(1); }}>
          <SelectTrigger className="bg-background h-9 text-sm">
            <SelectValue placeholder="Project" />
          </SelectTrigger>
          <SelectContent className="bg-popover">
            <SelectItem value="all">All Projects</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setCurrentPage(1); }}>
          <SelectTrigger className="bg-background h-9 text-sm">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent className="bg-popover">
            <SelectItem value="all">All Statuses</SelectItem>
            {workflowSettings.statuses.map((s) => (
              <SelectItem key={s} value={s}>{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={priorityFilter} onValueChange={(v) => { setPriorityFilter(v); setCurrentPage(1); }}>
          <SelectTrigger className="bg-background h-9 text-sm">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent className="bg-popover">
            <SelectItem value="all">All Priorities</SelectItem>
            {workflowSettings.priorities.map((p) => (
              <SelectItem key={p} value={p}>{p}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v); setCurrentPage(1); }}>
          <SelectTrigger className="bg-background h-9 text-sm">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent className="bg-popover">
            <SelectItem value="all">All Types</SelectItem>
            {workflowSettings.types.map((t) => (
              <SelectItem key={t} value={t}>{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={assigneeFilter} onValueChange={(v) => { setAssigneeFilter(v); setCurrentPage(1); }}>
          <SelectTrigger className="bg-background h-9 text-sm">
            <SelectValue placeholder="Assignee" />
          </SelectTrigger>
          <SelectContent className="bg-popover">
            <SelectItem value="all">All Assignees</SelectItem>
            {users.map((u) => (
              <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto -mx-3 md:mx-0">
          <Table className="min-w-[600px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-20">
                <Button variant="ghost" size="sm" onClick={() => handleSort("key")} className="-ml-3 px-1 h-8 text-xs">
                  Key <ArrowUpDown className="ml-1 h-3 w-3" />
                </Button>
              </TableHead>
              <TableHead className="hidden sm:table-cell">
                <Button variant="ghost" size="sm" onClick={() => handleSort("title")} className="-ml-3 px-1 h-8 text-xs">
                  Title <ArrowUpDown className="ml-1 h-3 w-3" />
                </Button>
              </TableHead>
              <TableHead className="w-20 text-xs">
                <Button variant="ghost" size="sm" onClick={() => handleSort("status")} className="-ml-3 px-1 h-8 text-xs">
                  Status <ArrowUpDown className="ml-1 h-3 w-3" />
                </Button>
              </TableHead>
              <TableHead className="w-20 text-xs">
                <Button variant="ghost" size="sm" onClick={() => handleSort("priority")} className="-ml-3 px-1 h-8 text-xs">
                  Priority <ArrowUpDown className="ml-1 h-3 w-3" />
                </Button>
              </TableHead>
              <TableHead className="hidden lg:table-cell w-28 text-xs">Assignee</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedTickets.map((ticket) => {
              const assignee = ticket.assigneeId ? getUserById(ticket.assigneeId) : null;
              const project = getProjectById(ticket.projectId);
              return (
                <TableRow
                  key={ticket.id}
                  onClick={() => handleTicketClick(ticket)}
                  className="cursor-pointer text-xs md:text-sm"
                >
                  <TableCell className="font-medium text-muted-foreground py-2">
                    {ticket.key}
                  </TableCell>
                  <TableCell className="font-medium hidden sm:table-cell py-2 truncate">{ticket.title}</TableCell>
                  <TableCell className="py-2"><StatusBadge status={ticket.status} /></TableCell>
                  <TableCell className="py-2"><PriorityBadge priority={ticket.priority} /></TableCell>
                  <TableCell className="hidden lg:table-cell py-2">
                    {assignee ? (
                      <div className="flex items-center gap-1">
                        <Avatar className="w-5 h-5">
                          <AvatarImage src={assignee.avatarUrl} />
                          <AvatarFallback className="text-[8px] bg-primary text-primary-foreground">
                            {assignee.name.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-xs truncate hidden md:inline">{assignee.name}</span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 px-3 md:px-4 py-2 md:py-3 border-t border-border">
            <p className="text-xs text-muted-foreground">
              Page {currentPage} of {totalPages}
            </p>
            <div className="flex gap-2 w-full sm:w-auto">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(currentPage - 1)}
                disabled={currentPage === 1}
                className="flex-1 sm:flex-initial h-8 text-xs"
              >
                <ChevronLeft className="w-3 h-3 sm:mr-1" />
                <span className="hidden sm:inline">Previous</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="flex-1 sm:flex-initial"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="w-4 h-4 sm:ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>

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
