# @acme/services

Camada de lógica de negócio do monorepo. Contém funções puras que orquestram acesso ao banco de dados e aplicam regras de domínio. **Desacoplada de qualquer framework HTTP** — não sabe que existe Fastify, tRPC, ou requisições web.

## Responsabilidade

- Implementar operações de domínio (criar, listar, atualizar, deletar, regras de negócio)
- Acessar o banco via `@acme/db` (Drizzle ORM)
- Validar dados de saída com `schema.parse()` de `@acme/types`
- Implementar paginação, ordenação e busca server-side

**Não contém:** routers HTTP, validação de input (feita pelo tRPC), lógica de apresentação.

## Estrutura

```
src/
└── <domain>.ts    # Funções de serviço por domínio (ex: foo.ts, users.ts)
```

Cada arquivo exporta funções nomeadas diretamente — sem classes, sem singletons.

## Padrão de Serviço

```typescript
// src/<domain>.ts
import { db } from "@acme/db";
import { <domain>Table } from "@acme/db/schema/<domain>";
import type { ListParams } from "@acme/types/schemas/common.schema";
import {
  type Create<Domain>Input,
  type <Domain>,
  <domain>Schema,
} from "@acme/types/schemas/<domain>.schema";
import { asc, count, desc, ilike } from "drizzle-orm";

// Mapa de colunas permitidas para ordenação
// Defina explicitamente — nunca use strings livres do cliente
const sortableColumns = {
  name:      <domain>Table.name,
  createdAt: <domain>Table.createdAt,
} satisfies Record<string, unknown>;

// Mutation: retorna void — o tRPC não precisa do dado criado por padrão
export async function create<Domain>(
  input: Create<Domain>Input,
  userId: number
): Promise<void> {
  await db.insert(<domain>Table).values({ ...input, userId });
}

// Query: retorna { data, total } — pageCount é calculado no router
export async function list<Domain>s(
  params: ListParams
): Promise<{ data: <Domain>[]; total: number }> {
  const { page, limit, sort, search } = params;
  const offset = (page - 1) * limit;

  const [sortCol, sortDir] = (sort ?? "createdAt.desc").split(".");
  const col = sortableColumns[sortCol as keyof typeof sortableColumns]
    ?? <domain>Table.createdAt;
  const orderBy = sortDir === "asc" ? asc(col) : desc(col);

  const whereClause = search
    ? ilike(<domain>Table.name, `%${search}%`)
    : undefined;

  const [rows, [totalCount]] = await Promise.all([
    db
      .select()
      .from(<domain>Table)
      .where(whereClause)
      .orderBy(orderBy)
      .limit(limit)
      .offset(offset),
    db
      .select({ count: count() })
      .from(<domain>Table)
      .where(whereClause),
  ]);

  return {
    data: rows.map((row) => <domain>Schema.parse(row)),
    total: Number(totalCount?.count ?? 0),
  };
}
```

## Exportações (Subpath Exports)

O `package.json` usa subpath exports curinga:

```json
{
  "exports": {
    "./*": { "default": "./src/*.ts" }
  }
}
```

Cada domínio é importado pelo seu subpath — sem barrel file:

```typescript
// ✅ Correto — subpath direto
import { createFoo, listFoos } from "@acme/services/foo";
import { createUser, listUsers } from "@acme/services/users";

// ❌ Errado — não existe index.ts no services
import { createFoo } from "@acme/services";
```

Isso evita importar serviços desnecessários e mantém o bundle do servidor enxuto.

## Como Adicionar um Novo Domínio

### 1. Crie o arquivo de serviço

```
src/<domain>.ts
```

Siga o padrão acima. Defina os `sortableColumns` explicitamente.

### 2. Importe no router correspondente

```typescript
// packages/api/src/routers/<domain>.ts
import { create<Domain>, list<Domain>s } from "@acme/services/<domain>";
```

