import {
  isJsonField,
  isRecord,
  toText,
  type ActionConfigField,
} from "@n8n/actions"

type Aliases = Map<string, { output: unknown }>

const TOKEN_REGEX = /\{\{\s*([^{}]+?)\s*\}\}/g
const EXACT_TOKEN_REGEX = /^\{\{\s*([^{}]+?)\s*\}\}$/
const BLOCKED_PATH_PARTS = new Set(["__proto__", "prototype", "constructor"])

function getByPath(value: unknown, path: string): unknown {
  const parts = path.split(".").filter(Boolean)
  let current = value
  for (const part of parts) {
    if (BLOCKED_PATH_PARTS.has(part)) return undefined
    if (Array.isArray(current)) {
      if (!/^(0|[1-9]\d*)$/.test(part)) return undefined
      const index = Number(part)
      current = current[index]
    } else if (isRecord(current) && Object.hasOwn(current, part)) {
      current = current[part]
    } else {
      return undefined
    }
  }
  return current
}

export function buildAliasIndex(
  nodes: { id: string; name?: string }[],
  outputs: Map<string, unknown>
): Aliases {
  const aliases: Aliases = new Map()
  for (const { id, name } of nodes) {
    if (name?.trim() && outputs.has(id)) {
      aliases.set(name.trim().toLowerCase(), { output: outputs.get(id) })
    }
  }
  // An explicit id must always resolve even when a label matches it.
  for (const [id, output] of outputs) aliases.set(id.toLowerCase(), { output })
  return aliases
}

// Try the longest label first so labels can contain dots.
function lookupExpression(expr: string, aliases: Aliases) {
  for (let end = expr.length; end > 0; end = expr.lastIndexOf(".", end - 1)) {
    const entry = aliases.get(expr.slice(0, end).toLowerCase())
    if (entry)
      return {
        value:
          end === expr.length
            ? entry.output
            : getByPath(entry.output, expr.slice(end + 1)),
      }
  }
}

function resolveString(value: string, aliases: Aliases, json = false): unknown {
  const exact = value.trim().match(EXACT_TOKEN_REGEX)
  if (exact) {
    const resolved = lookupExpression(exact[1]!.trim(), aliases)
    return resolved ? resolved.value : value
  }

  // In JSON, quoted substitutions are text, unquoted ones retain their type.
  let quoted = false
  const tokens = json ? /\\.|"|\{\{([^{}]+)\}\}/g : TOKEN_REGEX
  return value.replace(tokens, (raw, expression?: string) => {
    if (!expression) {
      if (raw === '"') quoted = !quoted
      return raw
    }
    const resolved = lookupExpression(expression.trim(), aliases)
    if (!resolved) return raw
    if (!json) return toText(resolved.value)
    return quoted
      ? JSON.stringify(toText(resolved.value)).slice(1, -1)
      : JSON.stringify(resolved.value ?? null)
  })
}

export function resolveConfigExpressions(
  config: Record<string, unknown>,
  aliases: Aliases,
  fields: ActionConfigField[] = []
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(config).map(([key, value]) => {
      const field = fields.find((item) => item.name === key)
      if (field && typeof value === "string" && value.includes("{{")) {
        return [key, resolveString(value, aliases, isJsonField(field, config))]
      }
      return [key, resolveValue(value, aliases)]
    })
  )
}

function resolveValue(value: unknown, aliases: Aliases): unknown {
  if (typeof value === "string") return resolveString(value, aliases)
  if (Array.isArray(value)) {
    return value.map((item) => resolveValue(item, aliases))
  }
  if (isRecord(value)) {
    return resolveConfigExpressions(value, aliases)
  }
  return value
}
