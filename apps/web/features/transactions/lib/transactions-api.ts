import {
  type Transaction,
  type TransactionSummary,
} from "@/lib/transaction-types";
import { CURRENCY_CODES } from "@/lib/format";
import { subtractCurrencyTotals, sumByCurrency } from "@/lib/currency-totals";

export function computeSummary(
  transactions: Transaction[],
): TransactionSummary {
  const income = sumByCurrency(
    transactions.filter((transaction) => transaction.type === "income"),
    (transaction) => transaction.amount,
  );
  const grossExpenses = sumByCurrency(
    transactions.filter((transaction) => transaction.type === "expense"),
    (transaction) => transaction.amount,
  );
  const refunds = sumByCurrency(
    transactions.filter((transaction) => transaction.type === "refund"),
    (transaction) => transaction.amount,
  );
  const rawNetExpenses = subtractCurrencyTotals(grossExpenses, refunds);
  const expenses: TransactionSummary["expenses"] = {};
  const balance: TransactionSummary["balance"] = {};
  const budgetUsage: TransactionSummary["budgetUsage"] = {};

  for (const currency of CURRENCY_CODES) {
    if (
      income[currency] === undefined &&
      rawNetExpenses[currency] === undefined
    ) {
      continue;
    }
    const currencyIncome = income[currency] ?? 0;
    const currencyRawExpenses = rawNetExpenses[currency] ?? 0;
    const currencyExpenses = Math.max(0, currencyRawExpenses);
    if (rawNetExpenses[currency] !== undefined) {
      expenses[currency] = currencyExpenses;
    }
    balance[currency] = currencyIncome - currencyRawExpenses;
    budgetUsage[currency] =
      currencyIncome > 0
        ? Math.round((currencyExpenses / currencyIncome) * 100)
        : 0;
  }

  return {
    balance,
    income,
    expenses,
    budgetUsage,
  };
}
