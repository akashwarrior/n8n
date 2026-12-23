import assert from "node:assert/strict"
import { test } from "node:test"
import { createStore } from "jotai"
import { api } from "@/lib/api-client"
import {
  canRedoAtom,
  commitGraphAtom,
  flushAutosaveAtom,
  hasUnsavedChangesAtom,
  nodesAtom,
  onNodesChangeAtom,
  previewAtom,
  saveErrorAtom,
  undoAtom,
  updateNodeDataAtom,
} from "./workflow-store"

const node = { id: "step", position: { x: 0, y: 0 }, data: { label: "First" } }

test("a late save cannot clear a newer edit, and leaving flushes the last edit", async () => {
  const store = createStore()
  store.set(nodesAtom, [node])
  const update = api.workflows.update
  const labels: (string | undefined)[] = []
  const pending = Promise.withResolvers<Awaited<ReturnType<typeof update>>>()
  api.workflows.update = (_, graph) => {
    labels.push(graph.nodes?.[0]?.data.label)
    return pending.promise
  }
  try {
    store.set(updateNodeDataAtom, { id: "step", data: { label: "Second" } })
    const first = store.set(flushAutosaveAtom)
    store.set(updateNodeDataAtom, { id: "step", data: { label: "Third" } })
    pending.resolve({} as Awaited<ReturnType<typeof update>>)
    await first
    assert.equal(store.get(hasUnsavedChangesAtom), true)
    store.set(previewAtom, { nodes: [], edges: [] })
    await store.set(flushAutosaveAtom)
    assert.deepEqual(labels, ["Second", "Third"])
    assert.equal(store.get(hasUnsavedChangesAtom), false)
  } finally {
    api.workflows.update = update
  }
})

test("only a committed draft enters history, and failed saves stay dirty", async () => {
  const store = createStore()
  const graph = { nodes: [node], edges: [] }
  const update = api.workflows.update
  api.workflows.update = async () => {
    throw new Error("Offline")
  }
  try {
    store.set(previewAtom, graph)
    assert.deepEqual(store.get(nodesAtom), [])
    assert.equal(store.get(hasUnsavedChangesAtom), false)
    store.set(commitGraphAtom, graph)
    assert.equal(store.get(previewAtom), null)
    assert.deepEqual(store.get(nodesAtom), graph.nodes)
    store.set(undoAtom)
    store.set(previewAtom, graph)
    store.set(previewAtom, null)
    assert.deepEqual(store.get(nodesAtom), [])
    assert.equal(store.get(canRedoAtom), true)
    await store.set(flushAutosaveAtom)
    assert.equal(store.get(saveErrorAtom), "Offline")
    assert.equal(store.get(hasUnsavedChangesAtom), true)
  } finally {
    api.workflows.update = update
  }
})

test("draft nodes can be measured without editing the saved graph", () => {
  const store = createStore()
  const dimensions = { width: 180, height: 90 }
  store.set(previewAtom, { nodes: [node], edges: [] })
  store.set(onNodesChangeAtom, [
    { type: "dimensions", id: node.id, dimensions },
    { type: "remove", id: node.id },
  ])
  assert.deepEqual(store.get(previewAtom)?.nodes[0]?.measured, dimensions)
  assert.deepEqual(store.get(nodesAtom), [])
  assert.equal(store.get(hasUnsavedChangesAtom), false)
})
