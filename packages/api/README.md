# @acme/api

Camada de API do monorepo. Define os routers tRPC, procedures e o contexto de requisição. É o **contrato entre servidor e cliente** — toda comunicação `apps/web → apps/server` passa por aqui via type-safety E2E.

## Responsabilidade

- Definir routers tRPC organizados por domínio
- Validar input e output de cada procedure com schemas Zod de `@acme/types`
- Gerenciar autenticação via middleware (`protectedProcedure`)
- Exportar `AppRouter` para o cliente ter inferência de tipos completa

**Não contém:** lógica de negócio, acesso ao banco, schemas de domínio.

## Estrutura

```
src/
├── index.ts           # Inicialização tRPC: t, router, publicProcedure, protectedProcedure
├── context.ts         # Interface Context + factory createContext (chamada a cada request)
└── routers/
    ├── index.ts       # Agrega todos os routers → appRouter + AppRouter type
    └── <domain>.ts    # Router por domínio (ex: foo.ts, users.ts)
```

## Procedures

Definidas em `src/index.ts`. Dois níveis de acesso:

| Procedure | Quando usar |
|-----------|-------------|
| `publicProcedure` | Rotas sem autenticação (health check, endpoints públicos) |
| `protectedProcedure` | Rotas que exigem sessão válida — lança `UNAUTHORIZED` automaticamente |

`protectedProcedure` injeta `ctx.session` (tipado) e `ctx.userId: number` no contexto. Não é necessário verificar sessão manualmente dentro do handler.

```typescript
// Acesso à sessão e ao userId — disponíveis apenas em protectedProcedure
protectedProcedure.query(async ({ ctx }) => {
  ctx.userId;   // number — ID do usuário autenticado
  ctx.session;  // Session — objeto completo da sessão BetterAuth
})
```

## Context (`ctx`)

Criado por `createContext` a cada request. Disponível em todas as procedures via desestruturação:

```typescript
interface Context {
  session: Session | null; // null em publicProcedure
  // Injetados pelo middleware de protectedProcedure:
  // userId: number
}
```

`createContext` resolve a sessão via BetterAuth a partir dos headers HTTP — sem cookies manuais.

## Padrão de Router

Cada domínio tem seu próprio arquivo em `src/routers/<domain>.ts`.

```typescript
// src/routers/<domain>.ts
import { create<Domain>, list<Domain>s } from "@acme/services/<domain>";
import { listParamsSchema } from "@acme/types";
import {
  create<Domain>Schema,
  list<Domain>sSchema,
} from "@acme/types/schemas/<domain>.schema";
import { protectedProcedure, router } from "..";

export const <domain>Router = router({
  // Mutation: operações que alteram estado (POST, PUT, DELETE)
  create: protectedProcedure
    .input(create<Domain>Schema)      // Validação automática de input via Zod
    .mutation(async ({ input, ctx }) => {
      await create<Domain>(input, ctx.userId);
    }),

  // Query: leituras (GET)
  list: protectedProcedure
    .input(listParamsSchema)          // Parâmetros de paginação padronizados
    .output(list<Domain>sSchema)     // Valida output — garante contrato da API
    .query(async ({ input }) => {
      const { data, total } = await list<Domain>s(input);
      return {
        data,
        total,
        pageCount: Math.ceil(total / input.limit),
      };
    }),
});
```

**Regras do handler:**
- `.input()` é obrigatório em todas as procedures que recebem dados — nunca receba dados brutos
- `.output()` é obrigatório em queries de listagem para garantir o contrato de resposta
- Handlers **apenas delegam** para `@acme/services` — sem lógica de negócio aqui
- Mutations não retornam dados (void) — salvo quando necessário para o cliente

## Como Adicionar um Novo Domínio

### 1. Crie o arquivo do router

```
src/routers/<domain>.ts
```

Siga o padrão acima. Importe schemas de `@acme/types/schemas/<domain>.schema` e funções de serviço de `@acme/services/<domain>`.

### 2. Registre no router raiz

```typescript
// src/routers/index.ts
import { <domain>Router } from "./<domain>";

export const appRouter = router({
  healthCheck: publicProcedure.query(() => "OK"),
  foo: fooRouter,
  <domain>: <domain>Router, // ← adicione aqui
});

export type AppRouter = typeof appRouter;
```

O `AppRouter` é re-inferido automaticamente — o cliente web recebe os novos tipos sem nenhuma geração de código.

## Tratamento de Erros

Use `TRPCError` com os códigos semânticos do tRPC:

```typescript
import { TRPCError } from "@trpc/server";

// Não encontrado
throw new TRPCError({ code: "NOT_FOUND", message: "Recurso não encontrado" });

// Sem permissão (autenticado mas sem acesso)
throw new TRPCError({ code: "FORBIDDEN", message: "Acesso negado" });

// Validação de negócio (além do Zod)
throw new TRPCError({ code: "BAD_REQUEST", message: "Email já cadastrado" });

// Erro interno
throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Falha inesperada" });
```

Códigos comuns: `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `BAD_REQUEST`, `CONFLICT`, `INTERNAL_SERVER_ERROR`.

O `errorFormatter` em `src/index.ts` inclui o `stack` apenas em ambiente de desenvolvimento.

## Transformer (SuperJSON)

Configurado no `t.create()`. Permite serializar tipos que JSON padrão não suporta:

| Tipo | Sem SuperJSON | Com SuperJSON |
|------|--------------|---------------|
| `Date` | string ISO | `Date` nativa |
| `Map` / `Set` | perde estrutura | preservado |
| `BigInt` | erro | preservado |
| `undefined` | removido | preservado |

O cliente web em `apps/web/src/lib/trpc.ts` configura o mesmo transformer — não remova de nenhum dos lados.

## Exportações

```typescript
// apps/server — monta o adaptador HTTP
import { appRouter } from "@acme/api/routers";
import { createContext } from "@acme/api/context";

// apps/web — inferência de tipos E2E
import type { AppRouter } from "@acme/api/routers";
```

## Regras

- **Nunca** acesse `@acme/db` diretamente em um router — use sempre `@acme/services`
- **Sempre** use `.input()` com schema Zod — nunca `input: unknown` ou sem `.input()`
- **Sempre** use `.output()` em queries de listagem
- **Nunca** coloque lógica de negócio no router — handler = validar + delegar + retornar
- Mutations usam `.mutation()`, leituras usam `.query()` — sem exceção
- Erros de domínio são representados como `TRPCError` com código semântico
