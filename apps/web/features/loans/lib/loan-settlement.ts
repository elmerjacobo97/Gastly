import {
  computeLoanInterest,
  round2,
} from "@/features/loans/lib/loan-interest";
import { type Loan } from "@/features/loans/types/loan-types";

export type SettlementItem = {
  disbursementId: string;
  amount: number;
  description: string | null;
  isSale: boolean;
  hasInterest: boolean;
};

export type LoanSettlement = {
  items: SettlementItem[];
  total: number;
};

export function settlementDateError(
  loan: Loan,
  occurredOn: string,
  today: string,
): string | null {
  if (occurredOn > today) return "La fecha no puede ser futura.";

  const openIds = new Set(
    loan.disbursements
      .filter((disbursement) => disbursement.outstandingAmount > 0)
      .map((disbursement) => disbursement.id),
  );
  const hasLaterMovement =
    loan.disbursements.some(
      (disbursement) =>
        openIds.has(disbursement.id) && disbursement.occurredOn > occurredOn,
    ) ||
    loan.payments.some(
      (payment) =>
        openIds.has(payment.disbursementId) && payment.occurredOn > occurredOn,
    );
  return hasLaterMovement
    ? "La fecha no puede ser anterior a los movimientos pendientes."
    : null;
}

// Interest is charged on monthly cuts, so the amounts depend on the payment date.
export function buildSettlement(
  loan: Loan,
  occurredOn: string,
): LoanSettlement {
  const summary = computeLoanInterest(
    loan.disbursements,
    loan.payments,
    occurredOn,
  );
  const outstandingById = new Map(
    summary.disbursements.map((item) => [item.id, item.outstanding]),
  );
  // An item settled after a backdated date still looks open on that date.
  const items = loan.disbursements
    .filter((disbursement) => disbursement.outstandingAmount > 0)
    .map((disbursement) => ({
      disbursementId: disbursement.id,
      amount: outstandingById.get(disbursement.id) ?? 0,
      description: disbursement.description,
      isSale: disbursement.isSale,
      hasInterest: disbursement.interestRate > 0,
    }))
    .filter((item) => item.amount > 0);

  return {
    items,
    total: round2(items.reduce((sum, item) => sum + item.amount, 0)),
  };
}
