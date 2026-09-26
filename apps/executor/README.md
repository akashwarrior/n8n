# executor

Background worker that consumes workflow executions from a Redis stream and
runs them against the database. Each execution is executed node-by-node in
topological order, with data flowing between nodes via `{{NodeName.field}}`
expressions.

## How it works

1. The web app creates a `WorkflowExecutions` row and pushes
   `{ executionId, triggerNodeId, triggerPayload? }` onto the `executions`
   Redis stream.
2. This process reads the stream with a consumer group (`executors`),
   loads the workflow + credentials from Postgres and runs the graph:
   - trigger nodes produce the initial payload (Manual / Schedule / Webhook)
   - `{{NodeName.path}}` expressions are resolved from previous node outputs
   - condition nodes stop downstream nodes when the condition is false
   - a failing node cancels downstream nodes and fails the execution
3. Node and execution statuses, inputs, outputs and durations are persisted
   so the UI can show them live.

## Simulation

Nodes that require authentication or an API key (e.g. Resend) are simulated
when no usable credential is configured: the node still succeeds and produces
a plausible mocked output marked with `"simulated": true`.

Set `EXECUTOR_SIMULATE_ALL=true` to simulate every node (including HTTP
requests) — useful for demos without network access.

## Setup

1. Copy `.env.example` to `.env` and fill in `REDIS_URL` and `DATABASE_URL`.
2. Make sure Redis and Postgres are running (see `docker-compose`/`README`).
3. Start it alongside the web app:

```bash
bun install
bun run src/index.ts
```

Add it to the root `pnpm dev` script (as `executor` task) or run it
separately with `bun --cwd apps/executor run src/index.ts`.
