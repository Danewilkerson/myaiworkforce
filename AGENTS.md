# AI Workforce Builder — Agent Context

Read this first. It is the complete context for working on this codebase.

## What this app is

A production-quality, **local-first AI workforce application**. Users don't chat with one model — they build teams of AI "employees" (each with a name, role, responsibilities, skills, system prompt, provider, model, and temperature) that **collaborate on project tasks**: a manager plans, the best-suited employee does the work, a reviewer critiques, all streaming live into a persisted conversation. Runs entirely on the user's machine (SQLite + Ollama), with optional cloud providers.

The goal is a clean, maintainable, extensible open-source app — think "lead engineer designing software maintained for years," not a prototype. A new user should understand it in under five minutes.

## Status

All 7 planned phases are **complete**: (1) setup/DB/dashboard, (2) teams+employees CRUD, (3) Ollama integration + model detection, (4) projects/tasks/conversations, (5) AI orchestration + streaming, (6) cloud providers + encrypted API keys, (7) testing/polish/docs. Future ideas: revise loop after review, employee @mentions, RAG over project files, workflow templates, MCP tools, desktop shell.

## Stack & layout

npm workspaces monorepo:

- **`client/`** — React 19, TypeScript (strict), Vite, Tailwind CSS v4, shadcn/ui, TanStack Router (file-based routes in `src/routes/`), TanStack Query, Zustand (`src/stores/ui-store.ts`), React Hook Form + Zod. Feature code in `src/features/{teams,projects,providers}/` (api hooks + components). Path alias `@/` → `client/src/`.
- **`server/`** — Node 20+, Express, TypeScript (NodeNext — **local imports need `.js` extensions**), Drizzle ORM + better-sqlite3 (synchronous), Pino logging, Zod validation, nanoid IDs.
- **`shared/`** — `@workforce/shared`: Zod schemas, domain types, API envelope types, orchestration event types. Exports source directly (`./src/index.ts`), no build step.
- **`data/`** — SQLite DB + encryption secret. Gitignored; never commit anything in it.

Dev: `npm run dev` (client :5173 proxies `/api` → server :3001). Also: `npm test`, `npm run typecheck`, `npm run build`, `npm run db:generate`, `npm run db:studio`. Migrations auto-apply on server start.

## Domain model (SQLite via Drizzle, `server/src/db/schema.ts`)

- `teams` → `employees` (cascade). Employee: role, responsibilities, skills (JSON array), systemPrompt, provider, model, temperature, enabled.
- `teams` → `projects` (cascade) → `tasks` (cascade). Task: status `pending|in_progress|completed|failed`, optional `assignedEmployeeId` (SET NULL on employee delete).
- `tasks` → `task_runs` (cascade): one row per orchestration run; status `running|completed|failed|cancelled`, error, startedAt/finishedAt.
- `tasks` → `messages` (cascade): role `system|user|assistant`, `runId` (SET NULL), `employeeId`, **`sequence`** (monotonic per task — the ordering), `metadata` JSON ({provider, model, durationMs, tokens}).
- `settings` — key-value store: `ollamaBaseUrl`, and `apiKey:<provider>` rows (encrypted).
- Conventions: text IDs (nanoid), ISO-8601 text timestamps, text enums via `$type<...>()`, indexes on all FKs. PostgreSQL-portable by design.

## Architecture rules (follow these)

1. **API envelope**: every endpoint returns `{ ok: true, data }` or `{ ok: false, error: { code, message, details? } }`. Server: throw `AppError(status, CODE, message)` (`server/src/lib/errors.ts`); middleware formats it. Client: `api.get/post/put/delete` (`client/src/lib/api-client.ts`) unwraps and throws `ApiClientError`.
2. **Layers**: routes are thin (Zod parse → service call → `sendData`). Business logic lives in `server/src/services/*`. Providers are only called through the adapter interface.
3. **Provider abstraction** (`server/src/providers/`): every provider implements `ProviderAdapter` (`chat`, `stream`, `listModels`, `health`, `generate`, `embeddings`) and is registered in `registry.ts`. OpenAI/OpenRouter/DeepSeek extend `OpenAiCompatibleProvider`; Anthropic and Gemini have dedicated adapters (system prompt is a separate param; different SSE dialects); Ollama uses NDJSON. Shared HTTP/SSE helpers in `providers/http.ts` give idle-timeout streaming (60s silence aborts, total duration unlimited), abort-signal support, and mapped errors (`PROVIDER_UNREACHABLE`, `PROVIDER_AUTH_FAILED`, `PROVIDER_RATE_LIMITED`, `PROVIDER_NOT_CONFIGURED`). **No provider-specific logic in the UI.**
4. **Shared schemas** (`shared/src/entities.ts`): field validators are defined WITHOUT `.default()`; create-schemas add defaults; update-schemas are `z.object(fields).partial()`. This is deliberate — Zod 4 fills defaults inside `.partial()`, which silently wiped fields on partial updates once. Don't regress this.
5. **Client state**: TanStack Query owns all server state (keys in `features/*/api.ts`). Mutations DON'T toast errors per-call — a global `MutationCache.onError` in `main.tsx` does it; call sites use `catch { /* handled globally */ }` and only handle success. Router has a `defaultErrorComponent` and root `notFoundComponent`.
6. **Types shared, not duplicated**: enriched read models (`TeamWithCount`, `ProjectWithMeta`, `TaskWithAssignee`, `MessageWithEmployee`, `WorkforceStats`, `HealthStatus`) live in `shared/`.

