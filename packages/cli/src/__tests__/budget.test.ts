import { beforeEach, describe, expect, it, vi } from "vitest"

const { createAuthedClientMock, writeJsonMock, writeLineMock } = vi.hoisted(() => ({
  createAuthedClientMock: vi.fn(),
  writeJsonMock: vi.fn(),
  writeLineMock: vi.fn(),
}))

vi.mock("../supabase-client.js", () => ({
  createAuthedClient: createAuthedClientMock,
}))

vi.mock("../format.js", () => ({
  formatCurrency: (amount: number, currency = "PEN") => `${currency} ${amount}`,
  formatPercent: (value: number) => `${value}%`,
  writeJson: writeJsonMock,
  writeLine: writeLineMock,
  writeError: vi.fn(),
}))

import { runBudget } from "../commands/budget.js"

function queryBuilder(data: unknown) {
  const builder: Record<string, unknown> = {}
  const chain = () => builder
  Object.assign(builder, {
    select: vi.fn(chain),
    upsert: vi.fn(chain),
    delete: vi.fn(chain),
    eq: vi.fn(chain),
    in: vi.fn(chain),
    gte: vi.fn(chain),
    lte: vi.fn(chain),
    order: vi.fn(chain),
    range: vi.fn(chain),
    single: vi.fn(chain),
    maybeSingle: vi.fn(chain),
    then: (resolve: (value: unknown) => unknown, reject: (error: unknown) => unknown) =>
      Promise.resolve({ data, error: null }).then(resolve, reject),
  })
  return builder as Record<string, ReturnType<typeof vi.fn>>
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("runBudget", () => {
  it("groups actual expenses by category and currency", async () => {
    const budgets = queryBuilder([
      {
        id: "budget-pen",
        amount: 100,
        currency: "PEN",
        categories: { id: "food", name: "Comida" },
      },
      {
        id: "budget-usd",
        amount: 50,
        currency: "USD",
        categories: { id: "food", name: "Comida" },
      },
    ])
    const transactions = queryBuilder([
      { type: "expense", category_id: "food", amount: 25, currency: "PEN" },
      { type: "expense", category_id: "food", amount: 12, currency: "USD" },
      { type: "expense", category_id: "food", amount: 9, currency: "PEN" },
      { type: "refund", category_id: "food", amount: 10, currency: "PEN" },
    ])
    const supabase = {
      from: vi.fn((table: string) =>
        table === "budgets" ? budgets : transactions,
      ),
    }
    createAuthedClientMock.mockResolvedValue({ supabase })

    await runBudget(["--month", "2026-10", "--json"])

    expect(writeJsonMock).toHaveBeenCalledWith([
      {
        id: "budget-pen",
        categoryName: "Comida",
        amount: 100,
        currency: "PEN",
        spent: 24,
        month: "2026-10",
      },
      {
        id: "budget-usd",
        categoryName: "Comida",
        amount: 50,
        currency: "USD",
        spent: 12,
        month: "2026-10",
      },
    ])
  })

  it("sets a category budget limit via budget set", async () => {
    const categories = queryBuilder([{ id: "food", name: "Comida" }])
    const budgets = queryBuilder({ id: "b-1", amount: 800, currency: "PEN" })
    createAuthedClientMock.mockResolvedValue({
      supabase: {
        from: vi.fn((table: string) =>
          table === "categories" ? categories : budgets,
        ),
      },
      session: { userId: "user-1" },
    })

    await runBudget([
      "set",
      "--category",
      "Comida",
      "--amount",
      "800",
      "--currency",
      "PEN",
      "--json",
    ])

    expect(budgets.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user-1",
        category_id: "food",
        amount: 800,
        currency: "PEN",
      }),
      { onConflict: "user_id,category_id,currency" },
    )
    expect(writeJsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "b-1",
        categoryName: "Comida",
        amount: 800,
        currency: "PEN",
      }),
    )
  })
})
