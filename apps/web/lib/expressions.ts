import { getActionId, getNodeDisplayName, type ProviderId } from "@n8n/actions"
import type { WorkflowNode } from "@/lib/workflow"

interface ExpressionError {
  expression: string
  message: string
}

export interface AutocompleteSuggestion {
  id: string
  label: string
  actionId?: string
  provider?: ProviderId
}

export function getExpressionAtCursor(
  text: string,
  cursorPosition: number
): { prefix: string; startPos: number } | null {
  const beforeCursor = text.slice(0, cursorPosition)
  const lastOpenBrace = beforeCursor.lastIndexOf("{{")
  if (lastOpenBrace === -1) return null

  const betweenBraces = beforeCursor.slice(lastOpenBrace + 2)
  if (betweenBraces.includes("}}")) return null

  return { prefix: betweenBraces, startPos: lastOpenBrace }
}

export function validateExpressions(
  text: string,
  availableNodes: WorkflowNode[]
): ExpressionError[] {
  const aliases = availableNodes.flatMap((node) =>
    [node.id, getNodeDisplayName(node.data)]
      .filter(Boolean)
      .map((name) => name.toLowerCase())
  )
  const errors: ExpressionError[] = []
  for (const [expression, content] of text.matchAll(/\{\{([^{}]+)\}\}/g)) {
    const reference = content!.trim().toLowerCase()
    if (
      !aliases.some(
        (alias) => reference === alias || reference.startsWith(alias + ".")
      )
    ) {
      errors.push({
        expression,
        message: `Step "${content!.trim().split(".")[0]}" not found`,
      })
    }
  }
  return errors
}

export function generateSuggestions(
  prefix: string,
  availableNodes: WorkflowNode[]
): AutocompleteSuggestion[] {
  const lowerPrefix = prefix.toLowerCase()
  const suggestions: AutocompleteSuggestion[] = []

  for (const node of availableNodes) {
    const label = getNodeDisplayName(node.data) || node.id
    if (
      node.id.toLowerCase().includes(lowerPrefix) ||
      label.toLowerCase().includes(lowerPrefix)
    ) {
      suggestions.push({
        id: getReference(node, availableNodes),
        label,
        actionId: getActionId(node.data),
        provider: node.data.provider,
      })
    }
  }
  return suggestions.slice(0, 20)
}

// Prefer the readable label when it identifies exactly one node; the executor
// resolves both labels and ids.
function getReference(node: WorkflowNode, nodes: WorkflowNode[]): string {
  const label = getNodeDisplayName(node.data)
  if (!label || /[.{}]/.test(label)) return node.id

  if (nodes.some((other) => other.id.toLowerCase() === label.toLowerCase()))
    return node.id
  const matches = nodes.filter(
    (other) =>
      getNodeDisplayName(other.data).toLowerCase() === label.toLowerCase()
  )
  return matches.length === 1 ? label : node.id
}

export function replaceExpressionAtCursor(
  text: string,
  cursorPosition: number,
  reference: string
): { newText: string; newCursorPosition: number } {
  const exprInfo = getExpressionAtCursor(text, cursorPosition)
  if (!exprInfo) return { newText: text, newCursorPosition: cursorPosition }

  const before = text.slice(0, exprInfo.startPos + 2)
  const after = text.slice(cursorPosition)
  const hasClosing = after.startsWith("}}")
  const newText = hasClosing
    ? `${before}${reference}${after}`
    : `${before}${reference}}}${after}`

  return {
    newText,
    newCursorPosition: before.length + reference.length + (hasClosing ? 0 : 2),
  }
}
