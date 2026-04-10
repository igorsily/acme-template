import type { CreateFooInput } from "@acme/types/schemas/foo.schema";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryClient, trpc, trpcClient } from "@/lib/trpc";

export function useFooCreateMutation() {
	return useMutation({
		mutationFn: (input: CreateFooInput) => trpcClient.foo.create.mutate(input),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: trpc.foo.list.queryKey() });
			toast.success("Foo criado com sucesso!");
		},
		onError: (error) => toast.error(error.message),
	});
}
