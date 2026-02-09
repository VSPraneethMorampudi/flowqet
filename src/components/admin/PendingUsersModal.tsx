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
import { Check, X, UserCheck } from "lucide-react";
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

interface PendingUsersModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PendingUsersModal({ open, onOpenChange }: PendingUsersModalProps) {
  const { users, approveUser } = useApp();
  const [approvingUserId, setApprovingUserId] = useState<string | null>(null);

  const pendingUsers = users.filter((u) => u.status === "pending");

  const handleApprove = (userId: string) => {
    setApprovingUserId(userId);
  };

  const confirmApprove = async () => {
    if (approvingUserId) {
      await approveUser(approvingUserId);
      setApprovingUserId(null);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl bg-card max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle className="flex items-center gap-2">
                <UserCheck className="w-5 h-5" />
                Pending User Approvals
              </DialogTitle>
              <Badge variant="secondary">{pendingUsers.length} pending</Badge>
            </div>
          </DialogHeader>

          {pendingUsers.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <UserCheck className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <p className="text-lg font-medium">No pending approvals</p>
              <p className="text-sm">All users have been approved.</p>
            </div>
          ) : (
            <div className="space-y-2 mt-4">
              {pendingUsers.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-accent transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <Avatar className="w-12 h-12">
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
                      <p className="text-xs text-muted-foreground mt-1">
                        Signed up: {new Date(user.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">
                      Pending
                    </Badge>
                    <Button
                      size="sm"
                      onClick={() => handleApprove(user.id)}
                      className="bg-green-500 hover:bg-green-600"
                    >
                      <Check className="w-4 h-4 mr-2" />
                      Approve
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!approvingUserId}
        onOpenChange={(open) => !open && setApprovingUserId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Approve User</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to approve this user? They will be able to
              sign in and access the system.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmApprove}
              className="bg-green-500 hover:bg-green-600"
            >
              Approve
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

