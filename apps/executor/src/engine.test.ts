import { describe, expect, test } from "bun:test"
import {
  ACTION_IDS,
  PROVIDER_IDS,
  type ProviderId,
  type WebhookResponsePayload,
  type WorkflowEdge,
  type WorkflowNode,
} from "@n8n/actions"
import { executeGraph } from "./engine"
import { resolveConfigExpressions } from "./expressions"

function node(
  id: string,
  actionId: string,
  provider: ProviderId = PROVIDER_IDS.SYSTEM,
  config: Record<string, unknown> = {}
): WorkflowNode {
  return {
    id,
    type: "action",
    position: { x: 0, y: 0 },
    data: {
      label: id,
      provider,
      config: { actionId, ...config },
    },
  }
}

function edge(
  source: string,
  target: string,
  sourceHandle?: string
): WorkflowEdge {
  return {
    id: `${source}-${sourceHandle ?? "default"}-${target}`,
    source,
    target,
    ...(sourceHandle ? { sourceHandle } : {}),
  }
}

describe("workflow engine", () => {
  test("a condition skips the inactive branch and runs the merge once", async () => {
    const nodes = [
      node("trigger", ACTION_IDS.MANUAL, PROVIDER_IDS.TRIGGER),
      node("check", ACTION_IDS.CONDITION, PROVIDER_IDS.SYSTEM, {
        match: "all",
        rules: [{ left: "50", operator: "greater_than", right: "100" }],
      }),
      node("yesStep", ACTION_IDS.TRANSFORM, PROVIDER_IDS.SYSTEM, {
        mode: "fields",
        fields: [{ key: "path", value: "yes", type: "string" }],
      }),
      node("noStep", ACTION_IDS.TRANSFORM, PROVIDER_IDS.SYSTEM, {
        mode: "fields",
        fields: [{ key: "path", value: "no", type: "string" }],
      }),
      node("merge", ACTION_IDS.TRANSFORM, PROVIDER_IDS.SYSTEM, {
        mode: "fields",
        fields: [{ key: "merged", value: "{{noStep.path}}", type: "string" }],
      }),
    ]
    const edges = [
      edge("trigger", "check"),
      edge("check", "yesStep", "true"),
      edge("check", "noStep", "false"),
      edge("yesStep", "merge"),
      edge("noStep", "merge"),
    ]

    const finished: string[] = []
    const result = await executeGraph({
      nodes,
      edges,
      onNodeFinished: ({ nodeId }) => {
        finished.push(nodeId)
      },
    })
    expect(finished).toEqual(["trigger", "check", "noStep", "merge"])
    const byId = new Map(result.results.map((item) => [item.nodeId, item]))

    expect(result.status).toBe("SUCCESS")
    expect(byId.get("check")?.status).toBe("SUCCESS")
    expect(byId.get("yesStep")?.status).toBe("SKIPPED")
    expect(byId.get("noStep")?.status).toBe("SUCCESS")
    expect(byId.get("merge")?.status).toBe("SUCCESS")
    expect(byId.get("merge")?.output).toEqual({ merged: "no" })
  })

  test("Switch routes only to the matched case handle", async () => {
    const nodes = [
      node("trigger", ACTION_IDS.WEBHOOK, PROVIDER_IDS.TRIGGER, {
        sampleBody: '{"tier":"pro"}',
      }),
      node("router", ACTION_IDS.SWITCH, PROVIDER_IDS.SYSTEM, {
        value: "{{trigger.body.tier}}",
        cases: [
          { id: "case-1", label: "Free", operator: "equals", value: "free" },
          { id: "case-2", label: "Pro", operator: "equals", value: "pro" },
        ],
      }),
      node("freeBranch", ACTION_IDS.TRANSFORM, PROVIDER_IDS.SYSTEM, {
        mode: "fields",
        fields: [{ key: "plan", value: "free", type: "string" }],
      }),
      node("proBranch", ACTION_IDS.TRANSFORM, PROVIDER_IDS.SYSTEM, {
        mode: "fields",
        fields: [{ key: "plan", value: "pro", type: "string" }],
      }),
      node("fallback", ACTION_IDS.TRANSFORM, PROVIDER_IDS.SYSTEM, {
        mode: "fields",
        fields: [{ key: "plan", value: "other", type: "string" }],
      }),
    ]
    const edges = [
      edge("trigger", "router"),
      edge("router", "freeBranch", "case-1"),
      edge("router", "proBranch", "case-2"),
      edge("router", "fallback", "default"),
    ]

    const result = await executeGraph({
      nodes,
      edges,
    })
    const statuses = new Map(result.results.map((r) => [r.nodeId, r.status]))

    expect(result.status).toBe("SUCCESS")
    expect(statuses.get("freeBranch")).toBe("SKIPPED")
    expect(statuses.get("proBranch")).toBe("SUCCESS")
    expect(statuses.get("fallback")).toBe("SKIPPED")
  })

  test("Loop executes item body per array element and passes results to done branch", async () => {
    const nodes = [
      node("trigger", ACTION_IDS.WEBHOOK, PROVIDER_IDS.TRIGGER, {
        sampleBody: '{"orders":[{"id":1,"total":10},{"id":2,"total":25}]}',
      }),
      node("loop", ACTION_IDS.LOOP, PROVIDER_IDS.SYSTEM, {
        items: "{{trigger.body.orders}}",
        continueOnError: false,
      }),
      node("format", ACTION_IDS.TRANSFORM, PROVIDER_IDS.SYSTEM, {
        mode: "fields",
        fields: [
          { key: "orderId", value: "{{loop.item.id}}", type: "number" },
          { key: "pos", value: "{{loop.index}}", type: "number" },
        ],
      }),
      node("after", ACTION_IDS.TRANSFORM, PROVIDER_IDS.SYSTEM, {
        mode: "fields",
        fields: [{ key: "processed", value: "{{loop.count}}", type: "number" }],
      }),
    ]
    const edges = [
      edge("trigger", "loop"),
      edge("loop", "format", "item"),
      edge("loop", "after", "done"),
    ]

    const result = await executeGraph({
      nodes,
      edges,
    })
    const byId = new Map(result.results.map((r) => [r.nodeId, r]))

    expect(result.status).toBe("SUCCESS")
    expect(byId.get("loop")?.output).toMatchObject({
      count: 2,
      succeeded: 2,
      failed: 0,
    })
    expect(byId.get("format")?.output).toMatchObject({
      count: 2,
      iterations: [
        { index: 0, status: "SUCCESS", output: { orderId: 1, pos: 0 } },
        { index: 1, status: "SUCCESS", output: { orderId: 2, pos: 1 } },
      ],
    })
    expect(byId.get("after")?.output).toEqual({ processed: 2 })
  })

  test("Loop with empty array skips item branch and still activates done branch", async () => {
    const nodes = [
      node("trigger", ACTION_IDS.WEBHOOK, PROVIDER_IDS.TRIGGER, {
        sampleBody: '{"items":[]}',
      }),
      node("loop", ACTION_IDS.LOOP, PROVIDER_IDS.SYSTEM, {
        items: "{{trigger.body.items}}",
      }),
      node("bodyStep", ACTION_IDS.TRANSFORM, PROVIDER_IDS.SYSTEM, {
        mode: "fields",
        fields: [{ key: "x", value: "1", type: "number" }],
      }),
      node("doneStep", ACTION_IDS.TRANSFORM, PROVIDER_IDS.SYSTEM, {
        mode: "fields",
        fields: [{ key: "count", value: "{{loop.count}}", type: "number" }],
      }),
    ]

    const result = await executeGraph({
      nodes,
      edges: [
        edge("trigger", "loop"),
        edge("loop", "bodyStep", "item"),
        edge("loop", "doneStep", "done"),
      ],
    })
    const byId = new Map(result.results.map((r) => [r.nodeId, r]))

    expect(result.status).toBe("SUCCESS")
    expect(byId.get("bodyStep")?.status).toBe("SKIPPED")
    expect(byId.get("doneStep")?.status).toBe("SUCCESS")
    expect(byId.get("doneStep")?.output).toEqual({ count: 0 })
  })

  test("missing mandatory credential fails execution with no simulation", async () => {
    const nodes = [
      node("trigger", ACTION_IDS.MANUAL, PROVIDER_IDS.TRIGGER),
      node("email", ACTION_IDS.SEND_EMAIL, PROVIDER_IDS.RESEND, {
        to: "user@example.com",
        subject: "Hi",
        body: "Hello",
      }),
    ]

    const result = await executeGraph({
      nodes,
      edges: [edge("trigger", "email")],
      resolveCredentials: () => null,
    })

    const step = result.results.find((r) => r.nodeId === "email")
    expect(result.status).toBe("ERROR")
    expect(step?.status).toBe("ERROR")
    expect(step?.error).toContain("Missing required credential")
  })

  test("webhook replies resolve the default trigger label and deliver the response once", async () => {
    const captured: WebhookResponsePayload[] = []
    const nodes: WorkflowNode[] = [
      {
        id: "trigger",
        data: {
          provider: PROVIDER_IDS.TRIGGER,
          config: { actionId: ACTION_IDS.WEBHOOK },
        },
      },
      node("reply", ACTION_IDS.RESPOND_WEBHOOK, PROVIDER_IDS.SYSTEM, {
        statusCode: 201,
        contentType: "application/json",
        body: '{"hello":"{{Webhook.body.name}}"}',
      }),
    ]

    const result = await executeGraph({
      nodes,
      edges: [edge("trigger", "reply")],
      triggerPayload: { body: { name: "Ada" } },
      onWebhookResponse: (res) => {
        captured.push(res)
      },
    })

    expect(result.status).toBe("SUCCESS")
    expect(captured).toEqual([
      {
        statusCode: 201,
        contentType: "application/json",
        headers: {},
        body: { hello: "Ada" },
      },
    ])
  })

  test("a failed branch does not prevent an independent branch from running", async () => {
    const nodes = [
      node("trigger", ACTION_IDS.MANUAL, PROVIDER_IDS.TRIGGER),
      node("failed", "missing-action"),
      node("parallel", ACTION_IDS.TRANSFORM, PROVIDER_IDS.SYSTEM, {
        mode: "fields",
        fields: [{ key: "ok", value: "true", type: "boolean" }],
      }),
    ]

    const result = await executeGraph({
      nodes,
      edges: [edge("trigger", "failed"), edge("trigger", "parallel")],
    })
    const statuses = new Map(
      result.results.map((item) => [item.nodeId, item.status])
    )

    expect(result.status).toBe("ERROR")
    expect(statuses.get("failed")).toBe("ERROR")
    expect(statuses.get("parallel")).toBe("SUCCESS")
  })

  test("cycles are reported instead of leaving nodes pending", async () => {
    const nodes = [
      node("trigger", ACTION_IDS.MANUAL, PROVIDER_IDS.TRIGGER),
      node("a", ACTION_IDS.TRANSFORM, PROVIDER_IDS.SYSTEM, {
        mode: "fields",
        fields: [{ key: "v", value: "1", type: "number" }],
      }),
      node("b", ACTION_IDS.TRANSFORM, PROVIDER_IDS.SYSTEM, {
        mode: "fields",
        fields: [{ key: "v", value: "2", type: "number" }],
      }),
    ]

    const result = await executeGraph({
      nodes,
      edges: [edge("trigger", "a"), edge("a", "b"), edge("b", "a")],
    })

    expect(result.status).toBe("ERROR")
    expect(
      result.results.filter((item) => item.status === "SKIPPED")
    ).toHaveLength(2)
  })

  test("expressions preserve typed whole values and block prototype traversal", () => {
    const aliases = new Map([
      [
        "source",
        {
          nodeId: "source",
          output: { email: "a@b.co", id: 7, items: [1, 2, 3] },
        },
      ],
    ])

    const resolved = resolveConfigExpressions(
      {
        rawItems: "{{source.items}}",
        rawId: "{{source.id}}",
        interpolated: "Order #{{source.id}}",
        recipients: ["{{source.email}}", { id: "{{source.id}}" }],
        blocked: "{{source.__proto__.toString}}",
      },
      aliases
    )

    expect(resolved).toEqual({
      rawItems: [1, 2, 3],
      rawId: 7,
      interpolated: "Order #7",
      recipients: ["a@b.co", { id: 7 }],
      blocked: undefined,
    })
  })

  test("an http failure keeps its output on the errored step", async () => {
    const result = await executeGraph({
      nodes: [
        node("trigger", ACTION_IDS.MANUAL, PROVIDER_IDS.TRIGGER),
        node("http", ACTION_IDS.HTTP_REQUEST, PROVIDER_IDS.SYSTEM, {
          url: "https://example.com/missing",
          method: "GET",
        }),
      ],
      edges: [edge("trigger", "http")],
      getFetch: () =>
        (async () =>
          new Response('{"detail":"nope"}', {
            status: 404,
          })) as unknown as typeof fetch,
    })
    const step = result.results.find((item) => item.nodeId === "http")

    expect(step?.status).toBe("ERROR")
    expect(step?.error).toBe("HTTP request failed with status 404")
    expect(step?.output).toMatchObject({
      status: 404,
      ok: false,
      body: { detail: "nope" },
    })
  })

  test("step timeout aborts the in-flight request via AbortSignal", async () => {
    let aborted = false
    const result = await executeGraph({
      nodes: [
        node("trigger", ACTION_IDS.MANUAL, PROVIDER_IDS.TRIGGER),
        node("http", ACTION_IDS.HTTP_REQUEST, PROVIDER_IDS.SYSTEM, {
          url: "https://example.com/slow",
          method: "GET",
        }),
      ],
      edges: [edge("trigger", "http")],
      nodeTimeoutMs: 30,
      getFetch: () =>
        (async (_url: unknown, init?: RequestInit) =>
          new Promise<Response>((_, reject) => {
            init?.signal?.addEventListener("abort", () => {
              aborted = true
              reject(new Error("aborted"))
            })
          })) as unknown as typeof fetch,
    })

    const step = result.results.find((item) => item.nodeId === "http")
    expect(aborted).toBe(true)
    expect(step?.status).toBe("ERROR")
    expect(step?.error).toContain("timed out")
  })

  test("fails cleanly if the trigger node is disabled", async () => {
    const result = await executeGraph({
      nodes: [
        {
          id: "trigger",
          position: { x: 0, y: 0 },
          data: {
            provider: PROVIDER_IDS.TRIGGER,
            enabled: false,
            config: { actionId: ACTION_IDS.MANUAL },
          },
        },
      ],
      edges: [],
    })

    expect(result.status).toBe("ERROR")
    expect(result.results[0]?.error).toBe("Trigger step is disabled")
  })
})

