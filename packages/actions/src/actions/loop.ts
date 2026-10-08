import type { ActionConfigField, ActionInput, NodeOutputHandle } from "../types"
import { ActionError, readBoolean, readNumber } from "../utils"

const MAX_LOOP_ITERATIONS = 500
const DEFAULT_LOOP_ITERATIONS = 100

export const loopOutputHandles: NodeOutputHandle[] = [
  { id: "item", label: "Each item", tone: "info" },
  { id: "done", label: "Done", tone: "success" },
]

export function extractLoopItems(input: ActionInput): {
  items: unknown[]
  continueOnError: boolean
} {
  const maxIterations = Math.min(
    Math.max(
      Math.trunc(readNumber(input, "maxIterations") ?? DEFAULT_LOOP_ITERATIONS),
      1
    ),
    MAX_LOOP_ITERATIONS
  )
  const continueOnError = readBoolean(input, "continueOnError", false)

  let raw = input.items
  if (typeof raw === "string") {
    const trimmed = raw.trim()
    if (!trimmed) {
      throw new ActionError("Items expression is not configured")
    }
    try {
      raw = JSON.parse(trimmed)
    } catch {
      throw new ActionError("Items must resolve to a JSON array")
    }
  }

  if (!Array.isArray(raw)) {
    throw new ActionError("Items must resolve to an array")
  }

  if (raw.length > maxIterations) {
    throw new ActionError(
      `Loop received ${raw.length} items, which exceeds the limit of ${maxIterations}`
    )
  }

  return { items: raw, continueOnError }
}

export async function runLoop(input: ActionInput) {
  const { items } = extractLoopItems(input)
  return {
    count: items.length,
    succeeded: items.length,
    failed: 0,
    results: items,
  }
}

export const loopConfig: ActionConfigField[] = [
  {
    name: "items",
    label: "Items array",
    type: "text",
    required: true,
    placeholder: "{{FetchOrders.body.orders}}",
    description:
      "Inside the Each item branch, use {{Loop.item}}, {{Loop.index}}, and {{Loop.total}}.",
  },
  {
    name: "maxIterations",
    label: "Max iterations",
    type: "number",
    required: true,
    default: String(DEFAULT_LOOP_ITERATIONS),
    min: 1,
    max: MAX_LOOP_ITERATIONS,
    description: `Safety limit per run (1–${MAX_LOOP_ITERATIONS}).`,
  },
  {
    name: "continueOnError",
    label: "Continue if an item fails",
    type: "boolean",
    default: false,
    description:
      "Record per-item errors and keep processing remaining items instead of stopping immediately.",
  },
]
