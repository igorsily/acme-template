import { createFooSchema } from "@acme/types/schemas/foo.schema";
import { createFormFactory } from "@/components/form-factory";

// Module-level — evita re-criação a cada render
export const fooFormFactory = createFormFactory({
	schema: createFooSchema,
	defaultValues: {
		name: "",
		value: "",
	},
});
