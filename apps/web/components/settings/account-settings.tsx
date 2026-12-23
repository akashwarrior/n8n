"use client"

import { useRef, useState } from "react"
import { toast } from "sonner"
import { changeEmail, changePassword, updateUser } from "@/lib/auth-client"
import { initials } from "@/lib/format"
import type { SidebarUser } from "@/components/shell/nav-user"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const AVATAR_SIZE = 160

// Avatars are stored inline with the user record, so shrink them first.
async function toAvatarDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const side = Math.min(bitmap.width, bitmap.height)
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = AVATAR_SIZE
  canvas
    .getContext("2d")!
    .drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      AVATAR_SIZE,
      AVATAR_SIZE
    )
  bitmap.close()
  return canvas.toDataURL("image/jpeg", 0.85)
}

type AccountSettingsProps = {
  user: SidebarUser
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AccountSettings({
  user,
  open,
  onOpenChange,
}: AccountSettingsProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        {open && (
          <AccountForm user={user} onClose={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  )
}

function AccountForm({
  user,
  onClose,
}: {
  user: SidebarUser
  onClose: () => void
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState(user.name)
  const [email, setEmail] = useState(user.email)
  const [image, setImage] = useState<string | null>(user.image ?? null)
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")

  const profileChanged =
    name.trim() !== user.name || image !== (user.image ?? null)
  const emailChanged = email.trim() !== user.email
  const passwordChanged = Boolean(
    currentPassword || newPassword || confirmPassword
  )
  const hasChanges = profileChanged || emailChanged || passwordChanged

  const handleImage = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file")
      return
    }
    try {
      setImage(await toAvatarDataUrl(file))
    } catch {
      toast.error("That image could not be read")
    }
  }

  const validate = (): string | null => {
    if (!name.trim()) return "Enter your name"
    if (!EMAIL_PATTERN.test(email.trim())) return "Enter a valid email address"
    if (!passwordChanged) return null
    if (!currentPassword) return "Enter your current password"
    if (newPassword.length < 8)
      return "New password must be at least 8 characters"
    if (newPassword !== confirmPassword) return "The new passwords do not match"
    return null
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const problem = validate()
    if (problem) {
      toast.error(problem)
      return
    }

    setSaving(true)
    try {
      const requests: Promise<{ error: { message?: string } | null }>[] = []
      if (profileChanged) {
        requests.push(updateUser({ name: name.trim(), image }))
      }
      if (emailChanged) {
        requests.push(changeEmail({ newEmail: email.trim() }))
      }
      if (passwordChanged) {
        requests.push(
          changePassword({
            currentPassword,
            newPassword,
            revokeOtherSessions: true,
          })
        )
      }

      const failed = (await Promise.all(requests)).find((r) => r.error)
      if (failed?.error) {
        throw new Error(failed.error.message || "Could not update your account")
      }

      toast.success("Account updated")
      onClose()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update your account"
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-6">
      <DialogHeader>
        <DialogTitle>Account</DialogTitle>
        <DialogDescription>Your profile and sign-in details.</DialogDescription>
      </DialogHeader>

      <section className="grid gap-4">
        <div className="flex items-center gap-4">
          <Avatar className="size-14">
            <AvatarImage src={image || undefined} alt="" />
            <AvatarFallback className="bg-tint-pink text-base text-tint-foreground">
              {initials(name)}
            </AvatarFallback>
          </Avatar>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInput.current?.click()}
            >
              Upload photo
            </Button>
            {image && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setImage(null)}
              >
                Remove
              </Button>
            )}
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImage}
            />
          </div>
        </div>

        <Field>
          <FieldLabel htmlFor="account-name">Name</FieldLabel>
          <Input
            id="account-name"
            value={name}
            maxLength={100}
            autoComplete="name"
            onChange={(event) => setName(event.target.value)}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="account-email">Email</FieldLabel>
          <Input
            id="account-email"
            type="email"
            value={email}
            autoComplete="email"
            disabled={user.emailVerified}
            onChange={(event) => setEmail(event.target.value)}
          />
          {user.emailVerified && (
            <FieldDescription>
              This address is verified by your sign-in provider and cannot be
              changed here.
            </FieldDescription>
          )}
        </Field>
      </section>

      <section className="grid gap-4 border-t pt-5">
        <p className="text-sm font-medium">Change password</p>
        <Field>
          <FieldLabel htmlFor="account-current-password">
            Current password
          </FieldLabel>
          <Input
            id="account-current-password"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="account-new-password">New password</FieldLabel>
            <Input
              id="account-new-password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="account-confirm-password">Confirm</FieldLabel>
            <Input
              id="account-confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              aria-invalid={
                Boolean(confirmPassword) && confirmPassword !== newPassword
              }
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </Field>
        </div>
      </section>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={saving}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={saving || !hasChanges}>
          {saving && <Spinner />}
          Save changes
        </Button>
      </DialogFooter>
    </form>
  )
}
