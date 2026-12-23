# @n8n/db

Database package for the workflow automation platform using Prisma 7 with
PostgreSQL, plus AES-256-GCM helpers for credential secrets.

## Models

- **User**, **Session**, **Account**, **Verification** — Better Auth tables
- **Project** — Project containers for organizing workflows and credentials
- **Workflow** — Workflow definitions (`nodes` & `edges` as JSON)
- **Credential** — Encrypted third-party service credentials (`provider`, `config`)
- **Execution** — Workflow run history (`status`, `durationMs`, timestamps)
- **NodeExecution** — Per-step execution logs (`provider`, `label`, `input`, `output`, `error`, `durationMs`)

## Setup

1. Copy `.env.example` to `.env` and set `DATABASE_URL` and `CREDENTIALS_ENCRYPTION_KEY`.
2. Apply migrations (also generates the Prisma client):
   ```bash
   pnpm --filter @n8n/db db:migrate   # development
   pnpm --filter @n8n/db db:deploy    # production
   ```

## Usage

```typescript
import {
  prisma,
  safeCredentialSelect,
  encryptSecrets,
  decryptSecrets,
  type Workflow,
} from "@n8n/db";

const workflows = await prisma.workflow.findMany({
  where: { projectId: "project_123" },
});
```
