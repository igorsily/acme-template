import { createContext } from "@acme/api/context";
import { type AppRouter, appRouter } from "@acme/api/routers/index";
import {
	type FastifyTRPCPluginOptions,
	fastifyTRPCPlugin,
} from "@trpc/server/adapters/fastify";
import fp from "fastify-plugin";

export default fp(async (fastify) => {
	await fastify.register(fastifyTRPCPlugin, {
		prefix: "/api/trpc",
		trpcOptions: {
			router: appRouter,
			createContext,
			onError({ path, error }) {
				fastify.log.error(
					{ err: error },
					`Error in tRPC handler on path '${path}':`
				);
			},
		} satisfies FastifyTRPCPluginOptions<AppRouter>["trpcOptions"],
	});
});
