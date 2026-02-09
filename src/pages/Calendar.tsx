import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "@/context/AppContext";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TicketModal } from "@/components/tickets/TicketModal";
import { TicketDetailDrawer } from "@/components/tickets/TicketDetailDrawer";
import { Ticket } from "@/types";
import { ChevronLeft, ChevronRight, Plus, Calendar as CalendarIcon, FileText, Grid3x3, CalendarDays, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/tickets/StatusBadge";
import { PriorityBadge } from "@/components/tickets/PriorityBadge";

type ViewMode = "month" | "week" | "day";

export default function Calendar() {
  const { tickets, getCurrentUser, getProjectById, permissions, currentUserId, getUserById } = useApp();
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTicket, setEditingTicket] = useState<Ticket | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  // Get visible tickets based on permissions
  const visibleTickets = useMemo(() => {
    if (!currentUser) return [];
    // If user can view all tickets, show all assigned tickets; otherwise show only their tickets
    if (permissions.canViewAllTickets) {
      return tickets.filter((t) => t.assigneeId); // Show all tickets with an assignee
    } else {
      return tickets.filter((t) => t.assigneeId === currentUser.id);
    }
  }, [tickets, currentUser, permissions]);

  // Define public holidays (format: YYYY-MM-DD)
  const holidays: Record<string, string> = {
    "2025-12-18": "Gurughasi Das Jayanti",
    "2025-12-25": "Christmas Day",
  };

  // Get holiday for a specific date
  const getHolidayForDate = (date: Date): string | null => {
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    // Format date key as YYYY-MM-DD without timezone conversion
    const dateKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return holidays[dateKey] || null;
  };

  // Get tickets for a specific date
  const getTicketsForDate = (date: Date) => {
    const dateStr = date.toISOString().split("T")[0];
    return visibleTickets.filter((ticket) => {
      const ticketDate = new Date(ticket.createdAt).toISOString().split("T")[0];
      const dueDate = ticket.dueDate ? new Date(ticket.dueDate).toISOString().split("T")[0] : null;
      return ticketDate === dateStr || dueDate === dateStr;
    });
  };

  // Navigation
  const goToToday = () => setCurrentDate(new Date());
  const goToPrevious = () => {
    const newDate = new Date(currentDate);
    if (viewMode === "month") {
      newDate.setMonth(newDate.getMonth() - 1);
    } else if (viewMode === "week") {
      newDate.setDate(newDate.getDate() - 7);
    } else {
      newDate.setDate(newDate.getDate() - 1);
    }
    setCurrentDate(newDate);
  };
  const goToNext = () => {
    const newDate = new Date(currentDate);
    if (viewMode === "month") {
      newDate.setMonth(newDate.getMonth() + 1);
    } else if (viewMode === "week") {
      newDate.setDate(newDate.getDate() + 7);
    } else {
      newDate.setDate(newDate.getDate() + 1);
    }
    setCurrentDate(newDate);
  };

  // Month view helpers
  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days: Date[] = [];
    // Add previous month's trailing days
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      days.push(new Date(year, month, -i));
    }
    // Add current month's days
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(new Date(year, month, day));
    }
    // Add next month's leading days to fill the grid
    const remainingDays = 42 - days.length;
    for (let day = 1; day <= remainingDays; day++) {
      days.push(new Date(year, month + 1, day));
    }
    return days;
  };

  // Week view helpers
  const getWeekDays = (date: Date) => {
    const week: Date[] = [];
    const dayOfWeek = date.getDay();
    const startOfWeek = new Date(date);
    startOfWeek.setDate(date.getDate() - dayOfWeek);
    
    for (let i = 0; i < 7; i++) {
      const day = new Date(startOfWeek);
      day.setDate(startOfWeek.getDate() + i);
      week.push(day);
    }
    return week;
  };

  const handleDateClick = (date: Date) => {
    // Only allow creating tickets if user has permission
    if (!permissions.canCreateTicket) return;
    
    // Create a new date object to avoid reference issues
    const dateCopy = new Date(date);
    dateCopy.setHours(0, 0, 0, 0); // Normalize time to midnight
    setSelectedDate(dateCopy);
    setEditingTicket(null);
    setModalOpen(true);
  };

  const handleTicketClick = (ticket: Ticket) => {
    setSelectedTicket(ticket);
    setDrawerOpen(true);
  };

  const formatDateHeader = () => {
    if (viewMode === "month") {
      return currentDate.toLocaleDateString("default", { month: "long", year: "numeric" });
    } else if (viewMode === "week") {
      const weekDays = getWeekDays(currentDate);
      const start = weekDays[0];
      const end = weekDays[6];
      return `${start.toLocaleDateString("default", { month: "short", day: "numeric" })} - ${end.toLocaleDateString("default", { month: "short", day: "numeric", year: "numeric" })}`;
    } else {
      return currentDate.toLocaleDateString("default", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    }
  };

  const generateMPR = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1;
    const monthStr = `${year}-${String(month).padStart(2, "0")}`;
    navigate(`/mpr?month=${monthStr}`);
  };

  if (!currentUser) {
    return (
      <div className="p-6">
        <p>Please log in to view your calendar.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-semibold text-foreground">Calendar</h2>
          <p className="text-sm md:text-base text-muted-foreground">Manage your tasks and generate MPR</p>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <Button onClick={generateMPR} variant="outline" size="sm" className="flex-1 sm:flex-initial">
            <FileText className="w-4 h-4 sm:mr-2" />
            <span className="hidden sm:inline">Generate MPR</span>
            <span className="sm:hidden">MPR</span>
          </Button>
          {permissions.canCreateTicket && (
            <Button onClick={() => { setSelectedDate(null); setEditingTicket(null); setModalOpen(true); }} size="sm" className="flex-1 sm:flex-initial">
              <Plus className="w-4 h-4 sm:mr-2" />
              <span className="hidden sm:inline">New Task</span>
              <span className="sm:hidden">New</span>
            </Button>
          )}
        </div>
      </div>

      {/* View Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-card border border-border rounded-lg p-3 md:p-4">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Button variant="outline" size="sm" onClick={goToPrevious} className="flex-shrink-0">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={goToToday} className="flex-shrink-0">
            <span className="hidden sm:inline">Today</span>
            <span className="sm:hidden">Now</span>
          </Button>
          <Button variant="outline" size="sm" onClick={goToNext} className="flex-shrink-0">
            <ChevronRight className="w-4 h-4" />
          </Button>
          <div className="ml-2 sm:ml-4 text-sm sm:text-lg font-semibold truncate min-w-0">{formatDateHeader()}</div>
        </div>
        <div className="flex items-center gap-2">
          <Select value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)}>
            <SelectTrigger className="w-full sm:w-32 bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="month">
                <div className="flex items-center gap-2">
                  <Grid3x3 className="w-4 h-4" />
                  Month
                </div>
              </SelectItem>
              <SelectItem value="week">
                <div className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4" />
                  Week
                </div>
              </SelectItem>
              <SelectItem value="day">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Day
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Calendar Views */}
      <div className="bg-card border border-border rounded-lg p-2 sm:p-3 md:p-4 overflow-x-auto">
        {viewMode === "month" && (
          <div className="space-y-2 min-w-[600px] sm:min-w-0">
            {/* Day headers */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5 md:gap-2 mb-2">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div key={day} className="p-1.5 sm:p-2 text-center text-xs sm:text-sm font-semibold text-muted-foreground">
                  <span className="hidden sm:inline">{day}</span>
                  <span className="sm:hidden">{day.substring(0, 1)}</span>
                </div>
              ))}
            </div>
            {/* Calendar grid */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5 md:gap-2">
              {getDaysInMonth(currentDate).map((date, index) => {
                const isCurrentMonth = date.getMonth() === currentDate.getMonth();
                const isToday = date.toDateString() === new Date().toDateString();
                const dayTickets = getTicketsForDate(date);
                const isWeekend = date.getDay() === 0 || date.getDay() === 6;
                const holiday = getHolidayForDate(date);
                const isHoliday = !!holiday;

                return (
                  <div
                    key={index}
                    className={cn(
                      "min-h-[80px] sm:min-h-[90px] md:min-h-[110px] lg:min-h-[120px] border border-border rounded-lg p-1.5 sm:p-2 transition-colors flex flex-col",
                      !isCurrentMonth && "opacity-40 bg-muted/30",
                      isToday && "ring-2 ring-primary",
                      isWeekend && "bg-muted/20",
                      isHoliday && "bg-destructive/10 border-destructive/30",
                      permissions.canCreateTicket && !isHoliday && "cursor-pointer hover:bg-accent"
                    )}
                    onClick={() => !isHoliday && handleDateClick(date)}
                  >
                    <div className={cn(
                      "text-xs sm:text-sm font-semibold mb-1 flex-shrink-0",
                      isToday && "text-primary",
                      isHoliday && "text-destructive"
                    )}>
                      {date.getDate()}
                    </div>
                    {holiday && (
                      <div className="text-[10px] sm:text-xs font-semibold text-destructive mb-1 truncate flex-shrink-0">
                        <span className="hidden sm:inline">{holiday}</span>
                        <span className="sm:hidden">H</span>
                      </div>
                    )}
                    <div className="space-y-1 flex-1 overflow-hidden">
                      {dayTickets.slice(0, 2).map((ticket, ticketIndex) => {
                        const assignee = ticket.assigneeId ? getUserById(ticket.assigneeId) : null;
                        const isOverdue = ticket.dueDate && new Date(ticket.dueDate) < new Date() && ticket.status !== "Done";
                        return (
                          <div
                            key={ticket.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleTicketClick(ticket);
                            }}
                            className={cn(
                              "text-[10px] sm:text-xs p-1 sm:p-1.5 rounded border cursor-pointer hover:opacity-80 transition-opacity",
                              isOverdue ? "bg-destructive/10 border-destructive/30" : "bg-primary/10 border-primary/20",
                              ticketIndex >= 1 && "hidden sm:block" // Hide second ticket on mobile
                            )}
                          >
                            <div className="flex items-center justify-between gap-1 mb-0.5">
                              <span className="font-medium truncate text-[10px] sm:text-xs">{ticket.key}</span>
                              <StatusBadge status={ticket.status} className="hidden md:inline-flex flex-shrink-0" />
                            </div>
                            <div className="text-[9px] sm:text-[10px] text-muted-foreground truncate mb-0.5 hidden sm:block">
                              {ticket.title}
                            </div>
                            {ticket.dueDate && (
                              <span className={cn(
                                "text-[9px] sm:text-[10px] block",
                                isOverdue ? "text-destructive font-medium" : "text-muted-foreground"
                              )}>
                                {new Date(ticket.dueDate).toLocaleDateString("default", { month: "short", day: "numeric" })}
                              </span>
                            )}
                          </div>
                        );
                      })}
                      {dayTickets.length > 2 && (
                        <div className="text-[10px] sm:text-xs text-muted-foreground text-center py-1 bg-muted/30 rounded border border-border/50">
                          <span className="hidden sm:inline">+{dayTickets.length - 2} more</span>
                          <span className="sm:hidden">+{dayTickets.length - 1}</span>
                        </div>
                      )}
                      {dayTickets.length === 0 && !holiday && (
                        <div className="text-[9px] text-muted-foreground/50 text-center py-1 hidden sm:block">
                          No tasks
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {viewMode === "week" && (
          <div className="space-y-2 min-w-[700px] sm:min-w-0">
            {/* Day headers */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5 md:gap-2 mb-2">
              {getWeekDays(currentDate).map((date) => {
                const isToday = date.toDateString() === new Date().toDateString();
                return (
                  <div
                    key={date.toDateString()}
                    className={cn(
                      "p-2 sm:p-2.5 md:p-3 text-center border-b-2",
                      isToday && "border-primary"
                    )}
                  >
                    <div className="text-xs sm:text-sm text-muted-foreground mb-1">
                      {date.toLocaleDateString("default", { weekday: "short" })}
                    </div>
                    <div className={cn("text-base sm:text-lg md:text-xl font-semibold", isToday && "text-primary")}>
                      {date.getDate()}
                    </div>
                  </div>
                );
              })}
            </div>
            {/* Week grid */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5 md:gap-2">
              {getWeekDays(currentDate).map((date) => {
                const dayTickets = getTicketsForDate(date);
                const isToday = date.toDateString() === new Date().toDateString();
                const isWeekend = date.getDay() === 0 || date.getDay() === 6;
                const holiday = getHolidayForDate(date);
                const isHoliday = !!holiday;

                return (
                  <div
                    key={date.toDateString()}
                    className={cn(
                      "min-h-[250px] sm:min-h-[350px] md:min-h-[400px] lg:min-h-[450px] border border-border rounded-lg p-2 sm:p-3 flex flex-col",
                      isToday && "ring-2 ring-primary",
                      isWeekend && "bg-muted/20",
                      isHoliday && "bg-destructive/10 border-destructive/30"
                    )}
                  >
                    <div className="flex items-center justify-between mb-2 flex-shrink-0">
                      <div className="flex flex-col min-w-0 flex-1">
                        <span className={cn(
                          "text-sm sm:text-base font-medium truncate",
                          isHoliday && "text-destructive"
                        )}>
                          {date.toLocaleDateString("default", { month: "short", day: "numeric" })}
                        </span>
                        {holiday && (
                          <span className="text-xs sm:text-sm font-semibold text-destructive mt-0.5 truncate">
                            {holiday}
                          </span>
                        )}
                      </div>
                      {permissions.canCreateTicket && !isHoliday && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDateClick(date)}
                          className="h-7 w-7 sm:h-8 sm:w-8 p-0 flex-shrink-0"
                        >
                          <Plus className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                    <div className="space-y-2 overflow-y-auto flex-1">
                      {dayTickets.map((ticket) => {
                        const project = getProjectById(ticket.projectId);
                        const assignee = ticket.assigneeId ? getUserById(ticket.assigneeId) : null;
                        const isOverdue = ticket.dueDate && new Date(ticket.dueDate) < new Date() && ticket.status !== "Done";
                        return (
                          <div
                            key={ticket.id}
                            onClick={() => handleTicketClick(ticket)}
                            className={cn(
                              "p-2 sm:p-2.5 rounded border cursor-pointer hover:bg-accent transition-colors space-y-1.5",
                              isOverdue && "border-destructive/50 bg-destructive/5"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs sm:text-sm font-medium truncate">{ticket.key}</span>
                              <StatusBadge status={ticket.status} className="flex-shrink-0" />
                            </div>
                            <div className="text-xs sm:text-sm text-foreground line-clamp-2">
                              {ticket.title}
                            </div>
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2">
                              <div className="flex items-center gap-1">
                                <PriorityBadge priority={ticket.priority} />
                              </div>
                              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 text-[10px] sm:text-xs text-muted-foreground">
                                {ticket.dueDate && (
                                  <span className={cn(
                                    isOverdue && "text-destructive font-medium"
                                  )}>
                                    Due: {new Date(ticket.dueDate).toLocaleDateString("default", { month: "short", day: "numeric" })}
                                  </span>
                                )}
                                {assignee && permissions.canViewAllTickets && (
                                  <span className="truncate">
                                    {assignee.name}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {dayTickets.length === 0 && (
                        <div className="text-xs sm:text-sm text-muted-foreground text-center py-6 sm:py-8">
                          No tasks
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {viewMode === "day" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b pb-3 sm:pb-4">
              <div className="min-w-0 flex-1">
                <div className={cn(
                  "text-lg sm:text-xl md:text-2xl font-semibold truncate",
                  getHolidayForDate(currentDate) && "text-destructive"
                )}>
                  {currentDate.toLocaleDateString("default", { weekday: "long", month: "long", day: "numeric" })}
                </div>
                <div className="text-xs sm:text-sm md:text-base text-muted-foreground mt-1">
                  {currentDate.toLocaleDateString("default", { year: "numeric" })}
                </div>
                {getHolidayForDate(currentDate) && (
                  <div className="text-xs sm:text-sm md:text-base font-semibold text-destructive mt-1.5">
                    {getHolidayForDate(currentDate)}
                  </div>
                )}
              </div>
              {permissions.canCreateTicket && !getHolidayForDate(currentDate) && (
                <Button onClick={() => handleDateClick(currentDate)} size="sm" className="w-full sm:w-auto flex-shrink-0">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Task
                </Button>
              )}
            </div>
            <div className="space-y-3">
              {getTicketsForDate(currentDate).map((ticket) => {
                const project = getProjectById(ticket.projectId);
                const assignee = ticket.assigneeId ? getUserById(ticket.assigneeId) : null;
                const isOverdue = ticket.dueDate && new Date(ticket.dueDate) < new Date() && ticket.status !== "Done";
                return (
                  <div
                    key={ticket.id}
                    onClick={() => handleTicketClick(ticket)}
                    className={cn(
                      "p-3 sm:p-4 rounded-lg border cursor-pointer hover:bg-accent transition-colors",
                      isOverdue && "border-destructive/50 bg-destructive/5"
                    )}
                  >
                    <div className="flex items-start justify-between mb-2 gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm sm:text-base truncate">{ticket.key}: {ticket.title}</div>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 mt-1.5">
                          {project && (
                            <span className="text-xs sm:text-sm text-muted-foreground truncate">{project.name}</span>
                          )}
                          {assignee && permissions.canViewAllTickets && (
                            <span className="text-xs sm:text-sm text-muted-foreground truncate">
                              <span className="hidden sm:inline">• </span>Assigned to: {assignee.name}
                            </span>
                          )}
                        </div>
                      </div>
                      <StatusBadge status={ticket.status} className="flex-shrink-0" />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <PriorityBadge priority={ticket.priority} />
                      {ticket.dueDate && (
                        <span className={cn(
                          "text-xs sm:text-sm",
                          isOverdue ? "text-destructive font-medium" : "text-muted-foreground"
                        )}>
                          Due: {new Date(ticket.dueDate).toLocaleDateString("default", { 
                            weekday: "short",
                            month: "short", 
                            day: "numeric",
                            year: "numeric"
                          })}
                        </span>
                      )}
                    </div>
                    {ticket.description && (
                      <div className="text-xs sm:text-sm text-muted-foreground line-clamp-3">
                        {ticket.description}
                      </div>
                    )}
                  </div>
                );
              })}
              {getTicketsForDate(currentDate).length === 0 && (
                <div className="text-center py-12 sm:py-16 text-muted-foreground">
                  <CalendarIcon className="w-12 h-12 sm:w-16 sm:h-16 mx-auto mb-4 opacity-50" />
                  <p className="text-sm sm:text-base">No tasks for this day</p>
                  {permissions.canCreateTicket && (
                    <Button
                      variant="outline"
                      className="mt-4"
                      onClick={() => handleDateClick(currentDate)}
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Task
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <TicketModal
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) {
            setSelectedDate(null);
            setEditingTicket(null);
          }
        }}
        ticket={editingTicket}
        selectedDate={selectedDate}
      />

      <TicketDetailDrawer
        ticket={selectedTicket}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onEdit={(ticket) => {
          setEditingTicket(ticket);
          setDrawerOpen(false);
          setModalOpen(true);
        }}
      />
    </div>
  );
}

