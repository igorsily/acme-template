import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryClient, trpc, trpcClient } from "@/lib/trpc";

export function useFooDeleteMutation() {
	return useMutation({
		mutationFn: (id: number) => trpcClient.foo.delete.mutate({ id }),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: trpc.foo.list.queryKey() });
			toast.success("Foo excluído com sucesso!");
		},
		onError: (error) => toast.error(error.message),
	});
}
