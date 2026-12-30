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
  formatPercent: (value: number) => `${value}%`,
  writeJson: writeJsonMock,
  writeLine: vi.fn(),
  writeError: writeErrorMock,
}))

import {
  buildCurrencyReport,
  resolveReportRange,
  runReports,
} from "../commands/reports.js"

function queryBuilder(data: unknown) {
  const builder: Record<string, unknown> = {}
  const chain = () => builder
  Object.assign(builder, {
    select: vi.fn(chain),
    eq: vi.fn(chain),
    gte: vi.fn(chain),
    lte: vi.fn(chain),
    order: vi.fn(chain),
    range: vi.fn(chain),
    then: (
      resolve: (value: unknown) => unknown,
      reject: (error: unknown) => unknown,
    ) => Promise.resolve({ data, error: null }).then(resolve, reject),
  })
  return builder
}

beforeEach(() => {
  vi.clearAllMocks()
  process.exitCode = undefined
})

describe("resolveReportRange", () => {
  const fixedNow = new Date("2026-12-30T12:00:00")

  it("resolves preset periods and specific month", () => {
    expect(resolveReportRange({ period: "1m" }, fixedNow)).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
      label: "2026-12",
    })
    expect(resolveReportRange({ period: "3m" }, fixedNow)).toEqual({
      from: "2026-10-01",
      to: "2026-12-31",
      label: "Last 3 months",
    })
    expect(resolveReportRange({ period: "last-year" }, fixedNow)).toEqual({
      from: "2025-01-01",
      to: "2025-12-31",
      label: "Year 2025",
    })
    expect(resolveReportRange({ month: "2026-02" }, fixedNow)).toEqual({
      from: "2026-02-01",
      to: "2026-02-28",
      label: "2026-02",
    })
  })
})

describe("buildCurrencyReport", () => {
  it("computes net expenses with refunds, savings rate, recurring vs variable, and categories", () => {
    const summary = buildCurrencyReport(
      "PEN",
      [
        {
          id: "tx-1",
          type: "income",
          amount: 1000,
          currency: "PEN",
          description: "Sueldo",
          occurred_on: "2026-12-01",
          recurring_expense_id: null,
          categories: { name: "Trabajo" },
        },
        {
          id: "tx-2",
          type: "expense",
          amount: 200,
          currency: "PEN",
          description: "Internet",
          occurred_on: "2026-12-05",
          recurring_expense_id: "rec-1",
          categories: { name: "Servicios" },
        },
        {
          id: "tx-3",
          type: "expense",
          amount: 150,
          currency: "PEN",
          description: "Cena",
          occurred_on: "2026-12-10",
          recurring_expense_id: null,
          categories: { name: "Comida" },
        },
        {
          id: "tx-4",
          type: "refund",
          amount: 50,
          currency: "PEN",
          description: "Reembolso cena",
          occurred_on: "2026-12-11",
          recurring_expense_id: null,
          categories: { name: "Comida" },
        },
      ],
      "expense",
      5,
    )

    expect(summary.income).toBe(1000)
    expect(summary.grossExpenses).toBe(350)
    expect(summary.refunds).toBe(50)
    expect(summary.netExpenses).toBe(300)
    expect(summary.balance).toBe(700)
    expect(summary.savingsRate).toBe(70)
    expect(summary.recurringExpenses).toBe(200)
    expect(summary.variableExpenses).toBe(100)
    expect(summary.categories).toEqual([
      { categoryName: "Servicios", amount: 200, count: 1, share: 67 },
      { categoryName: "Comida", amount: 100, count: 2, share: 33 },
    ])
  })
})

describe("runReports", () => {
  it("groups transactions by currency and outputs JSON summary", async () => {
    const txs = queryBuilder([
      {
        id: "tx-pen",
        type: "expense",
        amount: 80,
        currency: "PEN",
        description: "Supermercado",
        occurred_on: "2026-12-10",
        recurring_expense_id: null,
        categories: { name: "Comida" },
      },
      {
        id: "tx-usd",
        type: "expense",
        amount: 12.2,
        currency: "USD",
        description: "Dominio",
        occurred_on: "2026-12-29",
        recurring_expense_id: "rec-1",
        categories: { name: "Suscripciones" },
      },
    ])

    createAuthedClientMock.mockResolvedValue({
      supabase: { from: vi.fn(() => txs) },
    })

    await runReports(["--month", "2026-12", "--json"])

    expect(writeJsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "2026-12-01",
        to: "2026-12-31",
        currencies: expect.arrayContaining([
          expect.objectContaining({ currency: "PEN", netExpenses: 80 }),
          expect.objectContaining({
            currency: "USD",
            netExpenses: 12.2,
            recurringExpenses: 12.2,
          }),
        ]),
      }),
    )
  })
})
