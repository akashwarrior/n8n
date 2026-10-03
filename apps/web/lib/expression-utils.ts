import type { WorkflowNode } from "@/lib/workflow-types";

export interface ExpressionMatch {
  full: string;
  content: string;
  nodeLabel: string;
  fieldPath: string[];
  start: number;
  end: number;
}

export interface ExpressionError {
  expression: string;
  message: string;
  type: "invalid_node" | "invalid_field" | "syntax";
}

export interface AutocompleteSuggestion {
  id: string;
  label: string;
  description?: string;
  type: "node" | "field";
  providerType?: string;
}

export function parseExpressions(text: string): ExpressionMatch[] {
  const regex = /\{\{([^}]+)\}\}/g;
  const matches: ExpressionMatch[] = [];
  let match;

  while ((match = regex.exec(text)) !== null) {
    const content = match[1].trim();
    const dotIndex = content.indexOf(".");
    matches.push({
      full: match[0],
      content,
      nodeLabel: dotIndex > -1 ? content.slice(0, dotIndex) : content,
      fieldPath: dotIndex > -1 ? content.slice(dotIndex + 1).split(".") : [],
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return matches;
}

export function getExpressionAtCursor(
  text: string,
  cursorPosition: number,
): { inExpression: boolean; prefix: string; startPos: number } | null {
  const beforeCursor = text.slice(0, cursorPosition);
  const lastOpenBrace = beforeCursor.lastIndexOf("{{");
  if (lastOpenBrace === -1) return null;

  const betweenBraces = beforeCursor.slice(lastOpenBrace + 2);
  if (betweenBraces.includes("}}")) return null;

  return { inExpression: true, prefix: betweenBraces, startPos: lastOpenBrace };
}

export function validateExpressions(
  text: string,
  availableNodes: WorkflowNode[],
): ExpressionError[] {
  const errors: ExpressionError[] = [];
  for (const expr of parseExpressions(text)) {
    if (!availableNodes.some((n) => n.id === expr.nodeLabel)) {
      errors.push({
        expression: expr.full,
        message: `Node "${expr.nodeLabel}" not found`,
        type: "invalid_node",
      });
    }
  }
  return errors;
}

export function generateSuggestions(
  prefix: string,
  availableNodes: WorkflowNode[],
): AutocompleteSuggestion[] {
  const lowerPrefix = prefix.toLowerCase();
  const suggestions: AutocompleteSuggestion[] = [];

  for (const node of availableNodes) {
    const label = node.data.label || node.id;
    if (
      node.id.toLowerCase().includes(lowerPrefix) ||
      label.toLowerCase().includes(lowerPrefix)
    ) {
      suggestions.push({
        id: node.id,
        label,
        type: "node",
        providerType: node.data.provider,
      });
    }
  }
  return suggestions.slice(0, 20);
}

export function replaceExpressionAtCursor(
  text: string,
  cursorPosition: number,
  nodeId: string,
): { newText: string; newCursorPosition: number } {
  const exprInfo = getExpressionAtCursor(text, cursorPosition);
  if (!exprInfo) return { newText: text, newCursorPosition: cursorPosition };

  const before = text.slice(0, exprInfo.startPos + 2);
  const after = text.slice(cursorPosition);
  const hasClosing = after.startsWith("}}");
  const newText = hasClosing
    ? `${before}${nodeId}${after}`
    : `${before}${nodeId}}}${after}`;

  return {
    newText,
    newCursorPosition: before.length + nodeId.length + (hasClosing ? 0 : 2),
  };
}
