import { describe, expect, test } from "bun:test"
import {
  ACTION_IDS,
  findAction,
  ActionError,
  PROVIDER_IDS,
  applyWorkflowPatch,
  getNodeProblem,
  getNodeHeight,
  getSwitchOutputHandles,
  getWorkflowProblems,
  isCompletePatchOp,
  isScheduleDue,
  layoutWorkflowNodes,
  normalizeSwitchCases,
  sanitizeCredentialConfig,
  validateCronExpression,
  type ExecutionContext,
  type ProviderId,
  type WorkflowEdge,
  type WorkflowNode,
} from "@n8n/actions"

type Call = { url: string; init: RequestInit }

function stubFetch(
  respond: (call: Call, index: number) => Response | Promise<Response>
): {
  fetch: typeof fetch
  calls: Call[]
} {
  const calls: Call[] = []
  const stub = async (url: string | URL | Request, init?: RequestInit) => {
    const call: Call = { url: String(url), init: init ?? {} }
    calls.push(call)
    return respond(call, calls.length - 1)
  }
  return { fetch: stub as unknown as typeof fetch, calls }
}

const ctx = (
  fetchImpl?: typeof fetch,
  credentials: Record<string, string> = {},
  signal?: AbortSignal
): ExecutionContext => ({
  credentials,
  fetch: fetchImpl,
  signal,
})

const http = findAction(PROVIDER_IDS.SYSTEM, ACTION_IDS.HTTP_REQUEST)!
const condition = findAction(PROVIDER_IDS.SYSTEM, ACTION_IDS.CONDITION)!
const switchAction = findAction(PROVIDER_IDS.SYSTEM, ACTION_IDS.SWITCH)!
const transform = findAction(PROVIDER_IDS.SYSTEM, ACTION_IDS.TRANSFORM)!
const delay = findAction(PROVIDER_IDS.SYSTEM, ACTION_IDS.DELAY)!
const respondWebhook = findAction(
  PROVIDER_IDS.SYSTEM,
  ACTION_IDS.RESPOND_WEBHOOK
)!
const aiGenerate = findAction(PROVIDER_IDS.AI, ACTION_IDS.AI_GENERATE)!
const webhook = findAction(PROVIDER_IDS.TRIGGER, ACTION_IDS.WEBHOOK)!
const schedule = findAction(PROVIDER_IDS.TRIGGER, ACTION_IDS.SCHEDULE)!
const manual = findAction(PROVIDER_IDS.TRIGGER, ACTION_IDS.MANUAL)!
const sendEmail = findAction(PROVIDER_IDS.RESEND, ACTION_IDS.SEND_EMAIL)!

