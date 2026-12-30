import { beforeEach, describe, expect, it, vi } from "vitest"

const { createAuthedClientMock, writeJsonMock, writeErrorMock } = vi.hoisted(
  () => ({
    createAuthedClientMock: vi.fn(),
    writeJsonMock: vi.fn(),
    writeErrorMock: vi.fn(),
  }),
)

vi.mock("../supabase-client.js", () => ({
  createAuthedClient: createAuthedClientMock,
}))

vi.mock("../format.js", () => ({
  formatCurrency: (amount: number, currency = "PEN") => `${currency} ${amount}`,
  formatDate: (value: string) => value,
  writeJson: writeJsonMock,
  writeLine: vi.fn(),
  writeError: writeErrorMock,
}))

import { advanceDueDate, runRecurring } from "../commands/recurring.js"

type SupabaseResult = { data?: unknown; error: { message: string } | null }

function queryBuilder(result: SupabaseResult) {
  const builder: Record<string, unknown> = {}
  const chain = () => builder
  Object.assign(builder, {
    select: vi.fn(chain),
    insert: vi.fn(chain),
    update: vi.fn(chain),
    delete: vi.fn(chain),
    eq: vi.fn(chain),
    in: vi.fn(chain),
    gte: vi.fn(chain),
    lte: vi.fn(chain),
    order: vi.fn(chain),
    limit: vi.fn(chain),
    single: vi.fn(chain),
    maybeSingle: vi.fn(chain),
    then: (
      onFulfilled?: (value: SupabaseResult) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) => Promise.resolve(result).then(onFulfilled, onRejected),
  })
  return builder as {
    select: ReturnType<typeof vi.fn>
    insert: ReturnType<typeof vi.fn>
    update: ReturnType<typeof vi.fn>
    delete: ReturnType<typeof vi.fn>
    eq: ReturnType<typeof vi.fn>
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  process.exitCode = undefined
})

describe("advanceDueDate", () => {
  it("advances yearly dates to the next year", () => {
    expect(advanceDueDate("2026-12-29", "yearly", 12)).toBe("2027-12-29")
    expect(advanceDueDate("2024-02-29", "yearly", 12)).toBe("2025-02-28")
  })

  it("keeps month-end dues at month end for monthly frequency", () => {
    expect(advanceDueDate("2026-09-30", "monthly", 1)).toBe("2026-10-31")
    expect(advanceDueDate("2026-01-31", "monthly", 1)).toBe("2026-02-28")
  })

  it("advances custom_months intervals", () => {
    expect(advanceDueDate("2026-10-15", "custom_months", 3)).toBe("2027-01-15")
  })
})

describe("recurring CLI", () => {
  it("creates a yearly recurring payment for a future year (2027)", async () => {
    const categories = queryBuilder({
      data: [{ id: "cat-sub", name: "Suscripciones", type: "expense" }],
      error: null,
    })
    const recurring = queryBuilder({
      data: {
        id: "rec-1",
        amount: 12.2,
        currency: "USD",
        description: "Dominio anual",
        frequency: "yearly",
        interval_months: 12,
        payment_kind: "fixed",
        next_due_on: "2027-12-29",
        billing_day: 29,
        notes: "Renovación dominio",
        is_active: true,
        type: "expense",
        category_id: "cat-sub",
        categories: { name: "Suscripciones" },
      },
      error: null,
    })

    createAuthedClientMock.mockResolvedValue({
      supabase: {
        from: vi.fn((table: string) =>
          table === "categories" ? categories : recurring,
        ),
      },
      session: { userId: "user-1" },
    })

    await runRecurring([
      "new",
      "-d",
      "Dominio anual",
      "--amount",
      "12.20",
      "--currency",
      "USD",
      "--category",
      "Suscripciones",
      "--frequency",
      "yearly",
      "--next-due",
      "2027-12-29",
      "--notes",
      "Renovación dominio",
      "--json",
    ])

    expect(recurring.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user-1",
        category_id: "cat-sub",
        amount: 12.2,
        currency: "USD",
        description: "Dominio anual",
        frequency: "yearly",
        interval_months: 12,
        next_due_on: "2027-12-29",
        billing_day: 29,
        is_active: true,
        type: "expense",
      }),
    )
    expect(writeJsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "rec-1",
        description: "Dominio anual",
        currency: "USD",
        frequency: "yearly",
        nextDueOn: "2027-12-29",
        categoryName: "Suscripciones",
      }),
    )
  })

  it("pays a recurring payment, creates a transaction, and advances next_due_on", async () => {
    const existingRow = {
      id: "rec-1",
      amount: 12.2,
      currency: "USD",
      description: "Dominio anual",
      frequency: "yearly",
      interval_months: 12,
      payment_kind: "fixed",
      next_due_on: "2026-12-29",
      billing_day: 29,
      notes: null,
      is_active: true,
      type: "expense",
      category_id: "cat-sub",
      categories: { name: "Suscripciones" },
    }
    const lookup = queryBuilder({ data: [existingRow], error: null })
    const txInsert = queryBuilder({ data: { id: "tx-99" }, error: null })
    const recUpdate = queryBuilder({ data: null, error: null })

    let recurringCalls = 0
    createAuthedClientMock.mockResolvedValue({
      supabase: {
        from: vi.fn((table: string) => {
          if (table === "transactions") return txInsert
          recurringCalls += 1
          return recurringCalls === 1 ? lookup : recUpdate
        }),
      },
      session: { userId: "user-1" },
    })

    await runRecurring([
      "pay",
      "dominio",
      "--amount",
      "12.50",
      "--date",
      "2026-12-29",
      "--json",
    ])

    expect(txInsert.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        recurring_expense_id: "rec-1",
        category_id: "cat-sub",
        type: "expense",
        amount: 12.5,
        currency: "USD",
        occurred_on: "2026-12-29",
      }),
    )
    expect(recUpdate.update).toHaveBeenCalledWith({
      next_due_on: "2027-12-29",
      billing_day: 29,
    })
    expect(writeJsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        recurringId: "rec-1",
        transactionId: "tx-99",
        nextDueOn: "2027-12-29",
      }),
    )
  })

  it("pauses and deletes a recurring payment", async () => {
    const existingRow = {
      id: "rec-1",
      amount: 50,
      currency: "PEN",
      description: "Netflix",
      frequency: "monthly",
      interval_months: 1,
      payment_kind: "fixed",
      next_due_on: "2027-01-15",
      billing_day: 15,
      notes: null,
      is_active: true,
      type: "expense",
      category_id: "cat-sub",
      categories: { name: "Streaming" },
    }
    const lookup = queryBuilder({ data: [existingRow], error: null })
    const mutation = queryBuilder({ data: null, error: null })

    let call = 0
    createAuthedClientMock.mockResolvedValue({
      supabase: {
        from: vi.fn(() => {
          call += 1
          return call % 2 === 1 ? lookup : mutation
        }),
      },
      session: { userId: "user-1" },
    })

    await runRecurring(["pause", "Netflix", "--json"])
    expect(mutation.update).toHaveBeenCalledWith({ is_active: false })
    expect(writeJsonMock).toHaveBeenCalledWith({
      id: "rec-1",
      description: "Netflix",
      isActive: false,
    })

    await runRecurring(["delete", "Netflix", "--yes", "--json"])
    expect(mutation.delete).toHaveBeenCalled()
    expect(writeJsonMock).toHaveBeenCalledWith({
      id: "rec-1",
      deleted: true,
    })
  })
})
