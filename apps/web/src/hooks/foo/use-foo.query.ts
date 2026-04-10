import { useQuery } from "@tanstack/react-query";
import { useQueryStates } from "nuqs";
import { tableQueryParsers } from "@/components/data-table/hooks/use-data-table";
import { trpc } from "@/lib/trpc";

export function useFooQuery() {
	const [{ page, limit, sort, search }] = useQueryStates(tableQueryParsers);
	const query = useQuery(
		trpc.foo.list.queryOptions({ page, limit, sort, search })
	);

	return {
		...query,
		data: query.data?.data,
		pageCount: query.data?.pageCount ?? -1,
	};
}
