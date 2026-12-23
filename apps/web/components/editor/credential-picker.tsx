"use client"

import { useState } from "react"
import { useAtomValue } from "jotai"
import { KeyRound, Plus } from "lucide-react"
import { findProvider, type ProviderId } from "@n8n/actions"
import { credentialsAtom } from "@/store/workflow-store"
import { CredentialFormDialog } from "@/components/credentials/credential-form-dialog"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const NONE = "__none__"
const CREATE = "__create__"

type CredentialPickerProps = {
  id: string
  projectId: string
  provider: ProviderId
  required: boolean
  label?: string
  description?: string
  value: string
  onChange: (credentialId: string) => void
}

export function CredentialPicker({
  id,
  projectId,
  provider,
  required,
  label,
  description,
  value,
  onChange,
}: CredentialPickerProps) {
  const [creating, setCreating] = useState(false)
  const all = useAtomValue(credentialsAtom)
  const isLoading = all === null
  const credentials = (all ?? []).filter((item) => item.provider === provider)
  const providerMeta = findProvider(provider)
  const missing =
    Boolean(value) && !isLoading && !credentials.some((c) => c.id === value)
  const emptyRequired = required && !value && !isLoading
  const invalid = missing || emptyRequired

  const items = [
    ...(!required ? [{ value: NONE, label: "No authentication" }] : []),
    ...credentials.map((credential) => ({
      value: credential.id,
      label: credential.name,
    })),
    {
      value: CREATE,
      label: `New ${providerMeta?.label ?? "service"} credential`,
    },
  ]

  const selectedValue = missing ? null : value || (required ? null : NONE)

  return (
    <Field data-invalid={invalid || undefined}>
      <FieldLabel htmlFor={id}>
        {label ?? "Credential"}
        {!required && (
          <span className="font-normal text-muted-foreground">Optional</span>
        )}
      </FieldLabel>
      <Select
        disabled={isLoading}
        value={selectedValue}
        items={items}
        onValueChange={(next) => {
          if (next === CREATE) setCreating(true)
          else onChange(!next || next === NONE ? "" : next)
        }}
      >
        <SelectTrigger
          id={id}
          aria-invalid={invalid || undefined}
          className="w-full"
        >
          <SelectValue
            placeholder={
              isLoading
                ? "Loading…"
                : missing
                  ? "Missing credential"
                  : required
                    ? `Select a ${providerMeta?.label ?? ""} credential`
                    : "No authentication"
            }
          />
        </SelectTrigger>
        <SelectContent>
          {!required && (
            <SelectItem value={NONE}>
              <span className="text-muted-foreground">No authentication</span>
            </SelectItem>
          )}
          {credentials.map((credential) => (
            <SelectItem key={credential.id} value={credential.id}>
              <KeyRound />
              {credential.name}
            </SelectItem>
          ))}
          {(credentials.length > 0 || !required) && <SelectSeparator />}
          <SelectItem value={CREATE}>
            <Plus />
            New {providerMeta?.label} credential
          </SelectItem>
        </SelectContent>
      </Select>
      {missing ? (
        <FieldError>
          The selected credential was deleted. Choose or create another before
          running this workflow.
        </FieldError>
      ) : emptyRequired ? (
        <FieldError>
          A {providerMeta?.label} credential is required to run this step.
        </FieldError>
      ) : (
        <FieldDescription>
          {value
            ? "Encrypted at rest and injected when this step runs."
            : (description ??
              "Select an existing credential or create a new one.")}
        </FieldDescription>
      )}

      <CredentialFormDialog
        open={creating}
        onOpenChange={setCreating}
        projectId={projectId}
        lockedProvider={provider}
        onSaved={(credential) => onChange(credential.id)}
      />
    </Field>
  )
}
