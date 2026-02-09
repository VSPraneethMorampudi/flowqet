import { useState, useEffect } from "react";
import { useApp } from "@/context/AppContext";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Trash2, GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";

interface WorkflowSettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const defaultColors = {
  status: "bg-blue-500",
  priority: "bg-orange-500",
  type: "bg-green-500",
};

export function WorkflowSettingsModal({ open, onOpenChange }: WorkflowSettingsModalProps) {
  const { workflowSettings, dispatch, permissions } = useApp();
  const [localSettings, setLocalSettings] = useState(workflowSettings);
  const [newStatus, setNewStatus] = useState("");
  const [newPriority, setNewPriority] = useState("");
  const [newType, setNewType] = useState("");

  useEffect(() => {
    if (open) {
      setLocalSettings(workflowSettings);
    }
  }, [open, workflowSettings]);

  const canEdit = permissions.canEditWorkflowSettings;

  const handleAddStatus = () => {
    if (newStatus.trim() && !localSettings.statuses.includes(newStatus.trim())) {
      setLocalSettings({
        ...localSettings,
        statuses: [...localSettings.statuses, newStatus.trim()],
      });
      setNewStatus("");
    }
  };

  const handleRemoveStatus = (status: string) => {
    setLocalSettings({
      ...localSettings,
      statuses: localSettings.statuses.filter((s) => s !== status),
    });
  };

  const handleAddPriority = () => {
    if (newPriority.trim() && !localSettings.priorities.includes(newPriority.trim())) {
      setLocalSettings({
        ...localSettings,
        priorities: [...localSettings.priorities, newPriority.trim()],
      });
      setNewPriority("");
    }
  };

  const handleRemovePriority = (priority: string) => {
    setLocalSettings({
      ...localSettings,
      priorities: localSettings.priorities.filter((p) => p !== priority),
    });
  };

  const handleAddType = () => {
    if (newType.trim() && !localSettings.types.includes(newType.trim())) {
      setLocalSettings({
        ...localSettings,
        types: [...localSettings.types, newType.trim()],
      });
      setNewType("");
    }
  };

  const handleRemoveType = (type: string) => {
    setLocalSettings({
      ...localSettings,
      types: localSettings.types.filter((t) => t !== type),
    });
  };

  const handleSave = () => {
    dispatch({ type: "UPDATE_WORKFLOW_SETTINGS", payload: localSettings });
    onOpenChange(false);
  };

  const handleCancel = () => {
    setLocalSettings(workflowSettings);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleCancel}>
      <DialogContent className="max-w-3xl bg-card max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Workflow Settings</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* Ticket Statuses */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Label className="text-base font-semibold">Ticket Statuses</Label>
            </div>
            <p className="text-sm text-muted-foreground">
              Configure available ticket statuses for your workflow
            </p>
            <div className="space-y-2">
              {localSettings.statuses.map((status) => (
                <div
                  key={status}
                  className="flex items-center gap-3 p-3 rounded-lg border border-border bg-accent/50 group"
                >
                  <div className={cn("w-3 h-3 rounded-full", defaultColors.status)} />
                  <span className="font-medium text-foreground flex-1">{status}</span>
                  {canEdit && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRemoveStatus(status)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              ))}
              {canEdit && (
                <div className="flex gap-2">
                  <Input
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAddStatus()}
                    placeholder="Add new status..."
                    className="bg-background"
                  />
                  <Button onClick={handleAddStatus} size="sm">
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Ticket Priorities */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Label className="text-base font-semibold">Ticket Priorities</Label>
            </div>
            <p className="text-sm text-muted-foreground">
              Configure available priority levels for tickets
            </p>
            <div className="space-y-2">
              {localSettings.priorities.map((priority) => (
                <div
                  key={priority}
                  className="flex items-center gap-3 p-3 rounded-lg border border-border bg-accent/50 group"
                >
                  <div className={cn("w-3 h-3 rounded-full", defaultColors.priority)} />
                  <span className="font-medium text-foreground flex-1">{priority}</span>
                  {canEdit && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRemovePriority(priority)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              ))}
              {canEdit && (
                <div className="flex gap-2">
                  <Input
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAddPriority()}
                    placeholder="Add new priority..."
                    className="bg-background"
                  />
                  <Button onClick={handleAddPriority} size="sm">
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Ticket Types */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Label className="text-base font-semibold">Ticket Types</Label>
            </div>
            <p className="text-sm text-muted-foreground">
              Configure available ticket types
            </p>
            <div className="space-y-2">
              {localSettings.types.map((type) => (
                <div
                  key={type}
                  className="flex items-center gap-3 p-3 rounded-lg border border-border bg-accent/50 group"
                >
                  <div className={cn("w-3 h-3 rounded-full", defaultColors.type)} />
                  <span className="font-medium text-foreground flex-1">{type}</span>
                  {canEdit && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRemoveType(type)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              ))}
              {canEdit && (
                <div className="flex gap-2">
                  <Input
                    value={newType}
                    onChange={(e) => setNewType(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAddType()}
                    placeholder="Add new type..."
                    className="bg-background"
                  />
                  <Button onClick={handleAddType} size="sm">
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button variant="outline" onClick={handleCancel}>
              Cancel
            </Button>
            {canEdit && (
              <Button onClick={handleSave}>
                Save Changes
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
