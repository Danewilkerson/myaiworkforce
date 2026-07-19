# AI Workforce Builder

Build your own AI-powered team. Instead of chatting with a single AI model, create an entire workforce of AI employees — each with a name, role, skills, system prompt, and assigned model — that collaborate on your projects.

Local-first by design: everything runs on your machine with SQLite and Ollama, with optional cloud providers (OpenAI, Anthropic, Google Gemini, OpenRouter, DeepSeek).

## Quick start

Requirements: Node.js 20+ (22 recommended).

```bash
npm install
npm run dev
```

- Client: http://localhost:5173
- API: http://localhost:3001/api/health

The SQLite database is created automatically at `data/workforce.db` on first run — no setup needed.

## Project structure

```
client/   React 19 + Vite + Tailwind CSS + shadcn/ui + TanStack Router/Query + Zustand
server/   Node.js + Express + TypeScript + Drizzle ORM + SQLite
shared/   Domain types and Zod schemas shared by client and server
data/     Local SQLite database (gitignored)
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run client and server together in watch mode |
| `npm run build` | Production build of all workspaces |
| `npm run typecheck` | Strict TypeScript checks across all workspaces |
| `npm run db:generate` | Generate a new Drizzle migration from schema changes |
| `npm run db:studio` | Open Drizzle Studio to browse the database |

Migrations are applied automatically when the server starts.

## Architecture notes

- **Shared domain model** — entity types and validation schemas live in `shared/` and are imported by both sides, so the API contract is checked by the compiler.
- **API envelope** — every endpoint returns `{ ok: true, data }` or `{ ok: false, error: { code, message } }`.
- **Provider abstraction** — AI providers are implemented as adapters behind a common interface on the server; UI components never call providers directly.
- **PostgreSQL-ready** — the schema avoids SQLite-specific features (text IDs, ISO-8601 timestamps, text enums) so a Postgres driver can be swapped in later.

## Roadmap

1. ~~Project setup, database, dashboard shell~~ (done)
2. Teams and employees (CRUD + validation)
3. Ollama integration, model detection and assignment
4. Projects, tasks, and conversation history
5. AI orchestration: task routing, employee collaboration, streaming
6. Cloud providers and API key encryption
7. Polish, performance, testing, documentation
