# n8n

A workflow automation platform built with a modern TypeScript monorepo architecture.

## Project Structure

```
n8n/
├── apps/
│   ├── web/              # Next.js frontend application
│   └── executor/         # Background worker that runs workflow executions
├── packages/
│   ├── actions/          # Workflow action providers & configurations
│   └── db/               # Prisma database layer (PostgreSQL)
└── turbo.json            # Turborepo configuration
```

## Tech Stack

| Layer    | Technology                                   |
| -------- | -------------------------------------------- |
| Frontend | Next.js 16, React 19, Tailwind CSS, Radix UI |
| State    | Jotai                                        |
| Auth     | Better Auth                                  |
| Database | PostgreSQL with Prisma ORM                   |
| Monorepo | Turborepo + pnpm workspaces                  |

## Getting Started

### Prerequisites

- Node.js 18+
- pnpm
- PostgreSQL database

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/akashwarrior/n8n.git
   cd n8n
   ```

2. Install dependencies:

   ```bash
   pnpm install
   ```

3. Set up environment variables:
   - Copy `.env.example` to `.env` in `packages/db/`
   - Copy `.env.example` to `.env.local` in `apps/web/`

4. Set up the database:

   ```bash
   cd packages/db
   bun db:generate
   bun db:migrate
   ```

5. Start the development server:

   ```bash
   pnpm dev
   ```

6. Open [http://localhost:3000](http://localhost:3000)

## Apps & Packages

| Name           | Path               | Description                             |
| -------------- | ------------------ | --------------------------------------- |
| `web`          | `apps/web`         | Frontend web application                |
| `executor`     | `apps/executor`    | Redis-stream worker that runs workflows |
| `@n8n/actions` | `packages/actions` | Action providers for workflow nodes     |
| `@n8n/db`      | `packages/db`      | Database client and Prisma schema       |

## How executions run

1. The web app saves an execution and pushes it to the `executions` Redis stream.
2. The executor consumes that stream, loads the workflow + credentials, and
   walks the graph from the trigger node in topological order.
   - Data flows between nodes via `{{NodeName.field}}` expressions.
   - Condition nodes short-circuit downstream nodes when the condition is false.
3. Nodes requiring an API key / authentication that cannot be verified
   (e.g. Resend) are **simulated**: they succeed with a plausible mocked
   output (marked `"simulated": true`) instead of failing. Set
   `EXECUTOR_SIMULATE_ALL=true` to simulate every node.
4. Status, input, output, error and duration are persisted per node and shown
   in the Executions UI.

## Scripts

| Command      | Description                 |
| ------------ | --------------------------- |
| `pnpm dev`   | Start web app + executor    |
| `pnpm build` | Build all apps and packages |
| `pnpm lint`  | Lint all packages           |