describe("http request action", () => {
  test("parses JSON body, query parameters, and exposes status and headers", async () => {
    const { fetch, calls } = stubFetch(
      () =>
        new Response('{"url":"https://x.test"}', {
          headers: { "content-type": "application/json" },
        })
    )
    const output = await http.run(
      {
        url: "https://x.test/items?existing=1",
        method: "GET",
        queryParams: '{"page":2,"filter":"open"}',
      },
      ctx(fetch)
    )

    expect(calls[0]!.url).toBe(
      "https://x.test/items?existing=1&page=2&filter=open"
    )
    expect(output).toMatchObject({
      status: 200,
      ok: true,
      body: { url: "https://x.test" },
      headers: { "content-type": "application/json" },
    })
  })

  test("injects Bearer, API Key, and Basic HTTP credentials", async () => {
    const { fetch, calls } = stubFetch(() => new Response("{}"))

    await http.run(
      { url: "https://x.test", method: "GET" },
      ctx(fetch, { authType: "bearer", token: "tok_123" })
    )
    await http.run(
      { url: "https://x.test", method: "GET" },
      ctx(fetch, {
        authType: "header",
        headerName: "X-Custom-Key",
        token: "secret_key",
      })
    )
    await http.run(
      { url: "https://x.test", method: "GET" },
      ctx(fetch, { authType: "basic", username: "alice", password: "pw" })
    )

    expect(
      (calls[0]!.init.headers as Record<string, string>)["authorization"]
    ).toBe("Bearer tok_123")
    expect(
      (calls[1]!.init.headers as Record<string, string>)["X-Custom-Key"]
    ).toBe("secret_key")
    expect(
      (calls[2]!.init.headers as Record<string, string>)["authorization"]
    ).toBe(`Basic ${btoa("alice:pw")}`)
  })

  test("keeps plain text as a string and sets content-type only with a body", async () => {
    const { fetch, calls } = stubFetch(() => new Response("hello"))
    const post = { url: "https://x.test", method: "POST" }
    await http.run({ ...post, body: '{"a":1}' }, ctx(fetch))
    await http.run({ ...post, body: "Hello" }, ctx(fetch))
    await http.run(
      {
        ...post,
        body: "<root/>",
        headers: '{"Content-Type":"application/xml"}',
      },
      ctx(fetch)
    )
    const output = await http.run({ url: post.url, method: "GET" }, ctx(fetch))

    expect(output).toMatchObject({ body: "hello" })
    expect(calls.map((call) => call.init.headers)).toEqual([
      { "content-type": "application/json" },
      { "content-type": "text/plain" },
      { "Content-Type": "application/xml" },
      {},
    ])
    expect(calls[3]!.init.body).toBeUndefined()
  })

  test("retries transient 503 responses and succeeds on retry", async () => {
    const { fetch, calls } = stubFetch((_call, index) =>
      index === 0
        ? new Response('{"busy":true}', { status: 503 })
        : new Response('{"ok":true}', { status: 200 })
    )

    const output = await http.run(
      { url: "https://x.test", method: "GET", retries: 2 },
      ctx(fetch)
    )

    expect(calls).toHaveLength(2)
    expect(output).toMatchObject({ status: 200, ok: true, body: { ok: true } })
  })

  test("continueOnError returns non-2xx response instead of throwing", async () => {
    const { fetch } = stubFetch(() => new Response('{"e":1}', { status: 404 }))

    const output = await http.run(
      { url: "https://x.test", method: "GET", continueOnError: true },
      ctx(fetch)
    )
    expect(output).toMatchObject({
      status: 404,
      ok: false,
      body: { e: 1 },
    })
  })

  test("rejects malformed headers, invalid protocols, and unsupported methods", async () => {
    await expect(
      http.run({ url: "https://x.test", headers: "{bad" }, ctx())
    ).rejects.toThrow("Headers must be a valid JSON object")
    await expect(
      http.run({ url: "ftp://x.test" }, ctx())
    ).rejects.toBeInstanceOf(ActionError)
    await expect(
      http.run({ url: "https://x.test", method: "TRACE" }, ctx())
    ).rejects.toThrow("Unsupported HTTP method")
  })

  test("truncates huge responses instead of parsing", async () => {
    const big = `{"pad":"${"a".repeat(1_200_000)}"}`
    const { fetch } = stubFetch(() => new Response(big))
    const output = (await http.run({ url: "https://x.test" }, ctx(fetch))) as {
      body: string
    }

    expect(typeof output.body).toBe("string")
    expect(output.body.endsWith("\n…[truncated]")).toBe(true)
    expect(output.body.length).toBeLessThan(1_000_100)
  })
})

describe("condition action", () => {
  test("evaluates structured rules with ALL (AND) and ANY (OR)", async () => {
    const allTrue = await condition.run(
      {
        match: "all",
        rules: [
          { left: 150, operator: "greater_than", right: "100" },
          { left: "vip@acme.io", operator: "ends_with", right: "@acme.io" },
          { left: "hello world", operator: "contains", right: "world" },
        ],
      },
      ctx()
    )
    expect(allTrue).toMatchObject({ value: true, branch: "true" })

    const anyTrue = await condition.run(
      {
        match: "any",
        rules: [
          { left: "draft", operator: "equals", right: "paid" },
          { left: "", operator: "is_empty", right: "" },
        ],
      },
      ctx()
    )
    expect(anyTrue).toMatchObject({ value: true, branch: "true" })

    const regexMatch = await condition.run(
      {
        match: "all",
        rules: [{ left: "ORD-2026", operator: "regex", right: "^ORD-\\d{4}$" }],
      },
      ctx()
    )
    expect(regexMatch).toMatchObject({ value: true, branch: "true" })

    const falsyCheck = await condition.run(
      {
        match: "all",
        rules: [{ left: false, operator: "is_false", right: "" }],
      },
      ctx()
    )
    expect(falsyCheck).toMatchObject({ value: true, branch: "true" })
  })

  test("rejects empty rules and invalid regex", async () => {
    await expect(condition.run({ rules: [] }, ctx())).rejects.toBeInstanceOf(
      ActionError
    )
    await expect(
      condition.run(
        { rules: [{ left: "abc", operator: "regex", right: "[" }] },
        ctx()
      )
    ).rejects.toThrow("Invalid regular expression")
  })
})

