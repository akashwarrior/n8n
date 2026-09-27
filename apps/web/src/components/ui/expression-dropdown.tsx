"use client";

import { useRef, useEffect, forwardRef } from "react";
import { cn } from "@/lib/utils";
import { ActionIcon } from "@/components/ui/action-icon";
import type { ProviderType } from "@n8n/actions/types";
import type { AutocompleteSuggestion } from "@/lib/expression-utils";
import { Braces, ChevronRight } from "lucide-react";

interface ExpressionDropdownProps {
  suggestions: AutocompleteSuggestion[];
  selectedIndex: number;
  onSelect: (suggestion: AutocompleteSuggestion) => void;
  visible: boolean;
}

export const ExpressionDropdown = forwardRef<
  HTMLDivElement,
  ExpressionDropdownProps
>(({ suggestions, selectedIndex, onSelect, visible }, ref) => {
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    itemRefs.current[selectedIndex]?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  if (!visible || suggestions.length === 0) return null;

  return (
    <div
      ref={ref}
      className={cn(
        "absolute z-50 w-full overflow-hidden rounded-lg border bg-popover shadow-lg",
        "animate-in fade-in-0 slide-in-from-top-0 duration-150 top-full mt-1 left-0 right-0",
      )}
    >
      <div className="flex items-center gap-2 border-b bg-muted/50 px-3 py-2">
        <Braces className="size-3.5 text-muted-foreground" />
        <span className="text-xs font-medium text-muted-foreground">
          Insert expression
        </span>
      </div>

      <div className="max-h-52 overflow-y-auto p-1">
        {suggestions.map((s, i) => (
          <button
            key={s.id}
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            type="button"
            className={cn(
              "relative flex w-full cursor-pointer select-none items-center gap-2.5 rounded-md px-2.5 py-2 text-sm outline-none transition-colors duration-75",
              selectedIndex === i
                ? "bg-accent text-accent-foreground"
                : "hover:bg-accent/50",
            )}
            onClick={() => onSelect(s)}
            onMouseDown={(e) => e.preventDefault()}
          >
            <div className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/7">
              {s.type === "node" && s.providerType ? (
                <ActionIcon
                  type={s.providerType as ProviderType}
                  className="size-3.5"
                />
              ) : (
                <ChevronRight className="size-3.5" />
              )}
            </div>
            <div className="flex flex-1 flex-col items-start overflow-hidden">
              <span className="truncate text-xs font-medium">{s.label}</span>
              {s.description && (
                <span className="truncate text-[10px] text-muted-foreground">
                  {s.description}
                </span>
              )}
            </div>
            <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium bg-primary/10 text-primary">
              {s.type === "node" ? "Node" : "Field"}
            </span>
          </button>
        ))}
      </div>

      <div className="flex items-center gap-3 border-t bg-muted/30 px-3 py-1.5">
        <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
          <kbd className="rounded border bg-muted px-1">↑↓</kbd> navigate
        </span>
        <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
          <kbd className="rounded border bg-muted px-1">↵</kbd> select
        </span>
        <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
          <kbd className="rounded border bg-muted px-1">esc</kbd> close
        </span>
      </div>
    </div>
  );
});

ExpressionDropdown.displayName = "ExpressionDropdown";
