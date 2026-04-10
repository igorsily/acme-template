# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Development
bun run dev              # All apps (web + server)
bun run dev:web          # Web app only (Vite, port 5173)
bun run dev:server       # Server only (tsx watch)

# Build & Type Checking
bun run build            # Build all apps via Turborepo
bun run check-types      # Ultracite fix + tsc --noEmit across all packages
bun run check            # Ultracite check (read-only lint)
bun run fix              # Ultracite auto-fix (format + lint)

# Database (delegates to @acme/db)
bun run db:push          # Push Drizzle schema to DB (no migration file)
bun run db:generate      # Generate migration files
bun run db:migrate       # Run pending migrations
bun run db:studio        # Open Drizzle Studio GUI
bun run db:start         # docker compose up (PostgreSQL + Redis)
bun run db:stop          # docker compose stop
bun run db:seed          # Seed database (apps/server/src/seed.ts)
```

Run `bun x ultracite fix` before committing. Git pre-commit hook (lefthook) enforces this automatically.

## Architecture

**Turborepo monorepo** with Bun as package manager. Package scope is `@acme/*`.

```
apps/web           → React 19 + TanStack Router + Vite (SPA)
apps/server        → Fastify 5 + tRPC server
packages/api       → tRPC router definitions (consumed by both apps)
packages/services  → Business logic & service layer (no framework coupling)
packages/db        → Drizzle ORM schema, migrations
packages/auth      → BetterAuth configuration (Redis session storage)
packages/env       → T3 Env + Zod environment validation (fails fast at startup)
packages/types     → Zod schemas as single source of truth; types via z.infer<>
packages/config    → Shared tsconfig base
```

### Key Architectural Patterns

**E2E Type Safety via tRPC:** `packages/api` defines all procedures. The server mounts the router; the web client consumes it via `@trpc/tanstack-react-query`. No REST — all API calls go through tRPC.

**Dependency Direction:** `apps/*` → `packages/api` → `packages/services` → `packages/db`. Services have no knowledge of HTTP or tRPC.

**Zod-First Types:** Define schemas in `packages/types`, derive TypeScript types with `z.infer<>`. Never write raw TypeScript interfaces for domain objects — derive them from Zod.

**Environment Validation:** Import `env` from `@acme/env` — never `process.env` directly. The package validates all vars at startup with T3 Env + Zod.

### Frontend Routing (TanStack Router)

File-based routing under `apps/web/src/routes/`. Route files export a `Route` created with `createFileRoute`. Data loading happens in `loader` functions on the route definition, not inside components.

### Backend Plugin Architecture (Fastify)

Each concern is a Fastify plugin registered via `fastify.register()`. tRPC is mounted as a plugin. BetterAuth handles `/api/auth/*` routes.

### Infrastructure

- **PostgreSQL** — primary database via Drizzle ORM
- **Redis** — session storage for BetterAuth (`@acme/auth`); standalone client via `ioredis` available in `apps/server/src/lib/redis.ts`

### Bundling

- **Web:** Vite builds to `dist/` (static assets, served by nginx in prod)
- **Server:** tsdown bundles to `dist/index.mjs` (all `@acme/*` packages inlined — no workspace deps at runtime)

## Adding a New Domain

1. **Schema** — `packages/types/src/schemas/<domain>.schema.ts` + export in `packages/types/src/index.ts`
2. **DB table** — `packages/db/src/schema/<domain>.ts` + export in `packages/db/src/schema/index.ts`
3. **Service** — `packages/services/src/<domain>.ts`
4. **tRPC router** — `packages/api/src/routers/<domain>.ts` + register in `packages/api/src/routers/index.ts`
5. **Web page** — `apps/web/src/routes/_authenticated/<domain>/index.tsx`

See `packages/services/src/foo.ts`, `packages/db/src/schema/foo.ts`, and `packages/api/src/routers/foo.ts` as reference examples.
