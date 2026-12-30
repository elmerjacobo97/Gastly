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

import { runCategories } from "../commands/categories.js"
import { runSavings } from "../commands/savings.js"
import { runWishlist } from "../commands/wishlist.js"

function queryBuilder(data: unknown, error: { message: string } | null = null) {
  const builder: Record<string, unknown> = {}
  const chain = () => builder
  Object.assign(builder, {
    select: vi.fn(chain),
    insert: vi.fn(chain),
    update: vi.fn(chain),
    delete: vi.fn(chain),
    eq: vi.fn(chain),
    order: vi.fn(chain),
    single: vi.fn(chain),
    maybeSingle: vi.fn(chain),
    then: (
      resolve: (value: unknown) => unknown,
      reject: (err: unknown) => unknown,
    ) => Promise.resolve({ data, error }).then(resolve, reject),
  })
  return builder as {
    insert: ReturnType<typeof vi.fn>
    update: ReturnType<typeof vi.fn>
    delete: ReturnType<typeof vi.fn>
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  process.exitCode = undefined
})

describe("categories CLI", () => {
  it("creates, updates, and deletes a category", async () => {
    const insertBuilder = queryBuilder({
      id: "cat-1",
      name: "Suscripciones",
      type: "expense",
      color: "blue",
      icon: "repeat",
      description: "Apps",
    })
    createAuthedClientMock.mockResolvedValue({
      supabase: { from: vi.fn(() => insertBuilder) },
      session: { userId: "user-1" },
    })

    await runCategories([
      "new",
      "--name",
      "Suscripciones",
      "--type",
      "expense",
      "--color",
      "blue",
      "--icon",
      "repeat",
      "-d",
      "Apps",
      "--json",
    ])

    expect(insertBuilder.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user-1",
        name: "Suscripciones",
        type: "expense",
        color: "blue",
        icon: "repeat",
        description: "Apps",
      }),
    )
    expect(writeJsonMock).toHaveBeenCalledWith(
      expect.objectContaining({ id: "cat-1", name: "Suscripciones" }),
    )
  })
})

describe("savings CLI", () => {
  it("creates a goal and adds a contribution", async () => {
    const created = queryBuilder({
      id: "goal-1",
      name: "Fondo emergencia",
      target_amount: 10000,
      current_amount: 0,
      target_date: "2027-12-31",
      color: "#3f607d",
      notes: null,
      created_at: "2026-12-30T00:00:00Z",
    })
    createAuthedClientMock.mockResolvedValue({
      supabase: { from: vi.fn(() => created) },
      session: { userId: "user-1" },
    })

    await runSavings([
      "new",
      "--name",
      "Fondo emergencia",
      "--target",
      "10000",
      "--target-date",
      "2027-12-31",
      "--json",
    ])
    expect(created.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: "user-1",
        name: "Fondo emergencia",
        target_amount: 10000,
        target_date: "2027-12-31",
      }),
    )

    const lookup = queryBuilder([
      {
        id: "goal-1",
        name: "Fondo emergencia",
        target_amount: 10000,
        current_amount: 2000,
        target_date: "2027-12-31",
        color: "#3f607d",
        notes: null,
        created_at: "2026-12-30T00:00:00Z",
      },
    ])
    const update = queryBuilder(null)
    let call = 0
    createAuthedClientMock.mockResolvedValue({
      supabase: {
        from: vi.fn(() => (++call === 1 ? lookup : update)),
      },
      session: { userId: "user-1" },
    })

    await runSavings(["contribute", "emergencia", "--amount", "500", "--json"])
    expect(update.update).toHaveBeenCalledWith({ current_amount: 2500 })
    expect(writeJsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        currentAmount: 2500,
        remainingAmount: 7500,
        progress: 25,
      }),
    )
  })
})

describe("wishlist CLI", () => {
  it("creates and marks a wishlist item as purchased", async () => {
    const created = queryBuilder({
      id: "wish-1",
      name: "Monitor 4K",
      estimated_price: 450,
      currency: "USD",
      priority: "high",
      status: "pending",
      url: "https://example.com/monitor",
      notes: null,
      created_at: "2026-12-30T00:00:00Z",
    })
    createAuthedClientMock.mockResolvedValue({
      supabase: { from: vi.fn(() => created) },
      session: { userId: "user-1" },
    })

    await runWishlist([
      "new",
      "--name",
      "Monitor 4K",
      "--price",
      "450",
      "--currency",
      "USD",
      "--priority",
      "high",
      "--url",
      "https://example.com/monitor",
      "--json",
    ])
    expect(created.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Monitor 4K",
        estimated_price: 450,
        currency: "USD",
        priority: "high",
      }),
    )

    const lookup = queryBuilder([
      {
        id: "wish-1",
        name: "Monitor 4K",
        estimated_price: 450,
        currency: "USD",
        priority: "high",
        status: "pending",
        url: null,
        notes: null,
        created_at: "2026-12-30T00:00:00Z",
      },
    ])
    const update = queryBuilder(null)
    let call = 0
    createAuthedClientMock.mockResolvedValue({
      supabase: {
        from: vi.fn(() => (++call === 1 ? lookup : update)),
      },
      session: { userId: "user-1" },
    })

    await runWishlist(["buy", "monitor", "--json"])
    expect(update.update).toHaveBeenCalledWith({ status: "purchased" })
    expect(writeJsonMock).toHaveBeenCalledWith({
      id: "wish-1",
      name: "Monitor 4K",
      status: "purchased",
    })
  })
})
