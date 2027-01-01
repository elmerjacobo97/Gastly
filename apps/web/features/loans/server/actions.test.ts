import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/features/loans/server/queries", () => ({ getLoans: vi.fn() }));

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { getLoans } from "@/features/loans/server/queries";
import { type Loan } from "@/features/loans/types/loan-types";
import {
  compensateLoans,
  createLoan,
  deleteLoanBalances,
  deleteLoanDisbursement,
  deleteLoanPayment,
  recordLoanPayment,
  settleLoan,
  updateLoanDisbursement,
  updateLoanPayment,
  updateLoanPerson,
} from "@/features/loans/server/actions";
import {
  type LoanDisbursementValues,
  type LoanPaymentValues,
  type LoanValues,
} from "@/features/loans/schemas/loan-schemas";

type MockResult = {
  data?: unknown;
  error?: { message: string } | null;
  count?: number | null;
};

type RecordedCall = { table: string; method: string; args: unknown[] };

function createSupabaseMock() {
  const responses = new Map<string, MockResult[]>();
  const calls: RecordedCall[] = [];

  function queue(table: string, result: MockResult) {
    const list = responses.get(table) ?? [];
    list.push(result);
    responses.set(table, list);
  }

  function take(table: string): MockResult {
    const result = responses.get(table)?.shift();
    if (!result) {
      throw new Error(`Mock sin respuesta configurada para "${table}".`);
    }
    return result;
  }

  const chainMethods = [
    "select",
    "insert",
    "update",
    "delete",
    "upsert",
    "eq",
    "neq",
    "in",
    "is",
    "not",
    "or",
    "order",
    "limit",
    "match",
    "filter",
    "gte",
    "lte",
  ];

  function createBuilder(table: string) {
    const builder: Record<string, unknown> = {};

    const chain =
      (method: string) =>
      (...args: unknown[]) => {
        calls.push({ table, method, args });
        return builder;
      };

    for (const method of chainMethods) {
      builder[method] = vi.fn(chain(method));
    }

    const terminal =
      (method: string) =>
      (...args: unknown[]) => {
        calls.push({ table, method, args });
        return Promise.resolve(take(table));
      };

    builder.single = vi.fn(terminal("single"));
    builder.maybeSingle = vi.fn(terminal("maybeSingle"));
    builder.then = (onFulfilled: (value: MockResult) => unknown) =>
      Promise.resolve(take(table)).then(onFulfilled);

    return builder;
  }

  const getUser = vi.fn();
  const from = vi.fn((table: string) => {
    calls.push({ table, method: "from", args: [table] });
    return createBuilder(table);
  });

  return {
    client: { auth: { getUser }, from },
    queue,
    callsOn: (table: string, method: string) =>
      calls.filter((call) => call.table === table && call.method === method),
    setUser: (
      user: { id: string } | null,
      error: { message: string } | null = null,
    ) => {
      getUser.mockResolvedValue({ data: { user }, error });
    },
  };
}

type SupabaseMock = ReturnType<typeof createSupabaseMock>;

const USER_ID = "11111111-1111-4111-8111-111111111111";
const LOAN_ID = "22222222-2222-4222-8222-222222222222";
const DISBURSEMENT_ID = "33333333-3333-4333-8333-333333333333";
const PAYMENT_ID = "44444444-4444-4444-8444-444444444444";
const OTHER_PAYMENT_ID = "66666666-6666-4666-8666-666666666666";

const revalidatePathMock = vi.mocked(revalidatePath);

const validLoan: LoanValues = {
  direction: "lent",
  personName: "María López",
  amount: 100,
  currency: "PEN",
  interestRate: 0,
  description: "Préstamo",
  expectedOn: "2026-03-01",
  loanedOn: "2026-01-10",
  isSale: false,
};

const validPayment: LoanPaymentValues = {
  amount: 40,
  occurredOn: "2026-01-20",
  notes: "",
};

const validDisbursement: LoanDisbursementValues = {
  amount: 120,
  occurredOn: "2026-01-05",
  description: "",
  notes: "",
  interestRate: 2,
  isSale: false,
};

let supabase: SupabaseMock;

beforeEach(() => {
  vi.clearAllMocks();
  supabase = createSupabaseMock();
  supabase.setUser({ id: USER_ID });
  vi.mocked(createClient).mockResolvedValue(
    supabase.client as unknown as Awaited<ReturnType<typeof createClient>>,
  );
});

