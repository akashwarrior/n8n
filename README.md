# n8n

A visual workflow automation platform. Wire triggers, authenticated HTTP
requests, branching logic, data transforms, loops, delays, AI prompts, webhook
responses, and email together on a canvas, then inspect exactly what each step
received and returned.

```
apps/
  web/        Next.js 16 app: UI, REST API, auth, webhooks, AI drafting
  executor/   Bun worker: consumes the Redis queue and runs workflow graphs
packages/
  actions/    Step definitions and runtime executors (triggers, core logic, AI, Resend)
  db/         Prisma schema, migrations and client (PostgreSQL)
```

| Layer     | Technology                                                                       |
| --------- | -------------------------------------------------------------------------------- |
| Frontend  | Next.js 16, React 19, Tailwind CSS 4, shadcn/ui (Base UI), React Flow, Jotai, SWR |
| Auth      | Better Auth (email + password, optional Google)                                  |
| Data      | PostgreSQL via Prisma 7, Redis streams for the queue                             |
| AI        | Gemini drafting + OpenAI / Anthropic / Gemini workflow AI steps                  |
| Tooling   | pnpm workspaces, Turborepo, Bun (executor and tests)                             |

## Local development

Requirements: Node.js 24+, pnpm 11, Bun 1.3+, PostgreSQL and Redis.

```bash
pnpm install

cp packages/db/.env.example packages/db/.env
cp apps/web/.env.example    apps/web/.env.local
cp apps/executor/.env.example apps/executor/.env
# Fill in DATABASE_URL, BETTER_AUTH_SECRET and CREDENTIALS_ENCRYPTION_KEY.
# The encryption key must be identical for web and executor.

createdb n8n                       # or create the database another way
pnpm --filter @n8n/db db:migrate   # applies migrations, generates the client

pnpm dev                           # web on :3000, executor in the background
```

## Deploy

The web app and the executor are separate processes that share one PostgreSQL
database and one Redis instance. You need Node.js 24+, pnpm 11, Bun 1.3+,
PostgreSQL and Redis on the host.

```bash
pnpm install
# Fill in packages/db/.env, apps/web/.env and apps/executor/.env (see the
# .env.example next to each). Set BETTER_AUTH_URL and NEXT_PUBLIC_APP_URL to
# the public URL before building: NEXT_PUBLIC_* is inlined at build time.
pnpm db:deploy     # apply migrations
pnpm build
pnpm start         # web (next start; PORT sets the port) and executor
```

Keep the executor running under a supervisor (systemd or pm2), restarting on
failure, and put a reverse proxy with HTTPS in front of the web port.
`GET /api/health` reports PostgreSQL, Redis, and executor heartbeat status.

### Environment

| Variable | Service | Notes |
| --- | --- | --- |
| `DATABASE_URL` | web, executor, db | PostgreSQL connection string |
| `REDIS_URL` | web, executor | Queue, webhook responses, heartbeat, and rate limiting |
| `BETTER_AUTH_SECRET` | web | Required, 32+ random characters |
| `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL` | web | Public URL of the app |
| `CREDENTIALS_ENCRYPTION_KEY` | web, executor | Required, 32+ characters, same value in both. Changing it makes saved credentials unreadable |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | web | Optional Google sign-in |
| `GOOGLE_GENERATIVE_AI_API_KEY`, `GOOGLE_GENERATIVE_AI_MODEL` | web | Optional AI workflow drafting (default model `gemini-3.5-flash-lite`) |
| `AI_RATE_LIMIT_PER_HOUR`, `WEBHOOK_RATE_LIMIT` | web | Per user per hour / per workflow per minute |
| `EXECUTOR_ALLOW_PRIVATE_NETWORK` | executor | Allow HTTP steps to reach private and internal addresses. Off by default |
| `EXECUTOR_CONCURRENCY` | executor | Max concurrent workflow executions per worker (default `5`, max `50`) |
| `EXECUTOR_HTTP_TIMEOUT_MS`, `EXECUTOR_NODE_TIMEOUT_MS` | executor | Per-request and per-step time limits |

## How a run works

Paused workflows can be saved as incomplete drafts. Active workflows must
pass validation when their graph changes. Pausing a workflow stops automatic
triggers until you activate it again.

1. Pressing Run, calling an active workflow's webhook URL, or a due schedule
   creates an execution row and pushes it onto the `executions` Redis stream.
2. The executor claims the message and walks the graph from the trigger. Steps
   pass data with `{{Step name.field}}` expressions, route across True/False
   conditions, Switch cases, and Loops, and skip untaken or failed branches.
3. Steps requiring external services (Resend email, AI prompt) enforce
   encrypted project credentials before running and never simulate execution.
4. Each step's status, input, output, error, loop iterations, and duration are
   persisted as soon as it finishes and shown live in the Runs tab.

### Step outputs

Reference an earlier step with `{{Step name.path}}`. In JSON templates, use
`{"count": {{Orders.count}}}` to keep the original value type or
`{"title": "Order {{Orders.id}}"}` to insert escaped text.

| Step | Output |
| --- | --- |
| Manual / Schedule | `{ event, triggeredAt }` / `{ event, mode, scheduledAt, timezone }` |
| Webhook | `{ event, method, headers, query, body }` (sensitive auth/cookie headers are stripped) |
| HTTP Request | `{ status, ok, headers, body }`; `body` is parsed JSON when possible. Supports Bearer, API Key, and Basic credentials, query params, retries, timeout, and continue-on-error |
| Condition (If/Else) | `{ value, branch, results }`; routes `true` and `false` output handles |
| Switch | `{ value, matchedCase, branch }`; routes matching case handle or `default` |
| Transform | The reshaped object produced by field rules or a JSON template |
| Loop (For Each) | Inside `item` branch: `{ item, index, total, isFirst, isLast }`; on `done` branch: `{ count, succeeded, failed, results }` |
| Delay | `{ delayedMs, resumedAt }` |
| Respond to Webhook | `{ statusCode, contentType, headers, body }` sent synchronously to the waiting webhook caller |
| AI Prompt | `{ text, data?, model, usage? }` using an encrypted OpenAI, Anthropic, or Gemini credential |
| Send Email | `{ id, to, subject }` via Resend using an encrypted Resend credential |

## Security notes

- Every API route checks the session and scopes queries to the signed-in user.
- Credential values are encrypted with AES-256-GCM and are never returned by
  the API.
- HTTP Request steps cannot reach loopback, private, link-local, or metadata
  addresses (including IPv4-mapped IPv6) unless `EXECUTOR_ALLOW_PRIVATE_NETWORK=true`,
  and strip auth headers on cross-origin redirects.
- Webhook triggers support optional Bearer token, Header secret, or HMAC-SHA256
  signature verification, enforce configured HTTP methods (`405` + `Allow`),
  rate limiting, and a 256 KiB payload limit.

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Web app and executor in watch mode |
| `pnpm build` | Production build |
| `pnpm start` | Run the built web app and the executor |
| `pnpm db:deploy` | Apply migrations (production) |
| `pnpm check-types` | Type-check every package |
| `pnpm lint` | ESLint |
| `pnpm test` | Bun test suites (editor, API helpers, actions, engine, network guard, encryption) |
