import { describe, expect, it } from "vitest";

import { planLoanPayment } from "@/features/loans/lib/loan-payment-plan";
import { type LoanPaymentPlanValues } from "@/features/loans/schemas/loan-schemas";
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

function plan(values: Partial<LoanPaymentPlanValues>, source = loan) {
  return planLoanPayment(
    source,
    { kind: "all", amount: 0, occurredOn: "2026-01-31", ...values },
    TODAY,
  );
}

const amountsOf = (result: ReturnType<typeof plan>) =>
  result.items.map((item) => [item.disbursementId, item.amount]);

describe("planLoanPayment", () => {
  it("pays every open loan with the interest of that date", () => {
    const result = plan({});

    expect(amountsOf(result)).toEqual([
      ["with-interest", 110],
      ["partially-paid", 50],
    ]);
    expect(result).toMatchObject({
      error: null,
      total: 160,
      interest: 10,
      principal: 150,
      remaining: 0,
    });
  });

  it("pays only the interest", () => {
    const result = plan({ kind: "interest" });

    expect(amountsOf(result)).toEqual([["with-interest", 10]]);
    expect(result).toMatchObject({ interest: 10, principal: 0 });
  });

  it("covers interest first and then the oldest loan", () => {
    const result = plan({ kind: "custom", amount: 130 });

    expect(amountsOf(result)).toEqual([
      ["with-interest", 110],
      ["partially-paid", 20],
    ]);
    expect(result.remaining).toBe(30);
  });

  it("leaves the interest pending on a principal only payment", () => {
    const result = plan({ kind: "custom", amount: 40, principalOnly: true });

    expect(result.items).toEqual([
      expect.objectContaining({
        disbursementId: "with-interest",
        amount: 40,
        interest: 0,
        principalOnly: true,
      }),
    ]);
  });

  it("can target a single loan", () => {
    expect(
      amountsOf(
        plan({ kind: "custom", amount: 20, disbursementId: "partially-paid" }),
      ),
    ).toEqual([["partially-paid", 20]]);
  });

  it("rejects amounts above the balance or the principal", () => {
    expect(plan({ kind: "custom", amount: 160.01 }).error).toMatch("saldo");
    expect(
      plan({ kind: "custom", amount: 151, principalOnly: true }).error,
    ).toMatch("capital");
    expect(plan({ kind: "custom", amount: 0 }).error).toMatch("mayor a 0");
  });

  it("rejects a backdated payment that overpays the loan", () => {
    const backdated = {
      kind: "custom",
      occurredOn: "2026-01-06",
      disbursementId: "partially-paid",
    } as const;

    expect(plan({ ...backdated, amount: 50 }).error).toBeNull();
    expect(plan({ ...backdated, amount: 60 }).error).toMatch("saldo");
  });

  it("rejects future dates and dates before the open movements", () => {
    expect(plan({ occurredOn: "2026-03-02" }).error).toMatch("futura");
    expect(plan({ occurredOn: "2026-01-09" }).error).toMatch("anterior");
    expect(
      plan({ kind: "custom", amount: 1, occurredOn: "2025-12-31" }).error,
    ).toMatch("anterior");
  });

  it("rejects a balance without open loans", () => {
    expect(
      plan({}, { ...loan, disbursements: loan.disbursements.slice(2) }).error,
    ).toBe("No hay saldo pendiente.");
  });
});
