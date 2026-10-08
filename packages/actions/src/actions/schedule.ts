import type { ActionConfigField, ActionInput } from "../types"
import { isRecord, readNumber, readString } from "../utils"

export const WEEKDAYS = [
  { value: "mon", label: "Mon", index: 1 },
  { value: "tue", label: "Tue", index: 2 },
  { value: "wed", label: "Wed", index: 3 },
  { value: "thu", label: "Thu", index: 4 },
  { value: "fri", label: "Fri", index: 5 },
  { value: "sat", label: "Sat", index: 6 },
  { value: "sun", label: "Sun", index: 0 },
] as const

const WEEKDAY_NAME_TO_INDEX: Record<string, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
}

const RANGES = {
  hours: { min: 0, max: 23 },
  minutes: { min: 0, max: 59 },
  seconds: { min: 0, max: 59 },
} as const

const CRON_BOUNDS: readonly { name: string; min: number; max: number }[] = [
  { name: "minute", min: 0, max: 59 },
  { name: "hour", min: 0, max: 23 },
  { name: "day of month", min: 1, max: 31 },
  { name: "month", min: 1, max: 12 },
  { name: "day of week", min: 0, max: 7 },
]

function parseBoundedInt(
  value: unknown,
  range: { min: number; max: number }
): number | null {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed >= range.min && parsed <= range.max
    ? parsed
    : null
}

function parseCronField(
  field: string,
  min: number,
  max: number,
  wrapSunday = false
): Set<number> | null {
  const values = new Set<number>()
  for (const part of field.split(",")) {
    const trimmed = part.trim()
    if (!trimmed) return null
    const segments = trimmed.split("/")
    if (segments.length > 2) return null

    const rangePart = segments[0]!
    let step = 1
    if (segments.length === 2) {
      if (!/^\d+$/.test(segments[1]!)) return null
      step = Number(segments[1])
      if (step <= 0) return null
    }

    let start: number
    let end: number
    if (rangePart === "*") {
      start = min
      end = wrapSunday ? 6 : max
    } else if (rangePart.includes("-")) {
      const bounds = rangePart.split("-")
      if (
        bounds.length !== 2 ||
        !/^\d+$/.test(bounds[0]!) ||
        !/^\d+$/.test(bounds[1]!)
      ) {
        return null
      }
      start = Number(bounds[0])
      end = Number(bounds[1])
      if (start < min || end > max || start > end) return null
    } else {
      if (!/^\d+$/.test(rangePart)) return null
      start = Number(rangePart)
      if (start < min || start > max) return null
      end = segments.length === 2 ? (wrapSunday ? 6 : max) : start
    }

    for (let current = start; current <= end; current += step) {
      values.add(wrapSunday && current === 7 ? 0 : current)
    }
  }
  return values.size > 0 ? values : null
}

export function validateCronExpression(cron: string): string | null {
  const parts = cron.trim().split(/\s+/)
  if (parts.length !== 5) {
    return "Cron must have 5 fields: minute hour day month weekday"
  }
  for (let i = 0; i < 5; i++) {
    const bound = CRON_BOUNDS[i]!
    const parsed = parseCronField(parts[i]!, bound.min, bound.max, i === 4)
    if (!parsed) {
      return `Invalid cron ${bound.name} field "${parts[i]}"`
    }
  }
  return null
}

function getZonedDateParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
    numberingSystem: "latn",
  }).formatToParts(date)

  const byType = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  )
  const weekdayKey = String(byType.weekday || "")
    .toLowerCase()
    .slice(0, 3)

  return {
    month: Number(byType.month),
    day: Number(byType.day),
    weekday: WEEKDAY_NAME_TO_INDEX[weekdayKey] ?? -1,
    hour: Number(byType.hour),
    minute: Number(byType.minute),
    second: Number(byType.second),
  }
}

export function parseSelectedWeekdays(raw: unknown): number[] {
  const tokens = Array.isArray(raw)
    ? raw.map(String)
    : typeof raw === "string"
      ? raw.split(",")
      : []
  const indices = new Set<number>()
  for (const token of tokens) {
    const idx = WEEKDAY_NAME_TO_INDEX[token.trim().toLowerCase()]
    if (idx !== undefined) indices.add(idx)
  }
  return Array.from(indices)
}