describe("graph joins and expressions", () => {
  test("a loop resolves an item edge that goes directly to its done step", async () => {
    const result = await executeGraph({
      nodes: [
        node("trigger", ACTION_IDS.MANUAL, PROVIDER_IDS.TRIGGER),
        node("loop", ACTION_IDS.LOOP, PROVIDER_IDS.SYSTEM, { items: [1, 2] }),
        node("after", ACTION_IDS.TRANSFORM, PROVIDER_IDS.SYSTEM, {
          fields: [{ key: "count", value: "{{loop.count}}" }],
        }),
      ],
      edges: [
        edge("trigger", "loop"),
        edge("loop", "after", "item"),
        edge("loop", "after", "done"),
      ],
    })
    expect(result.status).toBe("SUCCESS")
    expect(result.results.at(-1)?.output).toEqual({ count: 2 })
  })

  test("loop entries with another dependency wait for its output", async () => {
    const result = await executeGraph({
      nodes: [
        node("start", ACTION_IDS.MANUAL, PROVIDER_IDS.TRIGGER),
        node("loop", ACTION_IDS.LOOP, PROVIDER_IDS.SYSTEM, { items: [8] }),
        node("second", ACTION_IDS.TRANSFORM, PROVIDER_IDS.SYSTEM, {
          fields: [{ key: "value", value: "{{first.value}}" }],
        }),
        node("first", ACTION_IDS.TRANSFORM, PROVIDER_IDS.SYSTEM, {
          fields: [{ key: "value", value: "{{loop.item}}" }],
        }),
      ],
      edges: [
        edge("start", "loop"),
        edge("loop", "second", "item"),
        edge("loop", "first", "item"),
        edge("first", "second"),
      ],
    })
    expect(
      result.results.find((step) => step.nodeId === "second")?.output
    ).toMatchObject({
      iterations: [{ output: { value: 8 } }],
    })
  })

  test("JSON templates escape text, keep typed values and resolve dotted step names", async () => {
    const body = { text: 'Alice "quoted"\nline', id: 42, data: [1, 2] }
    const result = await executeGraph({
      nodes: [
        node("hook.v2", ACTION_IDS.WEBHOOK, PROVIDER_IDS.TRIGGER),
        node("format", ACTION_IDS.TRANSFORM, PROVIDER_IDS.SYSTEM, {
          mode: "json",
          template:
            '{"title":"Say \\"{{hook.v2.body.text}}\\"","id":{{hook.v2.body.id}},"data":{{hook.v2.body.data}}}',
        }),
      ],
      edges: [edge("hook.v2", "format")],
      triggerPayload: { body },
    })
    expect(result.results.at(-1)?.output).toEqual({
      title: 'Say "' + body.text + '"',
      id: 42,
      data: [1, 2],
    })
  })
})