describe("switch action", () => {
  const cases = [
    {
      id: "case-1",
      label: "Order",
      operator: "equals",
      value: "order.created",
    },
    {
      id: "case-2",
      label: "Refund",
      operator: "starts_with",
      value: "refund.",
    },
  ]

  test("routes to first matching case or default", async () => {
    expect(
      await switchAction.run({ value: "order.created", cases }, ctx())
    ).toEqual({
      value: "order.created",
      matchedCase: "case-1",
      branch: "case-1",
    })

    expect(
      await switchAction.run({ value: "refund.issued", cases }, ctx())
    ).toEqual({
      value: "refund.issued",
      matchedCase: "case-2",
      branch: "case-2",
    })

    expect(await switchAction.run({ value: "ping", cases }, ctx())).toEqual({
      value: "ping",
      matchedCase: null,
      branch: "default",
    })
  })
})

describe("transform action", () => {
  test("merges typed fields without mutating upstream objects", async () => {
    const customer = { id: 3 }
    const output = await transform.run(
      {
        mode: "fields",
        includeSource: { existing: true },
        fields: [
          { key: "customer", value: customer },
          { key: "customer.email", value: "a@b.io", type: "string" },
          { key: "total", value: "42.5", type: "number" },
          { key: "vip", value: "true", type: "boolean" },
          { key: "tags", value: '["new","paid"]', type: "json" },
        ],
      },
      ctx()
    )
    expect(customer).toEqual({ id: 3 })
    expect(output).toEqual({
      existing: true,
      customer: { id: 3, email: "a@b.io" },
      total: 42.5,
      vip: true,
      tags: ["new", "paid"],
    })
  })

  test("blocks prototype-polluting field keys", async () => {
    await expect(
      transform.run(
        {
          mode: "fields",
          fields: [{ key: "__proto__.polluted", value: "1", type: "string" }],
        },
        ctx()
      )
    ).rejects.toThrow('Field name "__proto__" is not allowed')
  })

  test("rejects empty and null numeric fields", async () => {
    for (const value of ["", null]) {
      await expect(
        transform.run(
          {
            mode: "fields",
            fields: [{ key: "amount", value, type: "number" }],
          },
          ctx()
        )
      ).rejects.toBeInstanceOf(ActionError)
    }
  })
})

describe("delay action", () => {
  test("waits for configured duration and respects abort signal", async () => {
    const output = await delay.run({ duration: 0.02, unit: "seconds" }, ctx())
    expect(output).toMatchObject({ delayedMs: 20 })

    const controller = new AbortController()
    setTimeout(() => controller.abort(), 10)
    await expect(
      delay.run(
        { duration: 5, unit: "seconds" },
        ctx(undefined, {}, controller.signal)
      )
    ).rejects.toThrow("cancelled")

    await expect(
      delay.run({ duration: 10, unit: "minutes" }, ctx())
    ).rejects.toThrow("cannot exceed 5 minutes")
  })
})

describe("respond-webhook action", () => {
  test("validates status, parses JSON and filters hop-by-hop headers and cookies", async () => {
    const output = await respondWebhook.run(
      {
        statusCode: 201,
        contentType: "application/json",
        headers:
          '{"X-Trace":"1","Transfer-Encoding":"chunked","Set-Cookie":"a=b"}',
        body: '{"created":true}',
      },
      ctx()
    )

    expect(output).toEqual({
      statusCode: 201,
      contentType: "application/json",
      headers: { "X-Trace": "1" },
      body: { created: true },
    })

    for (const statusCode of [199, 600]) {
      await expect(
        respondWebhook.run({ statusCode, body: "{}" }, ctx())
      ).rejects.toThrow("between 200 and 599")
    }
  })
})

