import type { Foo } from "@acme/types/schemas/foo.schema";
import { fooFormFactory } from "@/components/features/foo/foo-form";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { useFooCreateMutation } from "@/hooks/foo/use-foo-create-mutation";
import { useFooDeleteMutation } from "@/hooks/foo/use-foo-delete-mutation";
import { useFooUpdateMutation } from "@/hooks/foo/use-foo-update-mutation";

// ---------------------------------------------------------------------------
// FooDialog — create / edit
// ---------------------------------------------------------------------------

interface FooDialogProps {
	/** Quando fornecido, entra em modo de edição */
	foo?: Foo;
	onOpenChange: (open: boolean) => void;
	open: boolean;
}

export function FooDialog({ open, onOpenChange, foo }: FooDialogProps) {
	const isEditing = !!foo;
	const createMutation = useFooCreateMutation();
	const updateMutation = useFooUpdateMutation();

	const form = fooFormFactory.useForm({
		defaultValues: isEditing
			? { name: foo.name, value: foo.value?.toString() ?? "" }
			: undefined,
		onSubmit: async (values) => {
			if (isEditing) {
				await updateMutation.mutateAsync({ id: foo.id, ...values });
			} else {
				await createMutation.mutateAsync(values);
			}
			onOpenChange(false);
		},
	});

	return (
		<Dialog onOpenChange={onOpenChange} open={open}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{isEditing ? "Editar Foo" : "Novo Foo"}</DialogTitle>
				</DialogHeader>
				<form.Form className="space-y-4">
					<form.Field label="Nome" name="name" placeholder="Ex: meu foo" />
					<form.Field
						label="Valor"
						name="value"
						placeholder="Ex: 42"
						type="text"
					/>
					<form.Submit>
						{({ isSubmitting }) => {
							if (isSubmitting) {
								return isEditing ? "Salvando..." : "Criando...";
							}
							return isEditing ? "Salvar" : "Criar";
						}}
					</form.Submit>
				</form.Form>
			</DialogContent>
		</Dialog>
	);
}

// ---------------------------------------------------------------------------
// FooDeleteDialog — confirmação de exclusão
// ---------------------------------------------------------------------------

interface FooDeleteDialogProps {
	foo: Foo | null;
	onOpenChange: (open: boolean) => void;
	open: boolean;
}

export function FooDeleteDialog({
	open,
	onOpenChange,
	foo,
}: FooDeleteDialogProps) {
	const deleteMutation = useFooDeleteMutation();

	const handleConfirm = async () => {
		if (!foo) {
			return;
		}
		await deleteMutation.mutateAsync(foo.id);
		onOpenChange(false);
	};

	return (
		<Dialog onOpenChange={onOpenChange} open={open}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Excluir Foo</DialogTitle>
					<DialogDescription>
						Tem certeza que deseja excluir <strong>{foo?.name}</strong>? Esta
						ação não pode ser desfeita.
					</DialogDescription>
				</DialogHeader>
				<DialogFooter showCloseButton>
					<Button
						disabled={deleteMutation.isPending}
						onClick={handleConfirm}
						variant="destructive"
					>
						{deleteMutation.isPending ? "Excluindo..." : "Excluir"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
