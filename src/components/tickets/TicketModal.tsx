import { useState, useEffect } from "react";
import { Ticket, TicketStatus, TicketPriority, TicketType } from "@/types";
import { useApp } from "@/context/AppContext";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface TicketModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticket?: Ticket | null;
  selectedDate?: Date | null;
}

export function TicketModal({ open, onOpenChange, ticket, selectedDate }: TicketModalProps) {
  const { projects, users, dispatch, tickets, currentUserId, permissions, workflowSettings } = useApp();

  const [formData, setFormData] = useState({
    projectId: "",
    title: "",
    description: "",
    status: "Backlog" as TicketStatus,
    priority: "Medium" as TicketPriority,
    type: "Task" as TicketType,
    assigneeId: "",
    dueDate: "",
    estimate: "",
    tags: "",
  });
  const [errors, setErrors] = useState<{ projectId?: string; title?: string }>({});

  useEffect(() => {
    if (open) {
      if (ticket) {
        setFormData({
          projectId: ticket.projectId,
          title: ticket.title,
          description: ticket.description,
          status: ticket.status,
          priority: ticket.priority,
          type: ticket.type,
          assigneeId: ticket.assigneeId || "unassigned",
          dueDate: ticket.dueDate ? ticket.dueDate.split("T")[0] : "",
          estimate: ticket.estimate?.toString() || "",
          tags: ticket.tags?.join(", ") || "",
        });
      } else {
        // Pre-fill due date if selected from calendar
        const defaultDueDate = selectedDate 
          ? selectedDate.toISOString().split("T")[0] 
          : "";
        
        setFormData({
          projectId: projects[0]?.id || "",
          title: "",
          description: "",
          status: workflowSettings.statuses[0] || "Backlog",
          priority: workflowSettings.priorities.find(p => p === "Medium") || workflowSettings.priorities[0] || "Medium",
          type: workflowSettings.types[0] || "Task",
          assigneeId: currentUserId || "unassigned",
          dueDate: defaultDueDate,
          estimate: "",
          tags: "",
        });
      }
    }
  }, [ticket, projects, open, selectedDate, workflowSettings, currentUserId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    // Validation
    const newErrors: { projectId?: string; title?: string; assigneeId?: string } = {};
    if (!formData.projectId) {
      newErrors.projectId = "Project is required";
    }
    if (!formData.title.trim()) {
      newErrors.title = "Title is required";
    }
    
    // Permission check: Members cannot assign tickets to others
    if (!permissions.canAssignTicket && formData.assigneeId && formData.assigneeId !== "unassigned" && formData.assigneeId !== currentUserId) {
      newErrors.assigneeId = "You cannot assign tickets to other users";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const project = projects.find(p => p.id === formData.projectId);
    if (!project) {
      setErrors({ projectId: "Project not found" });
      return;
    }

    // Generate unique key for new tickets
    let key = ticket?.key;
    if (!key) {
      const projectTickets = tickets.filter(t => t.projectId === formData.projectId);
      // Extract numbers from existing keys (e.g., "TT-101" -> 101)
      const existingNumbers = projectTickets
        .map(t => {
          const match = t.key.match(/-(\d+)$/);
          return match ? parseInt(match[1], 10) : 0;
        })
        .filter(n => n > 0);
      
      const maxNumber = existingNumbers.length > 0 ? Math.max(...existingNumbers) : 100;
      const nextNumber = maxNumber + 1;
      key = `${project.key}-${nextNumber}`;
    }

    const ticketData: Ticket = {
      id: ticket?.id || `ticket-${Date.now()}`,
      projectId: formData.projectId,
      key,
      title: formData.title.trim(),
      description: formData.description.trim(),
      status: formData.status,
      priority: formData.priority,
      type: formData.type,
      assigneeId: formData.assigneeId && formData.assigneeId !== "" && formData.assigneeId !== "unassigned" ? formData.assigneeId : (currentUserId || undefined),
      reporterId: ticket?.reporterId || currentUserId || "",
      tags: formData.tags ? formData.tags.split(",").map(t => t.trim()).filter(t => t.length > 0) : undefined,
      createdAt: ticket?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      dueDate: formData.dueDate ? new Date(formData.dueDate).toISOString() : undefined,
      estimate: formData.estimate ? parseInt(formData.estimate, 10) : undefined,
    };

    if (ticket) {
      dispatch({ type: "UPDATE_TICKET", payload: ticketData });
    } else {
      dispatch({ type: "ADD_TICKET", payload: ticketData });
    }

    onOpenChange(false);
  };

  const handleClose = (open: boolean) => {
    if (!open) {
      // Reset form when closing
      setFormData({
        projectId: projects[0]?.id || "",
        title: "",
        description: "",
        status: workflowSettings.statuses[0] || "Backlog",
        priority: workflowSettings.priorities.find(p => p === "Medium") || workflowSettings.priorities[0] || "Medium",
        type: workflowSettings.types[0] || "Task",
        assigneeId: currentUserId || "unassigned",
        dueDate: "",
        estimate: "",
        tags: "",
      });
      setErrors({});
    }
    onOpenChange(open);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl bg-card">
        <DialogHeader>
          <DialogTitle>
            {ticket ? `Edit ${ticket.key}` : "Create New Ticket"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {/* Project */}
            <div className="space-y-2">
              <Label htmlFor="project">Project *</Label>
              <Select
                value={formData.projectId}
                onValueChange={(v) => {
                  setFormData({ ...formData, projectId: v });
                  setErrors({ ...errors, projectId: undefined });
                }}
                required
              >
                <SelectTrigger className={`bg-background ${errors.projectId ? "border-destructive" : ""}`}>
                  <SelectValue placeholder="Select project">
                    {projects.find(p => p.id === formData.projectId)?.name || "Select project"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="bg-popover">
                  {projects.length > 0 ? (
                    projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="no-projects" disabled>No projects available</SelectItem>
                  )}
                </SelectContent>
              </Select>
              {errors.projectId && (
                <p className="text-sm text-destructive">{errors.projectId}</p>
              )}
            </div>

            {/* Type */}
            <div className="space-y-2">
              <Label htmlFor="type">Type</Label>
              <Select
                value={formData.type}
                onValueChange={(v) => setFormData({ ...formData, type: v as TicketType })}
              >
                <SelectTrigger className="bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover">
                  {workflowSettings.types.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => {
                setFormData({ ...formData, title: e.target.value });
                setErrors({ ...errors, title: undefined });
              }}
              placeholder="Enter ticket title"
              className={`bg-background ${errors.title ? "border-destructive" : ""}`}
              required
            />
            {errors.title && (
              <p className="text-sm text-destructive">{errors.title}</p>
            )}
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Describe the ticket..."
              className="bg-background min-h-[100px]"
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            {/* Status */}
            <div className="space-y-2">
              <Label>Status</Label>
              <Select
                value={formData.status}
                onValueChange={(v) => setFormData({ ...formData, status: v as TicketStatus })}
              >
                <SelectTrigger className="bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover">
                  {workflowSettings.statuses.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Priority */}
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select
                value={formData.priority}
                onValueChange={(v) => setFormData({ ...formData, priority: v as TicketPriority })}
              >
                <SelectTrigger className="bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-popover">
                  {workflowSettings.priorities.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Assignee */}
            {permissions.canAssignTicket ? (
              <div className="space-y-2">
                <Label>Assignee</Label>
                <Select
                  value={formData.assigneeId || "unassigned"}
                  onValueChange={(v) => {
                    setFormData({ ...formData, assigneeId: v === "unassigned" ? "" : v });
                    setErrors({ ...errors, assigneeId: undefined });
                  }}
                >
                  <SelectTrigger className={`bg-background ${errors.assigneeId ? "border-destructive" : ""}`}>
                    <SelectValue placeholder="Unassigned" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover">
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {users.map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.assigneeId && (
                  <p className="text-sm text-destructive">{errors.assigneeId}</p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <Label>Assignee</Label>
                <Input
                  value={ticket?.assigneeId ? users.find(u => u.id === ticket.assigneeId)?.name || "Unassigned" : "Unassigned"}
                  className="bg-background"
                  readOnly
                  disabled
                />
                {!ticket && (
                  <p className="text-xs text-muted-foreground">Tickets you create will be assigned to you</p>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-4">
            {/* Due Date */}
            <div className="space-y-2">
              <Label htmlFor="dueDate">Due Date</Label>
              <Input
                id="dueDate"
                type="date"
                value={formData.dueDate}
                onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                className="bg-background"
              />
            </div>

            {/* Estimate */}
            <div className="space-y-2">
              <Label htmlFor="estimate">Estimate (points)</Label>
              <Input
                id="estimate"
                type="number"
                value={formData.estimate}
                onChange={(e) => setFormData({ ...formData, estimate: e.target.value })}
                placeholder="0"
                className="bg-background"
              />
            </div>

            {/* Tags */}
            <div className="space-y-2">
              <Label htmlFor="tags">Tags</Label>
              <Input
                id="tags"
                value={formData.tags}
                onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                placeholder="tag1, tag2"
                className="bg-background"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              {ticket ? "Save Changes" : "Create Ticket"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
