import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { revalidatePath } from "next/cache";

import { unwrapAction } from "@/lib/action-result";
import { createClient } from "@/lib/supabase/server";
import {
  createTransaction,
  deleteTransaction,
  updateTransaction,
} from "@/features/transactions/server/actions";
import { type TransactionValues } from "@/features/transactions/schemas/transaction-schemas";

type SupabaseError = { message: string };
type SupabaseResult = { data?: unknown; error: SupabaseError | null };

type QueryBuilder = {
  select: ReturnType<typeof vi.fn>;
  insert: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
  upsert: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  single: ReturnType<typeof vi.fn>;
  then: (
    onFulfilled?: (value: SupabaseResult) => unknown,
    onRejected?: (reason: unknown) => unknown,
  ) => Promise<unknown>;
};

function createQueryBuilder(
  result: SupabaseResult,
  ...next: SupabaseResult[]
): QueryBuilder {
  const queue = [result, ...next];
  const builder = {} as QueryBuilder;
  const chain = () => builder;

  builder.select = vi.fn(chain);
  builder.insert = vi.fn(chain);
  builder.update = vi.fn(chain);
  builder.delete = vi.fn(chain);
  builder.upsert = vi.fn(chain);
  builder.eq = vi.fn(chain);
  builder.single = vi.fn(chain);
  builder.then = (onFulfilled, onRejected) =>
    Promise.resolve(queue.length > 1 ? queue.shift()! : queue[0]).then(
      onFulfilled,
      onRejected,
    );

  return builder;
}

type SupabaseMock = {
  auth: { getUser: ReturnType<typeof vi.fn> };
  from: ReturnType<typeof vi.fn>;
};

function createSupabaseMock(options: {
  user?: { id: string } | null;
  tables: Record<string, QueryBuilder>;
}): SupabaseMock {
  const user = options.user === undefined ? { id: "user-1" } : options.user;

  return {
    auth: {
      getUser: vi
        .fn()
        .mockResolvedValue(
          user
            ? { data: { user }, error: null }
            : { data: { user: null }, error: { message: "No autenticado" } },
        ),
    },
    from: vi.fn((table: string) => {
      const builder = options.tables[table];
      if (!builder) throw new Error(`Tabla no mockeada: ${table}`);
      return builder;
    }),
  };
}

function useSupabase(mock: SupabaseMock) {
  vi.mocked(createClient).mockResolvedValue(
    mock as unknown as Awaited<ReturnType<typeof createClient>>,
  );
}

function revalidatedRoutes() {
  return vi.mocked(revalidatePath).mock.calls.map(([path]) => path);
}

const validId = "123e4567-e89b-12d3-a456-426614174000";

const validValues: TransactionValues = {
  type: "expense",
  amount: 100,
  currency: "PEN",
  description: "Supermercado",
  categoryName: "Comida",
  occurredOn: "2026-09-01",
  notes: "",
};