export function isScheduleDue(
  config: Record<string, unknown>,
  date = new Date()
): boolean {
  config = { ...scheduleDefaults, ...config }
  const mode = String(config.mode || "daily")
  const timezone = String(config.timezone || "UTC")

  if (mode === "interval") {
    if (date.getUTCSeconds() !== 0) return false
    const value = readNumber(config, "intervalValue")
    if (value === undefined || !Number.isInteger(value) || value < 1) {
      return false
    }
    const unit = String(config.intervalUnit || "minutes")
    const stepMinutes = unit === "hours" ? value * 60 : value
    if (stepMinutes <= 0) return false
    const epochMinutes = Math.floor(date.getTime() / 60_000)
    return epochMinutes % stepMinutes === 0
  }

  let zoned: ReturnType<typeof getZonedDateParts>
  try {
    zoned = getZonedDateParts(date, timezone)
  } catch {
    return false
  }

  if (mode === "daily") {
    const hours = parseBoundedInt(config.hours ?? 0, RANGES.hours)
    const minutes = parseBoundedInt(config.minutes ?? 0, RANGES.minutes)
    const seconds = parseBoundedInt(config.seconds ?? 0, RANGES.seconds)
    if (hours === null || minutes === null || seconds === null) return false
    return (
      zoned.hour === hours &&
      zoned.minute === minutes &&
      zoned.second === seconds
    )
  }

  if (mode === "weekly") {
    if (zoned.second !== 0) return false
    const hours = parseBoundedInt(config.hours ?? 0, RANGES.hours)
    const minutes = parseBoundedInt(config.minutes ?? 0, RANGES.minutes)
    const days = parseSelectedWeekdays(config.days)
    if (hours === null || minutes === null || days.length === 0) return false
    return (
      days.includes(zoned.weekday) &&
      zoned.hour === hours &&
      zoned.minute === minutes
    )
  }

  if (mode === "cron") {
    if (zoned.second !== 0) return false
    const cron = readString(config, "cron")?.trim() ?? ""
    const parts = cron.split(/\s+/)
    if (parts.length !== 5) return false

    const mins = parseCronField(parts[0]!, 0, 59)
    const hrs = parseCronField(parts[1]!, 0, 23)
    const doms = parseCronField(parts[2]!, 1, 31)
    const months = parseCronField(parts[3]!, 1, 12)
    const dows = parseCronField(parts[4]!, 0, 7, true)
    if (!mins || !hrs || !doms || !months || !dows) return false

    if (
      !mins.has(zoned.minute) ||
      !hrs.has(zoned.hour) ||
      !months.has(zoned.month)
    ) {
      return false
    }

    const domWild = parts[2] === "*"
    const dowWild = parts[4] === "*"
    if (!domWild && !dowWild) {
      return doms.has(zoned.day) || dows.has(zoned.weekday)
    }
    return doms.has(zoned.day) && dows.has(zoned.weekday)
  }

  return false
}

export function summarizeSchedule(config: Record<string, unknown>): string {
  config = { ...scheduleDefaults, ...config }
  const mode = String(config.mode || "daily")
  const pad = (v: unknown) => String(Number(v) || 0).padStart(2, "0")
  const tz = String(config.timezone || "UTC")

  if (mode === "interval") {
    const val = Number(config.intervalValue) || 15
    const unit = String(config.intervalUnit || "minutes")
    const label = val === 1 ? unit.slice(0, -1) : unit
    return `Every ${val} ${label}`
  }
  if (mode === "weekly") {
    const days = String(config.days || "")
      .split(",")
      .map((d) => d.trim())
      .filter(Boolean)
      .map((d) => d.slice(0, 1).toUpperCase() + d.slice(1, 3))
    const prefix = days.length ? days.join(", ") : "Weekly"
    return `${prefix} ${pad(config.hours)}:${pad(config.minutes)} ${tz}`
  }
  if (mode === "cron") {
    return config.cron ? `Cron ${config.cron} (${tz})` : `Cron (${tz})`
  }
  return `Daily ${pad(config.hours)}:${pad(config.minutes)}:${pad(config.seconds)} ${tz}`
}

export async function runScheduleTrigger(input: ActionInput) {
  const payload = isRecord(input.payload) ? input.payload : {}
  return {
    event: "schedule",
    mode: String(input.mode || "daily"),
    scheduledAt:
      typeof payload.scheduledAt === "string"
        ? payload.scheduledAt
        : new Date().toISOString(),
    timezone: input.timezone ?? "UTC",
  }
}

export const scheduleConfig: ActionConfigField[] = [
  {
    name: "mode",
    label: "Frequency",
    type: "select",
    required: true,
    default: "daily",
    options: [
      { label: "Every interval", value: "interval" },
      { label: "Every day", value: "daily" },
      { label: "Specific weekdays", value: "weekly" },
      { label: "Cron expression", value: "cron" },
    ],
  },
  {
    name: "intervalValue",
    label: "Every",
    type: "number",
    required: true,
    default: "15",
    min: 1,
    max: 1440,
    placeholder: "15",
    showWhen: { field: "mode", values: ["interval"] },
  },
  {
    name: "intervalUnit",
    label: "Unit",
    type: "select",
    required: true,
    default: "minutes",
    options: [
      { label: "Minutes", value: "minutes" },
      { label: "Hours", value: "hours" },
    ],
    showWhen: { field: "mode", values: ["interval"] },
  },
  {
    name: "days",
    label: "Days of week",
    type: "weekdays",
    required: true,
    default: "mon,tue,wed,thu,fri",
    showWhen: { field: "mode", values: ["weekly"] },
  },
  {
    name: "hours",
    label: "Hour (0–23)",
    type: "number",
    placeholder: "9",
    required: true,
    default: "9",
    min: 0,
    max: 23,
    showWhen: { field: "mode", values: ["daily", "weekly"] },
  },
  {
    name: "minutes",
    label: "Minute (0–59)",
    type: "number",
    placeholder: "0",
    required: true,
    default: "0",
    min: 0,
    max: 59,
    showWhen: { field: "mode", values: ["daily", "weekly"] },
  },
  {
    name: "seconds",
    label: "Second (0–59)",
    type: "number",
    placeholder: "0",
    required: true,
    default: "0",
    min: 0,
    max: 59,
    showWhen: { field: "mode", values: ["daily"] },
  },
  {
    name: "cron",
    label: "Cron expression",
    type: "text",
    required: true,
    default: "0 9 * * 1-5",
    placeholder: "0 9 * * 1-5",
    description:
      "5-field cron: minute hour day-of-month month day-of-week (0 or 7 = Sunday).",
    showWhen: { field: "mode", values: ["cron"] },
  },
  {
    name: "timezone",
    label: "Timezone",
    type: "timezone",
    required: true,
    default: "UTC",
    showWhen: { field: "mode", values: ["daily", "weekly", "cron"] },
  },
]

const scheduleDefaults = Object.fromEntries(
  scheduleConfig.map((field) => [field.name, field.default])
)
