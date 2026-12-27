import { describe, expect, it } from "vitest";

import {
  computeEventCategoryBreakdown,
  formatEventDateRange,
  summarizeEvent,
  type EventBase,
} from "@/features/events/lib/event-calculations";
import { type Transaction } from "@/lib/transaction-types";

const baseEvent: EventBase = {
  id: "event-1",
  name: "Tour Pacasmayo",
  description: null,
  budgetAmount: 300,
  currency: "PEN",
  color: "#1d42d0",
  startDate: "2026-12-27",
  endDate: "2026-12-28",
  status: "active",
  createdAt: "2026-12-20T00:00:00Z",
};

describe("summarizeEvent", () => {
  it("calculates net expenses after refunds, income, and budget progress", () => {
    const summary = summarizeEvent(baseEvent, [
      { type: "expense", amount: 150, currency: "PEN" },
      { type: "expense", amount: 60, currency: "PEN" },
      { type: "refund", amount: 30, currency: "PEN" },
      { type: "income", amount: 50, currency: "PEN" },
      { type: "expense", amount: 20, currency: "USD" },
    ]);

    expect(summary.transactionCount).toBe(5);
    expect(summary.expenses).toEqual({ PEN: 180, USD: 20 });
    expect(summary.refunds).toEqual({ PEN: 30 });
    expect(summary.income).toEqual({ PEN: 50 });
    expect(summary.budgetSpent).toBe(180);
    expect(summary.budgetRemaining).toBe(120);
    expect(summary.budgetProgress).toBe(60);
    expect(summary.isOverBudget).toBe(false);
  });

  it("flags over-budget events and computes negative remaining", () => {
    const summary = summarizeEvent(baseEvent, [
      { type: "expense", amount: 360, currency: "PEN" },
    ]);

    expect(summary.budgetSpent).toBe(360);
    expect(summary.budgetRemaining).toBe(-60);
    expect(summary.budgetProgress).toBe(120);
    expect(summary.isOverBudget).toBe(true);
  });

  it("handles events without a budget and floors net expenses at zero", () => {
    const summary = summarizeEvent({ ...baseEvent, budgetAmount: null }, [
      { type: "refund", amount: 25, currency: "PEN" },
    ]);

    expect(summary.expenses).toEqual({ PEN: 0 });
    expect(summary.budgetSpent).toBe(0);
    expect(summary.budgetRemaining).toBeNull();
    expect(summary.budgetProgress).toBeNull();
    expect(summary.isOverBudget).toBe(false);
  });
});

describe("computeEventCategoryBreakdown", () => {
  const makeTx = (
    overrides: Partial<Transaction> & {
      type: Transaction["type"];
      amount: number;
    },
  ): Transaction => ({
    id: "tx-1",
    currency: "PEN",
    description: "Test",
    occurredOn: "2026-12-27",
    notes: null,
    category: null,
    event: null,
    recurringExpenseId: null,
    ...overrides,
  });

  it("groups expenses minus refunds by category and ignores income", () => {
    const breakdown = computeEventCategoryBreakdown([
      makeTx({
        type: "expense",
        amount: 120,
        category: {
          id: "c1",
          name: "Tours",
          type: "expense",
          color: "blue",
          icon: "map",
          description: "",
        },
      }),
      makeTx({
        type: "expense",
        amount: 80,
        category: {
          id: "c2",
          name: "Comida",
          type: "expense",
          color: "green",
          icon: "utensils",
          description: "",
        },
      }),
      makeTx({
        type: "refund",
        amount: 20,
        category: {
          id: "c2",
          name: "Comida",
          type: "expense",
          color: "green",
          icon: "utensils",
          description: "",
        },
      }),
      makeTx({ type: "expense", amount: 20 }),
      makeTx({ type: "income", amount: 100 }),
    ]);

    expect(breakdown).toEqual([
      {
        categoryName: "Tours",
        color: "blue",
        icon: "map",
        currency: "PEN",
        amount: 120,
        transactionCount: 1,
        share: 60,
      },
      {
        categoryName: "Comida",
        color: "green",
        icon: "utensils",
        currency: "PEN",
        amount: 60,
        transactionCount: 2,
        share: 30,
      },
      {
        categoryName: "Sin categoría",
        color: "default",
        icon: "tag",
        currency: "PEN",
        amount: 20,
        transactionCount: 1,
        share: 10,
      },
    ]);
  });
});

describe("formatEventDateRange", () => {
  it("formats single date, range, open bounds, and empty dates", () => {
    expect(formatEventDateRange(null, null)).toBeNull();
    expect(formatEventDateRange("2026-12-27", "2026-12-27")).toContain("2026");
    expect(formatEventDateRange("2026-12-27", "2026-12-28")).toContain("–");
    expect(formatEventDateRange("2026-12-27", null)).toMatch(/^Desde /);
    expect(formatEventDateRange(null, "2026-12-28")).toMatch(/^Hasta /);
  });
});
