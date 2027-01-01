import type { SupabaseClient } from "@supabase/supabase-js";

// Shared with the web app so both always show the same balance. That module
// must stay free of imports to keep working in Deno.
import { computeLoanInterest } from "../../../apps/web/features/loans/lib/loan-interest.ts";
import type { PushMessage } from "../_shared/push-message.ts";
import { formatCurrency } from "./format.ts";
import { listWithLimit } from "./push-reminder.ts";

export type LoanRow = {
  id: string;
  user_id: string;
  person_name: string;
  direction: "lent" | "borrowed";
  currency: string;
  expected_on: string | null;
};

export type DisbursementRow = {
  id: string;
  loan_id: string;
  amount: number;
  occurred_on: string;
  interest_rate: number;
  first_interest_on: string | null;
};

export type LoanPaymentRow = {
  id: string;
  loan_id: string;
  disbursement_id: string;
  amount: number;
  occurred_on: string;
  principal_only: boolean;
};

/** `net` is positive when the person owes the user. */
export type LoanReminder = {
  user_id: string;
  personName: string;
  currency: string;
  net: number;
};

function balanceKey(loan: LoanRow) {
  const person = loan.person_name.trim().toLowerCase();
  return JSON.stringify([loan.user_id, person, loan.currency]);
}

function pendingAmount(
  loan: LoanRow,
  disbursements: DisbursementRow[],
  payments: LoanPaymentRow[],
  today: string,
) {
  return computeLoanInterest(
    disbursements
      .filter((row) => row.loan_id === loan.id)
      .map((row) => ({
        id: row.id,
        amount: Number(row.amount),
        occurredOn: row.occurred_on,
        interestRate: Number(row.interest_rate ?? 0),
        firstInterestOn: row.first_interest_on,
      })),
    payments
      .filter((row) => row.loan_id === loan.id)
      .map((row) => ({
        id: row.id,
        disbursementId: row.disbursement_id,
        amount: Number(row.amount),
        occurredOn: row.occurred_on,
        principalOnly: row.principal_only,
      })),
    today,
  ).totalDue;
}

/** Nets both directions per person and currency, like the loans page does. */
export function buildLoanReminders(
  loans: LoanRow[],
  disbursements: DisbursementRow[],
  payments: LoanPaymentRow[],
  today: string,
): LoanReminder[] {
  const balances = new Map<string, LoanReminder & { isDue: boolean }>();
  for (const loan of loans) {
    const pending = pendingAmount(loan, disbursements, payments, today);
    if (pending <= 0) continue;

    const key = balanceKey(loan);
    const balance = balances.get(key) ?? {
      user_id: loan.user_id,
      personName: loan.person_name.trim(),
      currency: loan.currency,
      net: 0,
      isDue: false,
    };
    balance.net += loan.direction === "lent" ? pending : -pending;
    balance.isDue ||= loan.expected_on === today;
    balances.set(key, balance);
  }

  return [...balances.values()]
    .map(({ isDue, ...reminder }) => ({
      isDue,
      reminder: { ...reminder, net: Math.round(reminder.net * 100) / 100 },
    }))
    .filter(({ isDue, reminder }) => isDue && reminder.net !== 0)
    .map(({ reminder }) => reminder);
}

export function buildLoanMessage(
  reminders: LoanReminder[],
  runDate: string,
): PushMessage {
  const amountOf = ({ net, currency }: LoanReminder) =>
    formatCurrency(Math.abs(net), currency);
  const [first] = reminders;
  const isSingle = reminders.length === 1;
  const singleTitle =
    first.net > 0
      ? `${first.personName} debe pagarte hoy`
      : `Hoy debes pagarle a ${first.personName}`;

  return {
    title: isSingle ? singleTitle : `${reminders.length} préstamos vencen hoy`,
    body: isSingle
      ? amountOf(first)
      : listWithLimit(
          reminders.map((reminder) =>
            reminder.net > 0
              ? `${reminder.personName} te debe ${amountOf(reminder)}`
              : `Le debes ${amountOf(reminder)} a ${reminder.personName}`,
          ),
        ),
    path: "/loans",
    tag: `loans-${runDate}`,
  };
}

async function loadLoanReminders(
  supabase: SupabaseClient,
  today: string,
): Promise<LoanReminder[]> {
  const loanColumns =
    "id, user_id, person_name, direction, currency, expected_on";
  const dueResult = await supabase
    .from("loans")
    .select(loanColumns)
    .eq("expected_on", today)
    .overrideTypes<LoanRow[], { merge: false }>();
  if (dueResult.error) throw new Error(dueResult.error.message);
  if (dueResult.data.length === 0) return [];

  const dueKeys = new Set(dueResult.data.map(balanceKey));
  const userIds = [...new Set(dueResult.data.map((loan) => loan.user_id))];
  const loansResult = await supabase
    .from("loans")
    .select(loanColumns)
    .in("user_id", userIds)
    .overrideTypes<LoanRow[], { merge: false }>();
  if (loansResult.error) throw new Error(loansResult.error.message);

  const loans = loansResult.data.filter((loan) =>
    dueKeys.has(balanceKey(loan)),
  );
  const loanIds = loans.map((loan) => loan.id);
  const [disbursementsResult, paymentsResult] = await Promise.all([
    supabase
      .from("loan_disbursements")
      .select(
        "id, loan_id, amount, occurred_on, interest_rate, first_interest_on",
      )
      .in("loan_id", loanIds)
      .overrideTypes<DisbursementRow[], { merge: false }>(),
    supabase
      .from("loan_payments")
      .select(
        "id, loan_id, disbursement_id, amount, occurred_on, principal_only",
      )
      .in("loan_id", loanIds)
      .overrideTypes<LoanPaymentRow[], { merge: false }>(),
  ]);
  if (disbursementsResult.error) {
    throw new Error(disbursementsResult.error.message);
  }
  if (paymentsResult.error) throw new Error(paymentsResult.error.message);

  return buildLoanReminders(
    loans,
    disbursementsResult.data,
    paymentsResult.data,
    today,
  );
}

export async function loansDueToday(
  supabase: SupabaseClient,
  today: string,
): Promise<LoanReminder[]> {
  try {
    return await loadLoanReminders(supabase, today);
  } catch (error) {
    console.error("Loan reminders query:", error);
    return [];
  }
}
