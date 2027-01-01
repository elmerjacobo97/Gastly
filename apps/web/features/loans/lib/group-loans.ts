import { round2 } from "@eskala/loan-interest";
import { formatCurrency } from "@/lib/format";
import {
  type Loan,
  type LoanCurrency,
  type LoanCurrencyTotal,
  type LoanDirection,
  type LoanDisbursement,
  type LoanMovementRow,
  type LoanPersonGroup,
} from "@/features/loans/types/loan-types";

export function normalizePersonName(name: string) {
  return name.trim().toLowerCase();
}

function currencyTotals(balances: Loan[]): LoanCurrencyTotal[] {
  const totals = new Map<LoanCurrency, LoanCurrencyTotal>();
  for (const loan of balances) {
    if (loan.isSettled) continue;
    const total = totals.get(loan.currency) ?? {
      currency: loan.currency,
      lent: 0,
      borrowed: 0,
      net: 0,
    };
    total[loan.direction] = round2(total[loan.direction] + loan.pendingAmount);
    total.net = round2(total.lent - total.borrowed);
    totals.set(loan.currency, total);
  }
  return [...totals.values()];
}

export function netLabel(total: LoanCurrencyTotal) {
  if (total.net === 0) return "A mano";
  const amount = formatCurrency(Math.abs(total.net), total.currency);
  return total.net > 0 ? `Te debe ${amount}` : `Le debes ${amount}`;
}

/** "Prestado USD 1,960.00 (capital USD 1,900.00 + interés USD 60.00)". */
export function balanceBreakdown(
  group: LoanPersonGroup,
  total: LoanCurrencyTotal,
  direction: LoanDirection,
) {
  const label = direction === "lent" ? "Prestado" : "Debes";
  const amount = formatCurrency(total[direction], total.currency);
  const interest = round2(
    group.balances
      .filter(
        (loan) =>
          loan.direction === direction && loan.currency === total.currency,
      )
      .reduce((sum, loan) => sum + loan.accruedInterest, 0),
  );
  if (interest <= 0) return `${label} ${amount}`;

  const principal = formatCurrency(
    round2(total[direction] - interest),
    total.currency,
  );
  return `${label} ${amount} (capital ${principal} + interés ${formatCurrency(interest, total.currency)})`;
}

export function paidPercent(group: LoanPersonGroup, currency: LoanCurrency) {
  const balances = group.balances.filter((loan) => loan.currency === currency);
  const sum = (amounts: number[]) =>
    amounts.reduce((total, amount) => total + amount, 0);
  const lentTotal = sum(
    balances.flatMap((loan) => loan.disbursements.map((item) => item.amount)),
  );
  if (lentTotal <= 0) return 0;
  const paidTotal = sum(
    balances.flatMap((loan) =>
      loan.payments.map((item) => item.amount - item.interestAmount),
    ),
  );
  return Math.min(100, Math.round((paidTotal / lentTotal) * 100));
}

export function groupLoansByPerson(loans: Loan[]): LoanPersonGroup[] {
  const groups = new Map<string, LoanPersonGroup>();

  for (const loan of loans) {
    const key = normalizePersonName(loan.personName);
    const existing = groups.get(key);
    if (existing) {
      existing.balances.push(loan);
      existing.isSettled = existing.isSettled && loan.isSettled;
      continue;
    }
    groups.set(key, {
      key,
      personName: loan.personName,
      balances: [loan],
      totals: [],
      isSettled: loan.isSettled,
    });
  }

  return [...groups.values()].map((group) => ({
    ...group,
    totals: currencyTotals(group.balances),
  }));
}

export function allocateOffset(
  disbursements: LoanDisbursement[],
  amount: number,
): { disbursementId: string; amount: number }[] {
  const allocations: { disbursementId: string; amount: number }[] = [];
  let remaining = round2(amount);
  const open = disbursements
    .filter((disbursement) => disbursement.outstandingAmount > 0)
    .toSorted((a, b) => a.occurredOn.localeCompare(b.occurredOn));

  for (const disbursement of open) {
    if (remaining <= 0) break;
    const applied = round2(Math.min(remaining, disbursement.outstandingAmount));
    allocations.push({ disbursementId: disbursement.id, amount: applied });
    remaining = round2(remaining - applied);
  }

  return allocations;
}

function interestMovements(
  loan: Loan,
  disbursement: LoanDisbursement,
): LoanMovementRow[] {
  return disbursement.interestCharges.map((charge) => ({
    id: `${disbursement.id}-${charge.occurredOn}`,
    kind: "interest",
    loanId: loan.id,
    personName: loan.personName,
    direction: loan.direction,
    expectedOn: loan.expectedOn,
    currency: loan.currency,
    amount: charge.amount,
    occurredOn: charge.occurredOn,
    description: `${disbursement.interestRate}% de ${formatCurrency(charge.principal, loan.currency)}`,
    notes: disbursement.description,
    isSettled: charge.pendingAmount <= 0,
    pendingAmount: charge.pendingAmount,
    pendingInterest: charge.pendingAmount,
    interestPaid: 0,
    principalOnly: false,
    firstInterestOn: null,
    nextInterestOn: null,
    interestRate: disbursement.interestRate,
    isSale: disbursement.isSale,
  }));
}

export function flattenLoanMovements(loans: Loan[]): LoanMovementRow[] {
  return loans
    .flatMap((loan) => [
      ...loan.disbursements.map((disbursement): LoanMovementRow => ({
        id: disbursement.id,
        kind: "disbursement",
        loanId: loan.id,
        personName: loan.personName,
        direction: loan.direction,
        expectedOn: loan.expectedOn,
        currency: loan.currency,
        amount: disbursement.amount,
        occurredOn: disbursement.occurredOn,
        description: disbursement.description,
        notes: disbursement.notes,
        isSettled: disbursement.outstandingAmount <= 0,
        pendingAmount: disbursement.outstandingAmount,
        pendingInterest: disbursement.pendingInterest,
        interestPaid: 0,
        principalOnly: false,
        firstInterestOn: disbursement.firstInterestOn,
        nextInterestOn: disbursement.nextInterestOn,
        interestRate: disbursement.interestRate,
        isSale: disbursement.isSale,
      })),
      ...loan.disbursements.flatMap((disbursement) =>
        interestMovements(loan, disbursement),
      ),
      ...loan.payments.map((payment): LoanMovementRow => {
        const disbursement = loan.disbursements.find(
          (item) => item.id === payment.disbursementId,
        );
        return {
          id: payment.id,
          kind: "payment",
          loanId: loan.id,
          personName: loan.personName,
          direction: loan.direction,
          expectedOn: loan.expectedOn,
          currency: loan.currency,
          amount: payment.amount,
          occurredOn: payment.occurredOn,
          description: disbursement?.description ?? null,
          notes: payment.notes,
          isSettled: loan.isSettled,
          pendingAmount: 0,
          pendingInterest: 0,
          interestPaid: payment.interestAmount,
          principalOnly: payment.principalOnly,
          firstInterestOn: null,
          nextInterestOn: null,
          interestRate: disbursement?.interestRate ?? 0,
          isSale: disbursement?.isSale ?? false,
        };
      }),
    ])
    .toSorted((a, b) => {
      const byDate = b.occurredOn.localeCompare(a.occurredOn);
      if (byDate !== 0) return byDate;
      return a.kind.localeCompare(b.kind);
    });
}
