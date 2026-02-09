import { useState } from "react";
import { useApp } from "@/context/AppContext";
import { User } from "@/types";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { UserModal } from "@/components/users/UserModal";
import { Edit2, Trash2, UserPlus, UserX, UserCheck } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { apiService } from "@/lib/api";
import { toast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ManageUsersModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const roleVariantMap = {
  Admin: "admin" as const,
  Auditor: "secondary" as const,
  Manager: "manager" as const,
  TeamLead: "teamlead" as const,
  Member: "member" as const,
};

export function ManageUsersModal({ open, onOpenChange }: ManageUsersModalProps) {
  const { users, dispatch, permissions, getCurrentUser } = useApp();
  const currentUser = getCurrentUser();
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [actionUser, setActionUser] = useState<User | null>(null);
  const [actionType, setActionType] = useState<'deactivate' | 'delete' | 'reactivate' | null>(null);
  const [reason, setReason] = useState("");

  const handleEdit = (user: User) => {
    setEditingUser(user);
    setUserModalOpen(true);
  };

  const handleDeactivate = (user: User) => {
    setActionUser(user);
    setActionType('deactivate');
    setReason("");
  };

  const handleDelete = (user: User) => {
    setActionUser(user);
    setActionType('delete');
    setReason("");
  };

  const handleReactivate = (user: User) => {
    setActionUser(user);
    setActionType('reactivate');
    setReason("");
  };

  const confirmAction = async () => {
    if (!actionUser || !actionType) return;

    try {
      if (actionType === 'reactivate') {
        // Reactivate user
        const updatedUser = { ...actionUser, status: 'active' as const };
        await apiService.updateUser(updatedUser);
        dispatch({ type: "UPDATE_USER", payload: updatedUser });
        toast({
          title: "Success",
          description: `${actionUser.name} has been reactivated`,
        });
      } else {
        // Deactivate or delete
        await apiService.deleteUser(actionUser.id, actionType, reason || undefined);
        if (actionType === 'delete') {
          dispatch({ type: "DELETE_USER", payload: actionUser.id });
          toast({
            title: "Success",
            description: `${actionUser.name} has been deleted`,
          });
        } else {
          // Update user status to deactivated
          const updatedUser = { ...actionUser, status: 'deactivated' as const };
          dispatch({ type: "UPDATE_USER", payload: updatedUser });
          toast({
            title: "Success",
            description: `${actionUser.name} has been deactivated`,
          });
        }
      }
      setActionUser(null);
      setActionType(null);
      setReason("");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || `Failed to ${actionType} user`,
        variant: "destructive",
      });
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl bg-card max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle>Manage Users</DialogTitle>
              {permissions.canCreateUser && (
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingUser(null);
                    setUserModalOpen(true);
                  }}
                >
                  <UserPlus className="w-4 h-4 mr-2" />
                  Add User
                </Button>
              )}
            </div>
          </DialogHeader>

          <div className="space-y-2 mt-4">
            {users.map((user) => (
              <div
                key={user.id}
                className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-accent transition-colors group"
              >
                <div className="flex items-center gap-4">
                  <Avatar className="w-10 h-10">
                    <AvatarImage src={user.avatarUrl} />
                    <AvatarFallback className="bg-primary text-primary-foreground">
                      {user.name.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium text-foreground">{user.name}</p>
                    <p className="text-sm text-muted-foreground">{user.email}</p>
                    {user.designation && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {user.designation}
                      </p>
                    )}
                    {user.phoneNumber && (
                      <p className="text-xs text-muted-foreground">
                        {user.phoneNumber}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={roleVariantMap[user.role]}>{user.role}</Badge>
                  {user.status === 'deactivated' && (
                    <Badge variant="outline" className="text-xs">Deactivated</Badge>
                  )}
                  <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleEdit(user)}
                    >
                      <Edit2 className="w-4 h-4" />
                    </Button>
                    {permissions.canDeleteUser && currentUser?.id !== user.id && (
                      <>
                        {user.status === 'deactivated' ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleReactivate(user)}
                            className="text-green-600 hover:text-green-700"
                            title="Reactivate user"
                          >
                            <UserCheck className="w-4 h-4" />
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeactivate(user)}
                            className="text-orange-600 hover:text-orange-700"
                            title="Deactivate user"
                          >
                            <UserX className="w-4 h-4" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDelete(user)}
                          className="text-destructive hover:text-destructive"
                          title="Permanently delete user"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <UserModal
        open={userModalOpen}
        onOpenChange={(open) => {
          setUserModalOpen(open);
          if (!open) {
            setEditingUser(null);
          }
        }}
        user={editingUser}
      />

      <AlertDialog
        open={!!actionUser && !!actionType}
        onOpenChange={(open) => {
          if (!open) {
            setActionUser(null);
            setActionType(null);
            setReason("");
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {actionType === 'deactivate' && 'Deactivate User'}
              {actionType === 'delete' && 'Delete User'}
              {actionType === 'reactivate' && 'Reactivate User'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {actionType === 'deactivate' && (
                <>
                  Are you sure you want to deactivate {actionUser?.name}? The user will not be able to access the system. 
                  This action will be logged in the audit trail.
                </>
              )}
              {actionType === 'delete' && (
                <>
                  Are you sure you want to permanently delete {actionUser?.name}? This action cannot be undone. 
                  All tickets assigned to this user will be unassigned. This action will be logged in the audit trail.
                </>
              )}
              {actionType === 'reactivate' && (
                <>
                  Are you sure you want to reactivate {actionUser?.name}? The user will regain access to the system.
                  This action will be logged in the audit trail.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-4 py-4">
            {(actionType === 'deactivate' || actionType === 'delete') && (
              <div className="space-y-2">
                <Label htmlFor="reason">Reason (Optional but Recommended)</Label>
                <Textarea
                  id="reason"
                  placeholder="e.g., Employee left the organization on [date]"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                />
                <p className="text-xs text-muted-foreground">
                  Providing a reason helps maintain a clear audit trail.
                </p>
              </div>
            )}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmAction} 
              className={
                actionType === 'delete' 
                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  : actionType === 'reactivate'
                  ? "bg-green-600 text-white hover:bg-green-700"
                  : "bg-orange-600 text-white hover:bg-orange-700"
              }
            >
              {actionType === 'deactivate' && 'Deactivate'}
              {actionType === 'delete' && 'Delete Permanently'}
              {actionType === 'reactivate' && 'Reactivate'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

