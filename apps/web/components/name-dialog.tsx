"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

type NameDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  initialName?: string
  submitLabel?: string
  maxLength?: number
  onSubmit: (name: string) => Promise<unknown>
}

export function NameDialog(props: NameDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {props.open && <NameForm {...props} />}
      </DialogContent>
    </Dialog>
  )
}

function NameForm({
  onOpenChange,
  title,
  description,
  initialName = "",
  submitLabel = "Save",
  maxLength = 255,
  onSubmit,
}: NameDialogProps) {
  const [name, setName] = useState(initialName)
  const [pending, setPending] = useState(false)
  const trimmed = name.trim()

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!trimmed || pending) return

    setPending(true)
    try {
      await onSubmit(trimmed)
      onOpenChange(false)
    } catch {
      // The caller reports the failure; keep the dialog open to retry.
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-5">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description && <DialogDescription>{description}</DialogDescription>}
      </DialogHeader>
      <Field>
        <FieldLabel htmlFor="name-dialog-input">Name</FieldLabel>
        <Input
          id="name-dialog-input"
          autoFocus
          value={name}
          maxLength={maxLength}
          disabled={pending}
          onChange={(event) => setName(event.target.value)}
          onFocus={(event) => event.target.select()}
        />
      </Field>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => onOpenChange(false)}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={!trimmed || pending}>
          {pending && <Spinner />}
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  )
}
