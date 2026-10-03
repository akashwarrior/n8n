"use client";

import { AlertTriangle, KeyRound, Plus, Settings } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Separator } from "@/components/ui/separator";
import { api, Credentials } from "@/lib/api-client";
import { ProviderType } from "@n8n/actions/types";
import { projectIdAtom } from "@/store/workflow-store";
import { useAtomValue } from "jotai";
import { CredentialsFormDialog } from "../credentials-form-dialog";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type CredentialsSelectorProps = {
  credentialType: ProviderType;
  value: string;
  onChange: (credentialId: string) => void;
  onOpenSettings: () => void;
  label?: string;
  disabled?: boolean;
};

export function CredentialsSelector({
  credentialType,
  value,
  onChange,
  onOpenSettings,
  label,
  disabled,
}: CredentialsSelectorProps) {
  const projectId = useAtomValue(projectIdAtom);
  const [credentials, setCredentials] = useState<Credentials[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewDialog, setShowNewDialog] = useState(false);
  const displayLabel = label || "Credentials";

  const loadCredentials = useCallback(async () => {
    if (!projectId) {
      setCredentials([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const credentials = await api.credential.getAll({
        projectId,
        type: credentialType,
      });
      setCredentials(credentials);

      if (credentials.length === 1 && !value) {
        onChange(credentials[0].id);
      }
    } catch (error) {
      console.error("Failed to load credentials:", error);
    } finally {
      setLoading(false);
    }
  }, [credentialType, onChange, projectId, value]);

  useEffect(() => {
    loadCredentials();
  }, [loadCredentials]);

  const handleValueChange = (newValue: string) => {
    if (newValue === "new_credentials") {
      setShowNewDialog(true);
    } else if (newValue === "manage_credentials") {
      onOpenSettings();
    } else {
      onChange(newValue);
    }
  };

  const handleNewCredentialCreated = async (credentialId: string) => {
    await loadCredentials();
    onChange(credentialId);
    setShowNewDialog(false);
  };

  const hasValue = !!value;
  const hasNoCredentials = !loading && credentials.length === 0;
  const showWarning = !hasValue || hasNoCredentials;

  if (loading) {
    return (
      <div className="space-y-2">
        <Label className="text-xs font-medium flex items-center gap-1.5">
          <KeyRound className="size-3" />
          {displayLabel}
          <span className="text-destructive">*</span>
        </Label>
        <Select disabled value="">
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Loading..." />
          </SelectTrigger>
        </Select>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Label className="text-xs font-medium flex items-center gap-1.5">
        <KeyRound className="size-3" />
        {displayLabel}
        <span className="text-destructive">*</span>
      </Label>

      <Select
        disabled={disabled}
        onValueChange={handleValueChange}
        value={value}
      >
        <SelectTrigger
          className={cn(
            "w-full",
            showWarning && "border-orange-500/50 focus:border-orange-500"
          )}
        >
          {hasNoCredentials ? (
            <div className="flex items-center gap-2 text-orange-600 dark:text-orange-400">
              <AlertTriangle className="size-3.5" />
              <span>No credentials selected</span>
            </div>
          ) : hasValue ? (
            <SelectValue />
          ) : (
            <div className="flex items-center gap-2 text-orange-600 dark:text-orange-400">
              <AlertTriangle className="size-3.5" />
              <span>Select credentials...</span>
            </div>
          )}
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="new_credentials">
            <div className="flex items-center gap-2">
              <Plus className="size-3.5" />
              Add New Credentials
            </div>
          </SelectItem>
          <SelectItem value="manage_credentials">
            <div className="flex items-center gap-2">
              <Settings className="size-3.5" />
              Manage Credentials
            </div>
          </SelectItem>
          {credentials.length > 0 && <Separator className="my-1" />}
          {credentials.map((credential) => (
            <SelectItem key={credential.id} value={credential.id}>
              <div className="flex items-center gap-2">
                <KeyRound className="size-3.5" />
                {credential.name}
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {showWarning && (
        <p className="text-xs text-muted-foreground">
          {hasNoCredentials
            ? "Create credentials to connect this action to external services."
            : "Select credentials to authenticate this action."}
        </p>
      )}

      <CredentialsFormDialog
        mode="create"
        onClose={() => setShowNewDialog(false)}
        onSuccess={handleNewCredentialCreated}
        open={showNewDialog}
        credentials={{ type: credentialType }}
      />
    </div>
  );
}
