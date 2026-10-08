import type { ActionConfigField, ActionInput, ExecutionContext } from "../types"
import { ActionError, readNumber, readString, sleepWithSignal } from "../utils"

const MAX_DELAY_MS = 300_000

export function computeDelayMs(input: Record<string, unknown>): number {
  const duration = readNumber(input, "duration")
  if (duration === undefined || duration <= 0) {
    throw new ActionError("Delay duration must be greater than 0")
  }
  const unit = readString(input, "unit") === "minutes" ? "minutes" : "seconds"
  const ms = Math.round(duration * (unit === "minutes" ? 60_000 : 1_000))
  if (ms > MAX_DELAY_MS) {
    throw new ActionError("Delay cannot exceed 5 minutes (300 seconds)")
  }
  return ms
}

export async function delay(
  input: ActionInput,
  context: ExecutionContext
): Promise<{ delayedMs: number; resumedAt: string }> {
  const delayedMs = computeDelayMs(input)
  await sleepWithSignal(delayedMs, context.signal)
  return {
    delayedMs,
    resumedAt: new Date().toISOString(),
  }
}

export const delayConfig: ActionConfigField[] = [
  {
    name: "duration",
    label: "Duration",
    type: "number",
    required: true,
    default: "5",
    min: 1,
    max: 300,
    placeholder: "5",
  },
  {
    name: "unit",
    label: "Unit",
    type: "select",
    required: true,
    default: "seconds",
    options: [
      { label: "Seconds", value: "seconds" },
      { label: "Minutes", value: "minutes" },
    ],
    description: "Pauses the workflow for up to 5 minutes before continuing.",
  },
]