describe("ai generate action", () => {
  test("OpenAI parses fenced JSON and reports usage", async () => {
    const openAiStub = stubFetch(() =>
      Response.json({
        choices: [
          { message: { content: '```json\n{"sentiment":"positive"}\n```' } },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5 },
      })
    )
    const openAiResult = await aiGenerate.run(
      {
        model: "gpt-4o-mini",
        prompt: "Classify",
        outputFormat: "json",
      },
      ctx(openAiStub.fetch, { vendor: "openai", apiKey: "sk-test" })
    )
    expect(openAiResult).toEqual({
      text: '{"sentiment":"positive"}',
      data: { sentiment: "positive" },
      model: "gpt-4o-mini",
      usage: { inputTokens: 10, outputTokens: 5 },
    })
    expect(openAiStub.calls[0]!.url).toBe(
      "https://api.openai.com/v1/chat/completions"
    )
  })

  test("Gemini excludes thought parts when parsing JSON", async () => {
    const geminiStub = stubFetch(() =>
      Response.json({
        candidates: [
          {
            content: {
              parts: [
                { thought: true, text: "internal" },
                { text: '{"score":9}' },
              ],
            },
          },
        ],
        usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 4 },
      })
    )
    const geminiResult = await aiGenerate.run(
      { model: "gemini-2.5-flash", prompt: "Rate", outputFormat: "json" },
      ctx(geminiStub.fetch, { vendor: "gemini", apiKey: "gm-test" })
    )
    expect(geminiResult).toEqual({
      text: '{"score":9}',
      data: { score: 9 },
      model: "gemini-2.5-flash",
      usage: { inputTokens: 12, outputTokens: 4 },
    })
  })

  test("Anthropic caps temperature at one and returns text and usage", async () => {
    const anthropicStub = stubFetch(() =>
      Response.json({
        content: [{ type: "text", text: "Hello from Claude" }],
        usage: { input_tokens: 8, output_tokens: 3 },
      })
    )
    const anthropicResult = await aiGenerate.run(
      { model: "claude-sonnet-4-5", prompt: "Say hi", temperature: 1.8 },
      ctx(anthropicStub.fetch, { vendor: "anthropic", apiKey: "ant-test" })
    )
    expect(
      JSON.parse(anthropicStub.calls[0]!.init.body as string).temperature
    ).toBe(1)
    expect(anthropicResult).toEqual({
      text: "Hello from Claude",
      model: "claude-sonnet-4-5",
      usage: { inputTokens: 8, outputTokens: 3 },
    })
  })

  test("fails clearly when AI credentials are missing", async () => {
    await expect(
      aiGenerate.run({ model: "gpt-4o-mini", prompt: "Hi" }, ctx())
    ).rejects.toThrow("AI API key is not configured")
  })
})

describe("trigger actions & schedule matching", () => {
  test("manual and webhook triggers", async () => {
    expect(await manual.run({}, ctx())).toMatchObject({ event: "manual" })

    expect(
      await webhook.run({ method: "POST", sampleBody: '{"a":1}' }, ctx())
    ).toEqual({
      event: "webhook",
      method: "POST",
      headers: {},
      query: {},
      body: { a: 1 },
    })

    const payload = {
      method: "PUT",
      headers: { "x-id": "42" },
      query: { q: "1" },
      body: { ok: true },
    }
    expect(await webhook.run({ payload }, ctx())).toEqual({
      event: "webhook",
      ...payload,
    })
  })

  test("schedule supports interval, daily, weekly, and 5-field cron with timezones", async () => {
    // 2026-08-24 is a Monday (UTC 12:30:00 -> Asia/Kolkata 18:00:00)
    const instant = new Date("2026-08-24T12:30:00.000Z")

    expect(
      isScheduleDue(
        { mode: "interval", intervalValue: "15", intervalUnit: "minutes" },
        instant
      )
    ).toBe(true)
    expect(
      isScheduleDue(
        { mode: "interval", intervalValue: "20", intervalUnit: "minutes" },
        instant
      )
    ).toBe(false)

    expect(
      isScheduleDue(
        { mode: "daily", hours: "18", minutes: "0", timezone: "Asia/Kolkata" },
        instant
      )
    ).toBe(true)

    expect(
      isScheduleDue(
        {
          mode: "weekly",
          days: "mon,wed",
          hours: "12",
          minutes: "30",
          timezone: "UTC",
        },
        instant
      )
    ).toBe(true)
    expect(
      isScheduleDue(
        {
          mode: "weekly",
          days: "tue,thu",
          hours: "12",
          minutes: "30",
          timezone: "UTC",
        },
        instant
      )
    ).toBe(false)

    expect(
      isScheduleDue(
        { mode: "cron", cron: "*/15 12 * * 1", timezone: "UTC" },
        instant
      )
    ).toBe(true)
    expect(
      isScheduleDue(
        { mode: "cron", cron: "0 9 * * 1-5", timezone: "UTC" },
        instant
      )
    ).toBe(false)
    expect(validateCronExpression("*/15 9-17 * * 1-5")).toBeNull()
    expect(validateCronExpression("not a cron")).toContain("5 fields")

    expect(
      await schedule.run(
        {
          mode: "cron",
          timezone: "Asia/Kolkata",
          payload: { scheduledAt: instant.toISOString() },
        },
        ctx()
      )
    ).toEqual({
      event: "schedule",
      mode: "cron",
      scheduledAt: instant.toISOString(),
      timezone: "Asia/Kolkata",
    })
  })
})