function expectLogged(message: string) {
  expect(console.error).toHaveBeenCalledWith(
    "Server Action failed:",
    expect.objectContaining({ message }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("createTransaction", () => {
  it("upserts the category, inserts the transaction, and revalidates routes", async () => {
    const categories = createQueryBuilder({
      data: { id: "cat-1" },
      error: null,
    });
    const transactions = createQueryBuilder({
      data: { id: "tx-1" },
      error: null,
    });
    useSupabase(createSupabaseMock({ tables: { categories, transactions } }));

    await expect(
      createTransaction(validValues).then(unwrapAction),
    ).resolves.toBe("tx-1");

    expect(categories.upsert).toHaveBeenCalledWith(
      { user_id: "user-1", name: "Comida", type: "expense" },
      { onConflict: "user_id,type,name" },
    );
    expect(transactions.insert).toHaveBeenCalledWith({
      user_id: "user-1",
      category_id: "cat-1",
      event_id: null,
      type: "expense",
      amount: 100,
      currency: "PEN",
      description: "Supermercado",
      occurred_on: "2026-09-01",
      notes: null,
    });
    expect(revalidatedRoutes()).toEqual([
      "/transactions",
      "/events",
      "/",
      "/reports",
      "/budgets",
    ]);
  });

  it("persists event_id when an active event is selected", async () => {
    const events = createQueryBuilder({
      data: { id: validId, status: "active" },
      error: null,
    });
    const categories = createQueryBuilder({
      data: { id: "cat-1" },
      error: null,
    });
    const transactions = createQueryBuilder({
      data: { id: "tx-1" },
      error: null,
    });
    useSupabase(
      createSupabaseMock({ tables: { events, categories, transactions } }),
    );

    await createTransaction({
      ...validValues,
      eventId: validId,
    });

    expect(transactions.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        event_id: validId,
      }),
    );
  });

  it("rejects creating a transaction in an archived event", async () => {
    const events = createQueryBuilder({
      data: { id: validId, status: "archived" },
      error: null,
    });
    useSupabase(createSupabaseMock({ tables: { events } }));

    await expect(
      createTransaction({
        ...validValues,
        eventId: validId,
      }).then(unwrapAction),
    ).rejects.toThrow(
      "No puedes agregar movimientos a un evento archivado. Reactívalo primero.",
    );
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("maps refund transactions to expense categories", async () => {
    const categories = createQueryBuilder({
      data: { id: "cat-1" },
      error: null,
    });
    const transactions = createQueryBuilder({
      data: { id: "tx-1" },
      error: null,
    });
    useSupabase(createSupabaseMock({ tables: { categories, transactions } }));

    await createTransaction({
      ...validValues,
      type: "refund",
      amount: 10,
      description: "Devolución comida",
    });

    expect(categories.upsert).toHaveBeenCalledWith(
      { user_id: "user-1", name: "Comida", type: "expense" },
      { onConflict: "user_id,type,name" },
    );
    expect(transactions.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "refund",
        amount: 10,
        category_id: "cat-1",
      }),
    );
  });

  it("rejects unauthenticated users", async () => {
    useSupabase(createSupabaseMock({ user: null, tables: {} }));

    await expect(
      createTransaction(validValues).then(unwrapAction),
    ).rejects.toThrow("Debes iniciar sesión para gestionar transacciones.");
  });

  it("propagates insert errors", async () => {
    const categories = createQueryBuilder({
      data: { id: "cat-1" },
      error: null,
    });
    const transactions = createQueryBuilder({
      error: { message: "insert failed" },
    });
    useSupabase(createSupabaseMock({ tables: { categories, transactions } }));

    await expect(
      createTransaction(validValues).then(unwrapAction),
    ).rejects.toThrow("no se completó la acción");
    expectLogged("insert failed");
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("updateTransaction", () => {
  it("updates the transaction and revalidates", async () => {
    const categories = createQueryBuilder({
      data: { id: "cat-2" },
      error: null,
    });
    const transactions = createQueryBuilder({ error: null });
    useSupabase(createSupabaseMock({ tables: { categories, transactions } }));

    await updateTransaction(validId, {
      ...validValues,
      type: "refund",
      amount: 25,
      notes: "Mitad",
    });

    expect(categories.upsert).toHaveBeenCalledWith(
      { user_id: "user-1", name: "Comida", type: "expense" },
      { onConflict: "user_id,type,name" },
    );
    expect(transactions.update).toHaveBeenCalledWith({
      category_id: "cat-2",
      event_id: null,
      type: "refund",
      amount: 25,
      currency: "PEN",
      description: "Supermercado",
      occurred_on: "2026-09-01",
      notes: "Mitad",
    });
    expect(transactions.eq).toHaveBeenCalledWith("id", validId);
    expect(revalidatedRoutes()).toEqual([
      "/transactions",
      "/events",
      "/",
      "/reports",
      "/budgets",
    ]);
  });
});

describe("deleteTransaction", () => {
  it("deletes the transaction and revalidates", async () => {
    const transactions = createQueryBuilder({ error: null });
    useSupabase(createSupabaseMock({ tables: { transactions } }));

    await deleteTransaction(validId);

    expect(transactions.delete).toHaveBeenCalled();
    expect(transactions.eq).toHaveBeenCalledWith("id", validId);
    expect(revalidatedRoutes()).toEqual([
      "/transactions",
      "/events",
      "/",
      "/reports",
      "/budgets",
    ]);
  });
});
