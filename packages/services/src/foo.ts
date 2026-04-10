import { db } from "@acme/db";
import { foo } from "@acme/db/schema/foo";
import type { ListParams } from "@acme/types/schemas/common.schema";
import {
	type CreateFooInput,
	type Foo,
	fooSchema,
	type UpdateFooInput,
} from "@acme/types/schemas/foo.schema";
import { asc, count, desc, eq, ilike } from "drizzle-orm";

const sortableColumns = {
	name: foo.name,
	value: foo.value,
} satisfies Record<string, unknown>;

export async function createFoo(
	input: CreateFooInput,
	userId: number
): Promise<void> {
	await db.insert(foo).values({ name: input.name, value: input.value, userId });
}

export async function listFoos(
	params: ListParams
): Promise<{ data: Foo[]; total: number }> {
	const { page, limit, sort, search } = params;
	const offset = (page - 1) * limit;

	const [sortCol, sortDir] = (sort ?? "created_at.desc").split(".");
	const col =
		sortableColumns[sortCol as keyof typeof sortableColumns] ?? foo.createdAt;
	const orderBy = sortDir === "asc" ? asc(col) : desc(col);
	const whereClause = search ? ilike(foo.name, `%${search}%`) : undefined;

	const [rows, [totalCount]] = await Promise.all([
		db
			.select()
			.from(foo)
			.where(whereClause)
			.orderBy(orderBy)
			.limit(limit)
			.offset(offset),
		db.select({ count: count() }).from(foo).where(whereClause),
	]);

	return {
		data: rows.map((row) => fooSchema.parse(row)),
		total: Number(totalCount?.count ?? 0),
	};
}

export async function updateFoo(input: UpdateFooInput): Promise<void> {
	const { id, ...data } = input;
	await db.update(foo).set(data).where(eq(foo.id, id));
}

export async function deleteFoo(id: number): Promise<void> {
	await db.delete(foo).where(eq(foo.id, id));
}
