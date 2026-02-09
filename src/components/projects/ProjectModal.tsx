import { useState, useEffect } from "react";
import { Project } from "@/types";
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
import { Textarea } from "@/components/ui/textarea";

interface ProjectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project?: Project | null;
}

const colorOptions = [
  { value: "#3B82F6", label: "Blue" },
  { value: "#10B981", label: "Green" },
  { value: "#8B5CF6", label: "Purple" },
  { value: "#F59E0B", label: "Amber" },
  { value: "#EF4444", label: "Red" },
  { value: "#06B6D4", label: "Cyan" },
  { value: "#EC4899", label: "Pink" },
  { value: "#84CC16", label: "Lime" },
];

export function ProjectModal({ open, onOpenChange, project }: ProjectModalProps) {
  const { dispatch, projects } = useApp();

  const [formData, setFormData] = useState({
    name: "",
    key: "",
    description: "",
    color: "#3B82F6",
  });
  const [errors, setErrors] = useState<{ name?: string; key?: string }>({});

  useEffect(() => {
    if (open) {
      if (project) {
        setFormData({
          name: project.name || "",
          key: project.key || "",
          description: project.description || "",
          color: project.color || "#3B82F6",
        });
      } else {
        setFormData({
          name: "",
          key: "",
          description: "",
          color: "#3B82F6",
        });
      }
      setErrors({});
    }
  }, [project, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    // Validation
    const newErrors: { name?: string; key?: string } = {};
    if (!formData.name.trim()) {
      newErrors.name = "Name is required";
    }
    if (!formData.key.trim()) {
      newErrors.key = "Key is required";
    } else if (formData.key.length > 10) {
      newErrors.key = "Key must be 10 characters or less";
    } else if (!/^[A-Z0-9]+$/.test(formData.key)) {
      newErrors.key = "Key must contain only uppercase letters and numbers";
    } else {
      // Check if key is already taken by another project
      const existingProject = projects.find(
        p => p.key.toUpperCase() === formData.key.toUpperCase() && p.id !== project?.id
      );
      if (existingProject) {
        newErrors.key = "This key is already in use";
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const projectData: Project = {
      id: project?.id || `p${Date.now()}`,
      name: formData.name.trim(),
      key: formData.key.trim().toUpperCase(),
      description: formData.description.trim() || undefined,
      color: formData.color,
    };

    if (project) {
      dispatch({ type: "UPDATE_PROJECT", payload: projectData });
    } else {
      dispatch({ type: "ADD_PROJECT", payload: projectData });
    }

    onOpenChange(false);
  };

  const handleClose = (open: boolean) => {
    if (!open) {
      setFormData({
        name: "",
        key: "",
        description: "",
        color: "#3B82F6",
      });
      setErrors({});
    }
    onOpenChange(open);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg bg-card">
        <DialogHeader>
          <DialogTitle>
            {project ? "Edit Project" : "Create New Project"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="project-name">Project Name *</Label>
            <Input
              id="project-name"
              value={formData.name}
              onChange={(e) => {
                setFormData({ ...formData, name: e.target.value });
                setErrors({ ...errors, name: undefined });
              }}
              placeholder="e.g., TeamTrack Core"
              className={`bg-background ${errors.name ? "border-destructive" : ""}`}
              required
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name}</p>
            )}
          </div>

          {/* Key */}
          <div className="space-y-2">
            <Label htmlFor="project-key">Project Key *</Label>
            <Input
              id="project-key"
              value={formData.key}
              onChange={(e) => {
                setFormData({ ...formData, key: e.target.value.toUpperCase() });
                setErrors({ ...errors, key: undefined });
              }}
              placeholder="e.g., TT"
              maxLength={10}
              className={`bg-background ${errors.key ? "border-destructive" : ""}`}
              required
            />
            {errors.key && (
              <p className="text-sm text-destructive">{errors.key}</p>
            )}
            <p className="text-xs text-muted-foreground">
              Used as prefix for ticket keys (e.g., TT-101)
            </p>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="project-description">Description</Label>
            <Textarea
              id="project-description"
              value={formData.description}
              onChange={(e) => {
                setFormData({ ...formData, description: e.target.value });
              }}
              placeholder="Project description..."
              className="bg-background"
              rows={3}
            />
          </div>

          {/* Color */}
          <div className="space-y-2">
            <Label>Project Color</Label>
            <div className="grid grid-cols-4 gap-2">
              {colorOptions.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  onClick={() => setFormData({ ...formData, color: color.value })}
                  className={`h-10 rounded-lg border-2 transition-all ${
                    formData.color === color.value
                      ? "border-foreground ring-2 ring-primary/20"
                      : "border-border hover:border-primary/50"
                  }`}
                  style={{ backgroundColor: color.value }}
                  title={color.label}
                />
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleClose(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              {project ? "Save Changes" : "Create Project"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

