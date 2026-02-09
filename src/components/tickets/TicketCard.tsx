import { Ticket } from "@/types";
import { useApp } from "@/context/AppContext";
import { PriorityBadge } from "./PriorityBadge";
import { TypeBadge } from "./TypeBadge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Calendar } from "lucide-react";
import { format, isPast, isToday } from "date-fns";
import { cn } from "@/lib/utils";

interface TicketCardProps {
  ticket: Ticket;
  onClick?: () => void;
  isDragging?: boolean;
}

export function TicketCard({ ticket, onClick, isDragging }: TicketCardProps) {
  const { getUserById, getProjectById } = useApp();
  const assignee = ticket.assigneeId ? getUserById(ticket.assigneeId) : null;
  const project = getProjectById(ticket.projectId);

  const isOverdue = ticket.dueDate && isPast(new Date(ticket.dueDate)) && ticket.status !== "Done";
  const isDueToday = ticket.dueDate && isToday(new Date(ticket.dueDate));

  return (
    <div
      onClick={onClick}
      className={cn(
        "bg-card border border-border rounded-lg p-3 cursor-pointer transition-all hover:shadow-md hover:border-primary/30",
        isDragging && "shadow-lg ring-2 ring-primary/20 rotate-2"
      )}
    >
      {/* Header: Key and Project */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-muted-foreground">
          {ticket.key}
        </span>
        {project && (
          <div
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: project.color }}
            title={project.name}
          />
        )}
      </div>

      {/* Title */}
      <h4 className="text-sm font-medium text-foreground mb-3 line-clamp-2">
        {ticket.title}
      </h4>

      {/* Footer */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TypeBadge type={ticket.type} />
          <PriorityBadge priority={ticket.priority} />
        </div>

        <div className="flex items-center gap-2">
          {ticket.dueDate && (
            <div
              className={cn(
                "flex items-center gap-1 text-xs",
                isOverdue && "text-destructive",
                isDueToday && !isOverdue && "text-priority-high"
              )}
            >
              <Calendar className="w-3 h-3" />
              <span>{format(new Date(ticket.dueDate), "MMM d")}</span>
            </div>
          )}

          {assignee && (
            <Avatar className="w-6 h-6">
              <AvatarImage src={assignee.avatarUrl} />
              <AvatarFallback className="text-[10px] bg-primary text-primary-foreground">
                {assignee.name.charAt(0)}
              </AvatarFallback>
            </Avatar>
          )}
        </div>
      </div>
    </div>
  );
}
