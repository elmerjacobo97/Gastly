import "server-only";

import { endOfMonth, format, startOfMonth } from "date-fns";

import { type CurrencyCode } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import {
  type PaymentHistoryEntry,
  type RecurringPayment,
} from "@/lib/recurring-payment-types";

// Supabase returns at most this many rows per request.
const PAGE_SIZE = 1000;

type RecurringPaymentRow = {
  id: string;
  amount: number | string;
  currency: CurrencyCode;
  description: string;
  frequency: "monthly" | "custom_months" | "yearly";
  interval_months: number;
  payment_kind: "fixed" | "variable";
  next_due_on: string;
  billing_day: number;
  notes: string | null;
  is_active: boolean;
  type: "expense" | "income";
  categories: {
    id: string;
    name: string;
    color: string;
    icon: string;
  } | null;
};

type PaidTransactionRow = {
  recurring_expense_id: string | null;
  occurred_on: string;
  amount: number | string;
  currency: CurrencyCode;
};

type PaymentHistoryRow = {
  recurring_expense_id: string;
  id: string;
  occurred_on: string;
  amount: number | string;
  currency: CurrencyCode;
  notes: string | null;
};

function mapRecurringPayment(
  row: RecurringPaymentRow,
  paidByExpense: Map<string, string>,
  paidAmountByExpense: Map<string, number>,
  paidCurrencyByExpense: Map<string, CurrencyCode>,
): RecurringPayment {
  return {
    id: row.id,
    amount: Number(row.amount),
    currency: row.currency,
    description: row.description,
    frequency: row.frequency,
    intervalMonths: row.interval_months,
    paymentKind: row.payment_kind,
    nextDueOn: row.next_due_on,
    notes: row.notes,
    isActive: row.is_active,
    type: row.type,
    category: row.categories,
    paidOn: paidByExpense.get(row.id) ?? null,
    paidAmount: paidAmountByExpense.get(row.id) ?? null,
    paidCurrency: paidCurrencyByExpense.get(row.id) ?? null,
  };
}

export async function getRecurringPayments(
  month?: Date,
  type?: "expense" | "income",
) {
  const supabase = await createClient();
  const targetMonth = startOfMonth(month ?? new Date());
  const monthStart = format(targetMonth, "yyyy-MM-dd");
  const monthEnd = format(endOfMonth(targetMonth), "yyyy-MM-dd");

  let query = supabase
    .from("recurring_expenses")
    .select(
      `
      id,
      amount,
      currency,
      description,
      frequency,
      interval_months,
      payment_kind,
      next_due_on,
      billing_day,
      notes,
      is_active,
      type,
      categories(id, name, color, icon)
    `,
    )
    .order("is_active", { ascending: false })
    .order("next_due_on", { ascending: true });

  if (type !== undefined) {
    query = query.eq("type", type);
  }

  const { data, error } = await query.overrideTypes<
    RecurringPaymentRow[],
    { merge: false }
  >();

  if (error) {
    throw new Error(error.message);
  }

  // A payment made this month for a past cycle (e.g. 1 Oct for September) leaves this month's due date open.
  const ids = data
    .filter((expense) => expense.next_due_on > monthEnd)
    .map((expense) => expense.id);
  const paidByExpense = new Map<string, string>();
  const paidAmountByExpense = new Map<string, number>();
  const paidCurrencyByExpense = new Map<string, CurrencyCode>();

  if (ids.length > 0) {
    const { data: transactions, error: txError } = await supabase
      .from("transactions")
      .select("recurring_expense_id, occurred_on, amount, currency")
      .in("recurring_expense_id", ids)
      .gte("occurred_on", monthStart)
      .lte("occurred_on", monthEnd)
      .overrideTypes<PaidTransactionRow[], { merge: false }>();

    if (txError) {
      throw new Error(txError.message);
    }

    for (const transaction of transactions ?? []) {
      if (transaction.recurring_expense_id) {
        paidByExpense.set(
          transaction.recurring_expense_id,
          transaction.occurred_on,
        );
        paidAmountByExpense.set(
          transaction.recurring_expense_id,
          Number(transaction.amount),
        );
        paidCurrencyByExpense.set(
          transaction.recurring_expense_id,
          transaction.currency,
        );
      }
    }
  }

  return data.map((row) =>
    mapRecurringPayment(
      row,
      paidByExpense,
      paidAmountByExpense,
      paidCurrencyByExpense,
    ),
  );
}

/** Payment history of every recurring payment, by its id. */
export async function getRecurringPaymentHistories(): Promise<
  Record<string, PaymentHistoryEntry[]>
> {
  const supabase = await createClient();
  const histories: Record<string, PaymentHistoryEntry[]> = {};

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("transactions")
      .select("id, recurring_expense_id, occurred_on, amount, currency, notes")
      .not("recurring_expense_id", "is", null)
      .order("occurred_on", { ascending: false })
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1)
      .overrideTypes<PaymentHistoryRow[], { merge: false }>();

    if (error) throw new Error(error.message);

    for (const row of data) {
      (histories[row.recurring_expense_id] ??= []).push({
        id: row.id,
        occurredOn: row.occurred_on,
        amount: Number(row.amount),
        currency: row.currency,
        notes: row.notes,
      });
    }
    if (data.length < PAGE_SIZE) return histories;
  }
}
