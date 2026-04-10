import type { Foo } from "@acme/types/schemas/foo.schema";
import type { ColumnDef } from "@tanstack/react-table";
import { PencilIcon, Trash2Icon } from "lucide-react";
import { DataTableColumnHeader } from "@/components/data-table/cells/data-table-column-header";
import { DateCell } from "@/components/data-table/cells/date-cell";
import { Button } from "@/components/ui/button";

interface FooColumnsOptions {
	onDelete: (foo: Foo) => void;
	onEdit: (foo: Foo) => void;
}

export function createFooColumns({
	onEdit,
	onDelete,
}: FooColumnsOptions): ColumnDef<Foo>[] {
	return [
		{
			accessorKey: "name",
			header: ({ column }) => (
				<DataTableColumnHeader column={column} title="Nome" />
			),
		},
		{
			accessorKey: "value",
			header: ({ column }) => (
				<DataTableColumnHeader column={column} title="Valor" />
			),
			cell: ({ row }) => row.original.value ?? "—",
		},
		{
			accessorKey: "createdAt",
			header: ({ column }) => (
				<DataTableColumnHeader column={column} title="Criado em" />
			),
			cell: ({ row }) => <DateCell date={row.original.createdAt} />,
		},
		{
			id: "actions",
			header: "Ações",
			cell: ({ row }) => (
				<div className="flex items-center gap-2">
					<Button
						aria-label="Editar"
						onClick={() => onEdit(row.original)}
						size="icon-sm"
						variant="ghost"
					>
						<PencilIcon aria-hidden="true" className="h-4 w-4" />
					</Button>
					<Button
						aria-label="Excluir"
						onClick={() => onDelete(row.original)}
						size="icon-sm"
						variant="ghost"
					>
						<Trash2Icon
							aria-hidden="true"
							className="h-4 w-4 text-destructive"
						/>
					</Button>
				</div>
			),
		},
	];
}
