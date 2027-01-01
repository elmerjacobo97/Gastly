type InterestDisbursementInput = {
  id: string;
  amount: number;
  occurredOn: string;
  interestRate: number;
  firstInterestOn?: string | null;
};

type InterestPaymentInput = {
  id: string;
  disbursementId: string;
  amount: number;
  occurredOn: string;
  principalOnly?: boolean;
};

export type InterestCharge = {
  occurredOn: string;
  principal: number;
  amount: number;
  pendingAmount: number;
};

type LoanInterestSummary = {
  accruedInterest: number;
  outstandingPrincipal: number;
  totalDue: number;
  unappliedAmount: number;
  disbursements: {
    id: string;
    outstanding: number;
    interest: number;
    nextInterestOn: string | null;
    interestCharges: InterestCharge[];
  }[];
  payments: { id: string; interestPaid: number }[];
};

type Bucket = {
  id: string;
  principal: number;
  interest: number;
  rate: number;
  cutAnchor: string;
  nextCutOffset: number;
  charges: InterestCharge[];
};

type InterestEvent =
  | { kind: "disbursement"; date: string; value: InterestDisbursementInput }
  | { kind: "payment"; date: string; value: InterestPaymentInput };

/** Keeps the day of the month, clamped to the last day of shorter months. */
function addMonths(value: string, months: number) {
  const [year, month, day] = value.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
}

export function round2(value: number) {
  return Math.round(value * 100) / 100;
}

function sortEvents(events: InterestEvent[]) {
  return events.toSorted((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.kind === b.kind) return 0;
    return a.kind === "disbursement" ? -1 : 1;
  });
}

function nextCut(bucket: Bucket) {
  return addMonths(bucket.cutAnchor, bucket.nextCutOffset);
}

function chargeCuts(bucket: Bucket, until: string) {
  if (bucket.rate <= 0) return;
  while (bucket.principal > 0 && nextCut(bucket) <= until) {
    const amount = round2(bucket.principal * (bucket.rate / 100));
    if (amount > 0) {
      bucket.charges.push({
        occurredOn: nextCut(bucket),
        principal: bucket.principal,
        amount,
        pendingAmount: amount,
      });
    }
    bucket.interest = round2(bucket.interest + amount);
    bucket.nextCutOffset += 1;
  }
}

function payOldestCharges(charges: InterestCharge[], interestPaid: number) {
  let remaining = interestPaid;
  for (const charge of charges) {
    if (remaining <= 0) return;
    const applied = Math.min(charge.pendingAmount, remaining);
    charge.pendingAmount = round2(charge.pendingAmount - applied);
    remaining = round2(remaining - applied);
  }
}

/**
 * Charges a full month of simple interest on each monthly cut. A payment made
 * on the cut date covers that cut; payments go to interest before principal
 * unless they are marked as principal only.
 */
export function computeLoanInterest(
  disbursements: InterestDisbursementInput[],
  payments: InterestPaymentInput[],
  asOf: string,
): LoanInterestSummary {
  const events = sortEvents([
    ...disbursements.map((value): InterestEvent => ({
      kind: "disbursement",
      date: value.occurredOn,
      value,
    })),
    ...payments.map((value): InterestEvent => ({
      kind: "payment",
      date: value.occurredOn,
      value,
    })),
  ]).filter((event) => event.date <= asOf);

  const buckets: Bucket[] = [];
  const paymentSplits: LoanInterestSummary["payments"] = [];
  let unappliedAmount = 0;

  for (const event of events) {
    if (event.kind === "disbursement") {
      buckets.push({
        id: event.value.id,
        principal: event.value.amount,
        interest: 0,
        rate: event.value.interestRate,
        cutAnchor: event.value.firstInterestOn ?? event.value.occurredOn,
        nextCutOffset: event.value.firstInterestOn ? 0 : 1,
        charges: [],
      });
      continue;
    }

    const bucket = buckets.find(
      (item) => item.id === event.value.disbursementId,
    );
    if (!bucket) {
      unappliedAmount += event.value.amount;
      continue;
    }

    chargeCuts(bucket, event.date);
    let remaining = event.value.amount;
    const interestPaid = event.value.principalOnly
      ? 0
      : Math.min(bucket.interest, remaining);
    paymentSplits.push({ id: event.value.id, interestPaid });
    payOldestCharges(bucket.charges, interestPaid);
    bucket.interest = round2(bucket.interest - interestPaid);
    remaining = round2(remaining - interestPaid);
    const principalPaid = Math.min(bucket.principal, remaining);
    bucket.principal = round2(bucket.principal - principalPaid);
    remaining = round2(remaining - principalPaid);
    unappliedAmount += remaining;
  }

  for (const bucket of buckets) chargeCuts(bucket, asOf);

  let accruedInterest = 0;
  let outstandingPrincipal = 0;
  for (const bucket of buckets) {
    accruedInterest += bucket.interest;
    outstandingPrincipal += bucket.principal;
  }

  accruedInterest = round2(accruedInterest);
  outstandingPrincipal = round2(outstandingPrincipal);

  return {
    accruedInterest,
    outstandingPrincipal,
    totalDue: round2(outstandingPrincipal + accruedInterest),
    unappliedAmount: round2(unappliedAmount),
    disbursements: buckets.map((bucket) => ({
      id: bucket.id,
      outstanding: round2(bucket.principal + bucket.interest),
      interest: bucket.interest,
      nextInterestOn:
        bucket.rate > 0 && bucket.principal > 0 ? nextCut(bucket) : null,
      interestCharges: bucket.charges,
    })),
    payments: paymentSplits,
  };
}
