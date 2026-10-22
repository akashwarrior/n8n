"use client"

import { useRef, useState } from "react"
import { CircleAlert } from "lucide-react"
import {
  generateSuggestions,
  getExpressionAtCursor,
  replaceExpressionAtCursor,
  validateExpressions,
  type AutocompleteSuggestion,
} from "@/lib/expressions"
import { cn } from "@/lib/utils"
import type { WorkflowNode } from "@/lib/workflow"
import { ActionIcon } from "@/components/action-icon"
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

type ExpressionInputProps = {
  id: string
  value: string
  onChange: (value: string) => void
  upstream: WorkflowNode[]
  multiline?: boolean
  monospace?: boolean
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
}

type Field = HTMLInputElement | HTMLTextAreaElement

// A text field that suggests `{{Step}}` references to upstream steps.
export function ExpressionInput({
  id,
  value,
  onChange,
  upstream,
  multiline,
  monospace,
  placeholder,
  disabled,
  invalid,
}: ExpressionInputProps) {
  const fieldRef = useRef<Field | null>(null)
  const [cursor, setCursor] = useState<number | null>(null)
  const [active, setActive] = useState(0)

  const expression =
    cursor === null ? null : getExpressionAtCursor(value, cursor)
  const suggestions = expression
    ? generateSuggestions(expression.prefix, upstream)
    : []
  const open = suggestions.length > 0
  const errors = value.includes("{{")
    ? validateExpressions(value, upstream)
    : []
  const listId = `${id}-suggestions`

  const track = (field: Field) => {
    setCursor(field.selectionStart ?? field.value.length)
    setActive(0)
  }

  const choose = (suggestion: AutocompleteSuggestion) => {
    if (cursor === null) return
    const { newText, newCursorPosition } = replaceExpressionAtCursor(
      value,
      cursor,
      suggestion.id
    )
    onChange(newText)
    setCursor(null)
    requestAnimationFrame(() => {
      fieldRef.current?.focus()
      fieldRef.current?.setSelectionRange(newCursorPosition, newCursorPosition)
    })
  }

  const handleKeyDown = (event: React.KeyboardEvent<Field>) => {
    if (!open) return
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault()
      const step = event.key === "ArrowDown" ? 1 : -1
      setActive(
        (index) => (index + step + suggestions.length) % suggestions.length
      )
    } else if (event.key === "Enter" || event.key === "Tab") {
      event.preventDefault()
      choose(suggestions[active]!)
    } else if (event.key === "Escape") {
      event.preventDefault()
      event.stopPropagation()
      setCursor(null)
    }
  }

  const shared = {
    id,
    value,
    disabled,
    placeholder,
    spellCheck: false,
    role: "combobox" as const,
    "aria-expanded": open,
    "aria-controls": listId,
    "aria-autocomplete": "list" as const,
    "aria-invalid": invalid || errors.length > 0 || undefined,
    "aria-describedby":
      errors.length > 0 ? `${id}-expression-error` : undefined,
    onChange: (event: React.ChangeEvent<Field>) => {
      onChange(event.target.value)
      track(event.target)
    },
    onKeyDown: handleKeyDown,
    onKeyUp: (event: React.KeyboardEvent<Field>) => {
      if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
        track(event.currentTarget)
      }
    },
    onClick: (event: React.MouseEvent<Field>) => track(event.currentTarget),
    onBlur: () => setCursor(null),
    className: cn(
      multiline && "min-h-20 resize-none leading-relaxed",
      monospace && "font-mono text-xs"
    ),
  }

  return (
    <div className="relative">
      {multiline ? (
        <Textarea
          ref={(node) => {
            fieldRef.current = node
          }}
          rows={3}
          {...shared}
        />
      ) : (
        <Input
          ref={(node) => {
            fieldRef.current = node
          }}
          type="text"
          {...shared}
        />
      )}

      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-50 mt-1 max-h-56 overflow-y-auto rounded-2xl bg-popover p-1 text-popover-foreground shadow-2xl ring-1 ring-foreground/5"
        >
          <li
            className="px-2 py-1.5 text-xs text-muted-foreground"
            role="presentation"
          >
            Insert output of
          </li>
          {suggestions.map((suggestion, index) => (
            <li
              key={suggestion.id}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => {
                event.preventDefault()
                choose(suggestion)
              }}
              onMouseEnter={() => setActive(index)}
              className={cn(
                "flex cursor-default items-center gap-2 rounded-xl px-2 py-1.5 text-sm",
                index === active && "bg-accent text-accent-foreground"
              )}
            >
              <ActionIcon
                provider={suggestion.provider}
                actionId={suggestion.actionId}
              />
              <span className="truncate">{suggestion.label}</span>
              <code className="ml-auto truncate font-mono text-[10.5px] text-muted-foreground">
                {`{{${suggestion.id}}}`}
              </code>
            </li>
          ))}
        </ul>
      )}

      {errors.length > 0 && (
        <FieldError
          id={`${id}-expression-error`}
          className="mt-1.5 flex items-start gap-1.5 text-xs"
        >
          <CircleAlert className="mt-px size-3.5 shrink-0" />
          {errors[0]!.message}. Only steps that run before this one can be
          referenced.
        </FieldError>
      )}
    </div>
  )
}
