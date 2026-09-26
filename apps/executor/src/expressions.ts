type OutputValue = unknown;

export type NodeOutputMap = Map<string, OutputValue>;

const TOKEN_REGEX = /\{\{\s*([^{}]+?)\s*\}\}/g;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function getByPath(
  value: unknown,
  path: string,
): OutputValue | undefined {
  const parts = path.split(".").filter(Boolean);
  let current = value;
  for (const part of parts) {
    if (Array.isArray(current)) {
      const index = Number(part);
      if (Number.isNaN(index)) return undefined;
      current = current[index];
    } else if (isPlainObject(current)) {
      current = current[part];
    } else {
      return undefined;
    }
  }
  return current;
}

export function formatValue(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export type NodeAlias = { nodeId: string; output: OutputValue };

export function buildAliasIndex(
  nodes: { id: string; name?: string }[],
  outputs: NodeOutputMap,
) {
  const aliases = new Map<string, NodeAlias>();

  for (const node of nodes) {
    const output = outputs.get(node.id);
    if (output === undefined) continue;
    const entry: NodeAlias = { nodeId: node.id, output };

    const names = [node.name, node.id].filter((name): name is string =>
      Boolean(name?.trim()),
    );
    const seen = new Set<string>();
    for (const name of names) {
      const key = name.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      aliases.set(key, entry);
    }
  }

  return aliases;
}

export function resolveString(
  value: string,
  aliases: Map<string, NodeAlias>,
): string {
  return value.replace(TOKEN_REGEX, (raw, expression: string) => {
    const expr = expression.trim();
    if (!expr) return raw;

    const normalized = expr.toLowerCase();
    const direct = aliases.get(normalized);
    if (direct) {
      return formatValue(direct.output);
    }

    const prefixAliases = Array.from(aliases.entries())
      .filter(([alias]) => normalized.startsWith(alias + "."))
      .sort(([a], [b]) => b.length - a.length);

    for (const [alias, entry] of prefixAliases) {
      const path = expr.slice(alias.length + 1);
      const resolved = getByPath(entry.output, path);
      return formatValue(resolved);
    }

    return raw;
  });
}

export function resolveConfigExpressions(
  config: Record<string, unknown>,
  aliases: Map<string, NodeAlias>,
): Record<string, unknown> {
  const resolved: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(config)) {
    if (typeof value === "string") {
      resolved[key] = resolveString(value, aliases);
    } else if (isPlainObject(value)) {
      resolved[key] = resolveConfigExpressions(value, aliases);
    } else {
      resolved[key] = value;
    }
  }
  return resolved;
}