describe("createLoan", () => {
  it("rechaza cuando no hay usuario autenticado", async () => {
    supabase.setUser(null);

    await expect(createLoan(validLoan)).rejects.toThrow(
      "Debes iniciar sesión.",
    );
  });

  it("rechaza el input inválido con el mensaje de zod", async () => {
    await expect(createLoan({ ...validLoan, personName: "A" })).rejects.toThrow(
      "Ingresa el nombre de la persona.",
    );
  });

  it("crea el préstamo y su desembolso, y revalida /loans", async () => {
    supabase.queue("loans", { data: [], error: null });
    supabase.queue("loans", { data: { id: LOAN_ID }, error: null });
    supabase.queue("loan_disbursements", { error: null });

    await expect(createLoan(validLoan)).resolves.toBeUndefined();

    expect(supabase.callsOn("loans", "insert")[0]?.args[0]).toEqual({
      user_id: USER_ID,
      direction: "lent",
      person_name: "María López",
      amount: 100,
      currency: "PEN",
      expected_on: "2026-03-01",
      loaned_on: "2026-01-10",
      notes: "Préstamo",
    });
    expect(
      supabase.callsOn("loan_disbursements", "insert")[0]?.args[0],
    ).toEqual({
      loan_id: LOAN_ID,
      amount: 100,
      occurred_on: "2026-01-10",
      description: "Préstamo",
      interest_rate: 0,
      first_interest_on: null,
      is_sale: false,
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/loans", "layout");
  });

  it("agrega el desembolso al saldo existente y sincroniza los totales", async () => {
    supabase.queue("loans", {
      data: [{ id: LOAN_ID, person_name: "maría lópez" }],
      error: null,
    });
    supabase.queue("loan_disbursements", { error: null });
    supabase.queue("loan_disbursements", {
      data: [
        { amount: 50, occurred_on: "2026-01-05" },
        { amount: 25.5, occurred_on: "2026-01-02" },
      ],
      error: null,
    });
    supabase.queue("loans", { error: null });
    supabase.queue("loans", { error: null });

    await expect(createLoan(validLoan)).resolves.toBeUndefined();

    expect(supabase.callsOn("loans", "insert")).toHaveLength(0);
    expect(
      supabase.callsOn("loan_disbursements", "insert")[0]?.args[0],
    ).toEqual({
      loan_id: LOAN_ID,
      amount: 100,
      occurred_on: "2026-01-10",
      description: "Préstamo",
      interest_rate: 0,
      first_interest_on: null,
      is_sale: false,
    });
    expect(supabase.callsOn("loans", "update")[0]?.args[0]).toEqual({
      amount: 75.5,
      loaned_on: "2026-01-02",
    });
    expect(supabase.callsOn("loans", "update")[1]?.args[0]).toEqual({
      expected_on: "2026-03-01",
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/loans", "layout");
  });

  it("borra el préstamo si falla el insert del desembolso", async () => {
    supabase.queue("loans", { data: [], error: null });
    supabase.queue("loans", { data: { id: LOAN_ID }, error: null });
    supabase.queue("loan_disbursements", {
      error: { message: "no se pudo insertar" },
    });
    supabase.queue("loans", { error: null });

    await expect(createLoan(validLoan)).rejects.toThrow("no se pudo insertar");

    expect(supabase.callsOn("loans", "delete")).toHaveLength(1);
    expect(supabase.callsOn("loans", "eq").at(-1)?.args).toEqual([
      "id",
      LOAN_ID,
    ]);
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});

describe("updateLoanPerson", () => {
  it("rechaza cuando no hay usuario autenticado", async () => {
    supabase.setUser(null);

    await expect(
      updateLoanPerson([LOAN_ID], { personName: "María López" }),
    ).rejects.toThrow("Debes iniciar sesión.");
  });

  it("rechaza ids inválidos con el mensaje de zod", async () => {
    await expect(
      updateLoanPerson(["no-es-uuid"], { personName: "María López" }),
    ).rejects.toThrow("Selecciona un préstamo válido.");
  });

  it("rechaza un nombre inválido con el mensaje de zod", async () => {
    await expect(
      updateLoanPerson([LOAN_ID], { personName: "A" }),
    ).rejects.toThrow("Ingresa el nombre de la persona.");
  });

  it("rechaza una lista vacía de préstamos", async () => {
    await expect(
      updateLoanPerson([], { personName: "María López" }),
    ).rejects.toThrow("No hay préstamos para actualizar.");
  });

  it("actualiza los saldos y revalida /loans", async () => {
    supabase.queue("loans", { error: null });

    await expect(
      updateLoanPerson([LOAN_ID], { personName: "María López" }),
    ).resolves.toBeUndefined();

    expect(supabase.callsOn("loans", "update")[0]?.args[0]).toEqual({
      person_name: "María López",
      expected_on: null,
    });
    expect(supabase.callsOn("loans", "in")[0]?.args).toEqual(["id", [LOAN_ID]]);
    expect(revalidatePathMock).toHaveBeenCalledWith("/loans", "layout");
  });
});

describe("deleteLoanBalances", () => {
  it("rechaza cuando no hay usuario autenticado", async () => {
    supabase.setUser(null);

    await expect(deleteLoanBalances([LOAN_ID])).rejects.toThrow(
      "Debes iniciar sesión.",
    );
  });

  it("rechaza ids inválidos con el mensaje de zod", async () => {
    await expect(deleteLoanBalances(["no-es-uuid"])).rejects.toThrow(
      "Selecciona un préstamo válido.",
    );
  });

  it("no hace nada si la lista está vacía", async () => {
    await expect(deleteLoanBalances([])).resolves.toBeUndefined();

    expect(supabase.callsOn("loans", "delete")).toHaveLength(0);
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("elimina los saldos y revalida /loans", async () => {
    supabase.queue("loans", { error: null });

    await expect(deleteLoanBalances([LOAN_ID])).resolves.toBeUndefined();

    expect(supabase.callsOn("loans", "delete")).toHaveLength(1);
    expect(supabase.callsOn("loans", "in")[0]?.args).toEqual(["id", [LOAN_ID]]);
    expect(revalidatePathMock).toHaveBeenCalledWith("/loans", "layout");
  });
});

describe("recordLoanPayment", () => {
  it("rechaza cuando no hay usuario autenticado", async () => {
    supabase.setUser(null);

    await expect(
      recordLoanPayment(LOAN_ID, DISBURSEMENT_ID, validPayment),
    ).rejects.toThrow("Debes iniciar sesión.");
  });

  it("rechaza un id de préstamo inválido con el mensaje de zod", async () => {
    await expect(
      recordLoanPayment("no-es-uuid", DISBURSEMENT_ID, validPayment),
    ).rejects.toThrow("Selecciona un préstamo válido.");
  });

  it("rechaza un id de desembolso inválido con el mensaje de zod", async () => {
    await expect(
      recordLoanPayment(LOAN_ID, "no-es-uuid", validPayment),
    ).rejects.toThrow("Selecciona un préstamo válido.");
  });

  it("rechaza un monto inválido con el mensaje de zod", async () => {
    await expect(
      recordLoanPayment(LOAN_ID, DISBURSEMENT_ID, {
        ...validPayment,
        amount: 0,
      }),
    ).rejects.toThrow("El monto debe ser mayor a 0.");
  });

  it("registra la devolución y revalida /loans", async () => {
    supabase.queue("loan_disbursements", {
      data: {
        id: DISBURSEMENT_ID,
        amount: 100,
        occurred_on: "2026-01-10",
        interest_rate: 0,
      },
      error: null,
    });
    supabase.queue("loan_payments", { data: [], error: null });
    supabase.queue("loan_payments", { data: { id: PAYMENT_ID }, error: null });

    await expect(
      recordLoanPayment(LOAN_ID, DISBURSEMENT_ID, validPayment),
    ).resolves.toBeUndefined();

    expect(supabase.callsOn("loan_payments", "insert")[0]?.args[0]).toEqual({
      loan_id: LOAN_ID,
      disbursement_id: DISBURSEMENT_ID,
      amount: 40,
      occurred_on: "2026-01-20",
      notes: null,
      principal_only: false,
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/loans", "layout");
    expect(supabase.callsOn("transactions", "insert")).toHaveLength(0);
  });

  it("registra el pago de una venta como ingreso en Ventas", async () => {
    supabase.queue("loan_disbursements", {
      data: {
        id: DISBURSEMENT_ID,
        amount: 100,
        occurred_on: "2026-01-10",
        interest_rate: 0,
        description: "Repisa",
        is_sale: true,
      },
      error: null,
    });
    supabase.queue("loan_payments", { data: [], error: null });
    supabase.queue("loan_payments", { data: { id: PAYMENT_ID }, error: null });
    supabase.queue("loans", {
      data: { person_name: "María López", currency: "PEN" },
      error: null,
    });
    supabase.queue("categories", { data: { id: "cat-1" }, error: null });
    supabase.queue("transactions", { error: null });

    await expect(
      recordLoanPayment(LOAN_ID, DISBURSEMENT_ID, validPayment),
    ).resolves.toBeUndefined();

    expect(supabase.callsOn("categories", "upsert")[0]?.args[0]).toEqual({
      user_id: USER_ID,
      name: "Ventas",
      type: "income",
    });
    expect(supabase.callsOn("transactions", "insert")[0]?.args[0]).toEqual([
      {
        user_id: USER_ID,
        category_id: "cat-1",
        type: "income",
        amount: 40,
        currency: "PEN",
        description: "Venta a María López: Repisa",
        occurred_on: "2026-01-20",
        notes: null,
        loan_payment_id: PAYMENT_ID,
      },
    ]);
    expect(revalidatePathMock).toHaveBeenCalledWith("/transactions");
  });

  it("borra el pago si falla el ingreso de la venta", async () => {
    supabase.queue("loan_disbursements", {
      data: {
        id: DISBURSEMENT_ID,
        amount: 100,
        occurred_on: "2026-01-10",
        interest_rate: 0,
        description: null,
        is_sale: true,
      },
      error: null,
    });
    supabase.queue("loan_payments", { data: [], error: null });
    supabase.queue("loan_payments", { data: { id: PAYMENT_ID }, error: null });
    supabase.queue("loans", {
      data: { person_name: "María López", currency: "PEN" },
      error: null,
    });
    supabase.queue("categories", { data: { id: "cat-1" }, error: null });
    supabase.queue("transactions", { error: { message: "fallo" } });
    supabase.queue("loan_payments", { error: null });

    await expect(
      recordLoanPayment(LOAN_ID, DISBURSEMENT_ID, validPayment),
    ).rejects.toThrow("fallo");

    expect(supabase.callsOn("loan_payments", "delete")).toHaveLength(1);
  });

  it("rechaza una devolución anterior al préstamo", async () => {
    supabase.queue("loan_disbursements", {
      data: {
        id: DISBURSEMENT_ID,
        amount: 100,
        occurred_on: "2026-02-01",
        interest_rate: 0,
      },
      error: null,
    });

    await expect(
      recordLoanPayment(LOAN_ID, DISBURSEMENT_ID, validPayment),
    ).rejects.toThrow("La devolución no puede ser anterior al préstamo.");

    expect(supabase.callsOn("loan_payments", "select")).toHaveLength(0);
    expect(supabase.callsOn("loan_payments", "insert")).toHaveLength(0);
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("rechaza una devolución mayor al saldo pendiente", async () => {
    supabase.queue("loan_disbursements", {
      data: {
        id: DISBURSEMENT_ID,
        amount: 100,
        occurred_on: "2026-01-10",
        interest_rate: 0,
      },
      error: null,
    });
    supabase.queue("loan_payments", { data: [], error: null });

    await expect(
      recordLoanPayment(LOAN_ID, DISBURSEMENT_ID, {
        ...validPayment,
        amount: 150,
      }),
    ).rejects.toThrow("El monto supera el saldo pendiente de este préstamo.");

    expect(supabase.callsOn("loan_payments", "insert")).toHaveLength(0);
  });

  it("propaga el error cuando el desembolso no existe", async () => {
    supabase.queue("loan_disbursements", {
      data: null,
      error: { message: "desembolso perdido" },
    });

    await expect(
      recordLoanPayment(LOAN_ID, DISBURSEMENT_ID, validPayment),
    ).rejects.toThrow("desembolso perdido");
  });
});

describe("updateLoanPayment", () => {
  it("rechaza cuando no hay usuario autenticado", async () => {
    supabase.setUser(null);

    await expect(updateLoanPayment(PAYMENT_ID, validPayment)).rejects.toThrow(
      "Debes iniciar sesión.",
    );
  });

  it("rechaza un id inválido con el mensaje de zod", async () => {
    await expect(updateLoanPayment("no-es-uuid", validPayment)).rejects.toThrow(
      "Selecciona una devolución válida.",
    );
  });

  it("actualiza la devolución excluyéndose a sí misma y revalida /loans", async () => {
    supabase.queue("loan_payments", {
      data: { disbursement_id: DISBURSEMENT_ID },
      error: null,
    });
    supabase.queue("loan_disbursements", {
      data: {
        id: DISBURSEMENT_ID,
        amount: 100,
        occurred_on: "2026-01-10",
        interest_rate: 0,
        is_sale: true,
      },
      error: null,
    });
    supabase.queue("loan_payments", { data: [], error: null });
    supabase.queue("loan_payments", { error: null });
    supabase.queue("transactions", { error: null });

    await expect(
      updateLoanPayment(PAYMENT_ID, {
        ...validPayment,
        amount: 60,
        occurredOn: "2026-02-01",
      }),
    ).resolves.toBeUndefined();

    expect(supabase.callsOn("loan_payments", "neq")[0]?.args).toEqual([
      "id",
      PAYMENT_ID,
    ]);
    const updateCalls = supabase.callsOn("loan_payments", "update");
    expect(updateCalls[0]?.args[0]).toEqual({
      amount: 60,
      occurred_on: "2026-02-01",
      notes: null,
      principal_only: false,
    });
    expect(supabase.callsOn("transactions", "update")[0]?.args[0]).toEqual({
      amount: 60,
      occurred_on: "2026-02-01",
    });
    expect(supabase.callsOn("transactions", "eq")[0]?.args).toEqual([
      "loan_payment_id",
      PAYMENT_ID,
    ]);
    expect(revalidatePathMock).toHaveBeenCalledWith("/loans", "layout");
  });

  it("propaga el error cuando la devolución no existe", async () => {
    supabase.queue("loan_payments", { data: null, error: null });

    await expect(updateLoanPayment(PAYMENT_ID, validPayment)).rejects.toThrow(
      "Devolución no encontrada.",
    );
  });

  it("rechaza cambios que dejan un monto sin aplicar", async () => {
    supabase.queue("loan_payments", {
      data: { disbursement_id: DISBURSEMENT_ID },
      error: null,
    });
    supabase.queue("loan_disbursements", {
      data: {
        id: DISBURSEMENT_ID,
        amount: 100,
        occurred_on: "2026-01-10",
        interest_rate: 0,
      },
      error: null,
    });
    supabase.queue("loan_payments", {
      data: [
        {
          id: OTHER_PAYMENT_ID,
          disbursement_id: DISBURSEMENT_ID,
          amount: 60,
          occurred_on: "2026-02-01",
        },
      ],
      error: null,
    });

    await expect(
      updateLoanPayment(PAYMENT_ID, {
        ...validPayment,
        amount: 80,
        occurredOn: "2026-02-02",
      }),
    ).rejects.toThrow("El monto supera el saldo pendiente de este préstamo.");

    expect(supabase.callsOn("loan_payments", "update")).toHaveLength(0);
  });
});

describe("deleteLoanPayment", () => {
  it("rechaza cuando no hay usuario autenticado", async () => {
    supabase.setUser(null);

    await expect(deleteLoanPayment(PAYMENT_ID)).rejects.toThrow(
      "Debes iniciar sesión.",
    );
  });

  it("rechaza un id inválido con el mensaje de zod", async () => {
    await expect(deleteLoanPayment("no-es-uuid")).rejects.toThrow(
      "Selecciona una devolución válida.",
    );
  });

  it("elimina la devolución y revalida /loans", async () => {
    supabase.queue("loan_payments", { error: null });

    await expect(deleteLoanPayment(PAYMENT_ID)).resolves.toBeUndefined();

    expect(supabase.callsOn("loan_payments", "delete")).toHaveLength(1);
    expect(supabase.callsOn("loan_payments", "eq")[0]?.args).toEqual([
      "id",
      PAYMENT_ID,
    ]);
    expect(revalidatePathMock).toHaveBeenCalledWith("/loans", "layout");
  });
});

describe("updateLoanDisbursement", () => {
  it("rechaza cuando no hay usuario autenticado", async () => {
    supabase.setUser(null);

    await expect(
      updateLoanDisbursement(DISBURSEMENT_ID, validDisbursement),
    ).rejects.toThrow("Debes iniciar sesión.");
  });

  it("rechaza un id inválido con el mensaje de zod", async () => {
    await expect(
      updateLoanDisbursement("no-es-uuid", validDisbursement),
    ).rejects.toThrow("Selecciona un préstamo válido.");
  });

  it("rechaza un monto inválido con el mensaje de zod", async () => {
    await expect(
      updateLoanDisbursement(DISBURSEMENT_ID, {
        ...validDisbursement,
        amount: 0,
      }),
    ).rejects.toThrow("El monto debe ser mayor a 0.");
  });

  it("actualiza el desembolso, sincroniza totales y revalida /loans", async () => {
    supabase.queue("loan_disbursements", {
      data: { loan_id: LOAN_ID, is_sale: false, loans: { direction: "lent" } },
      error: null,
    });
    supabase.queue("loan_payments", { data: [], error: null });
    supabase.queue("loan_disbursements", { error: null });
    supabase.queue("loan_disbursements", {
      data: [{ amount: 120, occurred_on: "2026-01-05" }],
      error: null,
    });
    supabase.queue("loans", { error: null });
    supabase.queue("loan_disbursements", {
      data: { loans: { direction: "lent" }, is_sale: false },
    });
    supabase.queue("loan_payments", { data: [] });

    await expect(
      updateLoanDisbursement(DISBURSEMENT_ID, validDisbursement),
    ).resolves.toBeUndefined();

    const updateCalls = supabase.callsOn("loan_disbursements", "update");
    expect(updateCalls[0]?.args[0]).toEqual({
      amount: 120,
      occurred_on: "2026-01-05",
      description: null,
      interest_rate: 2,
      first_interest_on: null,
      is_sale: false,
    });
    expect(supabase.callsOn("loans", "update")[0]?.args[0]).toEqual({
      amount: 120,
      loaned_on: "2026-01-05",
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/loans", "layout");
  });

  it("rechaza una fecha posterior a alguna devolución", async () => {
    supabase.queue("loan_disbursements", {
      data: { loan_id: LOAN_ID, is_sale: false, loans: { direction: "lent" } },
      error: null,
    });
    supabase.queue("loan_payments", {
      data: [
        {
          id: PAYMENT_ID,
          disbursement_id: DISBURSEMENT_ID,
          amount: 20,
          occurred_on: "2026-01-01",
        },
      ],
      error: null,
    });

    await expect(
      updateLoanDisbursement(DISBURSEMENT_ID, {
        ...validDisbursement,
        occurredOn: "2026-01-10",
      }),
    ).rejects.toThrow("El préstamo no puede ser posterior a sus devoluciones.");

    expect(supabase.callsOn("loan_disbursements", "update")).toHaveLength(0);
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("rechaza cambios que dejarían devoluciones mayores al préstamo", async () => {
    supabase.queue("loan_disbursements", {
      data: { loan_id: LOAN_ID, is_sale: false, loans: { direction: "lent" } },
      error: null,
    });
    supabase.queue("loan_payments", {
      data: [
        {
          id: PAYMENT_ID,
          disbursement_id: DISBURSEMENT_ID,
          amount: 50,
          occurred_on: "2026-01-20",
        },
      ],
      error: null,
    });

    await expect(
      updateLoanDisbursement(DISBURSEMENT_ID, {
        ...validDisbursement,
        amount: 10,
        occurredOn: "2026-01-10",
      }),
    ).rejects.toThrow("Los cambios dejarían devoluciones mayores al préstamo.");

    expect(supabase.callsOn("loan_disbursements", "update")).toHaveLength(0);
  });

  it("propaga el error cuando el desembolso no existe", async () => {
    supabase.queue("loan_disbursements", { data: null, error: null });

    await expect(
      updateLoanDisbursement(DISBURSEMENT_ID, validDisbursement),
    ).rejects.toThrow("Préstamo no encontrado.");
  });
});

describe("deleteLoanDisbursement", () => {
  it("rechaza cuando no hay usuario autenticado", async () => {
    supabase.setUser(null);

    await expect(deleteLoanDisbursement(DISBURSEMENT_ID)).rejects.toThrow(
      "Debes iniciar sesión.",
    );
  });

  it("rechaza un id inválido con el mensaje de zod", async () => {
    await expect(deleteLoanDisbursement("no-es-uuid")).rejects.toThrow(
      "Selecciona un préstamo válido.",
    );
  });

  it("elimina el desembolso, sincroniza totales y revalida /loans", async () => {
    supabase.queue("loan_disbursements", {
      data: { loan_id: LOAN_ID, is_sale: false, loans: { direction: "lent" } },
      error: null,
    });
    supabase.queue("loan_payments", { count: 0, error: null });
    supabase.queue("loan_disbursements", { count: 2, error: null });
    supabase.queue("loan_disbursements", { error: null });
    supabase.queue("loan_disbursements", {
      data: [{ amount: 80, occurred_on: "2026-01-02" }],
      error: null,
    });
    supabase.queue("loans", { error: null });

    await expect(
      deleteLoanDisbursement(DISBURSEMENT_ID),
    ).resolves.toBeUndefined();

    expect(supabase.callsOn("loan_disbursements", "delete")).toHaveLength(1);
    expect(supabase.callsOn("loans", "update")[0]?.args[0]).toEqual({
      amount: 80,
      loaned_on: "2026-01-02",
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/loans", "layout");
  });

  it("rechaza eliminar un desembolso con devoluciones registradas", async () => {
    supabase.queue("loan_disbursements", {
      data: { loan_id: LOAN_ID, is_sale: false, loans: { direction: "lent" } },
      error: null,
    });
    supabase.queue("loan_payments", { count: 1, error: null });

    await expect(deleteLoanDisbursement(DISBURSEMENT_ID)).rejects.toThrow(
      "No se puede eliminar un préstamo con devoluciones registradas.",
    );

    expect(supabase.callsOn("loan_disbursements", "delete")).toHaveLength(0);
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("rechaza eliminar el único desembolso del saldo", async () => {
    supabase.queue("loan_disbursements", {
      data: { loan_id: LOAN_ID, is_sale: false, loans: { direction: "lent" } },
      error: null,
    });
    supabase.queue("loan_payments", { count: 0, error: null });
    supabase.queue("loan_disbursements", { count: 1, error: null });

    await expect(deleteLoanDisbursement(DISBURSEMENT_ID)).rejects.toThrow(
      "No se puede eliminar el único préstamo de este saldo. Elimina la cuenta.",
    );

    expect(supabase.callsOn("loan_disbursements", "delete")).toHaveLength(0);
  });

  it("propaga el error cuando el desembolso no existe", async () => {
    supabase.queue("loan_disbursements", { data: null, error: null });

    await expect(deleteLoanDisbursement(DISBURSEMENT_ID)).rejects.toThrow(
      "Préstamo no encontrado.",
    );
  });
});

function loan(overrides: Partial<Loan>): Loan {
  return {
    id: LOAN_ID,
    personName: "Richard",
    direction: "lent",
    currency: "PEN",
    expectedOn: null,
    notes: null,
    disbursements: [],
    payments: [],
    accruedInterest: 0,
    pendingAmount: 0,
    isSettled: false,
    ...overrides,
  };
}

function disbursement(id: string, loanId: string, outstanding: number) {
  return {
    id,
    loanId,
    amount: outstanding,
    occurredOn: "2026-01-01",
    description: null,
    notes: null,
    interestRate: 0,
    isSale: false,
    outstandingAmount: outstanding,
    pendingInterest: 0,
    interestCharges: [],
    firstInterestOn: null,
    nextInterestOn: null,
  };
}

describe("compensateLoans", () => {
  const BORROWED_ID = "77777777-7777-4777-8777-777777777777";

  it("registra abonos cruzados por el menor saldo en un solo insert", async () => {
    vi.mocked(getLoans).mockResolvedValue([
      loan({
        pendingAmount: 333.97,
        disbursements: [disbursement(DISBURSEMENT_ID, LOAN_ID, 333.97)],
      }),
      loan({
        id: BORROWED_ID,
        personName: " richard ",
        direction: "borrowed",
        pendingAmount: 13,
        disbursements: [disbursement(PAYMENT_ID, BORROWED_ID, 13)],
      }),
    ]);
    supabase.queue("loan_payments", { error: null });

    await expect(
      compensateLoans(LOAN_ID, BORROWED_ID),
    ).resolves.toBeUndefined();

    const inserted = supabase.callsOn("loan_payments", "insert");
    expect(inserted).toHaveLength(1);
    expect(inserted[0]?.args[0]).toEqual([
      expect.objectContaining({
        loan_id: LOAN_ID,
        disbursement_id: DISBURSEMENT_ID,
        amount: 13,
        notes: "Compensación",
      }),
      expect.objectContaining({
        loan_id: BORROWED_ID,
        disbursement_id: PAYMENT_ID,
        amount: 13,
      }),
    ]);
    expect(revalidatePathMock).toHaveBeenCalledWith("/loans", "layout");
  });

  it("rechaza saldos de distinta moneda", async () => {
    vi.mocked(getLoans).mockResolvedValue([
      loan({ pendingAmount: 10 }),
      loan({
        id: BORROWED_ID,
        direction: "borrowed",
        currency: "USD",
        pendingAmount: 10,
      }),
    ]);

    await expect(compensateLoans(LOAN_ID, BORROWED_ID)).rejects.toThrow(
      "Solo se compensan saldos opuestos de la misma persona y moneda.",
    );
    expect(supabase.callsOn("loan_payments", "insert")).toHaveLength(0);
  });
});

describe("settleLoan", () => {
  const values = { occurredOn: "2026-01-20", notes: "" };

  function mixedLoan() {
    return loan({
      pendingAmount: 150,
      disbursements: [
        disbursement(DISBURSEMENT_ID, LOAN_ID, 100),
        {
          ...disbursement(OTHER_PAYMENT_ID, LOAN_ID, 50),
          description: "Repisa",
          isSale: true,
        },
      ],
    });
  }

  function queuePayments() {
    supabase.queue("loan_payments", {
      data: [
        { id: "payment-loan", disbursement_id: DISBURSEMENT_ID },
        { id: "payment-sale", disbursement_id: OTHER_PAYMENT_ID },
      ],
      error: null,
    });
    supabase.queue("categories", { data: { id: "cat-1" }, error: null });
  }

  it("rechaza cuando no hay usuario autenticado", async () => {
    supabase.setUser(null);

    await expect(settleLoan(LOAN_ID, values)).rejects.toThrow(
      "Debes iniciar sesión.",
    );
  });

  it("paga cada pendiente y solo registra ingreso por las ventas", async () => {
    vi.mocked(getLoans).mockResolvedValue([mixedLoan()]);
    queuePayments();
    supabase.queue("transactions", { error: null });

    await expect(settleLoan(LOAN_ID, values)).resolves.toBeUndefined();

    expect(supabase.callsOn("loan_payments", "insert")[0]?.args[0]).toEqual([
      expect.objectContaining({
        disbursement_id: DISBURSEMENT_ID,
        amount: 100,
        occurred_on: "2026-01-20",
      }),
      expect.objectContaining({
        disbursement_id: OTHER_PAYMENT_ID,
        amount: 50,
      }),
    ]);
    expect(supabase.callsOn("transactions", "insert")[0]?.args[0]).toEqual([
      expect.objectContaining({
        amount: 50,
        description: "Venta a Richard: Repisa",
        loan_payment_id: "payment-sale",
      }),
    ]);
    expect(revalidatePathMock).toHaveBeenCalledWith("/transactions");
  });

  it("borra todos los pagos si falla el ingreso", async () => {
    vi.mocked(getLoans).mockResolvedValue([mixedLoan()]);
    queuePayments();
    supabase.queue("transactions", { error: { message: "fallo" } });
    supabase.queue("loan_payments", { error: null });

    await expect(settleLoan(LOAN_ID, values)).rejects.toThrow("fallo");

    expect(supabase.callsOn("loan_payments", "in")[0]?.args).toEqual([
      "id",
      ["payment-loan", "payment-sale"],
    ]);
  });

  it("rechaza un saldo sin pendientes", async () => {
    vi.mocked(getLoans).mockResolvedValue([loan({ isSettled: true })]);

    await expect(settleLoan(LOAN_ID, values)).rejects.toThrow(
      "No hay saldo pendiente.",
    );
    expect(supabase.callsOn("loan_payments", "insert")).toHaveLength(0);
  });
});

describe("interest income", () => {
  const interestDisbursement = {
    id: DISBURSEMENT_ID,
    amount: 1900,
    occurred_on: "2026-01-20",
    interest_rate: 1,
    first_interest_on: null,
    description: null,
    is_sale: false,
    loans: {
      direction: "lent",
      person_name: "Richard",
      currency: "USD",
    },
  };
  const values = { amount: 119, occurredOn: "2026-02-20", notes: "" };
  const storedPayment = {
    id: PAYMENT_ID,
    amount: 119,
    occurred_on: "2026-02-20",
    notes: null,
  };

  function queuePayment() {
    supabase.queue("loan_disbursements", { data: interestDisbursement });
    supabase.queue("loan_payments", { data: [] });
    supabase.queue("loan_payments", { data: { id: PAYMENT_ID } });
    supabase.queue("loan_disbursements", { data: interestDisbursement });
    supabase.queue("loan_payments", { data: [storedPayment] });
    supabase.queue("transactions", { data: [] });
    supabase.queue("categories", { data: { id: "cat-1" } });
  }

  it("records only the interest part of a payment", async () => {
    queuePayment();
    supabase.queue("transactions", { error: null });

    await recordLoanPayment(LOAN_ID, DISBURSEMENT_ID, values);

    expect(supabase.callsOn("categories", "upsert")[0]?.args[0]).toMatchObject({
      name: "Intereses",
    });
    expect(supabase.callsOn("transactions", "insert")[0]?.args[0]).toEqual([
      expect.objectContaining({
        amount: 19,
        currency: "USD",
        type: "income",
        description: "Interés de Richard",
        loan_payment_id: PAYMENT_ID,
      }),
    ]);
  });

  it("records no income for a principal only payment", async () => {
    supabase.queue("loan_disbursements", { data: interestDisbursement });
    supabase.queue("loan_payments", { data: [] });
    supabase.queue("loan_payments", { data: { id: PAYMENT_ID } });
    supabase.queue("loan_disbursements", { data: interestDisbursement });
    supabase.queue("loan_payments", {
      data: [{ ...storedPayment, principal_only: true }],
    });
    supabase.queue("transactions", { data: [] });

    await recordLoanPayment(LOAN_ID, DISBURSEMENT_ID, {
      ...values,
      principalOnly: true,
    });

    expect(
      supabase.callsOn("loan_payments", "insert")[0]?.args[0],
    ).toMatchObject({ principal_only: true });
    expect(supabase.callsOn("transactions", "insert")).toHaveLength(0);
  });

  it("rejects a principal only payment above the principal", async () => {
    supabase.queue("loan_disbursements", { data: interestDisbursement });
    supabase.queue("loan_payments", { data: [] });

    await expect(
      recordLoanPayment(LOAN_ID, DISBURSEMENT_ID, {
        ...values,
        amount: 1910,
        principalOnly: true,
      }),
    ).rejects.toThrow("El monto supera el capital pendiente");
  });

  it("removes the payment when its income fails", async () => {
    queuePayment();
    supabase.queue("transactions", { error: { message: "fallo" } });
    supabase.queue("loan_payments", { error: null });

    await expect(
      recordLoanPayment(LOAN_ID, DISBURSEMENT_ID, values),
    ).rejects.toThrow("fallo");

    expect(supabase.callsOn("loan_payments", "delete")).toHaveLength(1);
  });

  it("updates the existing income when a payment changes", async () => {
    supabase.queue("loan_payments", {
      data: { disbursement_id: DISBURSEMENT_ID },
    });
    supabase.queue("loan_disbursements", { data: interestDisbursement });
    supabase.queue("loan_payments", { data: [] });
    supabase.queue("loan_payments", { error: null });
    supabase.queue("loan_disbursements", { data: interestDisbursement });
    supabase.queue("loan_payments", {
      data: [{ ...storedPayment, amount: 10 }],
    });
    supabase.queue("transactions", {
      data: [
        {
          id: "income-1",
          amount: 19,
          occurred_on: "2026-02-20",
          loan_payment_id: PAYMENT_ID,
        },
      ],
    });
    supabase.queue("transactions", { error: null });

    await updateLoanPayment(PAYMENT_ID, { ...values, amount: 10 });

    expect(supabase.callsOn("transactions", "update")[0]?.args[0]).toEqual({
      amount: 10,
      occurred_on: "2026-02-20",
    });
    expect(supabase.callsOn("transactions", "insert")).toHaveLength(0);
  });

  it("removes the income when the rate is cleared", async () => {
    supabase.queue("loan_disbursements", {
      data: {
        loan_id: LOAN_ID,
        is_sale: false,
        interest_rate: 1,
        loans: { direction: "lent" },
      },
    });
    supabase.queue("loan_payments", { data: [] });
    supabase.queue("loan_disbursements", { error: null });
    supabase.queue("loan_disbursements", { data: [] });
    supabase.queue("loans", { error: null });
    supabase.queue("loan_disbursements", {
      data: { ...interestDisbursement, interest_rate: 0 },
    });
    supabase.queue("loan_payments", { data: [storedPayment] });
    supabase.queue("transactions", {
      data: [
        {
          id: "income-1",
          amount: 19,
          occurred_on: "2026-02-20",
          loan_payment_id: PAYMENT_ID,
        },
      ],
    });
    supabase.queue("transactions", { error: null });

    await updateLoanDisbursement(DISBURSEMENT_ID, {
      ...validDisbursement,
      interestRate: 0,
    });

    expect(supabase.callsOn("transactions", "in").at(-1)?.args).toEqual([
      "id",
      ["income-1"],
    ]);
  });
});
