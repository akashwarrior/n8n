import assert from "node:assert/strict"
import { test } from "node:test"
import { normalizeConditionRules, normalizeTransformFields } from "@n8n/actions"
import { validateExpressions } from "./expressions"
import { fetchAllPages } from "./api-client"
import { parseExecutionId, summarize } from "./executions"
import { workflowGraphSchema } from "./validation"

test("run links accept only positive database IDs", () => {
  for (const id of ["0", "1.5", "1abc", "1e2", "2147483648", ["1"]]) {
    assert.equal(parseExecutionId(id), null)
  }
  assert.equal(parseExecutionId("42"), 42)
})

test("run summaries count every run and only mark successes as successful", () => {
  assert.deepEqual(
    summarize([{ date: "2026-01-01", success: 2, error: 1, other: 1 }]),
    {
      total: 4,
      failed: 1,
      rate: "50%",
    }
  )
})

test("pickers load later pages without losing filters", async () => {
  const original = globalThis.fetch
  const offsets: string[] = []
  globalThis.fetch = async (url) => {
    const params = new URL(String(url), "https://example.org").searchParams
    assert.equal(params.get("projectId"), "abc")
    offsets.push(params.get("offset")!)
    return Response.json({
      items: [offsets.length],
      hasMore: offsets.length < 2,
    })
  }
  try {
    assert.deepEqual(
      await fetchAllPages("/api/credentials?projectId=abc"),
      [1, 2]
    )
    assert.deepEqual(offsets, ["0", "1"])
  } finally {
    globalThis.fetch = original
  }
})

test("drafts can be incomplete but must have consistent, acyclic connections", () => {
  const nodes = ["a", "b"].map((id) => ({
    id,
    data: {},
    position: { x: 0, y: 0 },
  }))
  const edge = { id: "e", source: "a", target: "b" }
  const valid = (edges: (typeof edge)[]) =>
    workflowGraphSchema.safeParse({ nodes, edges }).success
  assert.ok(valid([edge]))
  assert.ok(!valid([edge, { id: "f", source: "b", target: "a" }]))
  assert.ok(!valid([{ ...edge, target: "missing" }]))
})

test("expression validation recognizes labels containing dots", () => {
  const nodes = [
    { id: "a", position: { x: 0, y: 0 }, data: { label: "Fetch v1.2" } },
  ]
  assert.deepEqual(validateExpressions("{{Fetch v1.2.body}}", nodes), [])
  assert.equal(validateExpressions("{{Fetch v1.body}}", nodes).length, 1)
})

test("editor text inputs can display typed condition and transform values", () => {
  assert.deepEqual(normalizeConditionRules([{ left: 7, right: false }]), [
    { left: "7", operator: "equals", right: "false" },
  ])
  assert.equal(
    normalizeTransformFields([{ key: "item", value: { id: 5 } }])[0]?.value,
    '{"id":5}'
  )
})