Não é necessário registrar nada em `package.json` — o wildcard já cobre novos arquivos.

## Paginação Server-Side

**Padrão obrigatório** para qualquer listagem. O cliente (`apps/web`) passa `page`, `limit`, `sort` e `search` como URL params via `nuqs`. O router repassa para o serviço via `ListParams`.

```typescript
// Estrutura de retorno padronizada
return {
  data: rows.map((row) => schema.parse(row)), // sempre parse para garantir o tipo
  total: Number(totalCount?.count ?? 0),
};

// O router calcula pageCount:
// pageCount: Math.ceil(total / input.limit)
```

Sempre execute `data` e `count` em **paralelo** com `Promise.all` — nunca sequencialmente.

## Ordenação Segura

**Nunca** passe strings do cliente diretamente para o Drizzle como coluna de ordenação — isso abre SQL injection. Use o mapa `sortableColumns`:

```typescript
const sortableColumns = {
  name:      table.name,
  createdAt: table.createdAt,
  // Apenas colunas explicitamente permitidas
} satisfies Record<string, unknown>;

// Fallback para a coluna default se o cliente enviar string inválida
const col = sortableColumns[sortCol as keyof typeof sortableColumns]
  ?? table.createdAt;
```

O formato do parâmetro `sort` é `"field.asc"` ou `"field.desc"` (gerado pelo `useDataTable` no web).

## Busca com `ilike`

Use `ilike` (case-insensitive) para busca textual. Sempre aplique `whereClause` tanto na query de dados quanto na de `count` para consistência:

```typescript
const whereClause = search ? ilike(table.name, `%${search}%`) : undefined;

const [rows, [totalCount]] = await Promise.all([
  db.select().from(table).where(whereClause)...,
  db.select({ count: count() }).from(table).where(whereClause),
]);
```

Para busca em múltiplos campos, combine com `or`:

```typescript
import { or } from "drizzle-orm";

const whereClause = search
  ? or(
      ilike(table.name, `%${search}%`),
      ilike(table.email, `%${search}%`)
    )
  : undefined;
```

## Validação de Saída com `.parse()`

Sempre use `schema.parse(row)` ao mapear linhas do banco. Isso garante:
1. Que o tipo retornado bate com `@acme/types` (contrato com o tRPC)
2. Que campos `null` inesperados ou tipos incorretos falham explicitamente em vez de vazar para o cliente

```typescript
// ✅ Correto
data: rows.map((row) => fooSchema.parse(row))

// ❌ Perigoso — retorna o tipo raw do Drizzle sem validação
data: rows
```

## Tratamento de Erros

Erros de banco propagam naturalmente para o tRPC, que os converte em `INTERNAL_SERVER_ERROR`. Para erros de domínio (ex: email duplicado), lance um `Error` descritivo — o router o captura e converte em `TRPCError`:

```typescript
// No serviço — sem dependência do tRPC
const existing = await db.select().from(users).where(eq(users.email, input.email));
if (existing.length > 0) {
  throw new Error("Email já está em uso");
}

// No router — converte para TRPCError com código semântico
try {
  await createUser(input, ctx.userId);
} catch (err) {
  if (err instanceof Error && err.message === "Email já está em uso") {
    throw new TRPCError({ code: "CONFLICT", message: err.message });
  }
  throw err;
}
```

## Regras

- **Funções nomeadas** — sem classes, sem singletons, sem instâncias de repositório
- **Nenhum import de HTTP** — sem `fastify`, `trpc`, `Request`, `Response`
- **`sortableColumns` explícito** — nunca passe string do cliente diretamente para o ORM
- **`Promise.all`** para queries paralelas (data + count) — nunca sequencial
- **`schema.parse()`** em todos os retornos — nunca retorne raw do Drizzle
- Cada arquivo de serviço corresponde a um domínio — não misture domínios num mesmo arquivo
- Retorno de listagem é sempre `{ data: T[], total: number }` — `pageCount` é calculado no router
