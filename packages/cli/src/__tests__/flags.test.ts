import { describe, it, expect } from "vitest"
import {
  getFlagValue,
  getPositionalArg,
  hasFlag,
  isValidIsoDate,
  todayString,
} from "../flags.js"

describe("getFlagValue", () => {
  it("returns the value after a flag", () => {
    expect(getFlagValue(["--amount", "100"], "--amount")).toBe("100")
  })

  it("returns undefined when flag is absent", () => {
    expect(getFlagValue(["--type", "expense"], "--amount")).toBeUndefined()
  })

  it("returns undefined when flag is last", () => {
    expect(getFlagValue(["--amount"], "--amount")).toBeUndefined()
  })

  it("handles flags with dashes", () => {
    expect(getFlagValue(["-d", "description"], "-d")).toBe("description")
  })
})

describe("hasFlag", () => {
  it("returns true when present", () => {
    expect(hasFlag(["--json", "--help"], "--json")).toBe(true)
  })

  it("returns false when absent", () => {
    expect(hasFlag(["--json"], "--help")).toBe(false)
  })
})

describe("todayString", () => {
  it("returns YYYY-MM-DD format", () => {
    const result = todayString()
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe("getPositionalArg", () => {
  it("finds positional arg even after value flags", () => {
    expect(getPositionalArg(["--amount", "50", "tx-123", "--json"])).toBe(
      "tx-123",
    )
    expect(getPositionalArg(["tx-123", "--yes", "--json"])).toBe("tx-123")
  })
})

describe("isValidIsoDate", () => {
  it("accepts real future dates and rejects invalid calendar dates", () => {
    expect(isValidIsoDate("2027-12-29")).toBe(true)
    expect(isValidIsoDate("2028-02-29")).toBe(true)
    expect(isValidIsoDate("2027-02-29")).toBe(false)
    expect(isValidIsoDate("2027-13-01")).toBe(false)
  })
})
