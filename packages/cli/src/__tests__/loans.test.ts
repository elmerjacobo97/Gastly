import { describe, expect, it } from "vitest"

import { summarizeLoans } from "../loans.js"

const loan = {
  id: "l1",
  person_name: "Ana",
  direction: "lent",
  currency: "USD",
  expected_on: null,
}
const disbursement = {
  id: "d1",
  loan_id: "l1",
  amount: "2200.00",
  occurred_on: "2025-01-24",
  interest_rate: "1.000",
  first_interest_on: "2026-10-20",
}
const principalPayment = {
  id: "p1",
  loan_id: "l1",
  disbursement_id: "d1",
  amount: "300.00",
  occurred_on: "2026-10-22",
  principal_only: true,
}

describe("summarizeLoans", () => {
  it("adds the pending interest to the balance", () => {
    const [summary] = summarizeLoans([loan], [disbursement], [principalPayment], "2027-01-01")

    expect(summary).toMatchObject({
      totalAmount: 2200,
      paidAmount: 300,
      pendingPrincipal: 1900,
      pendingInterest: 60,
      pendingAmount: 1960,
      isSettled: false,
    })
  })

  it("keeps the principal when only the interest is paid", () => {
    const interestPayment = {
      ...principalPayment,
      id: "p2",
      amount: 60,
      occurred_on: "2027-01-02",
      principal_only: false,
    }
    const [summary] = summarizeLoans(
      [loan],
      [disbursement],
      [principalPayment, interestPayment],
      "2027-01-02",
    )

    expect(summary).toMatchObject({ pendingInterest: 0, pendingAmount: 1900 })
  })

  it("settles loans without interest and ignores other loans", () => {
    const [summary] = summarizeLoans(
      [loan],
      [
        { ...disbursement, interest_rate: 0, amount: 300 },
        { ...disbursement, id: "d2", loan_id: "other" },
      ],
      [principalPayment],
      "2027-01-01",
    )

    expect(summary).toMatchObject({ pendingAmount: 0, isSettled: true })
  })
})
