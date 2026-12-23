# @n8n/actions

Browser-safe provider definitions, action metadata, validation helpers and step
execution functions shared by the web editor and the executor.

## Providers and actions

| Provider  | Actions                                                                                  | Credential                    |
| --------- | ---------------------------------------------------------------------------------------- | ----------------------------- |
| `trigger` | `manual`, `schedule`, `webhook`                                                          | `webhook` (optional, webhook) |
| `system`  | `http-request`, `condition`, `switch`, `transform`, `loop`, `delay`, `respond-webhook`   | `http` (optional, HTTP)       |
| `ai`      | `generate`                                                                               | `ai` (required)               |
| `resend`  | `send-email`                                                                             | `resend` (required)           |

Each action declares its own `credential` requirement; `http` and `webhook`
are credential-only providers.

## Usage

Everything is exported from the package entry point `@n8n/actions`:

```typescript
import {
  ACTION_IDS,
  PROVIDER_IDS,
  findAction,
  findNodeAction,
  getWorkflowProblems,
  applyWorkflowPatch,
  layoutWorkflowNodes,
  ActionError,
} from "@n8n/actions"
```

## Rules

- Keep this package browser-safe (no Node-only imports). Server capabilities
  such as guarded `fetch` and `AbortSignal` are injected via `ExecutionContext`.
- Actions return their output directly and throw `ActionError(message, output?)`
  on failure.
