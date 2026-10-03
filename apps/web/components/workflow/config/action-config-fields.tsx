"use client";

import { useMemo } from "react";
import { useAtomValue } from "jotai";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ExpressionAutocomplete } from "@/components/ui/expression-autocomplete";
import { CodeEditor } from "@/components/ui/code-editor";
import { Switch } from "@/components/ui/switch";
import { TimezoneSelect } from "@/components/ui/timezone-select";
import { Button } from "@/components/ui/button";
import type { ActionConfigField } from "@n8n/actions/types";
import { toast } from "sonner";
import { PROVIDERS } from "@n8n/actions";
import { CopyIcon } from "lucide-react";
import { workflowIdAtom } from "@/store/workflow-store";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ConfigListProps = {
  config: Record<string, unknown>;
  actionType?: string;
  actionId?: string;
  disabled: boolean;
  onUpdateConfig: (key: string, value: string) => void;
};

const InputField = ({
  field,
  value,
  onChange,
  disabled,
}: {
  field: ActionConfigField;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) => {
  switch (field.type) {
    case "text":
      return (
        <ExpressionAutocomplete
          id={field.name}
          disabled={disabled}
          placeholder={field.placeholder}
          value={(value as string) || ""}
          onChange={(v) => onChange(v)}
        />
      );
    case "number":
      return (
        <Input
          id={field.name}
          type="number"
          disabled={disabled}
          placeholder={field.placeholder}
          value={(value as string) || ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case "textarea":
      return (
        <ExpressionAutocomplete
          multiline
          id={field.name}
          disabled={disabled}
          placeholder={field.placeholder}
          rows={4}
          value={(value as string) || ""}
          onChange={(v) => onChange(v)}
        />
      );
    case "select":
      return (
        <Select
          disabled={disabled}
          onValueChange={onChange}
          value={(value as string) || (field.default as string) || ""}
        >
          <SelectTrigger className="w-full" id={field.name}>
            <SelectValue placeholder="Select..." />
          </SelectTrigger>
          <SelectContent>
            {field.options?.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    case "checkbox":
      return (
        <div className="flex items-center space-x-2">
          <Switch
            id={field.name}
            disabled={disabled}
            checked={(value === "true" ? true : false) || false}
            onCheckedChange={(v) => onChange(v ? "true" : "false")}
          />
          <Label htmlFor={field.name} className="text-sm">
            {field.label}
          </Label>
        </div>
      );
    case "json":
    case "code":
      return (
        <div className="overflow-hidden rounded-lg border">
          <CodeEditor
            language={field.type === "json" ? "json" : "javascript"}
            onChange={(v) => onChange(v || "{}")}
            options={{ readOnly: disabled }}
            value={(value as string) || (field.default as string) || "{}"}
          />
        </div>
      );
    case "timezone":
      return (
        <TimezoneSelect
          disabled={disabled}
          id={field.name}
          onValueChange={onChange}
          value={(value as string) || (field.default as string) || "UTC"}
        />
      );
    case "display":
      return (
        <div className="flex gap-2">
          <Input
            className="font-mono text-xs"
            disabled
            value={(value as string) || ""}
          />
          <Button
            disabled={!value}
            onClick={() => {
              if (value && typeof value === "string") {
                navigator.clipboard.writeText(value);
                toast.success(`${field.label} copied to clipboard`);
              }
            }}
            size="icon"
            variant="outline"
          >
            <CopyIcon className="h-4 w-4" />
          </Button>
        </div>
      );

    default:
      return null;
  }
};

export function ActionConfigFields({
  config,
  actionType,
  actionId,
  disabled,
  onUpdateConfig,
}: ConfigListProps) {
  const workflowId = useAtomValue(workflowIdAtom);

  const actionDefinition = useMemo(() => {
    if (!actionType || !actionId) return null;
    const provider = PROVIDERS.find((p) => p.type === actionType);
    return provider?.actions.find((a) => a.id === actionId);
  }, [actionType, actionId]);

  const getFieldValue = (field: ActionConfigField) => {
    if (field.name === "webhookUrl" && actionId === "Webhook") {
      return `/api/webhooks/${workflowId}`;
    }
    return (config[field.name] as string) || "";
  };

  if (!actionDefinition) {
    if (actionId) {
      return (
        <div className="p-4 text-sm text-yellow-600 bg-yellow-50 rounded">
          Action definition not found for {actionType}:{actionId}
        </div>
      );
    }
    return null;
  }

  return actionDefinition.config.map((field) => (
    <div key={field.name} className="space-y-2">
      {field.type !== "checkbox" && (
        <Label htmlFor={field.name} className="text-xs font-medium">
          {field.label}{" "}
          {field.required && <span className="text-destructive">*</span>}
        </Label>
      )}

      <InputField
        field={field}
        value={getFieldValue(field)}
        onChange={(val) => onUpdateConfig(field.name, val)}
        disabled={disabled || field.type === "display"}
      />

      {field.description && (
        <p className="text-xs text-muted-foreground">{field.description}</p>
      )}
    </div>
  ));
}
