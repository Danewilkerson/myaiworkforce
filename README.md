# AI Workforce Builder

Build your own AI-powered team. Instead of chatting with a single AI model, create an entire workforce of AI employees — each with a name, role, skills, system prompt, and assigned model — that collaborate on your projects.

Local-first by design: everything runs on your machine with SQLite and Ollama. Optionally mix in cloud models from OpenAI, Anthropic, Google Gemini, OpenRouter, and DeepSeek — API keys are encrypted at rest and never leave your machine.

## Features

- **Teams & employees** — create teams of AI employees with distinct roles, responsibilities, skills, system prompts, models, and temperatures.
- **Projects & tasks** — organize work into projects with a kanban-style task board and per-task conversation history.
- **AI orchestration** — run a task and watch the team collaborate: a manager plans, the best-suited employee does the work, and a reviewer gives feedback, all streaming live.
- **Smart task routing** — unassigned tasks are routed to the employee whose skills, role, and responsibilities best match the task. Explicit assignments always win.
- **Conversation memory** — every run is persisted; follow-up runs see the full prior conversation and build on it.
- **Six providers, one interface** — Ollama (local), OpenAI, Anthropic, Google Gemini, OpenRouter, and DeepSeek behind a single adapter interface.
- **Encrypted API keys** — cloud keys are encrypted with AES-256-GCM before touching the database; the API only ever exposes a masked hint.

## Quick start

Requirements: Node.js 22 (or 20.19+ — Node 21 will not work) and [Ollama](https://ollama.com) for local models.

```bash
# 1. Install and pull a local model
ollama pull qwen2.5:7b

# 2. Install and run
npm install
npm run dev
```

- App: http://localhost:5173
- API: http://localhost:3001/api/health

The SQLite database is created automatically at `data/workforce.db` on first run — no setup needed.

### Five-minute tour

1. **Settings** — confirm Ollama shows "Connected" and your models are detected. Optionally add cloud API keys.
2. **Teams** — create a team, then add employees (e.g. a Project Manager, a Developer, a QA Engineer) and pick a model for each.
3. **Projects** — create a project for the team and add a task describing what you want.
4. **Run it** — open the task and hit **Run**. Watch the manager plan, the assignee work, and the reviewer critique — streaming token by token. Add follow-up instructions and run again; the team remembers the conversation.

## Project structure

```
client/   React 19 + Vite + Tailwind CSS + shadcn/ui + TanStack Router/Query + Zustand
server/   Node.js + Express + TypeScript + Drizzle ORM + SQLite
shared/   Domain types, Zod schemas, and API contract shared by client and server
data/     Local SQLite database + encryption secret (gitignored)
```

Key server modules:

```
server/src/providers/       Provider adapters (Ollama, OpenAI-compatible, Anthropic, Gemini)
server/src/orchestration/   Run pipeline: routing, prompts, step execution
server/src/services/        Business logic (teams, employees, projects, tasks, runs, keys)
server/src/routes/          Express routes — thin, validation + service calls only
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run client and server together in watch mode |
| `npm test` | Run all test suites (server + client) |
| `npm run build` | Production build of all workspaces |
| `npm run typecheck` | Strict TypeScript checks across all workspaces |
| `npm run db:generate` | Generate a new Drizzle migration from schema changes |
| `npm run db:studio` | Open Drizzle Studio to browse the database |

Migrations are applied automatically when the server starts.

## How orchestration works

Starting a run (`POST /api/tasks/:id/runs`) executes a pipeline that streams
progress back over server-sent events:

```
route task ─→ manager plans ─→ assignee works ─→ reviewer critiques
                  │                  │                  │
                  └──── each step streams tokens and is persisted ────┘
```

- **Routing** is deterministic and free: task text is scored against each enabled employee's skills (3×), role (2×), and responsibilities (1×).
- **Steps adapt to the team**: solo teams just work; the plan step needs a manager-type role, the review step a QA/reviewer-type role.
- Each step's output is stored as a sequenced message under a `task_runs` row with model/provider/duration metadata, forming the team's shared memory.
- Runs are cancellable (stop button, cancel endpoint, or disconnect) and guarded to one active run per task. Streams abort if the provider goes silent for 60s — long generations are fine as long as tokens keep flowing.

## Security notes

- Cloud API keys are encrypted with AES-256-GCM using a random 32-byte secret created at `data/.encryption-key` (owner-only permissions, gitignored). This protects keys inside database files and backups from casual reading; it is not a defense against an attacker with full access to your user account.
- The API never returns a stored key — only a `configured` flag and a masked hint (`••••1234`).
- All input crosses a Zod validation boundary; the API returns a consistent `{ ok, data | error }` envelope with stable error codes.

## Architecture notes

- **Shared domain model** — entity types and validation schemas live in `shared/` and are imported by both sides, so the API contract is checked by the compiler.
- **Provider abstraction** — every provider implements `chat`, `stream`, `listModels`, `health`, `generate`, and `embeddings` behind one interface; UI components never call providers directly. OpenAI, OpenRouter, and DeepSeek share an OpenAI-compatible base class.
- **PostgreSQL-ready** — the schema avoids SQLite-specific features (text IDs, ISO-8601 timestamps, text enums) so a Postgres driver can be swapped in later.
- **Testing** — Vitest across server and client: unit tests for crypto, routing, and prompt building; API integration tests (Supertest) against an in-memory database; orchestrator pipeline tests with a mocked provider; SSE parser tests on the client.

## Roadmap

All seven development phases are complete:

1. ~~Project setup, database, dashboard shell~~
2. ~~Teams and employees (CRUD + validation)~~
3. ~~Ollama integration, model detection and assignment~~
4. ~~Projects, tasks, and conversation history~~
5. ~~AI orchestration: task routing, employee collaboration, streaming~~
6. ~~Cloud providers and API key encryption~~
7. ~~Polish, performance, testing, documentation~~

Ideas for what's next: employee-to-employee @mentions, iterative revise loops after review, RAG over project files, workflow templates, MCP tool use, and a desktop app shell.
