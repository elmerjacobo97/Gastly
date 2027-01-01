import { computeLoanInterest, round2 } from "#loan-interest"
import type { LoanSummary } from "./types.js"

export type LoanRow = {
  id: string
  person_name: string
  direction: string
  currency: string
  expected_on: string | null
}

export type LoanDisbursementRow = {
  id: string
  loan_id: string
  amount: number | string
  occurred_on: string
  interest_rate: number | string
  first_interest_on: string | null
}

export type LoanPaymentRow = {
  id: string
  loan_id: string
  disbursement_id: string
  amount: number | string
  occurred_on: string
  principal_only: boolean
}

function sumAmounts(rows: { amount: number | string }[]) {
  return round2(rows.reduce((sum, row) => sum + Number(row.amount), 0))
}

export function summarizeLoans(
  loans: LoanRow[],
  disbursements: LoanDisbursementRow[],
  payments: LoanPaymentRow[],
  asOf: string,
): LoanSummary[] {
  return loans.map((loan) => {
    const loanDisbursements = disbursements.filter((row) => row.loan_id === loan.id)
    const loanPayments = payments.filter((row) => row.loan_id === loan.id)
    const balance = computeLoanInterest(
      loanDisbursements.map((row) => ({
        id: row.id,
        amount: Number(row.amount),
        occurredOn: row.occurred_on,
        interestRate: Number(row.interest_rate),
        firstInterestOn: row.first_interest_on,
      })),
      loanPayments.map((row) => ({
        id: row.id,
        disbursementId: row.disbursement_id,
        amount: Number(row.amount),
        occurredOn: row.occurred_on,
        principalOnly: row.principal_only,
      })),
      asOf,
    )
    return {
      id: loan.id,
      personName: loan.person_name,
      direction: loan.direction as LoanSummary["direction"],
      currency: loan.currency,
      totalAmount: sumAmounts(loanDisbursements),
      paidAmount: sumAmounts(loanPayments),
      pendingPrincipal: balance.outstandingPrincipal,
      pendingInterest: balance.accruedInterest,
      pendingAmount: balance.totalDue,
      isSettled: balance.totalDue <= 0,
      expectedOn: loan.expected_on,
    }
  })
}
