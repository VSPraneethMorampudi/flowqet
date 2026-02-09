import { useState, useEffect, useRef } from "react";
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Check, Edit2, Upload, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiService } from "@/lib/api";
import { toast } from "sonner";

interface ProfileEditModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// Predefined avatar gallery using DiceBear API with different styles
const avatarGallery = [
  { id: "avataaars-1", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Alex", name: "Alex" },
  { id: "avataaars-2", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Sarah", name: "Sarah" },
  { id: "avataaars-3", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Mike", name: "Mike" },
  { id: "avataaars-4", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Emily", name: "Emily" },
  { id: "avataaars-5", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=James", name: "James" },
  { id: "avataaars-6", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Lisa", name: "Lisa" },
  { id: "avataaars-7", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=David", name: "David" },
  { id: "avataaars-8", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Anna", name: "Anna" },
  { id: "avataaars-9", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=John", name: "John" },
  { id: "avataaars-10", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Maria", name: "Maria" },
  { id: "avataaars-11", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Tom", name: "Tom" },
  { id: "avataaars-12", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Emma", name: "Emma" },
  { id: "avataaars-13", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Chris", name: "Chris" },
  { id: "avataaars-14", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Sophia", name: "Sophia" },
  { id: "avataaars-15", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Ryan", name: "Ryan" },
  { id: "avataaars-16", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Olivia", name: "Olivia" },
  { id: "avataaars-17", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Daniel", name: "Daniel" },
  { id: "avataaars-18", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Isabella", name: "Isabella" },
  { id: "avataaars-19", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Michael", name: "Michael" },
  { id: "avataaars-20", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Ava", name: "Ava" },
  { id: "avataaars-21", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=William", name: "William" },
  { id: "avataaars-22", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Mia", name: "Mia" },
  { id: "avataaars-23", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Benjamin", name: "Benjamin" },
  { id: "avataaars-24", url: "https://api.dicebear.com/7.x/avataaars/svg?seed=Charlotte", name: "Charlotte" },
];

export function ProfileEditModal({ open, onOpenChange }: ProfileEditModalProps) {
  const { getCurrentUser, dispatch } = useApp();
  const currentUser = getCurrentUser();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    designation: "",
    phoneNumber: "",
    avatarUrl: "",
  });
  const [errors, setErrors] = useState<{ name?: string; email?: string; phoneNumber?: string }>({});
  const [showAvatarGallery, setShowAvatarGallery] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open && currentUser) {
      setFormData({
        name: currentUser.name || "",
        email: currentUser.email || "",
        designation: currentUser.designation || "",
        phoneNumber: currentUser.phoneNumber || "",
        avatarUrl: currentUser.avatarUrl || "",
      });
      setErrors({});
      setShowAvatarGallery(false);
      setPreviewUrl(null);
    }
  }, [open, currentUser]);

  // Clean up preview URL when component unmounts
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      toast.error('Invalid file type. Please upload a JPEG, PNG, GIF, or WebP image.');
      return;
    }

    // Validate file size (max 5MB)
    const maxSize = 5 * 1024 * 1024; // 5MB
    if (file.size > maxSize) {
      toast.error('File size exceeds 5MB limit. Please choose a smaller image.');
      return;
    }

    // Create preview
    const preview = URL.createObjectURL(file);
    setPreviewUrl(preview);

    // Upload file
    setUploading(true);
    try {
      const uploadedUrl = await apiService.uploadProfileImage(file);
      setFormData({ ...formData, avatarUrl: uploadedUrl });
      toast.success('Profile image uploaded successfully');
    } catch (error: any) {
      console.error('Error uploading image:', error);
      toast.error(error.message || 'Failed to upload image. Please try again.');
      setPreviewUrl(null);
    } finally {
      setUploading(false);
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveImage = () => {
    setPreviewUrl(null);
    setFormData({ ...formData, avatarUrl: '' });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    // Validation
    const newErrors: { name?: string; email?: string; phoneNumber?: string } = {};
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

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    if (!currentUser) return;

    // Update user profile
    const updatedUser = {
      ...currentUser,
      name: formData.name.trim(),
      email: formData.email.trim(),
      designation: formData.designation.trim() || undefined,
      phoneNumber: formData.phoneNumber.trim() || undefined,
      avatarUrl: formData.avatarUrl || currentUser.avatarUrl,
    };

    try {
      await apiService.updateUser(updatedUser);
      dispatch({ type: "UPDATE_USER", payload: updatedUser });
      onOpenChange(false);
      toast.success('Profile updated successfully');
    } catch (error: any) {
      console.error('Error updating profile:', error);
      toast.error(error.message || 'Failed to update profile. Please try again.');
    }
  };

  const handleClose = (open: boolean) => {
    if (!open && currentUser) {
      // Reset form when closing
      setFormData({
        name: currentUser.name || "",
        email: currentUser.email || "",
        designation: currentUser.designation || "",
        phoneNumber: currentUser.phoneNumber || "",
        avatarUrl: currentUser.avatarUrl || "",
      });
      setErrors({});
    }
    onOpenChange(open);
  };

  if (!currentUser) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl bg-card max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Profile</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Current Avatar Preview */}
          <div className="flex flex-col items-center gap-4 py-4 border-b border-border">
            <div className="relative group">
              <Avatar className="w-24 h-24 ring-2 ring-transparent group-hover:ring-primary/50 transition-all">
                <AvatarImage src={previewUrl || formData.avatarUrl} />
                <AvatarFallback className="text-3xl bg-primary text-primary-foreground">
                  {formData.name.charAt(0) || currentUser.name.charAt(0)}
                </AvatarFallback>
              </Avatar>
              {uploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 rounded-full">
                  <Loader2 className="w-6 h-6 text-white animate-spin" />
                </div>
              )}
            </div>
            
            <div className="flex flex-col items-center gap-2 w-full max-w-xs">
              <div className="flex gap-2 w-full">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="flex-1"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  {uploading ? "Uploading..." : "Upload Image"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAvatarGallery(!showAvatarGallery)}
                  disabled={uploading}
                  className="flex-1"
                >
                  <Edit2 className="w-4 h-4 mr-2" />
                  Choose Avatar
                </Button>
              </div>
              {(previewUrl || formData.avatarUrl) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRemoveImage}
                  disabled={uploading}
                  className="text-destructive hover:text-destructive"
                >
                  <X className="w-4 h-4 mr-2" />
                  Remove Image
                </Button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
                onChange={handleFileSelect}
                className="hidden"
              />
              <p className="text-xs text-muted-foreground text-center">
                Max 5MB. JPEG, PNG, GIF, or WebP
              </p>
            </div>
          </div>

          {/* Avatar Gallery */}
          {showAvatarGallery && (
            <div className="space-y-3 animate-in fade-in slide-in-from-top-2">
              <Label>Choose Avatar</Label>
              <ScrollArea className="h-64 w-full rounded-lg border border-border p-4">
                <div className="grid grid-cols-6 gap-3">
                  {avatarGallery.map((avatar) => (
                    <button
                      key={avatar.id}
                      type="button"
                      onClick={() => {
                        setFormData({ ...formData, avatarUrl: avatar.url });
                        setShowAvatarGallery(false);
                      }}
                      className={cn(
                        "relative aspect-square rounded-lg border-2 transition-all hover:scale-105",
                        formData.avatarUrl === avatar.url
                          ? "border-primary ring-2 ring-primary/20"
                          : "border-border hover:border-primary/50"
                      )}
                    >
                      <img
                        src={avatar.url}
                        alt={avatar.name}
                        className="w-full h-full rounded-lg object-cover"
                      />
                      {formData.avatarUrl === avatar.url && (
                        <div className="absolute inset-0 flex items-center justify-center bg-primary/20 rounded-lg">
                          <Check className="w-6 h-6 text-primary" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </ScrollArea>
            </div>
          )}

          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="profile-name">Name *</Label>
            <Input
              id="profile-name"
              value={formData.name}
              onChange={(e) => {
                setFormData({ ...formData, name: e.target.value });
                setErrors({ ...errors, name: undefined });
              }}
              placeholder="Enter your name"
              className={`bg-background ${errors.name ? "border-destructive" : ""}`}
              required
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name}</p>
            )}
          </div>

          {/* Email */}
          <div className="space-y-2">
            <Label htmlFor="profile-email">Email *</Label>
            <Input
              id="profile-email"
              type="email"
              value={formData.email}
              onChange={(e) => {
                setFormData({ ...formData, email: e.target.value });
                setErrors({ ...errors, email: undefined });
              }}
              placeholder="your.email@example.com"
              className={`bg-background ${errors.email ? "border-destructive" : ""}`}
              required
            />
            {errors.email && (
              <p className="text-sm text-destructive">{errors.email}</p>
            )}
          </div>

          {/* Designation */}
          <div className="space-y-2">
            <Label htmlFor="profile-designation">Designation</Label>
            <Input
              id="profile-designation"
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
            <Label htmlFor="profile-phone">Phone Number</Label>
            <Input
              id="profile-phone"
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

          {/* Role (Read-only) */}
          <div className="space-y-2">
            <Label>Role</Label>
            <div className="p-3 bg-muted rounded-lg">
              <Badge variant={currentUser.role === "Admin" ? "admin" : currentUser.role === "Manager" ? "manager" : currentUser.role === "TeamLead" ? "teamlead" : "member"}>
                {currentUser.role}
              </Badge>
              <p className="text-xs text-muted-foreground mt-1">
                Role cannot be changed from profile settings
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleClose(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              Save Changes
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

