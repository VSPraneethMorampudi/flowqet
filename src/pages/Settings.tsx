import { useState, useEffect } from "react";
import { useApp } from "@/context/AppContext";
import { Role } from "@/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { User, Bell, Palette, Shield, Edit2, Lock } from "lucide-react";
import { ProfileEditModal } from "@/components/profile/ProfileEditModal";
import { ChangePasswordModal } from "@/components/profile/ChangePasswordModal";
import { InstallAppButton } from "@/components/InstallAppButton";
import { apiService } from "@/lib/api";
import { toast } from "sonner";

const roleVariantMap = {
  Admin: "admin" as const,
  Auditor: "secondary" as const,
  Manager: "manager" as const,
  TeamLead: "teamlead" as const,
  Member: "member" as const,
};

export default function Settings() {
  const { currentRole, dispatch, getCurrentUser } = useApp();
  const currentUser = getCurrentUser();
  const roles: Role[] = ["Admin", "Auditor", "Manager", "TeamLead", "Member"];
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [changePasswordModalOpen, setChangePasswordModalOpen] = useState(false);
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState(
    currentUser?.emailNotificationsEnabled !== false
  );

  // Update state when currentUser changes
  useEffect(() => {
    if (currentUser) {
      setEmailNotificationsEnabled(currentUser.emailNotificationsEnabled !== false);
    }
  }, [currentUser]);

  // Update email notifications preference
  const handleEmailNotificationsToggle = async (enabled: boolean) => {
    if (!currentUser) return;
    
    setEmailNotificationsEnabled(enabled);
    
    try {
      const updatedUser = {
        ...currentUser,
        emailNotificationsEnabled: enabled,
      };
      await apiService.updateUser(updatedUser);
      dispatch({ type: "UPDATE_USER", payload: updatedUser });
      toast.success(enabled ? "Email notifications enabled" : "Email notifications disabled");
    } catch (error: any) {
      console.error("Error updating email notification preference:", error);
      toast.error("Failed to update notification preference");
      // Revert on error
      setEmailNotificationsEnabled(!enabled);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-semibold text-foreground">Settings</h2>
        <p className="text-muted-foreground">Manage your account preferences</p>
      </div>

      {/* Profile Section */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-center gap-2 mb-6">
          <User className="w-5 h-5 text-muted-foreground" />
          <h3 className="font-semibold text-foreground">Profile</h3>
        </div>

        <div className="flex items-start gap-6 mb-6">
          <div className="relative">
            <Avatar className="w-20 h-20">
              <AvatarImage src={currentUser?.avatarUrl} />
              <AvatarFallback className="text-2xl bg-primary text-primary-foreground">
                {currentUser?.name.charAt(0)}
              </AvatarFallback>
            </Avatar>
            <Button
              size="sm"
              variant="secondary"
              className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full p-0"
              onClick={() => setProfileModalOpen(true)}
            >
              <Edit2 className="w-3 h-3" />
            </Button>
          </div>
          <div className="flex-1 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  value={currentUser?.name}
                  className="bg-background"
                  readOnly
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  value={currentUser?.email}
                  className="bg-background"
                  readOnly
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="designation">Designation</Label>
                <Input
                  id="designation"
                  value={currentUser?.designation || ""}
                  className="bg-background"
                  readOnly
                  placeholder="Not set"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phoneNumber">Phone Number</Label>
                <Input
                  id="phoneNumber"
                  value={currentUser?.phoneNumber || ""}
                  className="bg-background"
                  readOnly
                  placeholder="Not set"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Role:</span>
              <Badge variant={roleVariantMap[currentUser?.role || "Member"]}>
                {currentUser?.role}
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setProfileModalOpen(true)}>
            <Edit2 className="w-4 h-4 mr-2" />
            Edit Profile
          </Button>
          <Button variant="outline" onClick={() => setChangePasswordModalOpen(true)}>
            <Lock className="w-4 h-4 mr-2" />
            Change Password
          </Button>
        </div>
      </div>

      {/* Change Password Section */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-center gap-2 mb-6">
          <Lock className="w-5 h-5 text-muted-foreground" />
          <h3 className="font-semibold text-foreground">Password</h3>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          Change your password securely with email verification. A verification code will be sent to your email address.
        </p>
        <Button variant="outline" onClick={() => setChangePasswordModalOpen(true)}>
          <Lock className="w-4 h-4 mr-2" />
          Change Password
        </Button>
      </div>

      {/* Role Switch (Demo Only - Admin Only) */}
      {currentUser?.role === 'Admin' && (
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-center gap-2 mb-6">
          <Shield className="w-5 h-5 text-muted-foreground" />
          <h3 className="font-semibold text-foreground">Role Switcher</h3>
          <Badge variant="secondary" className="text-xs">Demo Only</Badge>
            <Badge variant="admin" className="text-xs">Admin Only</Badge>
        </div>

        <p className="text-sm text-muted-foreground mb-4">
            Switch between roles to preview different dashboard views. This is for demonstration purposes only and is only available to Administrators.
        </p>

        <div className="space-y-2">
          <Label>Current Role</Label>
          <Select
            value={currentRole}
            onValueChange={(value) => dispatch({ type: "SET_ROLE", payload: value as Role })}
          >
            <SelectTrigger className="w-48 bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-popover">
              {roles.map((role) => (
                <SelectItem key={role} value={role}>
                  <div className="flex items-center gap-2">
                    <Badge variant={roleVariantMap[role]}>{role}</Badge>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      )}

      {/* Notifications */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-center gap-2 mb-6">
          <Bell className="w-5 h-5 text-muted-foreground" />
          <h3 className="font-semibold text-foreground">Notifications</h3>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-foreground">Email notifications</p>
              <p className="text-sm text-muted-foreground">
                Receive email updates about your tickets, comments, and assignments
              </p>
            </div>
            <Switch 
              checked={emailNotificationsEnabled}
              onCheckedChange={handleEmailNotificationsToggle}
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-foreground">Push notifications</p>
              <p className="text-sm text-muted-foreground">
                Get notified in your browser
              </p>
            </div>
            <Switch defaultChecked />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-foreground">Weekly digest</p>
              <p className="text-sm text-muted-foreground">
                Receive a weekly summary of your activity
              </p>
            </div>
            <Switch />
          </div>
        </div>
      </div>

      {/* Appearance */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-center gap-2 mb-6">
          <Palette className="w-5 h-5 text-muted-foreground" />
          <h3 className="font-semibold text-foreground">Appearance</h3>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-foreground">Dark mode</p>
              <p className="text-sm text-muted-foreground">
                Toggle dark mode appearance
              </p>
            </div>
            <Switch />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-foreground">Compact view</p>
              <p className="text-sm text-muted-foreground">
                Use a more compact layout
              </p>
            </div>
            <Switch />
          </div>
        </div>
      </div>

      {/* Install App Section */}
      <div className="bg-card border border-border rounded-xl p-6">
        <InstallAppButton />
      </div>

      <ProfileEditModal
        open={profileModalOpen}
        onOpenChange={setProfileModalOpen}
      />

      <ChangePasswordModal
        open={changePasswordModalOpen}
        onOpenChange={setChangePasswordModalOpen}
      />
    </div>
  );
}