describe("resend email action", () => {
  const credentials = { apiKey: "re_key", fromEmail: "Me <me@x.test>" }

  test("posts HTML, CC, BCC, Reply-To, and custom From to Resend", async () => {
    const { fetch, calls } = stubFetch(
      () => new Response('{"id":"email_1"}', { status: 200 })
    )
    const output = await sendEmail.run(
      {
        to: "a@x.test, b@x.test",
        cc: "c@x.test",
        bcc: "d@x.test",
        replyTo: "reply@x.test",
        from: "Team <team@x.test>",
        subject: "Digest",
        format: "html",
        body: "<h1>Hello</h1>",
      },
      ctx(fetch, credentials)
    )

    expect(output).toEqual({
      id: "email_1",
      to: ["a@x.test", "b@x.test"],
      subject: "Digest",
    })
    expect(calls[0]!.url).toBe("https://api.resend.com/emails")
    expect(JSON.parse(calls[0]!.init.body as string)).toEqual({
      from: "Team <team@x.test>",
      to: ["a@x.test", "b@x.test"],
      cc: ["c@x.test"],
      bcc: ["d@x.test"],
      reply_to: "reply@x.test",
      subject: "Digest",
      html: "<h1>Hello</h1>",
      text: "Hello",
    })
  })

  test("fails when Resend credentials are missing or API returns error", async () => {
    const { fetch } = stubFetch(
      () => new Response('{"message":"bad key"}', { status: 401 })
    )
    await expect(
      sendEmail.run(
        { to: "to@x.test", subject: "Hi", body: "Body" },
        ctx(fetch, credentials)
      )
    ).rejects.toThrow("bad key")

    await expect(
      sendEmail.run(
        { to: "to@x.test", subject: "Hi", body: "Body" },
        ctx(fetch, {})
      )
    ).rejects.toBeInstanceOf(ActionError)
  })
})

const stepNode = (
  id: string,
  provider: ProviderId,
  actionId: string,
  config: Record<string, unknown> = {},
  enabled = true
) => ({
  id,
  position: { x: 0, y: 0 },
  data: { provider, enabled, config: { actionId, ...config } },
})
const link = (source: string, target: string): WorkflowEdge => ({
  id: `${source}-${target}`,
  source,
  target,
})

describe("workflow progression & switch edge cases", () => {
  test("enforces single trigger, active trigger, and Respond to Webhook rules", () => {
    expect(getWorkflowProblems([], []).workflowError).toContain(
      "Add a trigger step"
    )

    const triggerless = getWorkflowProblems(
      [
        stepNode("a", PROVIDER_IDS.SYSTEM, ACTION_IDS.DELAY),
        stepNode("b", PROVIDER_IDS.SYSTEM, ACTION_IDS.DELAY),
      ],
      [link("a", "b")]
    )
    expect(triggerless.nodeProblems.get("a")).toBe("Workflow needs a trigger")
    expect(triggerless.nodeProblems.has("b")).toBe(false)

    expect(
      getWorkflowProblems(
        [
          stepNode("t1", PROVIDER_IDS.TRIGGER, ACTION_IDS.MANUAL),
          stepNode("t2", PROVIDER_IDS.TRIGGER, ACTION_IDS.WEBHOOK),
        ],
        []
      ).workflowError
    ).toContain("only have one trigger")

    const disabledTrigger = getWorkflowProblems(
      [stepNode("t1", PROVIDER_IDS.TRIGGER, ACTION_IDS.MANUAL, {}, false)],
      []
    )
    expect(disabledTrigger.nodeProblems.get("t1")).toContain("disabled")

    const badRespond = getWorkflowProblems(
      [
        stepNode("t1", PROVIDER_IDS.TRIGGER, ACTION_IDS.MANUAL),
        stepNode("r1", PROVIDER_IDS.SYSTEM, ACTION_IDS.RESPOND_WEBHOOK, {
          statusCode: "200",
        }),
      ],
      [link("t1", "r1")]
    )
    expect(badRespond.nodeProblems.get("r1")).toContain("Webhook trigger")

    const missingRespond = getWorkflowProblems(
      [
        stepNode("t1", PROVIDER_IDS.TRIGGER, ACTION_IDS.WEBHOOK, {
          responseMode: "respond_node",
        }),
      ],
      []
    )
    expect(missingRespond.nodeProblems.get("t1")).toContain(
      "Respond to Webhook"
    )

    const validSyncWebhook = getWorkflowProblems(
      [
        stepNode("t1", PROVIDER_IDS.TRIGGER, ACTION_IDS.WEBHOOK, {
          responseMode: "respond_node",
        }),
        stepNode("r1", PROVIDER_IDS.SYSTEM, ACTION_IDS.RESPOND_WEBHOOK, {
          statusCode: "200",
        }),
      ],
      [link("t1", "r1")]
    )
    expect(validSyncWebhook.workflowError).toBeNull()
    expect(validSyncWebhook.nodeProblems.size).toBe(0)
  })

  test("preserves empty switch case label while editing and falls back on handle label", () => {
    const cases = normalizeSwitchCases([
      { id: "case-1", label: "", operator: "equals", value: "vip" },
    ])
    expect(cases[0]?.label).toBe("")
    expect(getSwitchOutputHandles({ cases })[0]?.label).toBe("Case 1")
  })
})

