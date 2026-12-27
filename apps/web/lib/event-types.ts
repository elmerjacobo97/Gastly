import { type CurrencyCode, type CurrencyTotals } from "@/lib/format";

export const eventStatuses = ["active", "archived"] as const;

export type EventStatus = (typeof eventStatuses)[number];

export type EventRef = {
  id: string;
  name: string;
  color: string;
  status: EventStatus;
};

export type EventSummary = {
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
  transactionCount: number;
  expenses: CurrencyTotals;
  income: CurrencyTotals;
  refunds: CurrencyTotals;
  budgetSpent: number;
  budgetRemaining: number | null;
  budgetProgress: number | null;
  isOverBudget: boolean;
};

export type EventCategoryBreakdownItem = {
  categoryName: string;
  color: string;
  icon: string;
  currency: CurrencyCode;
  amount: number;
  transactionCount: number;
  share: number;
};
