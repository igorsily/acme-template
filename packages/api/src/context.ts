import { auth } from "@acme/auth";
import type { CreateFastifyContextOptions } from "@trpc/server/adapters/fastify";
import { fromNodeHeaders } from "better-auth/node";

export interface Context {
	session: Awaited<ReturnType<typeof auth.api.getSession>>;
}

export async function createContext(
	opts: CreateFastifyContextOptions
): Promise<Context> {
	const session = await auth.api.getSession({
		headers: fromNodeHeaders(opts.req.headers),
	});

	return { session };
}