describe("workflow drafts and layout", () => {
  const trigger = {
    ...stepNode("t1", PROVIDER_IDS.TRIGGER, ACTION_IDS.WEBHOOK),
    position: { x: 100, y: 200 },
  }
  const condition = {
    ...stepNode("c1", PROVIDER_IDS.SYSTEM, ACTION_IDS.CONDITION),
    position: { x: 420, y: 200 },
  }
  const emailStep = {
    id: "e1",
    position: { x: 740, y: 200 },
    data: {
      label: "Send Email",
      provider: PROVIDER_IDS.RESEND,
      config: {
        actionId: ACTION_IDS.SEND_EMAIL,
        credentialId: "cred_real_123",
        to: "ops@acme.io",
        subject: "Old Subject",
        body: "Hello",
      },
    },
  }
  const baseNodes = [trigger, condition, emailStep]
  const baseEdges = [
    link("t1", "c1"),
    { ...link("c1", "e1"), sourceHandle: "true" },
  ]

  test("updateNode changes only the requested field and ignores supplied credentials", () => {
    const res = applyWorkflowPatch(baseNodes, baseEdges, {
      mode: "patch",
      nodes: null,
      edges: null,
      ops: [
        {
          op: "updateNode",
          id: "e1",
          label: null,
          description: null,
          sourceHandle: null,
          afterNodeId: null,
          beforeNodeId: null,
          config: { subject: "BTC Alert", credentialId: "cred_fake_injected" },
        },
      ],
    })

    expect(res.structureChanged).toBe(false)
    expect(res.appliedOps).toBe(1)
    expect(res.nodes).toMatchObject([
      trigger,
      condition,
      {
        ...emailStep,
        data: {
          ...emailStep.data,
          config: { ...emailStep.data.config, subject: "BTC Alert" },
        },
      },
    ])
    expect(res.edges).toMatchObject(baseEdges)
  })

  test("inserting and removing a step reconnects the original branch", () => {
    const res = applyWorkflowPatch(baseNodes, baseEdges, {
      mode: "patch",
      ops: [
        {
          op: "addNode",
          id: "delay-1",
          label: "Wait 30s",
          provider: PROVIDER_IDS.SYSTEM,
          config: {
            actionId: ACTION_IDS.DELAY,
            duration: 30,
            unit: "seconds",
            credentialId: "should_be_stripped",
          },
          afterNodeId: "c1",
          sourceHandle: "true",
          beforeNodeId: "e1",
        },
      ],
    })

    expect(res.structureChanged).toBe(true)
    const delayNode = res.nodes.find((n) => n.id === "delay-1")!
    const emailNode = res.nodes.find((n) => n.id === "e1")!
    expect(delayNode.data.config?.credentialId).toBeUndefined()
    expect(delayNode.position).toEqual(emailStep.position)
    expect(emailNode.position.x).toBeGreaterThan(delayNode.position.x)
    expect(res.edges).toHaveLength(3)
    expect(res.edges).toContainEqual(
      expect.objectContaining({
        source: "c1",
        sourceHandle: "true",
        target: "delay-1",
      })
    )
    expect(res.edges).toContainEqual(
      expect.objectContaining({ source: "delay-1", target: "e1" })
    )
    expect(res.edges).toContainEqual(expect.objectContaining(baseEdges[0]!))

    const removed = applyWorkflowPatch(res.nodes, res.edges, {
      mode: "patch",
      ops: [{ op: "removeNode", id: "delay-1", reconnect: true }],
    })

    expect(removed.nodes.map((n) => n.id)).toEqual(["t1", "c1", "e1"])
    expect(removed.edges).toHaveLength(2)
    expect(removed.edges).toContainEqual(
      expect.objectContaining({
        source: "c1",
        sourceHandle: "true",
        target: "e1",
      })
    )
  })

  test("isCompletePatchOp filters out incomplete streamed patch ops", () => {
    const update = { op: "updateNode", id: "e1" } as const
    const add = {
      op: "addNode",
      id: "d1",
      provider: PROVIDER_IDS.SYSTEM,
    } as const
    expect(isCompletePatchOp(update)).toBe(false)
    expect(isCompletePatchOp({ ...update, config: { subject: "Hi" } })).toBe(
      true
    )
    expect(isCompletePatchOp(add)).toBe(false)
    expect(
      isCompletePatchOp({ ...add, config: { actionId: ACTION_IDS.DELAY } })
    ).toBe(true)
  })

  test("replace repairs edge IDs, drops incoming trigger edges and lays out branches", () => {
    const res = applyWorkflowPatch([], [], {
      mode: "replace",
      ops: null,
      nodes: [
        stepNode("t1", PROVIDER_IDS.TRIGGER, ACTION_IDS.SCHEDULE),
        stepNode("h1", PROVIDER_IDS.SYSTEM, ACTION_IDS.HTTP_REQUEST),
        stepNode("c1", PROVIDER_IDS.SYSTEM, ACTION_IDS.CONDITION),
        stepNode("e-true", PROVIDER_IDS.RESEND, ACTION_IDS.SEND_EMAIL),
        stepNode("e-false", PROVIDER_IDS.RESEND, ACTION_IDS.SEND_EMAIL),
      ],
      edges: [
        { id: "edge-1", source: "t1", target: "h1" },
        { id: "edge-1", source: "h1", target: "c1" },
        { id: "", source: "c1", sourceHandle: "false", target: "e-false" },
        { id: "", source: "c1", sourceHandle: "true", target: "e-true" },
        { id: "bad", source: "e-true", target: "t1" },
      ],
    })

    expect(res.edges.some((edge) => edge.target === "t1")).toBe(false)
    expect(res.edges).toHaveLength(4)
    expect(new Set(res.edges.map((e) => e.id)).size).toBe(4)
    expect(res.edges.every((edge) => edge.id)).toBe(true)

    const byId = new Map(res.nodes.map((n) => [n.id, n.position]))
    const trigger = byId.get("t1")!
    const request = byId.get("h1")!
    const condition = byId.get("c1")!
    const high = byId.get("e-true")!
    const low = byId.get("e-false")!
    expect(trigger.x).toBeLessThan(request.x)
    expect(request.x).toBeLessThan(condition.x)
    expect(trigger.y).toBe(request.y)
    expect(request.y).toBe(condition.y)
    expect(high.x).toBeGreaterThan(condition.x)
    expect(high.x).toBe(low.x)
    expect(high.y).toBeLessThan(low.y)
    expect((high.y + low.y) / 2).toBe(condition.y)
  })

  test("diamond merges stay centered between their branches", () => {
    const diamond = layoutWorkflowNodes(
      [
        { id: "t", data: { provider: PROVIDER_IDS.TRIGGER } },
        {
          id: "c",
          data: {
            provider: PROVIDER_IDS.SYSTEM,
            config: { actionId: ACTION_IDS.CONDITION },
          },
        },
        { id: "a", data: { provider: PROVIDER_IDS.SYSTEM } },
        { id: "b", data: { provider: PROVIDER_IDS.SYSTEM } },
        { id: "m", data: { provider: PROVIDER_IDS.SYSTEM } },
      ],
      [
        { id: "1", source: "t", target: "c" },
        { id: "2", source: "c", sourceHandle: "true", target: "a" },
        { id: "3", source: "c", sourceHandle: "false", target: "b" },
        { id: "4", source: "a", target: "m" },
        { id: "5", source: "b", target: "m" },
      ]
    )
    const pos = new Map(diamond.map((n) => [n.id, n.position!]))
    expect(pos.get("a")!.y).toBeLessThan(pos.get("b")!.y)
    expect(pos.get("m")!.y).toBe(pos.get("c")!.y)
    expect(pos.get("m")!.x).toBeGreaterThan(pos.get("a")!.x)
  })

  test("drafts keep existing credentials and only default required credentials", () => {
    const existing = [
      stepNode("private", PROVIDER_IDS.SYSTEM, ACTION_IDS.HTTP_REQUEST, {
        credentialId: "my-http",
      }),
      stepNode("notify", PROVIDER_IDS.RESEND, ACTION_IDS.SEND_EMAIL, {
        credentialId: "my-mail",
      }),
    ]
    const options = {
      defaultCredentials: {
        [PROVIDER_IDS.RESEND]: "default-mail",
        [PROVIDER_IDS.AI]: "default-ai",
        [PROVIDER_IDS.HTTP]: "default-http",
      },
    }
    const email = stepNode("email", PROVIDER_IDS.RESEND, ACTION_IDS.SEND_EMAIL)
    const ai = stepNode("ai", PROVIDER_IDS.AI, ACTION_IDS.AI_GENERATE)
    const replaced = applyWorkflowPatch(
      existing,
      [],
      {
        mode: "replace",
        nodes: [
          stepNode("private", PROVIDER_IDS.SYSTEM, ACTION_IDS.HTTP_REQUEST, {
            url: "https://api.example.org/v2",
          }),
          stepNode("public", PROVIDER_IDS.SYSTEM, ACTION_IDS.HTTP_REQUEST),
          email,
          ai,
        ],
      },
      options
    )
    const added = applyWorkflowPatch(
      existing,
      [],
      {
        mode: "patch",
        ops: [
          { op: "addNode", id: email.id, ...email.data, afterNodeId: "notify" },
          { op: "addNode", id: ai.id, ...ai.data, afterNodeId: "private" },
        ],
      },
      options
    )

    for (const { nodes } of [replaced, added]) {
      const credentials = Object.fromEntries(
        nodes.map((n) => [n.id, n.data.config?.credentialId])
      )
      expect(credentials).toMatchObject({
        private: "my-http",
        email: "my-mail",
        ai: "default-ai",
      })
    }
    expect(
      replaced.nodes.find((n) => n.id === "public")!.data.config
    ).not.toHaveProperty("credentialId")

    const fresh = applyWorkflowPatch(
      [],
      [],
      { mode: "replace", nodes: [email] },
      options
    )
    expect(fresh.nodes[0]?.data.config?.credentialId).toBe("default-mail")
  })

  test("layoutWorkflowNodes prevents tall Switch nodes from overlapping siblings", () => {
    const cases = Array.from({ length: 6 }, (_, i) => ({
      id: `case-${i + 1}`,
      label: `Case ${i + 1}`,
      operator: "equals",
      value: String(i + 1),
    }))
    const nodes: WorkflowNode[] = [
      stepNode("t1", PROVIDER_IDS.TRIGGER, ACTION_IDS.MANUAL),
      stepNode("sw", PROVIDER_IDS.SYSTEM, ACTION_IDS.SWITCH, {
        value: "x",
        cases,
      }),
      stepNode("sibling", PROVIDER_IDS.SYSTEM, ACTION_IDS.DELAY),
    ]
    const laidOut = layoutWorkflowNodes(nodes, [
      link("t1", "sw"),
      link("t1", "sibling"),
    ])
    const swNode = laidOut.find((n) => n.id === "sw")!
    const siblingNode = laidOut.find((n) => n.id === "sibling")!
    expect(siblingNode.position.y).toBeGreaterThan(
      swNode.position.y + getNodeHeight(swNode.data)
    )
  })
})