## Orchestration (`server/src/orchestration/`)

`POST /api/tasks/:id/runs` (body `{ instruction? }`) responds as an **SSE stream** of `RunEvent`s (types in `shared/src/orchestration.ts`: `run`, `task_status`, `step`, `delta`, `message`, `done`, `error`). Pipeline in `orchestrator.ts`:

1. Guard: one active run per task (in-memory map → 409 `RUN_IN_PROGRESS`); needs ≥1 enabled employee with a model (422 `NO_AVAILABLE_EMPLOYEES`).
2. Optional user instruction persisted as a user message.
3. **Routing** (`routing.ts`): explicit assignee wins; otherwise deterministic keyword scoring of task text vs skills (3×) / role (2×) / responsibilities (1×); fallback = first non-manager. No LLM tokens spent on routing.
4. **Steps**: `plan` (manager-role employee, if any and ≠ assignee) → `work` (assignee) → `review` (QA/reviewer-role, if any and ≠ assignee). Solo teams just `work`. Prompts built in `prompts.ts`: persona system prompt + task brief + full prior task messages (teammates' messages labeled `[Name]: …`, own messages as assistant turns) + step instruction.
5. Each step streams deltas, then persists a sequenced message with metadata. Task status auto-updates (in_progress → completed/failed). Cancellation: `POST /api/tasks/:id/runs/cancel`, client disconnect, or stop button — aborts the in-flight provider request via AbortSignal.

Client side: `client/src/features/projects/use-task-run.ts` (fetch-based SSE parser `readRunEvents`, live cache updates) + run UI in `task-detail-sheet.tsx` (composer, streaming bubbles, stop).

## Security

- Cloud API keys: AES-256-GCM encrypted (`server/src/lib/crypto.ts`) with a random 32-byte secret at `data/.encryption-key` (0600). Managed by `api-key-service.ts`; `PUT /api/providers/:provider/key` (empty string removes). **Keys are never returned by any endpoint or written to logs** — only `configured` + masked `keyHint` (`••••1234`). Keep it that way.
- All input crosses Zod at route boundaries. No auth yet (local-first, single user) — don't add auth complexity unprompted.

## Testing (Vitest)

- Server (`npm test -w server`): unit tests (crypto, routing, prompts), orchestrator pipeline tests with `vi.mock`ed provider registry, Supertest API integration tests. Tests run on an **in-memory DB**: `server/src/test/setup.ts` sets `DATABASE_PATH=:memory:` + temp `DATA_DIR` *before* dynamically importing the db module, and `db/index.ts` **refuses to open a real DB under vitest** — never weaken that guard. Factories in `server/src/test/factories.ts`.
- Client: api-client envelope tests + SSE parser tests (node environment, no jsdom).
- Add/extend tests when touching orchestration, schemas, or providers.

## Gotchas

- `drizzle-kit` loads `schema.ts` and `drizzle.config.ts` with a CJS loader that can't resolve the shared workspace: schema imports from `@workforce/shared` must stay **type-only**, and `drizzle.config.ts` keeps the DB path inlined.
- Task creation is `POST /api/tasks` (projectId in body); task list is `GET /api/projects/:id/tasks`; messages `GET /api/tasks/:id/messages`.
- Employee form model dropdown populates from `GET /api/providers/:id/models` for any *available* provider, with free-text fallback.
- Repo: github.com/Danewilkerson/myaiworkforce (branch `main`). Commit style: imperative summary + explanatory body, one commit per coherent change.
