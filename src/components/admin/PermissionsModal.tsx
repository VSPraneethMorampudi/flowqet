import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useApp } from "@/context/AppContext";
import { Role, PermissionsConfig, RolePermissions } from "@/types";

interface PermissionsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const roles: Role[] = ["Admin", "Manager", "TeamLead", "Member"];

const roleVariantMap = {
  Admin: "admin" as const,
  Manager: "manager" as const,
  TeamLead: "teamlead" as const,
  Member: "member" as const,
};

const permissionLabels: Array<{ key: keyof RolePermissions; label: string }> = [
  { key: "canCreateUser", label: "Create Users" },
  { key: "canEditUser", label: "Edit Users" },
  { key: "canDeleteUser", label: "Delete Users" },
  { key: "canCreateProject", label: "Create Projects" },
  { key: "canEditProject", label: "Edit Projects" },
  { key: "canDeleteProject", label: "Delete Projects" },
  { key: "canViewAllProjects", label: "View All Projects" },
  { key: "canCreateTicket", label: "Create Tickets" },
  { key: "canEditTicket", label: "Edit Tickets" },
  { key: "canDeleteTicket", label: "Delete Tickets" },
  { key: "canAssignTicket", label: "Assign Tickets" },
  { key: "canViewAllTickets", label: "View All Tickets" },
  { key: "canManageTeams", label: "Manage Teams" },
  { key: "canViewAllTeams", label: "View All Teams" },
  { key: "canEditSystemSettings", label: "Edit System Settings" },
  { key: "canEditWorkflowSettings", label: "Edit Workflow Settings" },
  { key: "canViewAdminDashboard", label: "View Admin Dashboard" },
  { key: "canViewManagerDashboard", label: "View Manager Dashboard" },
  { key: "canViewTeamLeadDashboard", label: "View Team Lead Dashboard" },
  { key: "canViewMemberDashboard", label: "View Member Dashboard" },
];

export function PermissionsModal({ open, onOpenChange }: PermissionsModalProps) {
  const { permissionsConfig, dispatch, permissions, currentRole } = useApp();
  const [localConfig, setLocalConfig] = useState<PermissionsConfig>(permissionsConfig);

  useEffect(() => {
    if (open) {
      setLocalConfig(permissionsConfig);
    }
  }, [open, permissionsConfig]);

  const canEdit = permissions.canEditSystemSettings;

  const handleTogglePermission = (
    role: Role,
    permission: keyof RolePermissions
  ) => {
    setLocalConfig({
      ...localConfig,
      [role]: {
        ...localConfig[role],
        [permission]: !localConfig[role][permission],
      },
    });
  };

  const handleSave = () => {
    dispatch({ type: "UPDATE_PERMISSIONS_CONFIG", payload: localConfig });
    onOpenChange(false);
  };

  const handleCancel = () => {
    setLocalConfig(permissionsConfig);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleCancel}>
      <DialogContent className="max-w-6xl bg-card max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Role Permissions</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          <p className="text-sm text-muted-foreground">
            {canEdit
              ? "Configure permissions for each role in the system. Changes will affect all users with that role."
              : "View permissions for each role in the system. Permissions are read-only."}
          </p>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left p-3 font-semibold text-foreground sticky left-0 bg-card">
                    Permission
                  </th>
                  {roles.map((role) => (
                    <th key={role} className="text-center p-3 min-w-[120px]">
                      <Badge variant={roleVariantMap[role]}>{role}</Badge>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {permissionLabels.map(({ key, label }) => (
                  <tr
                    key={key}
                    className="border-b border-border hover:bg-accent/50"
                  >
                    <td className="p-3 font-medium text-foreground sticky left-0 bg-card">
                      {label}
                    </td>
                    {roles.map((role) => (
                      <td key={role} className="p-3 text-center">
                        {canEdit ? (
                          <Switch
                            checked={localConfig[role]?.[key] || false}
                            onCheckedChange={() =>
                              handleTogglePermission(role, key)
                            }
                          />
                        ) : (
                          <div className="flex justify-center">
                            {localConfig[role]?.[key] ? (
                              <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">
                                Yes
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="bg-muted text-muted-foreground">
                                No
                              </Badge>
                            )}
                          </div>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-muted p-4 rounded-lg">
            <p className="text-sm font-medium text-foreground mb-2">
              Current Role
            </p>
            <Badge variant={roleVariantMap[currentRole]}>{currentRole}</Badge>
            <p className="text-xs text-muted-foreground mt-2">
              Your current role determines what actions you can perform in the
              system.
            </p>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button variant="outline" onClick={handleCancel}>
              {canEdit ? "Cancel" : "Close"}
            </Button>
            {canEdit && (
              <Button onClick={handleSave}>Save Changes</Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
