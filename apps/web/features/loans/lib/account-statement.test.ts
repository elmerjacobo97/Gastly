import { describe, expect, it } from "vitest";

import { buildAccountStatement } from "@/features/loans/lib/account-statement";
import {
  type LoanMovementRow,
  type LoanPersonGroup,
} from "@/features/loans/types/loan-types";
import { formatCurrency } from "@/lib/format";

const pen = (value: number) => formatCurrency(value, "PEN");

function movement(overrides: Partial<LoanMovementRow>): LoanMovementRow {
  return {
    id: "m1",
    kind: "disbursement",
    loanId: "l1",
    personName: "Richard Cruz",
    direction: "lent",
    expectedOn: null,
    currency: "PEN",
    amount: 100,
    occurredOn: "2026-09-03",
    description: null,
    notes: null,
    isSettled: false,
    pendingAmount: 100,
    pendingInterest: 0,
    interestPaid: 0,
    principalOnly: false,
    firstInterestOn: null,
    nextInterestOn: null,
    interestRate: 0,
    isSale: false,
    ...overrides,
  };
}

const group: LoanPersonGroup = {
  key: "richard cruz",
  personName: "Richard Cruz",
  balances: [],
  totals: [{ currency: "PEN", lent: 333.97, borrowed: 13, net: 320.97 }],
  isSettled: false,
};

const today = new Date("2026-10-14T12:00:00");

describe("buildAccountStatement", () => {
  it("lists only pending disbursements, split by who benefits, with the net balance", () => {
    const statement = buildAccountStatement({
      group,
      ownerName: "Elmer",
      today,
      movements: [
        movement({
          id: "a",
          description: "Repisa recta Facility",
          amount: 47.4,
          pendingAmount: 47.4,
        }),
        movement({ id: "paid", pendingAmount: 0, isSettled: true }),
        movement({ id: "pay", kind: "payment", pendingAmount: 0 }),
        movement({
          id: "b",
          direction: "borrowed",
          description: "Pollo a la brasa",
          amount: 13,
          pendingAmount: 13,
          occurredOn: "2026-10-12",
        }),
      ],
    });

    expect(statement.tables.map((table) => table.heading)).toEqual([
      "Richard Cruz debe a Elmer",
      "Elmer debe a Richard Cruz",
    ]);
    expect(
      statement.tables.flatMap((table) => table.rows.map((row) => row[1])),
    ).toEqual(["Repisa recta Facility", "Pollo a la brasa"]);
    expect(statement.highlights).toEqual([`Richard Cruz debe ${pen(320.97)}`]);
  });

  it("shows the original and the pending amount", () => {
    const [table] = buildAccountStatement({
      group,
      ownerName: "Elmer",
      today,
      movements: [movement({ amount: 100, pendingAmount: 60 })],
    }).tables;

    expect(table.rows[0].slice(2)).toEqual([pen(100), pen(60)]);
  });

  describe("with monthly interest", () => {
    const loanWithInterest = movement({
      amount: 2200,
      pendingAmount: 1941,
      pendingInterest: 41,
      interestRate: 1,
      description: "Laptop",
    });
    const charge = (id: string, occurredOn: string, pendingAmount: number) =>
      movement({
        id,
        kind: "interest",
        occurredOn,
        amount: 22,
        pendingAmount,
        pendingInterest: pendingAmount,
        description: "1% de 2200",
        notes: "Laptop",
      });
    const movements = [
      charge("i2", "2026-11-20", 19),
      charge("i1", "2026-10-20", 22),
      charge("paid", "2026-09-20", 0),
      loanWithInterest,
    ];

    it("lists each pending charge and keeps only principal on the loan row", () => {
      const statement = buildAccountStatement({
        group: {
          ...group,
          totals: [{ currency: "PEN", lent: 1941, borrowed: 0, net: 1941 }],
        },
        ownerName: "Elmer",
        today,
        movements,
      });

      expect(statement.tables[0].rows.map((row) => row.slice(1))).toEqual([
        ["Laptop", pen(2200), pen(1900)],
        ["Interés 1% de 2200 · Laptop", pen(22), pen(22)],
        ["Interés 1% de 2200 · Laptop", pen(22), pen(19)],
      ]);
      expect(statement.highlights).toEqual([
        `Richard Cruz debe ${pen(1941)}`,
        `Capital ${pen(1900)} + interés ${pen(41)}`,
      ]);
    });

    it("skips the split when both sides owe each other", () => {
      const statement = buildAccountStatement({
        group: {
          ...group,
          totals: [{ currency: "PEN", lent: 1941, borrowed: 41, net: 1900 }],
        },
        ownerName: "Elmer",
        today,
        movements,
      });

      expect(statement.highlights).toEqual([`Richard Cruz debe ${pen(1900)}`]);
    });
  });

  it("names the person when the net favors them", () => {
    const statement = buildAccountStatement({
      group: {
        ...group,
        totals: [{ currency: "PEN", lent: 0, borrowed: 1150, net: -1150 }],
      },
      ownerName: "Elmer",
      today,
      movements: [
        movement({ direction: "borrowed", amount: 1500, pendingAmount: 1150 }),
      ],
    });

    expect(statement.highlights).toEqual([`Elmer debe ${pen(1150)}`]);
    expect(statement.tables).toHaveLength(1);
  });

  it("says so when nothing is pending", () => {
    expect(
      buildAccountStatement({
        group,
        ownerName: "Elmer",
        today,
        movements: [],
      }).highlights,
    ).toEqual(["Sin saldos pendientes."]);
  });
});
