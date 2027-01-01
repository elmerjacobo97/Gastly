import { computeLoanInterest, round2 } from "@eskala/loan-interest";

import { type LoanPaymentPlanValues } from "@/features/loans/schemas/loan-schemas";
import { type Loan } from "@/features/loans/types/loan-types";

export type LoanPaymentPlanItem = {
  disbursementId: string;
  amount: number;
  interest: number;
  principal: number;
  principalOnly: boolean;
  description: string | null;
  isSale: boolean;
  hasInterest: boolean;
};

export type LoanPaymentPlan = {
  error: string | null;
  items: LoanPaymentPlanItem[];
  total: number;
  interest: number;
  principal: number;
  /** What is still owed today in this balance after the payment. */
  remaining: number;
};

type OpenBalance = {
  disbursement: Loan["disbursements"][number];
  interest: number;
  principal: number;
};

function openDisbursements(loan: Loan, disbursementId?: string) {
  return loan.disbursements
    .filter(
      (disbursement) =>
        disbursement.outstandingAmount > 0 &&
        (!disbursementId || disbursement.id === disbursementId),
    )
    .toSorted((a, b) => a.occurredOn.localeCompare(b.occurredOn));
}

function balancesOn(
  loan: Loan,
  occurredOn: string,
  disbursementId?: string,
): OpenBalance[] {
  const summary = computeLoanInterest(
    loan.disbursements,
    loan.payments,
    occurredOn,
  );
  const balanceById = new Map(
    summary.disbursements.map((item) => [item.id, item]),
  );
  return openDisbursements(loan, disbursementId).flatMap((disbursement) => {
    const balance = balanceById.get(disbursement.id);
    if (!balance) return [];
    return [
      {
        disbursement,
        interest: balance.interest,
        principal: round2(balance.outstanding - balance.interest),
      },
    ];
  });
}

/** Covers all pending interest first, then principal from the oldest loan. */
function allocate(
  balances: OpenBalance[],
  amount: number,
  principalOnly: boolean,
): LoanPaymentPlanItem[] {
  let remaining = amount;
  const take = (available: number) => {
    const taken = Math.min(available, remaining);
    remaining = round2(remaining - taken);
    return taken;
  };
  const interests = balances.map((balance) =>
    principalOnly ? 0 : take(balance.interest),
  );

  return balances
    .map(({ disbursement, principal }, index) => {
      const principalPaid = take(principal);
      const hasInterest = disbursement.interestRate > 0;
      return {
        disbursementId: disbursement.id,
        amount: round2(interests[index] + principalPaid),
        interest: interests[index],
        principal: principalPaid,
        principalOnly: principalOnly && hasInterest,
        description: disbursement.description,
        isSale: disbursement.isSale,
        hasInterest,
      };
    })
    .filter((item) => item.amount > 0);
}

function sumOf<Item>(items: Item[], pick: (item: Item) => number) {
  return round2(items.reduce((sum, item) => sum + pick(item), 0));
}

function dateError(
  loan: Loan,
  values: LoanPaymentPlanValues,
  today: string,
): string | null {
  if (values.occurredOn > today) return "La fecha no puede ser futura.";

  const open = openDisbursements(loan, values.disbursementId);
  if (values.kind === "custom") {
    return open.some((item) => item.occurredOn <= values.occurredOn)
      ? null
      : "La fecha no puede ser anterior al préstamo.";
  }

  // Paying a full balance on a past date would ignore what happened later.
  const openIds = new Set(open.map((item) => item.id));
  const hasLaterMovement =
    open.some((item) => item.occurredOn > values.occurredOn) ||
    loan.payments.some(
      (payment) =>
        openIds.has(payment.disbursementId) &&
        payment.occurredOn > values.occurredOn,
    );
  return hasLaterMovement
    ? "La fecha no puede ser anterior a los movimientos pendientes."
    : null;
}

export function planLoanPayment(
  loan: Loan,
  values: LoanPaymentPlanValues,
  today: string,
): LoanPaymentPlan {
  const failure = (error: string): LoanPaymentPlan => ({
    error,
    items: [],
    total: 0,
    interest: 0,
    principal: 0,
    remaining: loan.pendingAmount,
  });

  if (openDisbursements(loan, values.disbursementId).length === 0) {
    return failure("No hay saldo pendiente.");
  }
  const invalidDate = dateError(loan, values, today);
  if (invalidDate) return failure(invalidDate);

  const balances = balancesOn(loan, values.occurredOn, values.disbursementId);
  const interestDue = sumOf(balances, (balance) => balance.interest);
  const principalDue = sumOf(balances, (balance) => balance.principal);
  const principalOnly =
    values.kind === "custom" && Boolean(values.principalOnly);
  const amount = {
    all: round2(interestDue + principalDue),
    interest: interestDue,
    custom: round2(values.amount),
  }[values.kind];

  if (amount <= 0) {
    return failure(
      values.kind === "interest"
        ? "No hay interés pendiente en esa fecha."
        : "El monto debe ser mayor a 0.",
    );
  }
  if (principalOnly && amount > principalDue) {
    return failure("El monto supera el capital pendiente.");
  }
  if (amount > round2(interestDue + principalDue)) {
    return failure("El monto supera el saldo pendiente.");
  }

  const items = allocate(balances, amount, principalOnly);
  const before = computeLoanInterest(loan.disbursements, loan.payments, today);
  const after = computeLoanInterest(
    loan.disbursements,
    [
      ...loan.payments,
      ...items.map((item) => ({
        id: `new-${item.disbursementId}`,
        disbursementId: item.disbursementId,
        amount: item.amount,
        occurredOn: values.occurredOn,
        principalOnly: item.principalOnly,
      })),
    ],
    today,
  );
  // A backdated payment can leave later payments without debt to cover.
  if (after.unappliedAmount > before.unappliedAmount) {
    return failure("El monto supera el saldo pendiente.");
  }

  return {
    error: null,
    items,
    total: amount,
    interest: sumOf(items, (item) => item.interest),
    principal: sumOf(items, (item) => item.principal),
    remaining: after.totalDue,
  };
}
