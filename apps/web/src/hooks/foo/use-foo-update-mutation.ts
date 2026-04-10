import type { UpdateFooInput } from "@acme/types/schemas/foo.schema";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryClient, trpc, trpcClient } from "@/lib/trpc";

export function useFooUpdateMutation() {
	return useMutation({
		mutationFn: (input: UpdateFooInput) => trpcClient.foo.update.mutate(input),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: trpc.foo.list.queryKey() });
			toast.success("Foo atualizado com sucesso!");
		},
		onError: (error) => toast.error(error.message),
	});
}
