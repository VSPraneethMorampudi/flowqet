import { useState } from "react";
import { Ticket, TicketStatus, TicketPriority } from "@/types";
import { useApp } from "@/context/AppContext";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "./StatusBadge";
import { PriorityBadge } from "./PriorityBadge";
import { TypeBadge } from "./TypeBadge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar, Clock, User, Edit2, Send } from "lucide-react";
import { format } from "date-fns";

interface TicketDetailDrawerProps {
  ticket: Ticket | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit?: (ticket: Ticket) => void;
}

const statuses: TicketStatus[] = ["Backlog", "In Progress", "In Review", "Blocked", "Done"];
const priorities: TicketPriority[] = ["Low", "Medium", "High", "Critical"];

export function TicketDetailDrawer({
  ticket,
  open,
  onOpenChange,
  onEdit,
}: TicketDetailDrawerProps) {
  const { getUserById, getProjectById, dispatch, getCommentsByTicketId, currentUserId, permissions, workflowSettings } = useApp();
  const [newComment, setNewComment] = useState("");

  if (!ticket) return null;

  const assignee = ticket.assigneeId ? getUserById(ticket.assigneeId) : null;
  const reporter = ticket.reporterId ? getUserById(ticket.reporterId) : null;
  const project = getProjectById(ticket.projectId);
  const comments = getCommentsByTicketId(ticket.id);

  const handleStatusChange = (status: TicketStatus) => {
    dispatch({
      type: "UPDATE_TICKET",
      payload: { ...ticket, status, updatedAt: new Date().toISOString() },
    });
  };

  const handlePriorityChange = (priority: TicketPriority) => {
    dispatch({
      type: "UPDATE_TICKET",
      payload: { ...ticket, priority, updatedAt: new Date().toISOString() },
    });
  };

  const handleAddComment = () => {
    if (!newComment.trim()) return;
    dispatch({
      type: "ADD_COMMENT",
      payload: {
        id: `c${Date.now()}`,
        ticketId: ticket.id,
        userId: currentUserId,
        text: newComment,
        createdAt: new Date().toISOString(),
      },
    });
    setNewComment("");
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto bg-card">
        <SheetHeader className="pb-4 border-b border-border">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-muted-foreground mb-1">{ticket.key}</p>
              <SheetTitle className="text-xl">{ticket.title}</SheetTitle>
            </div>
            {onEdit && permissions.canEditTicket(ticket.assigneeId, currentUserId) && (
              <Button variant="outline" size="sm" onClick={() => onEdit(ticket)}>
                <Edit2 className="w-4 h-4 mr-2" />
                Edit
              </Button>
            )}
          </div>
        </SheetHeader>

        <div className="py-6 space-y-6">
          {/* Status and Priority Row */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">Status</label>
              {permissions.canEditTicket(ticket.assigneeId, currentUserId) ? (
                <Select value={ticket.status} onValueChange={handleStatusChange}>
                  <SelectTrigger className="bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover">
                    {workflowSettings.statuses.map((s) => (
                      <SelectItem key={s} value={s}>
                        <StatusBadge status={s} />
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div className="p-2 bg-muted rounded-md">
                  <StatusBadge status={ticket.status} />
                </div>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">Priority</label>
              {permissions.canEditTicket(ticket.assigneeId, currentUserId) ? (
                <Select value={ticket.priority} onValueChange={handlePriorityChange}>
                  <SelectTrigger className="bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover">
                    {workflowSettings.priorities.map((p) => (
                      <SelectItem key={p} value={p}>
                        <PriorityBadge priority={p} />
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div className="p-2 bg-muted rounded-md">
                  <PriorityBadge priority={ticket.priority} />
                </div>
              )}
            </div>
          </div>

          {/* Type and Project */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">Type</label>
              <TypeBadge type={ticket.type} />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">Project</label>
              <div className="flex items-center gap-2">
                {project && (
                  <>
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: project.color }}
                    />
                    <span className="text-sm">{project.name}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground">Description</label>
            <p className="text-sm text-foreground whitespace-pre-wrap">
              {ticket.description || "No description provided."}
            </p>
          </div>

          {/* Tags */}
          {ticket.tags && ticket.tags.length > 0 && (
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">Tags</label>
              <div className="flex flex-wrap gap-2">
                {ticket.tags.map((tag) => (
                  <Badge key={tag} variant="secondary">
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* People */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <User className="w-4 h-4" />
                Assignee
              </label>
              {assignee ? (
                <div className="flex items-center gap-2">
                  <Avatar className="w-6 h-6">
                    <AvatarImage src={assignee.avatarUrl} />
                    <AvatarFallback className="text-xs bg-primary text-primary-foreground">
                      {assignee.name.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm">{assignee.name}</span>
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">Unassigned</span>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">Reporter</label>
              {reporter ? (
                <div className="flex items-center gap-2">
                  <Avatar className="w-6 h-6">
                    <AvatarImage src={reporter.avatarUrl} />
                    <AvatarFallback className="text-xs bg-primary text-primary-foreground">
                      {reporter.name.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm">{reporter.name}</span>
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">Unknown</span>
              )}
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                Due Date
              </label>
              <span className="text-sm">
                {ticket.dueDate
                  ? format(new Date(ticket.dueDate), "MMM d, yyyy")
                  : "Not set"}
              </span>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Created
              </label>
              <span className="text-sm">
                {format(new Date(ticket.createdAt), "MMM d, yyyy")}
              </span>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">Estimate</label>
              <span className="text-sm">
                {ticket.estimate ? `${ticket.estimate} pts` : "Not set"}
              </span>
            </div>
          </div>

          {/* Comments */}
          <div className="space-y-4 pt-4 border-t border-border">
            <label className="text-sm font-medium text-muted-foreground">Activity</label>

            {/* Comment list */}
            <div className="space-y-4">
              {comments.map((comment) => {
                const commentUser = getUserById(comment.userId);
                return (
                  <div key={comment.id} className="flex gap-3">
                    <Avatar className="w-8 h-8">
                      <AvatarImage src={commentUser?.avatarUrl} />
                      <AvatarFallback className="text-xs bg-primary text-primary-foreground">
                        {commentUser?.name.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-medium">{commentUser?.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(comment.createdAt), "MMM d, h:mm a")}
                        </span>
                      </div>
                      <p className="text-sm text-foreground">{comment.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add comment */}
            <div className="flex gap-2">
              <Textarea
                placeholder="Add a comment..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                className="bg-background min-h-[80px]"
              />
            </div>
            <Button
              size="sm"
              onClick={handleAddComment}
              disabled={!newComment.trim()}
            >
              <Send className="w-4 h-4 mr-2" />
              Comment
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
