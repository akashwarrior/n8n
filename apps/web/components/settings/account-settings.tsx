"use client";

import { toast } from "sonner";
import type { User } from "better-auth";
import { useState } from "react";
import { Spinner } from "@/components/ui/spinner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { changeEmail, changePassword, updateUser } from "@/lib/auth-client";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  IconEye,
  IconEyeOff,
  IconUser,
  IconMail,
  IconLock,
  IconPhoto,
} from "@tabler/icons-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type AccountSettingsProps = {
  user: User;
  children: React.ReactNode;
};

export function AccountSettings({ user, children }: AccountSettingsProps) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [accountName, setAccountName] = useState(user.name);
  const [accountEmail, setAccountEmail] = useState(user.email);
  const [image, setImage] = useState<string | null>(user.image || null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Password visibility toggles
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const hasChanges =
    accountName !== user.name ||
    accountEmail !== user.email ||
    image !== user.image ||
    (newPassword && currentPassword && confirmPassword);

  const saveAccount = async () => {
    try {
      setSaving(true);

      if (!accountName?.trim()) {
        toast.error("Name is required");
        return;
      }

      if (!accountEmail?.trim()) {
        toast.error("Email is required");
        return;
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(accountEmail)) {
        toast.error("Please enter a valid email address");
        return;
      }

      if (newPassword || currentPassword || confirmPassword) {
        if (!currentPassword) {
          toast.error("Current password is required to change password");
          return;
        }
        if (!newPassword) {
          toast.error("New password is required");
          return;
        }
        if (newPassword.length < 8) {
          toast.error("New password must be at least 8 characters");
          return;
        }
        if (newPassword !== confirmPassword) {
          toast.error("Passwords do not match");
          return;
        }
      }

      const promises = [];

      if (accountEmail !== user.email) {
        promises.push(
          changeEmail({
            newEmail: accountEmail,
          }),
        );
      }

      if (accountName !== user.name || image !== user.image) {
        promises.push(
          updateUser({
            name: accountName,
            image: image || undefined,
          }),
        );
      }

      if (newPassword && currentPassword) {
        promises.push(
          changePassword({
            newPassword: newPassword,
            currentPassword: currentPassword,
          }).then(() => {
            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
          }),
        );
      }

      if (promises.length === 0) {
        toast.info("No changes to save");
        return;
      }

      await Promise.all(promises);

      toast.success("Account settings updated successfully");
      setOpen(false);
    } catch (error) {
      console.error("Error saving account settings:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to update account settings",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Image must be less than 5MB");
        return;
      }

      // Validate file type
      if (!file.type.startsWith("image/")) {
        toast.error("File must be an image");
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const getInitials = (name: string) => {
    return (
      name
        ?.split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2) || "U"
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto p-0">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle className="text-xl font-semibold">
            Account Settings
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Manage your account information and security settings
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 px-6 py-5">
          {/* Profile Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-md bg-primary/10">
                <IconUser className="size-4 text-primary" />
              </div>
              <div>
                <h3 className="text-sm font-semibold">Profile</h3>
                <p className="text-xs text-muted-foreground">
                  Your photo and personal details
                </p>
              </div>
            </div>

            {/* Avatar Upload */}
            <div className="flex items-start gap-4 rounded-lg border bg-card p-4">
              <Avatar className="size-16 border-2 shadow-sm">
                <AvatarImage src={image || undefined} alt={accountName} />
                <AvatarFallback className="text-base font-semibold">
                  {getInitials(accountName)}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-1 flex-col gap-2">
                <div className="flex gap-2">
                  <Label htmlFor="avatar-upload" className="cursor-pointer">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5"
                      asChild
                    >
                      <span>
                        <IconPhoto className="size-3.5" />
                        Upload Photo
                      </span>
                    </Button>
                    <input
                      id="avatar-upload"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageChange}
                    />
                  </Label>
                  {image && image !== user.image && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setImage(user.image || null)}
                      className="h-8 text-xs"
                    >
                      Reset
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  JPG, PNG or GIF. Max 5MB
                </p>
              </div>
            </div>

            {/* Name Field */}
            <div className="space-y-2">
              <Label
                htmlFor="accountName"
                className="flex items-center gap-1.5 text-xs font-medium"
              >
                <IconUser className="size-3.5 text-muted-foreground" />
                Display Name
              </Label>
              <Input
                id="accountName"
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Enter your name"
                value={accountName}
                className="h-9"
              />
            </div>

            {/* Email Field */}
            <div className="space-y-2">
              <Label
                htmlFor="accountEmail"
                className="flex items-center gap-1.5 text-xs font-medium"
              >
                <IconMail className="size-3.5 text-muted-foreground" />
                Email Address
              </Label>
              <Input
                id="accountEmail"
                onChange={(e) => setAccountEmail(e.target.value)}
                placeholder="your.email@example.com"
                type="email"
                value={accountEmail}
                className="h-9"
              />
            </div>
          </div>

          <Separator />

          {/* Password Section */}
          <div className="space-y-4">
            <div className="space-y-3">
              <div className="space-y-2">
                <Label
                  htmlFor="currentPassword"
                  className="flex items-center gap-1.5 text-xs font-medium"
                >
                  <IconLock className="size-3.5 text-muted-foreground" />
                  Current Password
                </Label>
                <div className="relative">
                  <Input
                    id="currentPassword"
                    type={showCurrentPassword ? "text" : "password"}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    value={currentPassword}
                    className="h-9 pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-9 w-10 px-0 hover:bg-transparent"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  >
                    {showCurrentPassword ? (
                      <IconEyeOff className="size-4 text-muted-foreground" />
                    ) : (
                      <IconEye className="size-4 text-muted-foreground" />
                    )}
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="newPassword"
                  className="flex items-center gap-1.5 text-xs font-medium"
                >
                  <IconLock className="size-3.5 text-muted-foreground" />
                  New Password
                </Label>
                <div className="relative">
                  <Input
                    id="newPassword"
                    type={showNewPassword ? "text" : "password"}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    value={newPassword}
                    className="h-9 pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-9 w-10 px-0 hover:bg-transparent"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                  >
                    {showNewPassword ? (
                      <IconEyeOff className="size-4 text-muted-foreground" />
                    ) : (
                      <IconEye className="size-4 text-muted-foreground" />
                    )}
                  </Button>
                </div>
                {newPassword && (
                  <p className="text-xs text-muted-foreground">
                    {newPassword.length < 8 ? (
                      <span className="text-orange-600">
                        Must be at least 8 characters
                      </span>
                    ) : (
                      <span className="text-green-600">Strong password ✓</span>
                    )}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="confirmPassword"
                  className="flex items-center gap-1.5 text-xs font-medium"
                >
                  <IconLock className="size-3.5 text-muted-foreground" />
                  Confirm Password
                </Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    value={confirmPassword}
                    className="h-9 pr-10"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-9 w-10 px-0 hover:bg-transparent"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  >
                    {showConfirmPassword ? (
                      <IconEyeOff className="size-4 text-muted-foreground" />
                    ) : (
                      <IconEye className="size-4 text-muted-foreground" />
                    )}
                  </Button>
                </div>
                {confirmPassword && newPassword && (
                  <p className="text-xs text-muted-foreground">
                    {confirmPassword === newPassword ? (
                      <span className="text-green-600">Passwords match ✓</span>
                    ) : (
                      <span className="text-orange-600">
                        Passwords don&apos;t match
                      </span>
                    )}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="border-t bg-muted/30 px-6 py-4">
          <div className="flex w-full justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline" size="sm" disabled={saving}>
                Cancel
              </Button>
            </DialogClose>

            <Button
              disabled={saving || !hasChanges}
              onClick={saveAccount}
              size="sm"
              className="min-w-24"
            >
              {saving ? (
                <>
                  <Spinner className="mr-1.5 size-3.5" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
