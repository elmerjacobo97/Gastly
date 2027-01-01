import { describe, expect, it } from "vitest";
import { computeLoanInterest } from "./index.js";

function disbursement(
  id: string,
  amount: number,
  occurredOn: string,
  interestRate = 0,
  firstInterestOn: string | null = null,
) {
  return { id, amount, occurredOn, interestRate, firstInterestOn };
}

function payment(
  id: string,
  disbursementId: string,
  amount: number,
  occurredOn: string,
) {
  return { id, disbursementId, amount, occurredOn };
}

describe("computeLoanInterest", () => {
  it("returns zeros when there are no movements", () => {
    expect(computeLoanInterest([], [], "2026-01-15")).toEqual({
      accruedInterest: 0,
      outstandingPrincipal: 0,
      totalDue: 0,
      unappliedAmount: 0,
      disbursements: [],
      payments: [],
    });
  });

  it("charges a full month on each cut and nothing in between", () => {
    const loans = [disbursement("d1", 1000, "2026-01-15", 10)];
    const interestOn = (asOf: string) =>
      computeLoanInterest(loans, [], asOf).accruedInterest;

    expect(interestOn("2026-02-14")).toBe(0);
    expect(interestOn("2026-02-15")).toBe(100);
    expect(interestOn("2026-03-14")).toBe(100);
    expect(interestOn("2026-03-15")).toBe(200);
  });

  it("clamps the cut to the last day of shorter months", () => {
    const loans = [disbursement("d1", 1000, "2026-01-31", 10)];

    expect(computeLoanInterest(loans, [], "2026-02-28")).toMatchObject({
      accruedInterest: 100,
      disbursements: [{ nextInterestOn: "2026-03-31" }],
    });
  });

  it("starts on the first cut and keeps earlier payments as principal", () => {
    const loans = [disbursement("d1", 2800, "2025-01-24", 1, "2026-10-20")];
    const payments = [
      payment("p1", "d1", 300, "2026-05-21"),
      payment("p2", "d1", 300, "2026-07-05"),
      payment("p3", "d1", 300, "2026-10-19"),
    ];

    expect(computeLoanInterest(loans, payments, "2027-01-01")).toEqual({
      accruedInterest: 57,
      outstandingPrincipal: 1900,
      totalDue: 1957,
      unappliedAmount: 0,
      disbursements: [
        {
          id: "d1",
          outstanding: 1957,
          interest: 57,
          nextInterestOn: "2027-01-20",
          interestCharges: ["2026-10-20", "2026-11-20", "2026-12-20"].map(
            (occurredOn) => ({
              occurredOn,
              principal: 1900,
              amount: 19,
              pendingAmount: 19,
            }),
          ),
        },
      ],
      payments: [
        { id: "p1", interestPaid: 0 },
        { id: "p2", interestPaid: 0 },
        { id: "p3", interestPaid: 0 },
      ],
    });
    expect(
      computeLoanInterest(loans, payments, "2027-01-20").accruedInterest,
    ).toBe(76);
  });

  it("closes the cycle when a payment on the cut covers its interest", () => {
    const result = computeLoanInterest(
      [disbursement("d1", 1900, "2026-01-20", 1)],
      [payment("p1", "d1", 19, "2026-02-20")],
      "2026-02-20",
    );

    expect(result.accruedInterest).toBe(0);
    expect(result.outstandingPrincipal).toBe(1900);
    expect(result.payments).toEqual([{ id: "p1", interestPaid: 19 }]);
  });

  it("applies the rest of a payment to principal and lowers the next cut", () => {
    const result = computeLoanInterest(
      [disbursement("d1", 1000, "2026-01-01", 10)],
      [payment("p1", "d1", 600, "2026-02-01")],
      "2026-03-01",
    );

    expect(result.outstandingPrincipal).toBe(500);
    expect(result.accruedInterest).toBe(50);
    expect(result.payments).toEqual([{ id: "p1", interestPaid: 100 }]);
  });

  it("keeps the interest pending after a principal only payment", () => {
    const result = computeLoanInterest(
      [disbursement("d1", 2200, "2025-01-24", 1, "2026-10-20")],
      [{ ...payment("p1", "d1", 300, "2026-10-22"), principalOnly: true }],
      "2027-01-01",
    );

    expect(result).toMatchObject({
      outstandingPrincipal: 1900,
      accruedInterest: 60,
      totalDue: 1960,
      payments: [{ id: "p1", interestPaid: 0 }],
    });
  });

  it("pays the oldest monthly interest first", () => {
    const [loan] = computeLoanInterest(
      [disbursement("d1", 1900, "2026-01-20", 1)],
      [payment("p1", "d1", 25, "2026-03-20")],
      "2026-04-20",
    ).disbursements;

    expect(
      loan.interestCharges.map((charge) => [
        charge.occurredOn,
        charge.pendingAmount,
      ]),
    ).toEqual([
      ["2026-02-20", 0],
      ["2026-03-20", 13],
      ["2026-04-20", 19],
    ]);
  });

  it("charges nothing when the rate is zero or the loan is paid", () => {
    expect(
      computeLoanInterest(
        [disbursement("d1", 500, "2026-01-01")],
        [],
        "2026-06-30",
      ),
    ).toMatchObject({
      accruedInterest: 0,
      disbursements: [{ nextInterestOn: null }],
    });
    expect(
      computeLoanInterest(
        [disbursement("d1", 500, "2026-01-01", 10)],
        [payment("p1", "d1", 500, "2026-01-20")],
        "2026-06-30",
      ).totalDue,
    ).toBe(0);
  });

  it("rounds each cut to two decimals", () => {
    const result = computeLoanInterest(
      [disbursement("d1", 33.33, "2026-01-01", 5)],
      [],
      "2026-03-01",
    );

    expect(result.accruedInterest).toBe(3.34);
  });

  it("tracks payments beyond the debt as unapplied", () => {
    const result = computeLoanInterest(
      [disbursement("d1", 1000, "2026-01-01")],
      [payment("p1", "d1", 1200, "2026-01-31")],
      "2026-01-31",
    );

    expect(result.totalDue).toBe(0);
    expect(result.unappliedAmount).toBe(200);
  });

  it("tracks payments to unknown or later disbursements as unapplied", () => {
    const result = computeLoanInterest(
      [disbursement("d1", 1000, "2026-01-10")],
      [
        payment("p1", "ghost", 300, "2026-01-10"),
        payment("p2", "d1", 100, "2026-01-05"),
      ],
      "2026-01-31",
    );

    expect(result.outstandingPrincipal).toBe(1000);
    expect(result.unappliedAmount).toBe(400);
  });

  it("processes same day disbursement before payment", () => {
    const result = computeLoanInterest(
      [disbursement("d1", 1000, "2026-01-01", 10)],
      [payment("p1", "d1", 100, "2026-01-01")],
      "2026-02-01",
    );

    expect(result.outstandingPrincipal).toBe(900);
    expect(result.accruedInterest).toBe(90);
  });

  it("ignores movements after asOf", () => {
    const result = computeLoanInterest(
      [disbursement("d1", 1000, "2026-02-01", 10)],
      [payment("p1", "d1", 100, "2026-02-05")],
      "2026-01-15",
    );

    expect(result.totalDue).toBe(0);
    expect(result.disbursements).toEqual([]);
  });

  it("charges each disbursement independently when paying only one", () => {
    const result = computeLoanInterest(
      [
        disbursement("a", 1000, "2026-01-01", 10),
        disbursement("b", 1000, "2026-01-01", 10),
      ],
      [payment("p1", "b", 50, "2026-02-01")],
      "2026-02-01",
    );

    expect(result.disbursements.map((item) => item.outstanding)).toEqual([
      1100, 1050,
    ]);
  });
});
