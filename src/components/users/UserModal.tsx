import { useState, useEffect } from "react";
import { User, Role } from "@/types";
import { useApp } from "@/context/AppContext";
import { apiService } from "@/lib/api";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

interface UserModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user?: User | null;
}

const roleVariantMap = {
  Admin: "admin" as const,
  Auditor: "secondary" as const,
  Manager: "manager" as const,
  TeamLead: "teamlead" as const,
  Member: "member" as const,
};

export function UserModal({ open, onOpenChange, user }: UserModalProps) {
  const { dispatch, currentRole, permissions } = useApp();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    designation: "",
    phoneNumber: "",
    role: "Member" as Role,
  });
  const [errors, setErrors] = useState<{ name?: string; email?: string; phoneNumber?: string; role?: string }>({});

  // Determine which roles can be assigned based on permissions
  const getAvailableRoles = (): Role[] => {
    const allRoles: Role[] = ["Admin", "Auditor", "Manager", "TeamLead", "Member"];
    return allRoles.filter(role => permissions.canAssignRole(role));
  };

  const availableRoles = getAvailableRoles();

  useEffect(() => {
    if (open) {
      if (user) {
        // Check if Manager is trying to edit Admin/Manager user
        if (currentRole === "Manager" && (user.role === "Admin" || user.role === "Manager")) {
          setErrors({ role: "You cannot edit Admin or Manager users" });
        }
        setFormData({
          name: user.name,
          email: user.email || "",
          designation: user.designation || "",
          phoneNumber: user.phoneNumber || "",
          role: user.role,
        });
      } else {
        setFormData({
          name: "",
          email: "",
          designation: "",
          phoneNumber: "",
          role: "Member",
        });
      }
      setErrors({});
    }
  }, [user, open, currentRole]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    // Validation
    const newErrors: { name?: string; email?: string; phoneNumber?: string; role?: string } = {};
    if (!formData.name.trim()) {
      newErrors.name = "Name is required";
    }
    if (!formData.email.trim()) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "Invalid email format";
    }
    if (formData.phoneNumber && !/^[\d\s\-\+\(\)]+$/.test(formData.phoneNumber)) {
      newErrors.phoneNumber = "Invalid phone number format";
    }

    // Role assignment restrictions
    if (currentRole === "Manager") {
      if (formData.role === "Manager") {
        newErrors.role = "Only Admins can assign Manager role";
      }
      if (formData.role === "Admin") {
        newErrors.role = "Only Admins can assign Admin role";
      }
      // Prevent Managers from changing existing Admin/Manager users
      if (user && (user.role === "Admin" || user.role === "Manager")) {
        if (formData.role !== user.role) {
          newErrors.role = "You cannot change the role of Admin or Manager users";
        }
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    // Generate avatar URL using dicebear API
    const avatarUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(formData.name)}`;

    const userData: User = {
      id: user?.id || `u${Date.now()}`,
      name: formData.name.trim(),
      email: formData.email.trim(),
      designation: formData.designation.trim() || undefined,
      phoneNumber: formData.phoneNumber.trim() || undefined,
      role: formData.role,
      avatarUrl,
      status: user?.status || "active", // Preserve status when updating
      reportsTo: user?.reportsTo, // Preserve reportsTo when updating
    };

    try {
      if (user) {
        // Update existing user via API
        await apiService.updateUser(userData);
        
        // Reload users from API to ensure UI reflects database state
        try {
          const updatedUsers = await apiService.getUsers();
          const transformedUsers = updatedUsers.map((u: any) => ({
            ...u,
            role: u.role as Role,
            status: u.status || "active",
          }));
          dispatch({ type: "LOAD_USERS", payload: transformedUsers });
        } catch (reloadError) {
          // If reload fails, at least update local state
          console.warn("Failed to reload users, updating local state only:", reloadError);
          dispatch({ type: "UPDATE_USER", payload: userData });
        }
        
        toast.success("User updated successfully");
      } else {
        // Create new user via API
        await apiService.createUser(userData);
        
        // Reload users from API to ensure UI reflects database state
        try {
          const updatedUsers = await apiService.getUsers();
          const transformedUsers = updatedUsers.map((u: any) => ({
            ...u,
            role: u.role as Role,
            status: u.status || "active",
          }));
          dispatch({ type: "LOAD_USERS", payload: transformedUsers });
        } catch (reloadError) {
          // If reload fails, at least update local state
          console.warn("Failed to reload users, updating local state only:", reloadError);
          dispatch({ type: "ADD_USER", payload: userData });
        }
        
        toast.success("User created successfully");
      }
      onOpenChange(false);
    } catch (error: any) {
      console.error("Error saving user:", error);
      const errorMessage = error?.message || error?.error || "Failed to save user. Please try again.";
      toast.error(errorMessage);
    }
  };

  const handleClose = (open: boolean) => {
    if (!open) {
      setFormData({
        name: "",
        email: "",
        designation: "",
        phoneNumber: "",
        role: "Member",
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
            {user ? `Edit User` : "Create New Member"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="name">Name *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => {
                setFormData({ ...formData, name: e.target.value });
                setErrors({ ...errors, name: undefined });
              }}
              placeholder="Enter full name"
              className={`bg-background ${errors.name ? "border-destructive" : ""}`}
              required
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name}</p>
            )}
          </div>

          {/* Email */}
          <div className="space-y-2">
            <Label htmlFor="email">Email *</Label>
            <Input
              id="email"
              type="email"
              value={formData.email}
              onChange={(e) => {
                setFormData({ ...formData, email: e.target.value });
                setErrors({ ...errors, email: undefined });
              }}
              placeholder="user@example.com"
              className={`bg-background ${errors.email ? "border-destructive" : ""}`}
              required
            />
            {errors.email && (
              <p className="text-sm text-destructive">{errors.email}</p>
            )}
          </div>

          {/* Designation */}
          <div className="space-y-2">
            <Label htmlFor="designation">Designation</Label>
            <Input
              id="designation"
              value={formData.designation}
              onChange={(e) => {
                setFormData({ ...formData, designation: e.target.value });
              }}
              placeholder="e.g., Senior Developer, Team Lead"
              className="bg-background"
            />
          </div>

          {/* Phone Number */}
          <div className="space-y-2">
            <Label htmlFor="phoneNumber">Phone Number</Label>
            <Input
              id="phoneNumber"
              type="tel"
              value={formData.phoneNumber}
              onChange={(e) => {
                setFormData({ ...formData, phoneNumber: e.target.value });
                setErrors({ ...errors, phoneNumber: undefined });
              }}
              placeholder="+1-555-0123"
              className={`bg-background ${errors.phoneNumber ? "border-destructive" : ""}`}
            />
            {errors.phoneNumber && (
              <p className="text-sm text-destructive">{errors.phoneNumber}</p>
            )}
          </div>

          {/* Role */}
          <div className="space-y-2">
            <Label htmlFor="role">Role *</Label>
            <Select
              value={formData.role}
              onValueChange={(v) => {
                setFormData({ ...formData, role: v as Role });
                setErrors({ ...errors, role: undefined });
              }}
              required
            >
              <SelectTrigger className={`bg-background ${errors.role ? "border-destructive" : ""}`}>
                <SelectValue>
                  <div className="flex items-center gap-2">
                    <Badge variant={roleVariantMap[formData.role]}>
                      {formData.role}
                    </Badge>
                  </div>
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="bg-popover">
                {availableRoles.map((role) => (
                  <SelectItem key={role} value={role}>
                    <div className="flex items-center gap-2">
                      <Badge variant={roleVariantMap[role]}>{role}</Badge>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.role && (
              <p className="text-sm text-destructive">{errors.role}</p>
            )}
            {currentRole === "Manager" && (
              <p className="text-xs text-muted-foreground">
                Note: You can only assign Member or TeamLead roles. Only Admins can assign Manager role.
              </p>
            )}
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
              {user ? "Save Changes" : "Create Member"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

