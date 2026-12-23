<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

# Agent notes

## Commands (repo root)
- `pnpm check-types` · `pnpm lint` · `pnpm test` (bun tests in apps/executor and packages/db) · `pnpm build` · `pnpm format`
- Migrations: `pnpm --filter @n8n/db db:migrate` (dev) / `db:deploy` (prod)
- Deploy: `pnpm db:deploy` → `pnpm build` → `pnpm start` (web + executor; `PORT` sets the web port)

## Conventions
- Web app lives in `apps/web` (no `src/`): `app/(app)` (sidebar shell: overview, workflows, runs,
  credentials, projects), `app/(editor)` (full-screen workflow editor with its runs tab),
  `components/{shell,resources,overview,editor,runs,auth,landing,illustrations}`; editor state is
  Jotai in `store/workflow-store.ts`.
- UI is shadcn `base-maia` (Base UI). Never hand-write or edit primitives in `components/ui/`; add or
  regenerate them with the CLI (`pnpm dlx shadcn@latest add <component>` from `apps/web`). Base UI uses
  `render={<Link />}` instead of `asChild`, `onClick` instead of `onSelect`, and `Select` needs `items`
  to show labels. Generated files are excluded from ESLint.
- All styling is Tailwind utilities on top of the tokens in `apps/web/app/globals.css` (the only
  stylesheet). Use `tint-*` for step/card pastels (`stepStyle()` in `components/action-icon.tsx`,
  `tintOf()` in `components/illustrations/face.tsx`), `art-*` for illustrations, `secondary` for the
  lavender buttons. No hex colors or default Tailwind palette classes in components.
- `@n8n/actions` is bundled into the browser: no node-only imports there. Inject server
  capabilities through `ExecutionContext` (e.g. `fetch`, `signal`).
- Actions return their output and throw `ActionError(message, output?)` on failure; the engine
  turns a throw into a failed step. Never return `{ success: false }`.
- Prisma models are singular (`User`, `Project`, `Workflow`, `Credential`, `Execution`, `NodeExecution`);
  credential configs are encrypted with `encryptSecrets`/`decryptSecrets` from `@n8n/db`, and API
  responses must use `safeCredentialSelect`. Workflow stars are the `Workflow.starred` column.

## Preferences
- No backward compatibility, backups, legacy shims or data-migration code. Breaking changes are fine;
  migrations are a single squashed `init` (regenerate it with `prisma migrate diff --from-empty`
  instead of stacking legacy fixes). Keep logging to startup/shutdown/recovery/errors.
- Keep the codebase simple and flat; prefer shared helpers in `@n8n/actions` and derived Jotai atoms
  over duplicated logic.

## Local environment
- Ports 3000 and 3100 are often used by other local projects; run this app on another port
  and override `BETTER_AUTH_URL`/`NEXT_PUBLIC_APP_URL` to match.
- `packages/db/.env` has CRLF line endings; strip `\r` if parsing it in shell.