describe("action validation", () => {
  test("sanitizeCredentialConfig strips unknown and hidden fields and trims values", () => {
    const cleaned = sanitizeCredentialConfig(PROVIDER_IDS.HTTP, {
      authType: "bearer",
      token: "  tok_abc  ",
      headerName: "X-Unused",
      password: "leaked",
      extraJunk: "nope",
    })
    expect(cleaned).toEqual({
      authType: "bearer",
      token: "tok_abc",
    })
  })

  test("schedules reject invalid timezones and fractional hours", () => {
    const problem = (timezone: string, hours: string) =>
      getNodeProblem({
        provider: PROVIDER_IDS.TRIGGER,
        config: {
          actionId: ACTION_IDS.SCHEDULE,
          mode: "daily",
          hours,
          minutes: "0",
          seconds: "0",
          timezone,
        },
      })
    expect(problem("Mars/Olympus", "9")).toContain("timezone")
    expect(problem("UTC", "9.5")).toContain("out of range")
  })

  test("text bodies are valid for HTTP requests and non-JSON webhook responses", () => {
    const problem = (config: Record<string, unknown>) =>
      getNodeProblem({ provider: PROVIDER_IDS.SYSTEM, config })
    const response = { actionId: ACTION_IDS.RESPOND_WEBHOOK, body: "Hello" }
    expect(problem({ ...response, contentType: "text/plain" })).toBeNull()
    expect(problem({ ...response, contentType: "text/html" })).toBeNull()
    expect(problem(response)).toContain("not valid JSON")
    const request = {
      actionId: ACTION_IDS.HTTP_REQUEST,
      url: "https://example.org",
      method: "POST",
      body: "Hello",
    }
    expect(problem(request)).toBeNull()
  })

  test("invalid select values and ambiguous switch outputs are caught before a run", () => {
    expect(
      getNodeProblem({
        provider: PROVIDER_IDS.TRIGGER,
        config: { actionId: ACTION_IDS.SCHEDULE, mode: "yearly" },
      })
    ).toContain("invalid option")
    expect(
      getNodeProblem({
        provider: PROVIDER_IDS.SYSTEM,
        config: {
          actionId: ACTION_IDS.SWITCH,
          value: "a",
          cases: [{ id: "default", value: "a" }],
        },
      })
    ).toContain("unique")
  })
})

test("schedules with omitted fields use the same defaults as the editor", () => {
  const monday = new Date("2026-08-24T09:00:00Z")
  for (const mode of ["daily", "weekly", "cron", "interval"]) {
    expect(isScheduleDue({ mode }, monday)).toBe(true)
  }
})
