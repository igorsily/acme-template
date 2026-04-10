# Acme Template

Turborepo monorepo com stack TypeScript full-stack pronto para produção. Inclui autenticação, banco de dados, tRPC E2E type-safe, e Redis para sessões.

## Stack

| Camada | Tecnologia |
|--------|-----------|
| Frontend | React 19 + TanStack Router + Vite |
| Backend | Fastify 5 + tRPC |
| Banco de dados | PostgreSQL + Drizzle ORM |
| Autenticação | BetterAuth (sessões no Redis) |
| Cache/Sessões | Redis (ioredis) |
| Monorepo | Turborepo + Bun |
| Tipos | Zod (schema-first) |
| Lint/Format | Biome (Ultracite) |

---

## Pré-requisitos

- [Bun](https://bun.sh) >= 1.3
- [Docker](https://www.docker.com) (para PostgreSQL e Redis)

---

## Guia de inicialização

### 1. Instalar dependências

```bash
bun install
```

### 2. Configurar variáveis de ambiente

Crie os arquivos `.env` a partir dos exemplos:

```bash
cp apps/server/.env.example apps/server/.env
cp apps/web/.env.example apps/web/.env
```

#### `apps/server/.env`

```env
# Servidor
PORT=3001
NODE_ENV=development

# Banco de dados (deve bater com o docker-compose)
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/acme

# BetterAuth — gere o secret com: openssl rand -base64 32
BETTER_AUTH_SECRET=troque_por_uma_string_aleatoria_com_pelo_menos_32_chars
BETTER_AUTH_URL=http://localhost:3001

# CORS — URL do frontend
CORS_ORIGIN=http://localhost:5173

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
```

> **BETTER_AUTH_SECRET** deve ter no mínimo 32 caracteres. Gere com:
> ```bash
> openssl rand -base64 32
> ```

#### `apps/web/.env`

```env
# URL base do servidor (usada pelo client tRPC)
VITE_SERVER_URL=http://localhost:3001
```

### 3. Subir a infraestrutura (PostgreSQL + Redis)

```bash
bun run db:start
```

Isso executa `docker compose up -d` com PostgreSQL e Redis. Para verificar se subiram:

```bash
docker ps
```

Aguarde os containers ficarem `healthy` antes de prosseguir.

### 4. Gerar as migrations

```bash
bun run db:generate
```

Esse comando lê os schemas em `packages/db/src/schema/` e gera os arquivos SQL de migration em `packages/db/src/migrations/`.

> Execute sempre que alterar ou criar schemas no banco.

### 5. Aplicar as migrations

```bash
bun run db:migrate
```

Aplica as migrations pendentes no banco. Use esse comando em vez de `db:push` quando quiser manter histórico de migrations (recomendado para produção).

> **Alternativa para desenvolvimento rápido:** `bun run db:push` envia o schema direto ao banco sem gerar arquivo de migration — útil para iterações locais, mas não deixa rastro.

### 6. Seed do banco (opcional)

```bash
bun run db:seed
```

Cria o usuário inicial de desenvolvimento definido em `apps/server/src/seed.ts`:

| Campo | Valor |
|-------|-------|
| Username | `admin` |
| Email | `admin@acme.com` |
| Senha | `acme@acme123` |

> Altere `apps/server/src/seed.ts` antes de rodar o seed para definir seus próprios usuários iniciais.

### 7. Iniciar o servidor de desenvolvimento

```bash
bun run dev
```

Isso sobe todos os apps via Turborepo em paralelo:

| App | URL |
|-----|-----|
| Frontend (Vite) | http://localhost:5173 |
| Backend (Fastify) | http://localhost:3001 |
| API Docs (Scalar) | http://localhost:3001/api/docs |

Para rodar apenas um app:

```bash
bun run dev:web     # só o frontend
bun run dev:server  # só o backend
```

---

## Fluxo de banco de dados

```
Editar schema em packages/db/src/schema/<dominio>.ts
         ↓
bun run db:generate   → gera SQL em packages/db/src/migrations/
         ↓
bun run db:migrate    → aplica no banco
         ↓
bun run db:seed       → dados iniciais (opcional)
```

**Comandos disponíveis:**

| Comando | Descrição |
|---------|-----------|
| `bun run db:start` | Sobe PostgreSQL + Redis via Docker |
| `bun run db:stop` | Para os containers (mantém dados) |
| `bun run db:down` | Remove containers e volumes |
| `bun run db:generate` | Gera arquivos SQL de migration |
| `bun run db:migrate` | Aplica migrations pendentes |
| `bun run db:push` | Aplica schema diretamente (sem migration) |
| `bun run db:studio` | Abre Drizzle Studio (GUI do banco) |
| `bun run db:seed` | Popula o banco com dados iniciais |

---

## Estrutura do projeto

```
acme-template/
├── apps/
│   ├── web/                  # React 19 + TanStack Router + Vite
│   └── server/               # Fastify 5 + tRPC
│       └── src/
│           ├── app.ts         # buildApp() — factory Fastify
│           ├── index.ts       # Entry point
│           ├── seed.ts        # Dados iniciais do banco
│           ├── lib/
│           │   └── redis.ts   # Cliente Redis (ioredis)
│           ├── plugins/       # CORS, tRPC, Swagger, Error handler
│           └── routes/        # /api/health, /api/auth/*
└── packages/
    ├── api/                  # tRPC routers — contrato client↔server
    ├── auth/                 # BetterAuth (sessões no Redis)
    ├── db/                   # Drizzle schema, migrations
    ├── env/                  # T3 Env + Zod (validação de vars)
    ├── services/             # Lógica de negócio (sem framework)
    ├── types/                # Schemas Zod como source of truth
    └── config/               # tsconfig base compartilhado
```

---

## Adicionando um novo domínio

Siga o padrão do domínio de exemplo `foo` (`packages/db/src/schema/foo.ts`, `packages/services/src/foo.ts`, `packages/api/src/routers/foo.ts`):

**1. Schema Zod** — `packages/types/src/schemas/<dominio>.schema.ts`

```ts
import { z } from "zod";
import { listResponseSchema } from "./common.schema";

export const create<Dominio>Schema = z.object({
  name: z.string().min(1),
});

export const <dominio>Schema = z.object({
  id: z.number(),
  name: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const list<Dominio>sSchema = listResponseSchema(<dominio>Schema);

export type Create<Dominio>Input = z.infer<typeof create<Dominio>Schema>;
export type <Dominio> = z.infer<typeof <dominio>Schema>;
```

Exporte em `packages/types/src/index.ts`.

**2. Tabela Drizzle** — `packages/db/src/schema/<dominio>.ts`

```ts
import { pgTable, text } from "drizzle-orm/pg-core";
import { baseColumnsWithUserId } from "./base-columns";

export const <dominio> = pgTable("<dominio>s", {
  ...baseColumnsWithUserId(),
  name: text("name").notNull(),
});
```

Exporte em `packages/db/src/schema/index.ts` e rode `bun run db:generate && bun run db:migrate`.

**3. Service** — `packages/services/src/<dominio>.ts`

Funções puras que fazem queries no banco — sem conhecimento de HTTP.

**4. tRPC router** — `packages/api/src/routers/<dominio>.ts`

Registre em `packages/api/src/routers/index.ts`.

**5. Página web** — `apps/web/src/routes/_authenticated/<dominio>/index.tsx`

---

## Autenticação

BetterAuth com email + senha. Sessões armazenadas no Redis.

- Login: `POST /api/auth/sign-in/email`
- Registro: `POST /api/auth/sign-up/email`
- Logout: `POST /api/auth/sign-out`
- Sessão: `GET /api/auth/get-session`

No frontend, use `authClient` de `apps/web/src/lib/auth-client.ts`:

```ts
import { authClient } from "@/lib/auth-client";

await authClient.signIn.username({ username, password });
const { data: session } = authClient.useSession();
```

---

## Scripts disponíveis

| Script | Descrição |
|--------|-----------|
| `bun run dev` | Todos os apps em modo desenvolvimento |
| `bun run dev:web` | Só o frontend |
| `bun run dev:server` | Só o backend |
| `bun run build` | Build de todos os apps |
| `bun run check-types` | Type check + lint em todo o monorepo |
| `bun run check` | Lint (read-only) |
| `bun run fix` | Lint + format (auto-fix) |

---

## Renomeando o projeto

Para usar este template em um novo projeto, substitua `acme` pelo nome do seu projeto:

```bash
# Substitui o scope em todos os arquivos
find . -type f \( -name "*.json" -o -name "*.ts" -o -name "*.tsx" \) \
  | grep -v node_modules | grep -v dist \
  | xargs sed -i 's/@acme\//@meu-projeto\//g; s/"acme"/"meu-projeto"/g'
```

Também atualize `packages/db/docker-compose.yml` com o nome do projeto.
