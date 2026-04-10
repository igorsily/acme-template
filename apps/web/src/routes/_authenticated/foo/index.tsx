import type { Foo } from "@acme/types/schemas/foo.schema";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { DataTable } from "@/components/data-table/data-table";
import { useDataTable } from "@/components/data-table/hooks/use-data-table";
import { createFooColumns } from "@/components/features/foo/foo-columns";
import {
	FooDeleteDialog,
	FooDialog,
} from "@/components/features/foo/foo-dialog";
import { useFooQuery } from "@/hooks/foo/use-foo.query";

export const Route = createFileRoute("/_authenticated/foo/")({
	component: FooPage,
});

function FooPage() {
	const query = useFooQuery();

	const [createOpen, setCreateOpen] = useState(false);
	const [editFoo, setEditFoo] = useState<Foo | null>(null);
	const [deleteFoo, setDeleteFoo] = useState<Foo | null>(null);

	const columns = useMemo(
		() =>
			createFooColumns({
				onEdit: (foo) => setEditFoo(foo),
				onDelete: (foo) => setDeleteFoo(foo),
			}),
		[]
	);

	const { table } = useDataTable({
		columns,
		query,
		pageCount: query.pageCount,
	});

	return (
		<div className="flex flex-1 flex-col gap-4">
			<div>
				<h1 className="font-semibold text-2xl">Foo</h1>
				<p className="text-muted-foreground text-sm">
					Exemplo de CRUD completo com Dialog.
				</p>
			</div>

			<DataTable>
				<DataTable.Toolbar
					actions={[
						{
							label: "Novo Foo",
							onClick: () => setCreateOpen(true),
							icon: <Plus aria-hidden="true" className="h-4 w-4" />,
						},
					]}
					searchPlaceholder="Buscar por nome..."
					table={table}
				/>
				<DataTable.Content table={table} />
				<DataTable.Pagination isLoading={query.isLoading} table={table} />
			</DataTable>

			<FooDialog onOpenChange={setCreateOpen} open={createOpen} />

			<FooDialog
				foo={editFoo ?? undefined}
				onOpenChange={(open) => {
					if (!open) {
						setEditFoo(null);
					}
				}}
				open={!!editFoo}
			/>

			<FooDeleteDialog
				foo={deleteFoo}
				onOpenChange={(open) => {
					if (!open) {
						setDeleteFoo(null);
					}
				}}
				open={!!deleteFoo}
			/>
		</div>
	);
}
