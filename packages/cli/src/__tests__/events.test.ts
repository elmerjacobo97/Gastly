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

import { runEvents } from "../commands/events.js"
import { runTransactions } from "../commands/transactions.js"

type SupabaseResult = { data?: unknown; error: { message: string } | null }

type QueryBuilder = {
  select: ReturnType<typeof vi.fn>
  insert: ReturnType<typeof vi.fn>
  update: ReturnType<typeof vi.fn>
  delete: ReturnType<typeof vi.fn>
  eq: ReturnType<typeof vi.fn>
  ilike: ReturnType<typeof vi.fn>
  not: ReturnType<typeof vi.fn>
  order: ReturnType<typeof vi.fn>
  limit: ReturnType<typeof vi.fn>
  single: ReturnType<typeof vi.fn>
  maybeSingle: ReturnType<typeof vi.fn>
  then: (
    onFulfilled?: (value: SupabaseResult) => unknown,
    onRejected?: (reason: unknown) => unknown,
  ) => Promise<unknown>
}

function queryBuilder(result: SupabaseResult): QueryBuilder {
  const builder = {} as QueryBuilder
  const chain = () => builder
  builder.select = vi.fn(chain)
  builder.insert = vi.fn(chain)
  builder.update = vi.fn(chain)
  builder.delete = vi.fn(chain)
  builder.eq = vi.fn(chain)
  builder.ilike = vi.fn(chain)
  builder.not = vi.fn(chain)
  builder.order = vi.fn(chain)
  builder.limit = vi.fn(chain)
  builder.single = vi.fn(chain)
  builder.maybeSingle = vi.fn(chain)
  builder.then = (onFulfilled, onRejected) =>
    Promise.resolve(result).then(onFulfilled, onRejected)
  return builder
}

beforeEach(() => {
  vi.clearAllMocks()
  process.exitCode = undefined
})

describe("events CLI", () => {
  it("creates an event with optional budget and currency", async () => {
    const eventsBuilder = queryBuilder({
      data: {
        id: "ev-1",
        name: "Tour Pacasmayo",
        description: "Full day",
        budget_amount: 300,
        currency: "PEN",
        color: "#1d42d0",
        start_date: "2026-12-27",
        end_date: "2026-12-27",
        status: "active",
        created_at: "2026-12-26T00:00:00Z",
      },
      error: null,
    })
    createAuthedClientMock.mockResolvedValue({
      supabase: { from: vi.fn(() => eventsBuilder) },
      session: { userId: "user-1" },
    })

    await runEvents([
      "new",
      "--name",
      "Tour Pacasmayo",
      "--budget",
      "300",
      "--start",
      "2026-12-27",
      "--end",
      "2026-12-27",
      "-d",
      "Full day",
      "--json",
    ])

    expect(eventsBuilder.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user-1",
        name: "Tour Pacasmayo",
        budget_amount: 300,
        currency: "PEN",
      }),
    )
    expect(writeJsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "ev-1",
        name: "Tour Pacasmayo",
        budgetAmount: 300,
        budgetSpent: 0,
        budgetRemaining: 300,
      }),
    )
  })

  it("shows event summary with net spending and category breakdown", async () => {
    const eventsLookup = queryBuilder({
      data: [{ id: "ev-1", name: "Tour Pacasmayo" }],
      error: null,
    })
    const eventRow = queryBuilder({
      data: {
        id: "ev-1",
        name: "Tour Pacasmayo",
        description: null,
        budget_amount: 200,
        currency: "PEN",
        color: "#1d42d0",
        start_date: null,
        end_date: null,
        status: "active",
        created_at: "2026-12-26T00:00:00Z",
      },
      error: null,
    })
    const txRows = queryBuilder({
      data: [
        { type: "expense", amount: 120, currency: "PEN", categories: { name: "Tours" } },
        { type: "expense", amount: 50, currency: "PEN", categories: { name: "Comida" } },
        { type: "refund", amount: 20, currency: "PEN", categories: { name: "Comida" } },
      ],
      error: null,
    })

    let eventsCall = 0
    createAuthedClientMock.mockResolvedValue({
      supabase: {
        from: vi.fn((table: string) => {
          if (table === "events") {
            eventsCall += 1
            return eventsCall === 1 ? eventsLookup : eventRow
          }
          return txRows
        }),
      },
      session: { userId: "user-1" },
    })

    await runEvents(["show", "pacasmayo", "--json"])

    expect(writeJsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "ev-1",
        budgetSpent: 150,
        budgetRemaining: 50,
        budgetProgress: 75,
        categories: [
          {
            categoryName: "Tours",
            currency: "PEN",
            amount: 120,
            transactionCount: 1,
            share: 80,
          },
          {
            categoryName: "Comida",
            currency: "PEN",
            amount: 30,
            transactionCount: 2,
            share: 20,
          },
        ],
      }),
    )
  })

  it("links a new transaction to an event via --event", async () => {
    const categories = queryBuilder({
      data: [{ id: "cat-food", name: "Comida" }],
      error: null,
    })
    const events = queryBuilder({
      data: [{ id: "ev-1", name: "Tour Pacasmayo" }],
      error: null,
    })
    const transactions = queryBuilder({
      data: {
        id: "tx-1",
        type: "expense",
        amount: 18,
        currency: "PEN",
        description: "Desayuno",
        occurred_on: "2026-12-27",
        notes: null,
        categories: { name: "Comida" },
        events: { id: "ev-1", name: "Tour Pacasmayo" },
      },
      error: null,
    })

    createAuthedClientMock.mockResolvedValue({
      supabase: {
        from: vi.fn((table: string) => {
          if (table === "categories") return categories
          if (table === "events") return events
          return transactions
        }),
      },
      session: { userId: "user-1" },
    })

    await runTransactions([
      "new",
      "--type",
      "expense",
      "--amount",
      "18",
      "-d",
      "Desayuno",
      "--category",
      "Comida",
      "--event",
      "pacasmayo",
      "--json",
    ])

    expect(transactions.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        category_id: "cat-food",
        event_id: "ev-1",
      }),
    )
    expect(writeJsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: "ev-1",
        eventName: "Tour Pacasmayo",
      }),
    )
  })

  it("rejects linking a new transaction to an archived event", async () => {
    const categories = queryBuilder({
      data: [{ id: "cat-food", name: "Comida" }],
      error: null,
    })
    const events = queryBuilder({
      data: [{ id: "ev-1", name: "Tour Pacasmayo", status: "archived" }],
      error: null,
    })

    createAuthedClientMock.mockResolvedValue({
      supabase: {
        from: vi.fn((table: string) =>
          table === "categories" ? categories : events,
        ),
      },
      session: { userId: "user-1" },
    })

    await expect(
      runTransactions([
        "new",
        "--type",
        "expense",
        "--amount",
        "18",
        "-d",
        "Desayuno",
        "--category",
        "Comida",
        "--event",
        "pacasmayo",
      ]),
    ).rejects.toThrow('Event "Tour Pacasmayo" is archived.')
  })
})
