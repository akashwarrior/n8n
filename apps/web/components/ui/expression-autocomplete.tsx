"use client";

import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { ExpressionDropdown } from "./expression-dropdown";
import { usePreviousNodes } from "@/hooks/use-workflow-context";
import { AlertCircle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./tooltip";
import {
  getExpressionAtCursor,
  generateSuggestions,
  replaceExpressionAtCursor,
  validateExpressions,
  type AutocompleteSuggestion,
} from "@/lib/expression-utils";

interface ExpressionAutocompleteProps {
  multiline?: boolean;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  rows?: number;
}

export function ExpressionAutocomplete({
  multiline = false,
  className,
  value,
  onChange,
  disabled,
  id,
  placeholder,
  rows,
}: ExpressionAutocompleteProps) {
  const fieldRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [cursorPosition, setCursorPosition] = useState(0);

  const previousNodes = usePreviousNodes();
  const exprInfo =
    showDropdown ? getExpressionAtCursor(value, cursorPosition) : null;
  const suggestions = exprInfo
    ? generateSuggestions(exprInfo.prefix, previousNodes)
    : [];
  const errors = value ? validateExpressions(value, previousNodes) : [];
  const hasErrors = errors.length > 0;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    onChange(e.target.value);
    const position = e.target.selectionStart || 0;
    setCursorPosition(position);
    setShowDropdown(!!getExpressionAtCursor(e.target.value, position));
    setSelectedIndex(0);
  };

  const handleCursorChange = (target: HTMLInputElement | HTMLTextAreaElement) => {
    const position = target.selectionStart || 0;
    setCursorPosition(position);
    setShowDropdown(!!getExpressionAtCursor(value, position));
    setSelectedIndex(0);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showDropdown || suggestions.length === 0) return;

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setSelectedIndex((i) => Math.min(i + 1, suggestions.length - 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setSelectedIndex((i) => Math.max(i - 1, 0));
        break;
      case "Enter":
      case "Tab":
        e.preventDefault();
        if (suggestions[selectedIndex])
          handleSelectSuggestion(suggestions[selectedIndex]);
        break;
      case "Escape":
        e.preventDefault();
        setShowDropdown(false);
        break;
    }
  };

  const handleSelectSuggestion = ({ id }: AutocompleteSuggestion) => {
    if (!fieldRef.current) return;
    const { newText, newCursorPosition } = replaceExpressionAtCursor(
      value,
      cursorPosition,
      id,
    );
    onChange(newText);
    setCursorPosition(newCursorPosition);
    setShowDropdown(false);
    setTimeout(() => {
      fieldRef.current?.setSelectionRange(newCursorPosition, newCursorPosition);
      fieldRef.current?.focus();
    }, 0);
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        !dropdownRef.current?.contains(e.target as Node) &&
        !fieldRef.current?.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const sharedHandlers = {
    value,
    onChange: handleChange,
    onKeyDown: handleKeyDown,
    onKeyUp: (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      handleCursorChange(e.currentTarget),
    onClick: (e: React.MouseEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      handleCursorChange(e.currentTarget),
    onFocus: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      handleCursorChange(e.currentTarget),
    onBlur: () =>
      setTimeout(() => {
        if (!dropdownRef.current?.contains(document.activeElement))
          setShowDropdown(false);
      }, 150),
  };

  return (
    <div className="relative">
      <div className="relative">
        {multiline ? (
          <textarea
            ref={fieldRef as React.RefObject<HTMLTextAreaElement>}
            id={id}
            disabled={disabled}
            rows={rows}
            placeholder={placeholder}
            data-slot="textarea"
            className={cn(
              "border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 flex field-sizing-content resize-none min-h-16 w-full rounded-md border bg-transparent px-3 py-2 text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
              hasErrors &&
                "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/50",
              className,
            )}
            {...sharedHandlers}
          />
        ) : (
          <input
            ref={fieldRef as React.RefObject<HTMLInputElement>}
            id={id}
            type="text"
            disabled={disabled}
            placeholder={placeholder}
            data-slot="input"
            className={cn(
              "file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground dark:bg-input/30 border-input h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
              "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]",
              hasErrors &&
                "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/50 pr-9",
              className,
            )}
            {...sharedHandlers}
          />
        )}
        {hasErrors && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div
                  className={cn(
                    "absolute z-50 bg-background/50",
                    multiline
                      ? "right-2.5 top-2.5"
                      : "right-3 top-1/2 -translate-y-1/2",
                  )}
                >
                  <AlertCircle className="size-4 text-destructive" />
                </div>
              </TooltipTrigger>
              <TooltipContent side="left" className="max-w-72">
                <ul className="space-y-1 text-xs">
                  {errors.map((err, i) => (
                    <li key={i}>
                      <code className="px-1 rounded">{err.expression}</code>:{" "}
                      {err.message}
                    </li>
                  ))}
                </ul>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
      <ExpressionDropdown
        ref={dropdownRef}
        suggestions={suggestions}
        selectedIndex={selectedIndex}
        onSelect={handleSelectSuggestion}
        visible={showDropdown}
      />
    </div>
  );
}