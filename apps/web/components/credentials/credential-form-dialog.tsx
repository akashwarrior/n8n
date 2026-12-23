"use client"

import { useState } from "react"
import { toast } from "sonner"
import {
  CREDENTIAL_PROVIDERS,
  findProvider,
  getCredentialDefaults,
  isFieldVisible,
  type ProviderId,
} from "@n8n/actions"
import { api, revalidateApi, type CredentialItem } from "@/lib/api-client"
import { ActionIcon } from "@/components/action-icon"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

type CredentialFormDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Required when creating. */
  projectId?: string
  /** Pass an existing credential to edit it. */
  credential?: CredentialItem | null
  /** Restricts a new credential to one provider. */
  lockedProvider?: ProviderId
  onSaved?: (credential: CredentialItem) => void
}

export function CredentialFormDialog(props: CredentialFormDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {props.open && <CredentialForm {...props} />}
      </DialogContent>
    </Dialog>
  )
}

function CredentialForm({
  onOpenChange,
  projectId,
  credential,
  lockedProvider,
  onSaved,
}: CredentialFormDialogProps) {
  const isEdit = Boolean(credential)
  const initialProvider: ProviderId =
    credential?.provider ?? lockedProvider ?? CREDENTIAL_PROVIDERS[0]!.id
  const [providerId, setProviderId] = useState<ProviderId>(initialProvider)
  const [name, setName] = useState(credential?.name ?? "")
  const [config, setConfig] = useState<Record<string, string>>(() =>
    isEdit ? {} : getCredentialDefaults(initialProvider)
  )
  const [saving, setSaving] = useState(false)

  const provider = findProvider(providerId)
  const defaults = getCredentialDefaults(providerId)
  const fields = (provider?.credentialFields ?? []).filter((field) =>
    isFieldVisible(field.showWhen, config, defaults)
  )
  const defaultName = `${provider?.label ?? "New"} credentials`

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (saving) return

    const filled: Record<string, string> = {}
    for (const field of fields) {
      const raw = config[field.name] ?? (!isEdit ? defaults[field.name] : "")
      const trimmed = (raw ?? "").trim()
      if (trimmed) filled[field.name] = trimmed
    }

    setSaving(true)
    try {
      let saved: CredentialItem
      if (credential) {
        saved = await api.credentials.update(credential.id, {
          name: name.trim() || defaultName,
          ...(Object.keys(filled).length > 0 && { config: filled }),
        })
      } else {
        if (!projectId) throw new Error("Choose a project first")
        saved = await api.credentials.create({
          name: name.trim() || defaultName,
          provider: providerId,
          projectId,
          config: filled,
        })
      }

      await revalidateApi("/api/credentials")
      toast.success(isEdit ? "Credentials updated" : "Credentials saved")
      onSaved?.(saved)
      onOpenChange(false)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save credentials"
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-5">
      <DialogHeader>
        <DialogTitle>
          {isEdit ? "Edit credentials" : "New credentials"}
        </DialogTitle>
        <DialogDescription>
          {isEdit
            ? "Leave a field blank to keep its current value."
            : "Stored encrypted with the project and used by its workflow steps."}
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-4">
        {!isEdit && (
          <Field>
            <FieldLabel htmlFor="credential-provider">Service</FieldLabel>
            <Select
              value={providerId}
              items={CREDENTIAL_PROVIDERS.map((option) => ({
                value: option.id,
                label: option.label,
              }))}
              disabled={Boolean(lockedProvider)}
              onValueChange={(value) => {
                const next = value as ProviderId
                setProviderId(next)
                setConfig(getCredentialDefaults(next))
              }}
            >
              <SelectTrigger id="credential-provider" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CREDENTIAL_PROVIDERS.map((option) => (
                  <SelectItem key={option.id} value={option.id}>
                    <ActionIcon provider={option.id} />
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}

        {fields.map((field) => {
          const isRequired = !isEdit && field.required !== false
          const fieldValue =
            config[field.name] ?? (!isEdit ? (defaults[field.name] ?? "") : "")

          return (
            <Field key={field.name}>
              <FieldLabel htmlFor={`credential-${field.name}`}>
                {field.label}
                {field.required === false && (
                  <span className="font-normal text-muted-foreground">
                    Optional
                  </span>
                )}
              </FieldLabel>
              {field.type === "select" ? (
                <Select
                  value={fieldValue}
                  items={field.options}
                  onValueChange={(next) =>
                    setConfig((current) => ({
                      ...current,
                      [field.name]: next ?? "",
                    }))
                  }
                >
                  <SelectTrigger
                    id={`credential-${field.name}`}
                    className="w-full"
                  >
                    <SelectValue
                      placeholder={
                        isEdit ? "Unchanged" : (field.placeholder ?? "Choose…")
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {field.options?.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  id={`credential-${field.name}`}
                  type={field.secret ? "password" : (field.type ?? "text")}
                  autoComplete="off"
                  spellCheck={false}
                  className="font-mono text-[13px]"
                  required={isRequired}
                  maxLength={4000}
                  placeholder={isEdit ? "Unchanged" : field.placeholder}
                  value={config[field.name] ?? ""}
                  onChange={(event) =>
                    setConfig((current) => ({
                      ...current,
                      [field.name]: event.target.value,
                    }))
                  }
                />
              )}
              {field.helpText && (
                <FieldDescription>
                  {field.helpText}
                  {field.helpLink && (
                    <a
                      href={field.helpLink.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline underline-offset-2 hover:text-foreground"
                    >
                      {field.helpLink.text}
                    </a>
                  )}
                </FieldDescription>
              )}
            </Field>
          )
        })}

        <Field>
          <FieldLabel htmlFor="credential-name">Name</FieldLabel>
          <Input
            id="credential-name"
            maxLength={50}
            placeholder={defaultName}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={saving}
          onClick={() => onOpenChange(false)}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Spinner />}
          {isEdit ? "Save changes" : "Save credentials"}
        </Button>
      </DialogFooter>
    </form>
  )
}
