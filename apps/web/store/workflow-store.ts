import type { EdgeChange, NodeChange } from "@xyflow/react";
import { applyEdgeChanges, applyNodeChanges } from "@xyflow/react";
import { atom, type Getter, type Setter } from "jotai";
import { api } from "@/lib/api-client";
import type {
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeData,
} from "@/lib/workflow-types";

export const nodesAtom = atom<WorkflowNode[]>([]);
export const edgesAtom = atom<WorkflowEdge[]>([]);
export const isGeneratingAtom = atom(false);
export const showWorkflowPanelAtom = atom(false);
export const workflowIdAtom = atom<string>("");
export const projectIdAtom = atom<string>("");
export const showExecutionTabAtom = atom<boolean>(false);
export const hasUnsavedChangesAtom = atom(false);

export const selectedNodeIdAtom = atom<string | null>((get) => {
  const selected = get(nodesAtom).find((n) => n.selected);
  return selected?.id ?? null;
});

type HistoryState = { nodes: WorkflowNode[]; edges: WorkflowEdge[] };
const historyAtom = atom<HistoryState[]>([]);
const futureAtom = atom<HistoryState[]>([]);

const MAX_HISTORY = 50;

const saveHistoryAtom = atom(null, (get, set) => {
  const history = get(historyAtom);
  const next = [...history, { nodes: get(nodesAtom), edges: get(edgesAtom) }];
  if (next.length > MAX_HISTORY) next.shift();
  set(historyAtom, next);
  set(futureAtom, []);
});

let autosaveTimeout: NodeJS.Timeout | null = null;
export const autosaveAtom = atom(
  null,
  async (get, set, opts?: { immediate: boolean }) => {
    const save = async () => {
      try {
        await api.workflow.update({
          id: get(workflowIdAtom),
          nodes: get(nodesAtom),
          edges: get(edgesAtom),
        });
        set(hasUnsavedChangesAtom, false);
      } catch (e) {
        console.error("Autosave failed:", e);
      }
    };
    if (opts?.immediate) {
      await save();
    } else {
      if (autosaveTimeout) clearTimeout(autosaveTimeout);
      autosaveTimeout = setTimeout(save, 1000);
    }
  },
);

function markDirty(set: Setter, opts?: { immediate: boolean }) {
  set(hasUnsavedChangesAtom, true);
  set(autosaveAtom, opts);
}

export const onNodesChangeAtom = atom(
  null,
  (get, set, changes: NodeChange[]) => {
    const isRemoveOrDrop = changes.some(
      (c) => c.type === "remove" || (c.type === "position" && c.dragging === false),
    );
    const isRemove = changes.some((c) => c.type === "remove");
    const isNotSelect = changes.some((c) => c.type !== "select");

    if (isRemoveOrDrop) set(saveHistoryAtom);
    set(nodesAtom, applyNodeChanges(changes, get(nodesAtom)) as WorkflowNode[]);
    if (isRemove) set(showWorkflowPanelAtom, false);
    if (isNotSelect) markDirty(set);
  },
);

export const onEdgesChangeAtom = atom(
  null,
  (get, set, changes: EdgeChange[]) => {
    const hasRemove = changes.some((c) => c.type === "remove");
    if (hasRemove) set(saveHistoryAtom);
    set(edgesAtom, applyEdgeChanges(changes, get(edgesAtom)));
    if (hasRemove) markDirty(set, { immediate: true });
  },
);

export const addEdgeAtom = atom(null, (get, set, edge: WorkflowEdge) => {
  set(saveHistoryAtom);
  set(edgesAtom, [...get(edgesAtom), edge]);
  markDirty(set, { immediate: true });
});

function addNodeWithEdge(
  get: Getter,
  set: Setter,
  node: WorkflowNode,
  edge?: WorkflowEdge,
) {
  set(saveHistoryAtom);
  set(nodesAtom, [
    ...get(nodesAtom).map((n) => ({ ...n, selected: false })),
    { ...node, selected: true },
  ]);
  if (edge) set(edgesAtom, [...get(edgesAtom), edge]);
  markDirty(set, { immediate: true });
}

export const addNodeAtom = atom(null, (get, set, node: WorkflowNode) => {
  addNodeWithEdge(get, set, node);
});

export const addNodeWithEdgeAtom = atom(
  null,
  (get, set, { node, edge }: { node: WorkflowNode; edge: WorkflowEdge }) => {
    addNodeWithEdge(get, set, node, edge);
  },
);

export const updateNodeAtom = atom(
  null,
  (get, set, { id, data }: { id: string; data: Partial<WorkflowNodeData> }) => {
    set(saveHistoryAtom);
    set(
      nodesAtom,
      get(nodesAtom).map((n) =>
        n.id === id ? { ...n, data: { ...n.data, ...data } } : n,
      ),
    );
    markDirty(set);
  },
);

function deleteNodes(
  get: Getter,
  set: Setter,
  predicate: (node: WorkflowNode) => boolean,
) {
  set(saveHistoryAtom);
  const removedIds = new Set(
    get(nodesAtom).filter(predicate).map((n) => n.id),
  );
  set(nodesAtom, get(nodesAtom).filter((n) => !predicate(n)));
  set(
    edgesAtom,
    get(edgesAtom).filter(
      (e) => !removedIds.has(e.source) && !removedIds.has(e.target),
    ),
  );
  set(showWorkflowPanelAtom, false);
  markDirty(set, { immediate: true });
}

export const deleteNodeAtom = atom(null, (get, set, nodeId: string) => {
  deleteNodes(get, set, (n) => n.id === nodeId);
});

export const deleteSelectedItemsAtom = atom(null, (get, set) => {
  deleteNodes(get, set, (n) => n.selected === true);
});

function restoreState(
  get: Getter,
  set: Setter,
  fromAtom: typeof historyAtom,
  toAtom: typeof futureAtom,
) {
  const stack = get(fromAtom);
  if (!stack.length) return;
  set(toAtom, [...get(toAtom), { nodes: get(nodesAtom), edges: get(edgesAtom) }]);
  const nextStack = [...stack];
  const state = nextStack.pop()!;
  set(fromAtom, nextStack);
  set(nodesAtom, state.nodes);
  set(edgesAtom, state.edges);
  markDirty(set);
}

export const undoAtom = atom(null, (get, set) => {
  restoreState(get, set, historyAtom, futureAtom);
});

export const redoAtom = atom(null, (get, set) => {
  restoreState(get, set, futureAtom, historyAtom);
});

export const canUndoAtom = atom((get) => get(historyAtom).length > 0);
export const canRedoAtom = atom((get) => get(futureAtom).length > 0);