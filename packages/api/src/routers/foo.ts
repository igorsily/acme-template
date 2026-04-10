import { createFoo, deleteFoo, listFoos, updateFoo } from "@acme/services/foo";
import { listParamsSchema } from "@acme/types";
import {
	createFooSchema,
	listFoosSchema,
	updateFooSchema,
} from "@acme/types/schemas/foo.schema";
import { z } from "zod";
import { protectedProcedure, router } from "..";

export const fooRouter = router({
	create: protectedProcedure
		.input(createFooSchema)
		.mutation(async ({ input, ctx }) => {
			await createFoo(input, ctx.userId);
		}),

	list: protectedProcedure
		.input(listParamsSchema)
		.output(listFoosSchema)
		.query(async ({ input }) => {
			const { data, total } = await listFoos(input);
			return {
				data,
				total,
				pageCount: Math.ceil(total / input.limit),
			};
		}),

	update: protectedProcedure
		.input(updateFooSchema)
		.mutation(async ({ input }) => {
			await updateFoo(input);
		}),

	delete: protectedProcedure
		.input(z.object({ id: z.number() }))
		.mutation(async ({ input }) => {
			await deleteFoo(input.id);
		}),
});
