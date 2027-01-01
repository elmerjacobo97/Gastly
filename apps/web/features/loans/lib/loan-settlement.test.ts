import { describe, expect, it } from "vitest";

import {
  buildSettlement,
  settlementDateError,
} from "@/features/loans/lib/loan-settlement";
import { type Loan } from "@/features/loans/types/loan-types";

const TODAY = "2026-03-01";

const loan: Loan = {
  id: "loan",
  personName: "Ana",
  direction: "lent",
  currency: "USD",
  expectedOn: null,
  notes: null,
  accruedInterest: 0,
  pendingAmount: 170,
  isSettled: false,
  disbursements: [
    {
      id: "with-interest",
      loanId: "loan",
      amount: 100,
      occurredOn: "2026-01-01",
      description: null,
      notes: null,
      interestRate: 10,
      isSale: false,
      outstandingAmount: 120,
      pendingInterest: 0,
      interestCharges: [],
      firstInterestOn: "2026-01-31",
      nextInterestOn: null,
    },
    {
      id: "partially-paid",
      loanId: "loan",
      amount: 80,
      occurredOn: "2026-01-05",
      description: "Repisa",
      notes: null,
      interestRate: 0,
      isSale: true,
      outstandingAmount: 50,
      pendingInterest: 0,
      interestCharges: [],
      firstInterestOn: null,
      nextInterestOn: null,
    },
    {
      id: "paid",
      loanId: "loan",
      amount: 20,
      occurredOn: "2026-01-05",
      description: null,
      notes: null,
      interestRate: 0,
      isSale: false,
      outstandingAmount: 0,
      pendingInterest: 0,
      interestCharges: [],
      firstInterestOn: null,
      nextInterestOn: null,
    },
  ],
  payments: [
    {
      id: "p1",
      loanId: "loan",
      disbursementId: "partially-paid",
      amount: 30,
      interestAmount: 0,
      principalOnly: false,
      occurredOn: "2026-01-10",
      notes: null,
    },
    {
      id: "p2",
      loanId: "loan",
      disbursementId: "paid",
      amount: 20,
      interestAmount: 0,
      principalOnly: false,
      occurredOn: "2026-02-20",
      notes: null,
    },
  ],
};

describe("buildSettlement", () => {
  it("covers open items with the interest accrued at the payment date", () => {
    const settlement = buildSettlement(
      { ...loan, disbursements: loan.disbursements.slice(0, 2) },
      "2026-01-31",
    );

    expect(
      settlement.items.map((item) => [item.disbursementId, item.amount]),
    ).toEqual([
      ["with-interest", 110],
      ["partially-paid", 50],
    ]);
    expect(settlement.total).toBe(160);
  });

  it("skips items settled after the chosen date", () => {
    const ids = buildSettlement(loan, "2026-01-31").items.map(
      (item) => item.disbursementId,
    );

    expect(ids).toEqual(["with-interest", "partially-paid"]);
  });
});

describe("settlementDateError", () => {
  it("rejects future dates", () => {
    expect(settlementDateError(loan, "2026-03-02", TODAY)).toMatch("futura");
  });

  it("rejects dates before an open item or its payments", () => {
    expect(settlementDateError(loan, "2026-01-09", TODAY)).toMatch("anterior");
  });

  it("ignores later payments of settled items", () => {
    expect(settlementDateError(loan, "2026-01-31", TODAY)).toBeNull();
  });
});
