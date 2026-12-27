import {
  CURRENCY_CODES,
  formatDate,
  type CurrencyCode,
  type CurrencyTotals,
} from "@/lib/format";
import { subtractCurrencyTotals, sumByCurrency } from "@/lib/currency-totals";
import {
  type EventCategoryBreakdownItem,
  type EventStatus,
  type EventSummary,
} from "@/lib/event-types";
import {
  type Transaction,
  type TransactionType,
} from "@/lib/transaction-types";

export type EventBase = {
  id: string;
  name: string;
  description: string | null;
  budgetAmount: number | null;
  currency: CurrencyCode;
  color: string;
  startDate: string | null;
  endDate: string | null;
  status: EventStatus;
  createdAt: string;
};

export type EventMovementLike = {
  type: TransactionType;
  amount: number;
  currency: CurrencyCode;
};

export function summarizeEvent(
  event: EventBase,
  movements: EventMovementLike[],
): EventSummary {
  const income = sumByCurrency(
    movements.filter((m) => m.type === "income"),
    (m) => m.amount,
  );
  const grossExpenses = sumByCurrency(
    movements.filter((m) => m.type === "expense"),
    (m) => m.amount,
  );
  const refunds = sumByCurrency(
    movements.filter((m) => m.type === "refund"),
    (m) => m.amount,
  );
  const rawNetExpenses = subtractCurrencyTotals(grossExpenses, refunds);
  const expenses: CurrencyTotals = {};

  for (const currency of CURRENCY_CODES) {
    if (rawNetExpenses[currency] !== undefined) {
      expenses[currency] = Math.max(0, rawNetExpenses[currency] ?? 0);
    }
  }

  const budgetSpent = Math.max(0, rawNetExpenses[event.currency] ?? 0);
  const budgetRemaining =
    event.budgetAmount !== null ? event.budgetAmount - budgetSpent : null;
  const budgetProgress =
    event.budgetAmount !== null && event.budgetAmount > 0
      ? Math.round((budgetSpent / event.budgetAmount) * 100)
      : null;

  return {
    ...event,
    transactionCount: movements.length,
    expenses,
    income,
    refunds,
    budgetSpent,
    budgetRemaining,
    budgetProgress,
    isOverBudget:
      event.budgetAmount !== null && budgetSpent > event.budgetAmount,
  };
}

export function computeEventCategoryBreakdown(
  transactions: Transaction[],
): EventCategoryBreakdownItem[] {
  const grouped = new Map<
    string,
    {
      categoryName: string;
      color: string;
      icon: string;
      currency: CurrencyCode;
      netAmount: number;
      transactionCount: number;
    }
  >();

  for (const tx of transactions) {
    if (tx.type !== "expense" && tx.type !== "refund") continue;
    const categoryName = tx.category?.name ?? "Sin categoría";
    const key = `${tx.currency}:${categoryName}`;
    const existing = grouped.get(key) ?? {
      categoryName,
      color: tx.category?.color ?? "default",
      icon: tx.category?.icon ?? "tag",
      currency: tx.currency,
      netAmount: 0,
      transactionCount: 0,
    };
    existing.netAmount += tx.type === "expense" ? tx.amount : -tx.amount;
    existing.transactionCount += 1;
    grouped.set(key, existing);
  }

  const positiveEntries = Array.from(grouped.values()).filter(
    (entry) => entry.netAmount > 0,
  );

  const totalByCurrency = new Map<CurrencyCode, number>();
  for (const entry of positiveEntries) {
    totalByCurrency.set(
      entry.currency,
      (totalByCurrency.get(entry.currency) ?? 0) + entry.netAmount,
    );
  }

  return positiveEntries
    .map((entry) => {
      const currencyTotal = totalByCurrency.get(entry.currency) ?? 0;
      return {
        categoryName: entry.categoryName,
        color: entry.color,
        icon: entry.icon,
        currency: entry.currency,
        amount: Math.round(entry.netAmount * 100) / 100,
        transactionCount: entry.transactionCount,
        share:
          currencyTotal > 0
            ? Math.round((entry.netAmount / currencyTotal) * 100)
            : 0,
      };
    })
    .sort((a, b) => {
      if (a.currency !== b.currency)
        return a.currency.localeCompare(b.currency);
      return b.amount - a.amount;
    });
}

export function formatEventDateRange(
  startDate: string | null,
  endDate: string | null,
): string | null {
  if (startDate && endDate) {
    if (startDate === endDate) return formatDate(startDate);
    return `${formatDate(startDate)} – ${formatDate(endDate)}`;
  }
  if (startDate) return `Desde ${formatDate(startDate)}`;
  if (endDate) return `Hasta ${formatDate(endDate)}`;
  return null;
}
