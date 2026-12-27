import { type Category, type CategoryType } from "@/lib/category-types";
import { type EventRef } from "@/lib/event-types";
import { type CurrencyCode, type CurrencyTotals } from "@/lib/format";

export const transactionTypes = ["expense", "income", "refund"] as const;

export type TransactionType = (typeof transactionTypes)[number];

export function categoryTypeForTransaction(
  type: TransactionType,
): CategoryType {
  return type === "income" ? "income" : "expense";
}

export function transactionTypeLabel(type: TransactionType): string {
  if (type === "income") return "Ingreso";
  if (type === "refund") return "Reembolso";
  return "Gasto";
}

export type Transaction = {
  id: string;
  type: TransactionType;
  amount: number;
  currency: CurrencyCode;
  description: string;
  occurredOn: string;
  notes: string | null;
  category: Category | null;
  event: EventRef | null;
  recurringExpenseId: string | null;
};

export type TransactionSummary = {
  balance: CurrencyTotals;
  income: CurrencyTotals;
  expenses: CurrencyTotals;
  budgetUsage: Partial<Record<CurrencyCode, number>>;
};
