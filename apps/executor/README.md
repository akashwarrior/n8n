# executor

Background worker that consumes workflow executions from a Redis stream and
runs them against PostgreSQL. Each execution runs node-by-node in topological
order, with data flowing between steps via `{{Step name.field}}` expressions.

## How it works

1. The web app creates an `Execution` row and pushes
   `{ executionId, triggerPayload?, responseKey? }` onto the
   `executions` Redis stream.
2. This process reads the stream with a consumer group (`executors`) up to
   `EXECUTOR_CONCURRENCY` concurrent jobs, loads the workflow and encrypted
   credentials from PostgreSQL, and runs the graph:
   - trigger nodes produce the initial payload (`manual`, `schedule`, `webhook`)
   - `{{Step name.path}}` expressions resolve safely from previous step outputs
   - Condition (`true`/`false`) and Switch (`case-*`/`default`) nodes route only
     along matching `sourceHandle` edges, with OR-merge semantics downstream
   - Loop nodes iterate arrays along the `item` branch and continue on `done`
   - Delay nodes pause with `AbortSignal`-aware timers
   - Respond to Webhook nodes push HTTP responses back to waiting webhook
     requests over Redis
   - missing mandatory credentials fail clearly — there is no simulation mode
   - per-step timeouts abort in-flight work via `AbortSignal`
3. `NodeExecution` rows are created when the run starts; each step's result is
   saved as soon as it finishes so the UI can show it live.
4. A periodic heartbeat (`n8n:executor:heartbeat`) is written to Redis so
   `/api/health` can verify the worker is alive.

Workers renew pending messages while their runs are in progress. At startup
and once per minute, they reclaim messages idle for at least five minutes
unless `EXECUTOR_RECOVER_PENDING=false`. A reclaimed run restarts from its
trigger with the original payload. External actions may run again after a
crash. Use idempotency keys where the destination supports them.

The executor group owns its stream and removes acknowledged messages.
Recovery requires the Redis message. A database row alone does not contain
the trigger payload.

Active workflows with `schedule` triggers (interval, daily, weekly, or 5-field
cron) are scanned and queued automatically. Redis locks prevent duplicate
scheduled runs when multiple executor instances are running.

## Setup

1. Copy `.env.example` to `.env` and set `REDIS_URL`, `DATABASE_URL` and
   `CREDENTIALS_ENCRYPTION_KEY` (the same key as the web app).
2. Make sure Redis and PostgreSQL are running and migrations are applied.
3. Start it with the rest of the stack (`pnpm dev` at the root), or alone:

```bash
cd apps/executor && bun src/index.ts
```

## Network access

HTTP steps go through a guarded `fetch` (`src/safe-fetch.ts`) backed by
`node:net` `BlockList`. It refuses loopback, private, link-local, CGNAT,
multicast, and IPv4-mapped IPv6 private addresses, validates every redirect
hop, and strips credentials and API key headers on cross-origin redirects.
Set `EXECUTOR_ALLOW_PRIVATE_NETWORK=true` only when every user is trusted.
