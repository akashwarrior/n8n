import { cn } from "@/lib/utils"
import { Character, type Shape } from "./character"

const faces: { shape: Shape; color: number }[] = [
  { shape: "clock", color: 0 },
  { shape: "flower", color: 4 },
  { shape: "block", color: 2 },
  { shape: "mail", color: 5 },
  { shape: "branch", color: 3 },
  { shape: "cloud", color: 6 },
]

// Literal class names so Tailwind generates them.
const tints = [
  { bg: "bg-tint-lavender", fill: "fill-tint-lavender" },
  { bg: "bg-tint-pink", fill: "fill-tint-pink" },
  { bg: "bg-tint-green", fill: "fill-tint-green" },
  { bg: "bg-tint-blue", fill: "fill-tint-blue" },
  { bg: "bg-tint-lilac", fill: "fill-tint-lilac" },
  { bg: "bg-tint-peach", fill: "fill-tint-peach" },
]

function hash(id: string) {
  let value = 0
  for (const char of id) value = (value * 31 + char.charCodeAt(0)) >>> 0
  return value % faces.length
}

/** A stable pastel tint for a workflow or project id. */
export const tintOf = (id: string) => tints[hash(id)]!

/** A stable character for a workflow id. */
export function Face({ id, className }: { id: string; className?: string }) {
  const n = hash(id)
  const { shape, color } = faces[n]!
  return (
    <svg
      viewBox="-57 -57 114 114"
      aria-hidden="true"
      className={cn("size-8 shrink-0", className)}
    >
      <Character shape={shape} color={color} index={n} />
    </svg>
  )
}
