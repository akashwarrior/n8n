"use client"

import { useState } from "react"
import { Check, Copy, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import {
  CONDITION_OPERATORS,
  SWITCH_OPERATORS,
  TRANSFORM_FIELD_TYPES,
  UNARY_CONDITION_OPERATORS,
  WEEKDAYS,
  isValidJson,
  toText,
  normalizeConditionRules,
  normalizeSwitchCases,
  normalizeTransformFields,
  validateCronExpression,
  type ActionConfigField,
  type ConditionOperator,
  type ConditionRule,
  type SwitchCase,
  type SwitchOperator,
  type TransformField,
  type TransformFieldType,
} from "@n8n/actions"
import type { WorkflowNode } from "@/lib/workflow"
import { ExpressionInput } from "@/components/editor/expression-input"
import { TimezoneSelect } from "@/components/editor/timezone-select"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

type ConfigFieldProps = {
  nodeId: string
  field: ActionConfigField
  value: unknown
  onChange: (value: unknown) => void
  upstream: WorkflowNode[]
  disabled?: boolean
}

export function ConfigField({
  nodeId,
  field,
  value,
  onChange,
  upstream,
  disabled,
}: ConfigFieldProps) {
  const id = `${nodeId}-${field.name}`

  if (field.type === "boolean") {
    const checked =
      typeof value === "boolean"
        ? value
        : value === "true" || (value == null && Boolean(field.default))
    return (
      <Field orientation="horizontal">
        <FieldContent>
          <FieldLabel htmlFor={id}>{field.label}</FieldLabel>
          {field.description && (
            <FieldDescription>{field.description}</FieldDescription>
          )}
        </FieldContent>
        <Switch
          id={id}
          disabled={disabled}
          checked={checked}
          onCheckedChange={(next) => onChange(next)}
        />
      </Field>
    )
  }

  const stringValue =
    field.type === "weekdays" && Array.isArray(value)
      ? value.join(",")
      : toText(value)

  const inlineError =
    field.type === "json" &&
    stringValue.trim() &&
    !stringValue.includes("{{") &&
    !isValidJson(stringValue)
      ? "Not valid JSON yet"
      : field.name === "cron" && stringValue.trim()
        ? validateCronExpression(stringValue)
        : null

  return (
    <Field data-invalid={Boolean(inlineError) || undefined}>
      <FieldLabel htmlFor={id}>
        {field.label}
        {!field.required && field.type !== "display" && (
          <span className="font-normal text-muted-foreground">Optional</span>
        )}
      </FieldLabel>
      <FieldControl
        id={id}
        field={field}
        value={value}
        stringValue={stringValue}
        onChange={onChange}
        upstream={upstream}
        disabled={disabled}
        invalid={Boolean(inlineError)}
      />
      {inlineError ? (
        <FieldError>{inlineError}</FieldError>
      ) : (
        field.description && (
          <FieldDescription>{field.description}</FieldDescription>
        )
      )}
    </Field>
  )
}

function FieldControl({
  id,
  field,
  value,
  stringValue,
  onChange,
  upstream,
  disabled,
  invalid,
}: Omit<ConfigFieldProps, "nodeId"> & {
  id: string
  stringValue: string
  invalid: boolean
}) {
  switch (field.type) {
    case "number":
      return (
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          step="any"
          min={field.min}
          max={field.max}
          disabled={disabled}
          placeholder={field.placeholder}
          value={stringValue}
          onChange={(event) => onChange(event.target.value)}
        />
      )
    case "select":
      return (
        <OptionSelect
          id={id}
          value={stringValue}
          options={field.options ?? []}
          disabled={disabled}
          placeholder={field.placeholder ?? "Choose…"}
          onChange={onChange}
        />
      )
    case "timezone":
      return (
        <TimezoneSelect
          id={id}
          disabled={disabled}
          value={stringValue || "UTC"}
          onValueChange={(next) => onChange(next)}
        />
      )
    case "weekdays":
      return (
        <WeekdaysControl
          value={stringValue}
          onChange={(next) => onChange(next)}
          disabled={disabled}
        />
      )
    case "rules":
      return (
        <RulesEditor
          id={id}
          value={normalizeConditionRules(value)}
          onChange={onChange}
          upstream={upstream}
          disabled={disabled}
        />
      )
    case "cases":
      return (
        <SwitchCasesEditor
          id={id}
          value={normalizeSwitchCases(value)}
          onChange={onChange}
          upstream={upstream}
          disabled={disabled}
        />
      )
    case "fields":
      return (
        <TransformFieldsEditor
          id={id}
          value={normalizeTransformFields(value)}
          onChange={onChange}
          upstream={upstream}
          disabled={disabled}
        />
      )
    case "display":
      return <CopyField id={id} value={stringValue} />
    default:
      return (
        <ExpressionInput
          id={id}
          value={stringValue}
          onChange={(next) => onChange(next)}
          upstream={upstream}
          disabled={disabled}
          invalid={invalid}
          placeholder={field.placeholder}
          multiline={field.type !== "text"}
          monospace={field.type === "json"}
        />
      )
  }
}

function WeekdaysControl({
  value,
  onChange,
  disabled,
}: {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const selected = value
    .split(",")
    .map((day) => day.trim().toLowerCase())
    .filter(Boolean)

  return (
    <ToggleGroup
      multiple
      variant="outline"
      spacing={1}
      disabled={disabled}
      value={selected}
      onValueChange={(next) => onChange(next.join(","))}
      className="flex-wrap"
      aria-label="Days of week"
    >
      {WEEKDAYS.map((day) => (
        <ToggleGroupItem
          key={day.value}
          value={day.value}
          size="sm"
          className="px-2.5 text-xs aria-pressed:bg-accent aria-pressed:text-accent-foreground"
        >
          {day.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

function OptionSelect({
  value,
  options,
  onChange,
  label,
  id,
  placeholder,
  disabled,
  className = "w-full",
}: {
  value: string
  options: readonly { value: string; label: string }[]
  onChange: (value: string) => void
  label?: string
  id?: string
  placeholder?: string
  disabled?: boolean
  className?: string
}) {
  return (
    <Select
      disabled={disabled}
      value={value}
      items={options}
      onValueChange={(next) => next && onChange(next)}
    >
      <SelectTrigger id={id} aria-label={label} className={className}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

// A list of cards that always keeps at least one item.
function ListEditor<T>({
  items,
  onChange,
  create,
  noun,
  disabled,
  itemKey,
  renderItem,
}: {
  items: T[]
  onChange: (items: T[]) => void
  create: (items: T[]) => T
  noun: string
  disabled?: boolean
  itemKey?: (item: T, index: number) => string | number
  renderItem: (
    item: T,
    index: number,
    update: (patch: Partial<T>) => void,
    remove: React.ReactNode
  ) => React.ReactNode
}) {
  const list = items.length > 0 ? items : [create([])]
  return (
    <div className="flex flex-col gap-2.5">
      {list.map((item, index) => (
        <div
          key={itemKey?.(item, index) ?? index}
          className="flex flex-col gap-2 rounded-2xl border bg-surface/60 p-3"
        >
          {renderItem(
            item,
            index,
            (patch) =>
              onChange(
                list.map((other, i) =>
                  i === index ? { ...other, ...patch } : other
                )
              ),
            list.length > 1 && (
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                disabled={disabled}
                aria-label={`Remove ${noun} ${index + 1}`}
                className="shrink-0 text-muted-foreground hover:text-destructive"
                onClick={() => onChange(list.filter((_, i) => i !== index))}
              >
                <Trash2 />
              </Button>
            )
          )}
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => onChange([...list, create(list)])}
        className="w-fit"
      >
        <Plus data-icon="inline-start" />
        Add {noun}
      </Button>
    </div>
  )
}

type EditorProps<T> = {
  id: string
  value: T[]
  onChange: (value: T[]) => void
  upstream: WorkflowNode[]
  disabled?: boolean
}

function RulesEditor({
  id,
  value,
  onChange,
  upstream,
  disabled,
}: EditorProps<ConditionRule>) {
  return (
    <ListEditor
      items={value}
      onChange={onChange}
      create={(): ConditionRule => ({
        left: "",
        operator: "equals",
        right: "",
      })}
      noun="rule"
      disabled={disabled}
      renderItem={(rule, index, update, remove) => (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Rule {index + 1}
            </span>
            {remove}
          </div>
          <ExpressionInput
            id={`${id}-${index}-left`}
            value={rule.left}
            onChange={(left) => update({ left })}
            upstream={upstream}
            disabled={disabled}
            placeholder="{{Step.body.total}}"
          />
          <OptionSelect
            label={`Rule ${index + 1} operator`}
            value={rule.operator}
            options={CONDITION_OPERATORS}
            disabled={disabled}
            onChange={(operator) =>
              update({ operator: operator as ConditionOperator })
            }
          />
          {!UNARY_CONDITION_OPERATORS.has(rule.operator) && (
            <ExpressionInput
              id={`${id}-${index}-right`}
              value={rule.right ?? ""}
              onChange={(right) => update({ right })}
              upstream={upstream}
              disabled={disabled}
              placeholder="Value to compare"
            />
          )}
        </>
      )}
    />
  )
}

function SwitchCasesEditor({
  id,
  value,
  onChange,
  upstream,
  disabled,
}: EditorProps<SwitchCase>) {
  return (
    <ListEditor
      items={value}
      onChange={onChange}
      // Case ids are output handles, so they must stay unique and stable.
      create={(cases): SwitchCase => {
        let n = cases.length + 1
        while (cases.some((item) => item.id === `case-${n}`)) n++
        return {
          id: `case-${n}`,
          label: `Case ${n}`,
          operator: "equals",
          value: "",
        }
      }}
      noun="case"
      disabled={disabled}
      itemKey={(item) => item.id}
      renderItem={(item, index, update, remove) => (
        <>
          <div className="flex items-center gap-2">
            <Input
              aria-label={`Case ${index + 1} label`}
              value={item.label}
              disabled={disabled}
              placeholder={`Case ${index + 1}`}
              onChange={(event) => update({ label: event.target.value })}
              className="h-8 text-xs font-medium"
            />
            {remove}
          </div>
          <OptionSelect
            label={`Case ${index + 1} operator`}
            value={item.operator}
            options={SWITCH_OPERATORS}
            disabled={disabled}
            onChange={(operator) =>
              update({ operator: operator as SwitchOperator })
            }
          />
          <ExpressionInput
            id={`${id}-${item.id}-value`}
            value={item.value}
            onChange={(next) => update({ value: next })}
            upstream={upstream}
            disabled={disabled}
            placeholder="Value to match"
          />
        </>
      )}
    />
  )
}

function TransformFieldsEditor({
  id,
  value,
  onChange,
  upstream,
  disabled,
}: EditorProps<TransformField>) {
  return (
    <ListEditor
      items={value}
      onChange={onChange}
      create={(): TransformField => ({ key: "", value: "", type: "auto" })}
      noun="field"
      disabled={disabled}
      renderItem={(item, index, update, remove) => (
        <>
          <div className="flex items-center gap-2">
            <Input
              aria-label={`Field ${index + 1} name`}
              value={item.key}
              disabled={disabled}
              placeholder="field.path"
              onChange={(event) => update({ key: event.target.value })}
              className="h-8 font-mono text-xs"
            />
            <OptionSelect
              label={`Field ${index + 1} type`}
              value={item.type}
              options={TRANSFORM_FIELD_TYPES}
              disabled={disabled}
              className="h-8 w-26 shrink-0 text-xs"
              onChange={(type) => update({ type: type as TransformFieldType })}
            />
            {remove}
          </div>
          <ExpressionInput
            id={`${id}-${index}-value`}
            value={item.value}
            onChange={(next) => update({ value: next })}
            upstream={upstream}
            disabled={disabled}
            placeholder="Value or {{Step.body.field}}"
            multiline={item.type === "json"}
            monospace={item.type === "json"}
          />
        </>
      )}
    />
  )
}

function CopyField({ id, value }: { id: string; value: string }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error("Could not copy to clipboard")
    }
  }

  return (
    <InputGroup>
      <InputGroupInput
        id={id}
        readOnly
        value={value}
        className="font-mono text-xs"
        onFocus={(event) => event.currentTarget.select()}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-xs"
          aria-label="Copy"
          disabled={!value}
          onClick={copy}
        >
          {copied ? <Check className="text-success" /> : <Copy />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}
