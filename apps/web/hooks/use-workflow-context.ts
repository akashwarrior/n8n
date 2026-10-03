"use client";

import { useAtomValue } from "jotai";
import { nodesAtom, edgesAtom, selectedNodeIdAtom } from "@/store/workflow-store";
import type { WorkflowNode } from "@/lib/workflow-types";

export function usePreviousNodes(): WorkflowNode[] {
  const nodes = useAtomValue(nodesAtom);
  const edges = useAtomValue(edgesAtom);
  const currentNodeId = useAtomValue(selectedNodeIdAtom);

  if (!currentNodeId) return [];

  const previousNodeIds = new Set<string>();
  const queue: string[] = [currentNodeId];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const nodeId = queue.shift()!;
    if (visited.has(nodeId)) continue;
    visited.add(nodeId);

    for (const edge of edges) {
      if (edge.target === nodeId && !visited.has(edge.source)) {
        previousNodeIds.add(edge.source);
        queue.push(edge.source);
      }
    }
  }

  return nodes.filter(
    (n) => previousNodeIds.has(n.id) && n.data.provider !== "triggers",
  );
}
